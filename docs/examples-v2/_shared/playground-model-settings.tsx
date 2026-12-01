import { SettingOutlined } from '@ant-design/icons-vue';
import { Button, Form, Input, Popover, Space, Tag, Typography, message } from 'ant-design-vue';
import { computed, defineComponent, ref, useId, watch } from 'vue';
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
    /** Icon-only trigger (no「演示接口」tag). */
    compact: { type: Boolean, default: false },
    /** Override trigger button style (e.g. copilot header `fontSize: 18`). */
    buttonStyle: { type: Object, default: undefined },
  },
  setup(props) {
    const open = ref(false);
    const draft = ref<PlaygroundModelConfig>({ ...playgroundModelConfig.value });
    const locale = computed(() => resolvePlaygroundModelSettingsLocale());
    const fieldIdPrefix = useId();
    const fieldIds = {
      baseURL: `${fieldIdPrefix}-base-url`,
      model: `${fieldIdPrefix}-model`,
      apiKey: `${fieldIdPrefix}-api-key`,
    };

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
        placement="topLeft"
        open={open.value}
        onOpenChange={(next: boolean) => {
          open.value = next;
        }}
        overlayClassName="ax-playground-model-settings"
        content={
          <div class="ax-playground-model-settings-body">
            <style>
              {`.ax-playground-model-settings .ant-popover-inner {
  width: 260px !important;
  max-width: 260px !important;
  padding: 10px !important;
  box-sizing: border-box;
}
.ax-playground-model-settings-body {
  width: 100%;
  max-width: 240px;
}
.ax-playground-model-settings-body .ax-playground-model-settings-tip {
  margin-bottom: 8px !important;
  font-size: 11px;
  line-height: 1.4;
}
.ax-playground-model-settings-body .ant-form-item {
  margin-bottom: 6px;
}
.ax-playground-model-settings-body .ant-form-item:last-child {
  margin-bottom: 8px;
}
.ax-playground-model-settings-body .ant-input,
.ax-playground-model-settings-body .ant-input-affix-wrapper {
  max-width: 100%;
}`}
            </style>
            <Typography.Paragraph
              type="secondary"
              class="ax-playground-model-settings-tip"
            >
              {locale.value.modelSettingsTip}
            </Typography.Paragraph>
            <Form layout="vertical" size="small" requiredMark={false}>
              <Form.Item label={locale.value.modelBaseURL} htmlFor={fieldIds.baseURL}>
                <Input
                  id={fieldIds.baseURL}
                  value={draft.value.baseURL}
                  onUpdate:value={(v: string) => {
                    draft.value = { ...draft.value, baseURL: v };
                  }}
                  placeholder="https://api.openai.com/v1/chat/completions"
                />
              </Form.Item>
              <Form.Item label={locale.value.modelName} htmlFor={fieldIds.model}>
                <Input
                  id={fieldIds.model}
                  value={draft.value.model}
                  onUpdate:value={(v: string) => {
                    draft.value = { ...draft.value, model: v };
                  }}
                  placeholder="gpt-4o-mini"
                />
              </Form.Item>
              <Form.Item label={locale.value.modelApiKey} htmlFor={fieldIds.apiKey}>
                <Input.Password
                  id={fieldIds.apiKey}
                  value={draft.value.apiKey}
                  onUpdate:value={(v: string) => {
                    draft.value = { ...draft.value, apiKey: v };
                  }}
                  placeholder={locale.value.modelApiKeyPlaceholder}
                  autocomplete="off"
                />
              </Form.Item>
            </Form>
            <Space size={8}>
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
          size={props.buttonStyle ? 'middle' : props.compact ? 'small' : 'middle'}
          icon={<SettingOutlined />}
          style={
            props.buttonStyle
              ? props.buttonStyle
              : props.compact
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
