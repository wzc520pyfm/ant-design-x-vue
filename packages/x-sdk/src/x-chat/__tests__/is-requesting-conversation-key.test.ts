import { nextTick, ref } from 'vue';
import { describe, expect, it, vi } from 'vitest';
import XRequest from '../../x-request';
import useXChat from '../index';
import { DefaultChatProvider } from '../providers';

function sleep(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

describe('isRequesting with conversationKey', () => {
  it('updates when a request starts after the computed was already read', async () => {
    vi.useRealTimers();
    let release!: () => void;
    const gate = new Promise<void>((r) => {
      release = r;
    });
    const provider = new DefaultChatProvider({
      request: XRequest('http://localhost:8000/', {
        manual: true,
        fetch: async () => {
          await gate;
          return new Response('{"content":"ok"}', {
            headers: { 'Content-Type': 'application/json' },
          });
        },
      }),
    });
    const conversationKey = ref('c1');
    const chat = useXChat({
      provider,
      conversationKey,
    } as any);

    // Mimic Sender: binding is evaluated before the first request.
    expect(chat.isRequesting.value).toBe(false);

    chat.onRequest({ messages: [{ role: 'user', content: 'hi' }] } as any);
    await nextTick();
    expect(chat.isRequesting.value).toBe(true);

    release();
    await sleep(50);
    await nextTick();
    expect(chat.isRequesting.value).toBe(false);
  });

  it('clears the started conversation key even after mid-flight switch', async () => {
    vi.useRealTimers();
    let release!: () => void;
    const gate = new Promise<void>((r) => {
      release = r;
    });
    const provider = new DefaultChatProvider({
      request: XRequest('http://localhost:8000/', {
        manual: true,
        fetch: async () => {
          await gate;
          return new Response('{"content":"ok"}', {
            headers: { 'Content-Type': 'application/json' },
          });
        },
      }),
    });
    const conversationKey = ref('c1');
    const chat = useXChat({
      provider,
      conversationKey,
    } as any);

    expect(chat.isRequesting.value).toBe(false);
    chat.onRequest({ messages: [{ role: 'user', content: 'hi' }] } as any);
    await nextTick();
    expect(chat.isRequesting.value).toBe(true);

    conversationKey.value = 'c2';
    await nextTick();
    expect(chat.isRequesting.value).toBe(false);

    release();
    await sleep(50);
    await nextTick();

    conversationKey.value = 'c1';
    await nextTick();
    expect(chat.isRequesting.value).toBe(false);
  });

  it('updates when starting c2 while c1 is still streaming', async () => {
    vi.useRealTimers();
    const gates: Array<() => void> = [];
    const provider = new DefaultChatProvider({
      request: XRequest('http://localhost:8000/', {
        manual: true,
        fetch: async () => {
          await new Promise<void>((r) => {
            gates.push(r);
          });
          return new Response('{"content":"ok"}', {
            headers: { 'Content-Type': 'application/json' },
          });
        },
      }),
    });
    const conversationKey = ref('c1');
    const chat = useXChat({
      provider,
      conversationKey,
    } as any);

    // c1 streaming → local isRequesting already true
    chat.onRequest({ messages: [{ role: 'user', content: 'c1' }] } as any);
    await nextTick();
    expect(chat.isRequesting.value).toBe(true);

    // Switch and read before starting c2 — computed caches false for c2
    conversationKey.value = 'c2';
    await nextTick();
    expect(chat.isRequesting.value).toBe(false);

    // Start c2: local ref stays true (no Vue trigger); Map mutation must invalidate
    chat.onRequest({ messages: [{ role: 'user', content: 'c2' }] } as any);
    await nextTick();
    expect(chat.isRequesting.value).toBe(true);

    for (const release of gates) {
      release();
    }
    await sleep(50);
    await nextTick();
    expect(chat.isRequesting.value).toBe(false);
  });

  it('keeps loading for another instance that shares the same conversationKey', async () => {
    vi.useRealTimers();
    let releaseA!: () => void;
    let releaseB!: () => void;
    const gateA = new Promise<void>((r) => {
      releaseA = r;
    });
    const gateB = new Promise<void>((r) => {
      releaseB = r;
    });
    const conversationKey = ref('shared');
    const chatA = useXChat({
      provider: new DefaultChatProvider({
        request: XRequest('http://localhost:8000/a', {
          manual: true,
          fetch: async () => {
            await gateA;
            return new Response('{"content":"a"}', {
              headers: { 'Content-Type': 'application/json' },
            });
          },
        }),
      }),
      conversationKey,
    } as any);
    const chatB = useXChat({
      provider: new DefaultChatProvider({
        request: XRequest('http://localhost:8000/b', {
          manual: true,
          fetch: async () => {
            await gateB;
            return new Response('{"content":"b"}', {
              headers: { 'Content-Type': 'application/json' },
            });
          },
        }),
      }),
      conversationKey,
    } as any);

    chatA.onRequest({ messages: [{ role: 'user', content: 'a' }] } as any);
    chatB.onRequest({ messages: [{ role: 'user', content: 'b' }] } as any);
    await nextTick();
    expect(chatA.isRequesting.value).toBe(true);
    expect(chatB.isRequesting.value).toBe(true);

    releaseA();
    await sleep(50);
    await nextTick();
    expect(chatA.isRequesting.value).toBe(true);
    expect(chatB.isRequesting.value).toBe(true);

    releaseB();
    await sleep(50);
    await nextTick();
    expect(chatA.isRequesting.value).toBe(false);
    expect(chatB.isRequesting.value).toBe(false);
  });

  it('does not leave a superseded conversation key stuck requesting', async () => {
    vi.useRealTimers();
    const gates: Array<() => void> = [];
    const provider = new DefaultChatProvider({
      request: XRequest('http://localhost:8000/', {
        manual: true,
        fetch: async () => {
          await new Promise<void>((r) => {
            gates.push(r);
          });
          return new Response('{"content":"ok"}', {
            headers: { 'Content-Type': 'application/json' },
          });
        },
      }),
    });
    const conversationKey = ref('c1');
    const chat = useXChat({
      provider,
      conversationKey,
    } as any);

    chat.onRequest({ messages: [{ role: 'user', content: 'c1' }] } as any);
    await nextTick();
    expect(chat.isRequesting.value).toBe(true);

    conversationKey.value = 'c2';
    await nextTick();
    chat.onRequest({ messages: [{ role: 'user', content: 'c2' }] } as any);
    await nextTick();
    expect(chat.isRequesting.value).toBe(true);

    // Superseded c1 must not stay claimed after switching back.
    conversationKey.value = 'c1';
    await nextTick();
    expect(chat.isRequesting.value).toBe(false);

    conversationKey.value = 'c2';
    await nextTick();
    expect(chat.isRequesting.value).toBe(true);

    for (const release of gates) {
      release();
    }
    await sleep(50);
    await nextTick();
    expect(chat.isRequesting.value).toBe(false);
  });
});
