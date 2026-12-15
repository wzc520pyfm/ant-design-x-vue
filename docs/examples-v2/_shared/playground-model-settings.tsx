import { ApiOutlined, DownOutlined } from '@ant-design/icons-vue';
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
import { DeepSeekOutlined } from './deepseek-outlined';
import { OpenAIOutlined } from './openai-outlined';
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

function providerAccent(id: PlaygroundModelProviderId): string {
  if (id === 'custom') return 'var(--ant-color-primary, #1677ff)';
  return PLAYGROUND_MODEL_PROVIDER_PRESETS[id].color;
}

function ProviderIcon(props: { id: PlaygroundModelProviderId }) {
  const style = { fontSize: 14 };
  if (props.id === 'deepseek') {
    return <DeepSeekOutlined style={style} />;
  }
  if (props.id === 'openai') {
    return <OpenAIOutlined style={style} />;
  }
  return <ApiOutlined style={style} />;
}

/**
 * Shared model / API key settings for ultramodern, independent, and copilot.
 * Trigger is a sponsor-friendly model selector chip (logo + model name).
 * Persists to localStorage; does not put secrets in the docs build.
 */
export const PlaygroundModelSettings = defineComponent({
  name: 'PlaygroundModelSettings',
  props: {
    /**
     * Kept for call-site compatibility. Selector is always the compact chip;
     * non-compact previously showed a「演示接口」tag beside a gear.
     */
    compact: { type: Boolean, default: false },
    /**
     * Legacy prop from the gear-button era (e.g. copilot header fontSize).
     * Ignored — the selector chip has fixed sizing so icon-button styles
     * do not blow up the model name.
     */
    buttonStyle: { type: Object, default: undefined },
  },
  setup() {
    const open = ref(false);
    const draft = ref<PlaygroundModelConfig>({ ...playgroundModelConfig.value });
    /** Explicit Provider select value (so「自定义」sticks even if URL looks like a preset). */
    const draftProviderId = ref<PlaygroundModelProviderId>(
      resolvePlaygroundModelProviderId(playgroundModelConfig.value),
    );
    const locale = computed(() => resolvePlaygroundModelSettingsLocale());
    const fieldIdPrefix = useId();
    const fieldIds = {
      provider: `${fieldIdPrefix}-provider`,
      baseURL: `${fieldIdPrefix}-base-url`,
      model: `${fieldIdPrefix}-model`,
      apiKey: `${fieldIdPrefix}-api-key`,
    };

    watch(open, (visible) => {
      if (visible) {
        draft.value = { ...playgroundModelConfig.value };
        draftProviderId.value = resolvePlaygroundModelProviderId(draft.value);
      }
    });

    const activeProviderId = computed(() =>
      resolvePlaygroundModelProviderId(playgroundModelConfig.value),
    );
    const activeModelLabel = computed(
      () => playgroundModelConfig.value.model || locale.value.modelUsingDefault,
    );
    const activeAccent = computed(() => providerAccent(activeProviderId.value));

    const providerOptions = computed(() => [
      { value: 'demo', label: locale.value.modelProviderDemo },
      { value: 'deepseek', label: locale.value.modelProviderDeepSeek },
      { value: 'openai', label: locale.value.modelProviderOpenAI },
      { value: 'custom', label: locale.value.modelProviderCustom },
    ]);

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

    function onProviderChange(next: PlaygroundModelProviderId) {
      draftProviderId.value = next;
      if (next === 'custom') {
        // Keep current URL/model; user edits fields manually.
        return;
      }
      draft.value = applyPlaygroundModelProviderPreset(next, draft.value);
    }

    function onDraftFieldChange(patch: Partial<PlaygroundModelConfig>) {
      draft.value = { ...draft.value, ...patch };
      // Re-infer provider from URL/model unless the user explicitly chose Custom.
      if (draftProviderId.value !== 'custom') {
        draftProviderId.value = resolvePlaygroundModelProviderId(draft.value);
      }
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
.ax-playground-model-settings-body .ant-input-affix-wrapper,
.ax-playground-model-settings-body .ant-select {
  max-width: 100%;
}
.ax-playground-model-selector {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  max-width: 220px;
  height: 28px;
  padding: 0 10px;
  border-radius: 999px;
  border: 1px solid color-mix(in srgb, currentColor 28%, transparent);
  background: color-mix(in srgb, currentColor 12%, transparent);
  color: inherit;
  font-size: 12px;
  font-weight: 500;
  line-height: 1;
  cursor: pointer;
  transition: background 0.2s, border-color 0.2s, opacity 0.2s;
}
.ax-playground-model-selector:hover {
  background: color-mix(in srgb, currentColor 18%, transparent);
}
.ax-playground-model-selector:focus-visible {
  outline: 2px solid var(--ant-color-primary, #1677ff);
  outline-offset: 1px;
}
.ax-playground-model-selector-label {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.ax-playground-model-selector-caret {
  font-size: 10px;
  opacity: 0.75;
  flex-shrink: 0;
}`}
        </style>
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
                <Form.Item label={locale.value.modelProvider} htmlFor={fieldIds.provider}>
                  <Select
                    id={fieldIds.provider}
                    value={draftProviderId.value}
                    options={providerOptions.value}
                    onChange={(value: PlaygroundModelProviderId) => onProviderChange(value)}
                    optionLabelProp="label"
                  />
                </Form.Item>
                <Form.Item label={locale.value.modelBaseURL} htmlFor={fieldIds.baseURL}>
                  <Input
                    id={fieldIds.baseURL}
                    value={draft.value.baseURL}
                    onUpdate:value={(v: string) => onDraftFieldChange({ baseURL: v })}
                    placeholder="https://api.openai.com/v1/chat/completions"
                  />
                </Form.Item>
                <Form.Item label={locale.value.modelName} htmlFor={fieldIds.model}>
                  <Input
                    id={fieldIds.model}
                    value={draft.value.model}
                    onUpdate:value={(v: string) => onDraftFieldChange({ model: v })}
                    placeholder="gpt-4o-mini"
                  />
                </Form.Item>
                <Form.Item label={locale.value.modelApiKey} htmlFor={fieldIds.apiKey}>
                  <Input.Password
                    id={fieldIds.apiKey}
                    value={draft.value.apiKey}
                    onUpdate:value={(v: string) => onDraftFieldChange({ apiKey: v })}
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
          <button
            type="button"
            class="ax-playground-model-selector"
            style={{ color: activeAccent.value }}
            title={locale.value.modelSettings}
            aria-label={`${locale.value.modelSettings}: ${activeModelLabel.value}`}
          >
            <ProviderIcon id={activeProviderId.value} />
            <span class="ax-playground-model-selector-label">{activeModelLabel.value}</span>
            <DownOutlined class="ax-playground-model-selector-caret" />
          </button>
        </Popover>
      </>
    );
  },
});
