import { SettingOutlined } from '@ant-design/icons-vue';
import { Button, Form, Input, Popover, Space, Tag, Typography, message } from 'ant-design-vue';
import { computed, defineComponent, ref, watch } from 'vue';
import { playgroundZh as locale } from './playground-locale';
import {
  applyPlaygroundModelConfig,
  isCustomPlaygroundModelConfig,
  playgroundModelConfig,
  resetPlaygroundModelConfig,
  type PlaygroundModelConfig,
} from './playground-model-config';

/**
 * Shared model / API key settings for ultramodern, independent, and copilot.
 * Persists to localStorage; does not put secrets in the docs build.
 */
export const PlaygroundModelSettings = defineComponent({
  name: 'PlaygroundModelSettings',
  props: {
    /** denser header button style (copilot chat header). */
    compact: { type: Boolean, default: false },
  },
  setup(props) {
    const open = ref(false);
    const draft = ref<PlaygroundModelConfig>({ ...playgroundModelConfig.value });

    watch(open, (visible) => {
      if (visible) {
        draft.value = { ...playgroundModelConfig.value };
      }
    });

    const custom = computed(() => isCustomPlaygroundModelConfig(playgroundModelConfig.value));

    function onSave() {
      applyPlaygroundModelConfig(draft.value);
      open.value = false;
      message.success(locale.modelSaved);
    }

    function onReset() {
      draft.value = { ...resetPlaygroundModelConfig() };
      open.value = false;
      message.success(locale.modelResetDone);
    }

    return () => (
      <Popover
        trigger="click"
        placement="bottomLeft"
        open={open.value}
        onOpenChange={(next: boolean) => {
          open.value = next;
        }}
        overlayInnerStyle={{ width: 360, padding: 12 }}
        content={
          <div>
            <Typography.Paragraph
              type="secondary"
              style={{ marginBottom: 12, fontSize: 12 }}
            >
              {locale.modelSettingsTip}
            </Typography.Paragraph>
            <Form layout="vertical" size="small">
              <Form.Item label={locale.modelBaseURL} style={{ marginBottom: 8 }}>
                <Input
                  value={draft.value.baseURL}
                  onUpdate:value={(v: string) => {
                    draft.value = { ...draft.value, baseURL: v };
                  }}
                  placeholder="https://api.openai.com/v1/chat/completions"
                />
              </Form.Item>
              <Form.Item label={locale.modelName} style={{ marginBottom: 8 }}>
                <Input
                  value={draft.value.model}
                  onUpdate:value={(v: string) => {
                    draft.value = { ...draft.value, model: v };
                  }}
                  placeholder="gpt-4o-mini"
                />
              </Form.Item>
              <Form.Item label={locale.modelApiKey} style={{ marginBottom: 12 }}>
                <Input.Password
                  value={draft.value.apiKey}
                  onUpdate:value={(v: string) => {
                    draft.value = { ...draft.value, apiKey: v };
                  }}
                  placeholder={locale.modelApiKeyPlaceholder}
                  autocomplete="off"
                />
              </Form.Item>
            </Form>
            <Space>
              <Button type="primary" size="small" onClick={onSave}>
                {locale.modelSave}
              </Button>
              <Button size="small" onClick={onReset}>
                {locale.modelReset}
              </Button>
            </Space>
          </div>
        }
      >
        <Button
          type="text"
          size={props.compact ? 'small' : 'middle'}
          icon={<SettingOutlined />}
          style={
            props.compact
              ? { width: 32, height: 32, display: 0 }
              : { paddingInline: 4 }
          }
          title={locale.modelSettings}
        >
          {!props.compact ? (
            <Tag
              color={custom.value ? 'processing' : 'default'}
              style={{ marginInlineStart: 4, marginInlineEnd: 0 }}
            >
              {custom.value ? locale.modelUsingCustom : locale.modelUsingDefault}
            </Tag>
          ) : null}
        </Button>
      </Popover>
    );
  },
});
