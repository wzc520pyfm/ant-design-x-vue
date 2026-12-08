import { enableAutoUnmount, mount } from '@vue/test-utils';
import { afterEach, describe, expect, it, vi } from 'vitest';
import Attachments from '../Attachments.vue';

afterEach(() => vi.restoreAllMocks());
enableAutoUnmount(afterEach);

describe('Attachments file list keys', () => {
  it('does not warn that TransitionGroup children must be keyed', async () => {
    Element.prototype.animate = function () {
      const animation = {} as Animation;
      queueMicrotask(() => animation.onfinish?.(null as never));
      return animation;
    };
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const wrapper = mount(Attachments, { props: { items: [] },
      global: { stubs: { TransitionGroup: false } },
    });
    await wrapper.setProps({
      items: [
        { name: 'a.txt', status: 'done' },
        { name: 'b.txt', status: 'done' },
      ],
    });
    const messages = warn.mock.calls.map((args) => args.join(' '));
    expect(messages.filter((m) => m.includes('children must be keyed'))).toEqual([]);
  });
});
