import { SettingOutlined } from '@ant-design/icons-vue';
import {
  Button,
  Form,
  Input,
  Popover,
  Select,
  Space,
  Typography,
  message,
} from 'ant-design-vue';
import { computed, defineComponent, ref, useId, watch } from 'vue';
import { resolvePlaygroundModelSettingsLocale } from './playground-locale';
import {
  PLAYGROUND_MODEL_PROVIDER_PRESETS,
  PlaygroundModelConfigError,
  applyPlaygroundModelConfig,
  applyPlaygroundModelProviderPreset,
  playgroundModelConfig,
  resetPlaygroundModelConfig,
  resolvePlaygroundModelProviderId,
  type PlaygroundModelConfig,
  type PlaygroundModelProviderId,
} from './playground-model-config';

/**
 * Shared model / API key settings for ultramodern, independent, and copilot.
 * Model choice is a normal ant-design-vue Select; endpoint / key stay in a
 * settings popover opened via the adjacent button (or by picking Custom).
 */
export const PlaygroundModelSettings = defineComponent({
  name: 'PlaygroundModelSettings',
  props: {
    /** Kept for call-site compatibility. */
    compact: { type: Boolean, default: false },
    /** Legacy prop from the gear-button era; ignored. */
    buttonStyle: { type: Object, default: undefined },
  },
  setup() {
    const settingsOpen = ref(false);
    const draft = ref<PlaygroundModelConfig>({ ...playgroundModelConfig.value });
    const locale = computed(() => resolvePlaygroundModelSettingsLocale());
    const fieldIdPrefix = useId();
    const fieldIds = {
      baseURL: `${fieldIdPrefix}-base-url`,
      model: `${fieldIdPrefix}-model`,
      apiKey: `${fieldIdPrefix}-api-key`,
    };

    watch(settingsOpen, (visible) => {
      if (visible) {
        draft.value = { ...playgroundModelConfig.value };
      }
    });

    const activeProviderId = computed(() =>
      resolvePlaygroundModelProviderId(playgroundModelConfig.value),
    );

    const selectOptions = computed(() => {
      const customModel = playgroundModelConfig.value.model;
      const customLabel =
        activeProviderId.value === 'custom' && customModel
          ? customModel
          : locale.value.modelProviderCustom;
      return [
        {
          value: 'demo',
          label: PLAYGROUND_MODEL_PROVIDER_PRESETS.demo.model,
        },
        {
          value: 'deepseek',
          label: PLAYGROUND_MODEL_PROVIDER_PRESETS.deepseek.model,
        },
        {
          value: 'openai',
          label: PLAYGROUND_MODEL_PROVIDER_PRESETS.openai.model,
        },
        {
          value: 'custom',
          label: customLabel,
        },
      ];
    });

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
            return locale.value.modelSaveFailed;
          default:
            return error.message;
        }
      }
      return error instanceof Error ? error.message : String(error);
    }

    function persistConfig(config: PlaygroundModelConfig) {
      const result = applyPlaygroundModelConfig(config);
      if (result.persisted) {
        message.success(locale.value.modelSaved);
      } else {
        message.warning(locale.value.modelSavedMemoryOnly);
      }
      return result;
    }

    function onSelectChange(next: PlaygroundModelProviderId) {
      if (next === 'custom') {
        settingsOpen.value = true;
        return;
      }
      try {
        persistConfig(
          applyPlaygroundModelProviderPreset(next, playgroundModelConfig.value),
        );
      } catch (error) {
        message.error(errorMessage(error));
      }
    }

    function onSave() {
      try {
        persistConfig(draft.value);
        settingsOpen.value = false;
      } catch (error) {
        message.error(errorMessage(error));
      }
    }

    function onReset() {
      try {
        const result = resetPlaygroundModelConfig();
        draft.value = { ...result.config };
        settingsOpen.value = false;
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
      <>
        <style>
          {`.ax-playground-model-settings .ant-popover-inner {
  width: 280px !important;
  max-width: 280px !important;
  padding: 12px !important;
  box-sizing: border-box;
}
.ax-playground-model-settings-body {
  width: 100%;
  max-width: 256px;
}
.ax-playground-model-settings-body .ax-playground-model-settings-title {
  margin: 0 0 6px !important;
  font-size: 14px;
  font-weight: 600;
  line-height: 1.4;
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
}
.ax-playground-model-select {
  min-width: 148px;
  max-width: 200px;
}`}
        </style>
        <Space size={4} align="center">
          <Select
            class="ax-playground-model-select"
            size="small"
            value={activeProviderId.value}
            options={selectOptions.value}
            onChange={(value: PlaygroundModelProviderId) => onSelectChange(value)}
            dropdownMatchSelectWidth={false}
            aria-label={locale.value.modelName}
          />
          <Popover
            trigger="click"
            placement="topLeft"
            open={settingsOpen.value}
            onOpenChange={(next: boolean) => {
              settingsOpen.value = next;
            }}
            overlayClassName="ax-playground-model-settings"
            content={
              <div class="ax-playground-model-settings-body">
                <Typography.Title level={5} class="ax-playground-model-settings-title">
                  {locale.value.modelSettings}
                </Typography.Title>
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
              size="small"
              icon={<SettingOutlined />}
              title={locale.value.modelSettings}
              aria-label={locale.value.modelSettings}
              style={{ width: 28, height: 28, padding: 0 }}
            />
          </Popover>
        </Space>
      </>
    );
  },
});
