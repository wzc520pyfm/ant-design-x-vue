import { h, defineComponent } from 'vue';
import Icon from '@ant-design/icons-vue';

/**
 * Lightweight DeepSeek mark for playground model selector (sponsor-friendly).
 * Not part of `@ant-design/icons-vue`; local SVG only.
 */
const DeepSeekSVG = defineComponent({
  name: 'DeepSeekSVG',
  render() {
    return h(
      'svg',
      {
        viewBox: '0 0 24 24',
        focusable: 'false',
        width: '1em',
        height: '1em',
        fill: 'currentColor',
      },
      [
        // Compact whale mark inspired by DeepSeek branding.
        h('path', {
          d: 'M20.5 10.2c-.6-2.4-2.6-4.2-5.1-4.7-1.2-.2-2.4 0-3.4.5C11 4.7 9.2 4 7.3 4.3 4.6 4.8 2.6 7 2.2 9.7c-.2 1.2 0 2.4.5 3.4-.9 1.5-1 3.4-.2 5 .9 1.7 2.7 2.8 4.7 2.9 1.3.1 2.6-.3 3.6-1.1 1.2.6 2.6.8 4 .5 2.7-.5 4.7-2.7 5.1-5.4.2-1.1 0-2.3-.4-3.3.4-.5.7-1 .7-1.5 0-.3-.1-.6-.3-.9-.3-.4-.8-.5-1.2-.3-.3.1-.5.4-.5.7 0 .1 0 .2.1.3.2.3.1.6-.1.8-.6.5-1.5.4-2-.2-.3-.3-.3-.8 0-1.1.5-.6 1.4-.7 2.1-.3.2-1.2-.1-2.3-.8-3.1zm-9.8 1.6c-.5 0-.9-.4-.9-.9s.4-.9.9-.9.9.4.9.9-.4.9-.9.9zm4.3-.4c-.4 0-.7-.3-.7-.7s.3-.7.7-.7.7.3.7.7-.3.7-.7.7z',
        }),
      ],
    );
  },
});

export const DeepSeekOutlined = defineComponent({
  name: 'DeepSeekOutlined',
  inheritAttrs: false,
  setup(_props, { attrs }) {
    return () => h(Icon, { ...attrs, component: DeepSeekSVG });
  },
});

export default DeepSeekOutlined;
