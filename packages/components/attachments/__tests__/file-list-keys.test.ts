import { enableAutoUnmount, mount } from '@vue/test-utils';
import { afterEach, describe, expect, it, vi } from 'vitest';
import Attachments from '../Attachments.vue';
import FileListCard from '../FileList/FileListCard.vue';
import type { Attachment } from '../interface';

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
        { name: 'a.txt', status: 'done' } as Attachment,
        { name: 'b.txt', status: 'done' } as Attachment,
      ],
    });
    const messages = warn.mock.calls.map((args) => args.join(' '));
    expect(messages.filter((m) => m.includes('children must be keyed'))).toEqual([]);
  });

  it('keeps the card of an item without a uid when an earlier item is removed', async () => {
    const wrapper = mount(Attachments, {
      props: { items: [{ name: 'a.txt' } as Attachment, { name: 'b.txt' } as Attachment] },
    });
    const cards = () => wrapper.findAllComponents(FileListCard);
    const before = cards()[1].vm.$.uid;
    await wrapper.setProps({ items: [{ name: 'b.txt' } as Attachment] });
    expect(cards().map((card) => card.vm.$.uid)).toEqual([before]);
  });

  it('gives every item its own key when a uid looks like a fallback key', () => {
    const wrapper = mount(Attachments, {
      props: { items: [{ name: 'a.txt' } as Attachment, { uid: 'a.txt-0', name: 'b.txt' }, { name: 'a.txt' } as Attachment] },
    });
    const keys = wrapper.findAllComponents(FileListCard).map((card) => card.vm.$.vnode.key);
    expect(new Set(keys).size).toBe(3);
  });
});
