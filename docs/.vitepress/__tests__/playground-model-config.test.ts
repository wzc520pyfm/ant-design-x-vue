import { afterEach, describe, expect, it } from 'vitest';
import {
  DEFAULT_PLAYGROUND_MODEL_CONFIG,
  PLAYGROUND_MODEL_STORAGE_KEY,
  applyPlaygroundModelConfig,
  isCustomPlaygroundModelConfig,
  loadPlaygroundModelConfig,
  playgroundAuthHeaders,
  playgroundModelCacheKey,
  playgroundModelConfig,
  playgroundModelConfigVersion,
  resetPlaygroundModelConfig,
  savePlaygroundModelConfig,
} from '../../examples-v2/_shared/playground-model-config';
import { createGlmProviderFactory } from '../../examples-v2/_shared/playground-glm-provider';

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

  it('persists custom config and strips defaults from storage', () => {
    const storage = memoryStorage();
    savePlaygroundModelConfig(
      {
        baseURL: 'https://example.com/v1/chat/completions',
        model: 'gpt-4o-mini',
        apiKey: 'sk-test',
      },
      storage,
    );
    expect(JSON.parse(storage.getItem(PLAYGROUND_MODEL_STORAGE_KEY)!)).toMatchObject({
      baseURL: 'https://example.com/v1/chat/completions',
      model: 'gpt-4o-mini',
      apiKey: 'sk-test',
    });

    savePlaygroundModelConfig({ ...DEFAULT_PLAYGROUND_MODEL_CONFIG }, storage);
    expect(storage.getItem(PLAYGROUND_MODEL_STORAGE_KEY)).toBeNull();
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
});
