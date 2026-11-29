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
});
