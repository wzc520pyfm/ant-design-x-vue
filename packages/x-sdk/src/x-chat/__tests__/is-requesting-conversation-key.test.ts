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
});
