import { SettingOutlined } from '@ant-design/icons-vue';
import { Button, Form, Input, Popover, Space, Tag, Typography, message } from 'ant-design-vue';
import { computed, defineComponent, ref, watch } from 'vue';
import { resolvePlaygroundModelSettingsLocale } from './playground-locale';
import {
  PlaygroundModelConfigError,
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
    const locale = computed(() => resolvePlaygroundModelSettingsLocale());

    watch(open, (visible) => {
      if (visible) {
        draft.value = { ...playgroundModelConfig.value };
      }
    });

    const custom = computed(() => isCustomPlaygroundModelConfig(playgroundModelConfig.value));

    function errorMessage(error: unknown): string {
      if (error instanceof PlaygroundModelConfigError) {
        switch (error.code) {
          case 'blank_base_url_with_key':
            return locale.value.modelBlankUrlWithKey;
          case 'insecure_base_url_with_key':
            return locale.value.modelInsecureUrlWithKey;
          case 'invalid_base_url':
            return locale.value.modelInvalidUrl;
          case 'storage_failed':
            // applyPlaygroundModelConfig throws before mutating active config.
            return locale.value.modelSaveFailed;
          default:
            return error.message;
        }
      }
      return error instanceof Error ? error.message : String(error);
    }

    function onSave() {
      try {
        const result = applyPlaygroundModelConfig(draft.value);
        open.value = false;
        if (result.persisted) {
          message.success(locale.value.modelSaved);
        } else {
          message.warning(locale.value.modelSavedMemoryOnly);
        }
      } catch (error) {
        message.error(errorMessage(error));
      }
    }

    function onReset() {
      try {
        const result = resetPlaygroundModelConfig();
        draft.value = { ...result.config };
        open.value = false;
        if (result.persisted) {
          message.success(locale.value.modelResetDone);
        } else {
          message.warning(locale.value.modelSavedMemoryOnly);
        }
      } catch (error) {
        message.error(errorMessage(error));
      }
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
              {locale.value.modelSettingsTip}
            </Typography.Paragraph>
            <Form layout="vertical" size="small">
              <Form.Item label={locale.value.modelBaseURL} style={{ marginBottom: 8 }}>
                <Input
                  value={draft.value.baseURL}
                  onUpdate:value={(v: string) => {
                    draft.value = { ...draft.value, baseURL: v };
                  }}
                  placeholder="https://api.openai.com/v1/chat/completions"
                />
              </Form.Item>
              <Form.Item label={locale.value.modelName} style={{ marginBottom: 8 }}>
                <Input
                  value={draft.value.model}
                  onUpdate:value={(v: string) => {
                    draft.value = { ...draft.value, model: v };
                  }}
                  placeholder="gpt-4o-mini"
                />
              </Form.Item>
              <Form.Item label={locale.value.modelApiKey} style={{ marginBottom: 12 }}>
                <Input.Password
                  value={draft.value.apiKey}
                  onUpdate:value={(v: string) => {
                    draft.value = { ...draft.value, apiKey: v };
                  }}
                  placeholder={locale.value.modelApiKeyPlaceholder}
                  autocomplete="off"
                />
              </Form.Item>
            </Form>
            <Space>
              <Button type="primary" size="small" onClick={onSave}>
                {locale.value.modelSave}
              </Button>
              <Button size="small" onClick={onReset}>
                {locale.value.modelReset}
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
              ? { width: 32, height: 32, padding: 0 }
              : { paddingInline: 4 }
          }
          title={locale.value.modelSettings}
        >
          {!props.compact ? (
            <Tag
              color={custom.value ? 'processing' : 'default'}
              style={{ marginInlineStart: 4, marginInlineEnd: 0 }}
            >
              {custom.value
                ? locale.value.modelUsingCustom
                : locale.value.modelUsingDefault}
            </Tag>
          ) : null}
        </Button>
      </Popover>
    );
  },
});
