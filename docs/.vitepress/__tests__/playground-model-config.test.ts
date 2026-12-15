import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  DEFAULT_PLAYGROUND_MODEL_CONFIG,
  PLAYGROUND_MODEL_PROVIDER_PRESETS,
  PLAYGROUND_MODEL_STORAGE_KEY,
  PlaygroundModelConfigError,
  applyPlaygroundModelConfig,
  applyPlaygroundModelProviderPreset,
  isCustomPlaygroundModelConfig,
  loadPlaygroundModelConfig,
  playgroundAuthHeaders,
  playgroundModelCacheKey,
  playgroundModelConfig,
  playgroundModelConfigVersion,
  resetPlaygroundModelConfig,
  resolvePlaygroundModelProviderId,
  sanitizeConfig,
  savePlaygroundModelConfig,
} from '../../examples-v2/_shared/playground-model-config';
import {
  createGlmProviderFactory,
  createLiveGlmProvider,
} from '../../examples-v2/_shared/playground-glm-provider';
import { resolvePlaygroundModelSettingsLocale } from '../../examples-v2/_shared/playground-locale';

function memoryStorage(initial: Record<string, string> = {}) {
  const map = new Map(Object.entries(initial));
  return {
    getItem: (key: string) => (map.has(key) ? map.get(key)! : null),
    setItem: (key: string, value: string) => {
      map.set(key, value);
    },
    removeItem: (key: string) => {
      map.delete(key);
    },
    map,
  };
}

describe('playground-model-config', () => {
  afterEach(() => {
    resetPlaygroundModelConfig();
  });

  it('loads defaults when storage is empty', () => {
    const storage = memoryStorage();
    expect(loadPlaygroundModelConfig(storage)).toEqual(DEFAULT_PLAYGROUND_MODEL_CONFIG);
  });

  it('loads defaults for malformed JSON and blank fields', () => {
    const storage = memoryStorage({
      [PLAYGROUND_MODEL_STORAGE_KEY]: '{bad',
    });
    expect(loadPlaygroundModelConfig(storage)).toEqual(DEFAULT_PLAYGROUND_MODEL_CONFIG);

    expect(
      sanitizeConfig({
        baseURL: '   ',
        model: 123 as unknown as string,
        apiKey: null as unknown as string,
      }),
    ).toEqual(DEFAULT_PLAYGROUND_MODEL_CONFIG);
  });

  it('rejects blank baseURL with an API key', () => {
    expect(() =>
      sanitizeConfig({
        baseURL: ' ',
        model: 'gpt-4o-mini',
        apiKey: 'sk-test',
      }),
    ).toThrow(PlaygroundModelConfigError);
    try {
      sanitizeConfig({ baseURL: '', model: 'm', apiKey: 'sk' });
    } catch (error) {
      expect((error as PlaygroundModelConfigError).code).toBe(
        'blank_base_url_with_key',
      );
    }
  });

  it('rejects non-localhost http URL with an API key', () => {
    expect(() =>
      sanitizeConfig({
        baseURL: 'http://example.com/v1/chat/completions',
        model: 'gpt-4o-mini',
        apiKey: 'sk-test',
      }),
    ).toThrowError(/https/);

    expect(
      sanitizeConfig({
        baseURL: 'http://localhost:11434/v1/chat/completions',
        model: 'llama',
        apiKey: 'sk-local',
      }),
    ).toMatchObject({
      baseURL: 'http://localhost:11434/v1/chat/completions',
      apiKey: 'sk-local',
    });
  });

  it('persists custom config and strips defaults from storage', () => {
    const storage = memoryStorage();
    const saved = savePlaygroundModelConfig(
      {
        baseURL: 'https://example.com/v1/chat/completions',
        model: 'gpt-4o-mini',
        apiKey: 'sk-test',
      },
      storage,
    );
    expect(saved.persisted).toBe(true);
    expect(JSON.parse(storage.getItem(PLAYGROUND_MODEL_STORAGE_KEY)!)).toMatchObject({
      baseURL: 'https://example.com/v1/chat/completions',
      model: 'gpt-4o-mini',
      apiKey: 'sk-test',
    });

    savePlaygroundModelConfig({ ...DEFAULT_PLAYGROUND_MODEL_CONFIG }, storage);
    expect(storage.getItem(PLAYGROUND_MODEL_STORAGE_KEY)).toBeNull();
  });

  it('propagates storage failures', () => {
    const storage = {
      setItem: () => {
        throw new Error('quota');
      },
      removeItem: () => {
        throw new Error('quota');
      },
    };
    expect(() =>
      savePlaygroundModelConfig(
        {
          baseURL: 'https://example.com/v1/chat/completions',
          model: 'gpt-4o-mini',
          apiKey: 'sk-test',
        },
        storage,
      ),
    ).toThrow(PlaygroundModelConfigError);
  });

  it('builds bearer auth headers and cache keys', () => {
    expect(playgroundAuthHeaders('')).toEqual({});
    expect(playgroundAuthHeaders('sk-test')).toEqual({
      Authorization: 'Bearer sk-test',
    });
    expect(
      playgroundModelCacheKey('c1', {
        baseURL: 'https://x',
        model: 'm',
        apiKey: 'k',
      }),
    ).toBe('c1::https://x::m::auth');
  });

  it('applyPlaygroundModelConfig bumps version and marks custom', () => {
    const before = playgroundModelConfigVersion.value;
    applyPlaygroundModelConfig({
      baseURL: 'https://example.com/v1/chat/completions',
      model: 'gpt-4o-mini',
      apiKey: 'sk-test',
    });
    expect(playgroundModelConfigVersion.value).toBe(before + 1);
    expect(isCustomPlaygroundModelConfig()).toBe(true);
    expect(playgroundModelConfig.value.model).toBe('gpt-4o-mini');
  });

  it('rebuilds glm providers after config changes', () => {
    const factory = createGlmProviderFactory({ thinkingDisabled: true });
    const first = factory('conv-a');
    expect(first.request.baseURL).toBe(DEFAULT_PLAYGROUND_MODEL_CONFIG.baseURL);

    applyPlaygroundModelConfig({
      baseURL: 'https://example.com/v1/chat/completions',
      model: 'gpt-4o-mini',
      apiKey: 'sk-test',
    });

    const second = factory('conv-a');
    expect(second).not.toBe(first);
    expect(second.request.baseURL).toBe('https://example.com/v1/chat/completions');
    expect(second.request.options.params).toMatchObject({
      model: 'gpt-4o-mini',
      stream: true,
    });
    expect(second.request.options.headers).toMatchObject({
      Authorization: 'Bearer sk-test',
    });
  });

  it('live abort cancels the in-flight provider after config change', async () => {
    let abortListener: (() => void) | undefined;
    const fetchMock = vi.fn(
      (_url: string, init?: RequestInit) =>
        new Promise<Response>((_resolve, reject) => {
          const signal = init?.signal;
          if (!signal) return;
          const onAbort = () => {
            reject(Object.assign(new Error('aborted'), { name: 'AbortError' }));
          };
          abortListener = onAbort;
          signal.addEventListener('abort', onAbort, { once: true });
        }),
    );
    vi.stubGlobal('fetch', fetchMock);

    const live = createLiveGlmProvider(() => 'conv-live', { thinkingDisabled: true });
    live.request.run({
      messages: [{ role: 'user', content: 'hi' }],
    } as never);

    // Allow XRequest to mark itself requesting / attach the abort signal.
    await vi.waitFor(() => {
      expect(fetchMock).toHaveBeenCalled();
    });
    expect(live.request.isRequesting).toBe(true);

    applyPlaygroundModelConfig({
      baseURL: 'https://example.com/v1/chat/completions',
      model: 'gpt-4o-mini',
      apiKey: 'sk-test',
    });

    // Without active-provider tracking, abort would hit the new empty provider.
    expect(live.request.isRequesting).toBe(true);
    live.request.abort();
    expect(abortListener).toBeTypeOf('function');
    await vi.waitFor(() => {
      expect(live.request.isRequesting).toBe(false);
    });

    vi.unstubAllGlobals();
  });

  it('picks English model-settings copy on /en paths', () => {
    expect(resolvePlaygroundModelSettingsLocale('/en/playground/ultramodern')).toMatchObject({
      modelSettings: 'Model settings',
      modelSave: 'Save',
      modelProvider: 'Provider',
    });
    expect(resolvePlaygroundModelSettingsLocale('/playground/ultramodern')).toMatchObject({
      modelSettings: '模型设置',
      modelSave: '保存',
      modelProvider: '供应商',
    });
  });

  it('resolves provider presets from config', () => {
    expect(resolvePlaygroundModelProviderId(DEFAULT_PLAYGROUND_MODEL_CONFIG)).toBe('demo');
    expect(
      resolvePlaygroundModelProviderId({
        baseURL: PLAYGROUND_MODEL_PROVIDER_PRESETS.deepseek.baseURL,
        model: PLAYGROUND_MODEL_PROVIDER_PRESETS.deepseek.model,
        apiKey: 'sk-test',
      }),
    ).toBe('deepseek');
    expect(
      resolvePlaygroundModelProviderId({
        baseURL: PLAYGROUND_MODEL_PROVIDER_PRESETS.openai.baseURL,
        model: 'gpt-4o',
        apiKey: '',
      }),
    ).toBe('openai');
    expect(
      resolvePlaygroundModelProviderId({
        baseURL: 'https://example.com/v1/chat/completions',
        model: 'my-model',
        apiKey: '',
      }),
    ).toBe('custom');
  });

  it('clears API key when preset switches endpoint origin', () => {
    const next = applyPlaygroundModelProviderPreset('deepseek', {
      baseURL: DEFAULT_PLAYGROUND_MODEL_CONFIG.baseURL,
      model: DEFAULT_PLAYGROUND_MODEL_CONFIG.model,
      apiKey: 'sk-openai',
    });
    expect(next).toEqual({
      baseURL: PLAYGROUND_MODEL_PROVIDER_PRESETS.deepseek.baseURL,
      model: PLAYGROUND_MODEL_PROVIDER_PRESETS.deepseek.model,
      apiKey: '',
    });
  });

  it('clears API key when switching to the public demo preset', () => {
    const next = applyPlaygroundModelProviderPreset('demo', {
      baseURL: PLAYGROUND_MODEL_PROVIDER_PRESETS.openai.baseURL,
      model: PLAYGROUND_MODEL_PROVIDER_PRESETS.openai.model,
      apiKey: 'sk-openai',
    });
    expect(next.apiKey).toBe('');
    expect(next.baseURL).toBe(PLAYGROUND_MODEL_PROVIDER_PRESETS.demo.baseURL);
  });

  it('keeps API key when switching presets on the same origin', () => {
    const next = applyPlaygroundModelProviderPreset('openai', {
      baseURL: PLAYGROUND_MODEL_PROVIDER_PRESETS.openai.baseURL,
      model: 'gpt-4o',
      apiKey: 'sk-keep',
    });
    expect(next).toEqual({
      baseURL: PLAYGROUND_MODEL_PROVIDER_PRESETS.openai.baseURL,
      model: PLAYGROUND_MODEL_PROVIDER_PRESETS.openai.model,
      apiKey: 'sk-keep',
    });
  });
});
