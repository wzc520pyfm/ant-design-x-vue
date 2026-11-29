import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { mount } from '@vue/test-utils';
import { describe, expect, it } from 'vitest';
import XMarkdown from '../XMarkdown.vue';

const here = dirname(fileURLToPath(import.meta.url));

describe('XMarkdown default pre styles (React parity)', () => {
  it('does not hardcode a light pre background that breaks x-markdown-dark', () => {
    const src = readFileSync(resolve(here, '../XMarkdown.vue'), 'utf8');
    const preRule = src.match(
      /\.x-markdown:not\(\.x-md-disable-all\):not\(\.x-md-disable-pre\) pre \{[\s\S]*?\}/,
    );
    expect(preRule?.[0]).toBeTruthy();
    expect(preRule?.[0]).not.toMatch(/#f5f5f5|#F5F5F5|rgb\(\s*245/i);
    expect(preRule?.[0]).not.toMatch(/background(-color)?\s*:/);
    expect(preRule?.[0]).toMatch(/overflow-x:\s*auto/);
  });

  it('renders fenced code under x-markdown-dark without a light fill on pre', () => {
    const wrapper = mount(XMarkdown, {
      props: {
        content: '```ts\nimport { Bubble } from \'ant-design-x-vue\';\n```',
        className: 'x-markdown-dark',
      },
    });
    const root = wrapper.find('.x-markdown-dark');
    expect(root.exists()).toBe(true);
    const pre = wrapper.find('pre');
    expect(pre.exists()).toBe(true);
    // No inline light background; theme CSS owns pre code fill.
    expect(pre.attributes('style') || '').not.toMatch(/#f5f5f5|rgb\(\s*245/i);
    expect(wrapper.find('pre code').exists()).toBe(true);
  });
});
