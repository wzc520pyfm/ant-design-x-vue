import { ref } from 'vue';
import { resolvePresetApiKey } from 'ant-design-x-vue';

/** Public Ant Design X demo endpoint used by React `@ant-design/x` 2.10 playgrounds. */
export const PLAYGROUND_GLM_URL =
  'https://api.x.ant.design/api/big_model_glm-4.5-flash';
export const PLAYGROUND_GLM_MODEL = 'glm-4.5-flash';

export type PlaygroundModelConfig = {
  /** Chat Completions URL (OpenAI-compatible). */
  baseURL: string;
  model: string;
  /**
   * Optional client-side credential. Prefer a backend proxy in production.
   * Empty = no Authorization header (public Ant Design X glm demo).
   */
  apiKey: string;
};

export type PlaygroundModelConfigErrorCode =
  | 'blank_base_url_with_key'
  | 'insecure_base_url_with_key'
  | 'invalid_base_url'
  | 'storage_failed';

export class PlaygroundModelConfigError extends Error {
  code: PlaygroundModelConfigErrorCode;

  constructor(code: PlaygroundModelConfigErrorCode, message: string) {
    super(message);
    this.name = 'PlaygroundModelConfigError';
    this.code = code;
  }
}

export const PLAYGROUND_MODEL_STORAGE_KEY =
  'ant-design-x-vue:playground-model-config';

export const DEFAULT_PLAYGROUND_MODEL_CONFIG: PlaygroundModelConfig = {
  baseURL: PLAYGROUND_GLM_URL,
  model: PLAYGROUND_GLM_MODEL,
  apiKey: '',
};

function isLocalhostHttpUrl(url: URL): boolean {
  return (
    url.protocol === 'http:' &&
    (url.hostname === 'localhost' ||
      url.hostname === '127.0.0.1' ||
      url.hostname === '[::1]')
  );
}

/**
 * Normalize raw form/storage values. Rejects blank URL + key (would otherwise
 * fall back to the public GLM host while still sending Authorization).
 */
export function sanitizeConfig(
  raw: Partial<PlaygroundModelConfig> | null | undefined,
): PlaygroundModelConfig {
  const rawBaseURL = typeof raw?.baseURL === 'string' ? raw.baseURL.trim() : '';
  const apiKey = typeof raw?.apiKey === 'string' ? raw.apiKey.trim() : '';
  const model =
    typeof raw?.model === 'string' && raw.model.trim()
      ? raw.model.trim()
      : DEFAULT_PLAYGROUND_MODEL_CONFIG.model;

  if (!rawBaseURL) {
    if (apiKey) {
      throw new PlaygroundModelConfigError(
        'blank_base_url_with_key',
        'baseURL is required when an API key is set',
      );
    }
    return {
      baseURL: DEFAULT_PLAYGROUND_MODEL_CONFIG.baseURL,
      model,
      apiKey: '',
    };
  }

  let parsed: URL;
  try {
    parsed = new URL(rawBaseURL);
  } catch {
    throw new PlaygroundModelConfigError(
      'invalid_base_url',
      'baseURL must be a valid absolute URL',
    );
  }

  if (
    apiKey &&
    parsed.protocol === 'http:' &&
    !isLocalhostHttpUrl(parsed)
  ) {
    throw new PlaygroundModelConfigError(
      'insecure_base_url_with_key',
      'API keys require https:// (or http://localhost)',
    );
  }

  return { baseURL: rawBaseURL, model, apiKey };
}

/**
 * Load from storage without throwing validation errors — corrupt / unsafe
 * persisted values fall back to the public demo defaults.
 */
export function loadPlaygroundModelConfig(
  storage: Pick<Storage, 'getItem'> | null = typeof localStorage !== 'undefined'
    ? localStorage
    : null,
): PlaygroundModelConfig {
  if (!storage) {
    return { ...DEFAULT_PLAYGROUND_MODEL_CONFIG };
  }
  try {
    const raw = storage.getItem(PLAYGROUND_MODEL_STORAGE_KEY);
    if (!raw) {
      return { ...DEFAULT_PLAYGROUND_MODEL_CONFIG };
    }
    return sanitizeConfig(JSON.parse(raw) as Partial<PlaygroundModelConfig>);
  } catch {
    return { ...DEFAULT_PLAYGROUND_MODEL_CONFIG };
  }
}

export type SavePlaygroundModelConfigResult = {
  config: PlaygroundModelConfig;
  persisted: boolean;
};

export function savePlaygroundModelConfig(
  config: PlaygroundModelConfig,
  storage: Pick<Storage, 'setItem' | 'removeItem'> | null =
    typeof localStorage !== 'undefined' ? localStorage : null,
): SavePlaygroundModelConfigResult {
  const next = sanitizeConfig(config);
  if (!storage) {
    return { config: next, persisted: false };
  }
  const isDefault =
    next.baseURL === DEFAULT_PLAYGROUND_MODEL_CONFIG.baseURL &&
    next.model === DEFAULT_PLAYGROUND_MODEL_CONFIG.model &&
    !next.apiKey;
  try {
    if (isDefault) {
      storage.removeItem(PLAYGROUND_MODEL_STORAGE_KEY);
    } else {
      storage.setItem(PLAYGROUND_MODEL_STORAGE_KEY, JSON.stringify(next));
    }
    return { config: next, persisted: true };
  } catch {
    throw new PlaygroundModelConfigError(
      'storage_failed',
      'Failed to persist playground model config',
    );
  }
}

export function playgroundAuthHeaders(
  apiKey: string,
): Record<string, string> {
  const authorization = resolvePresetApiKey({ dangerouslyApiKey: apiKey });
  return authorization ? { Authorization: authorization } : {};
}

export function playgroundModelCacheKey(
  conversationKey: string,
  config: PlaygroundModelConfig,
): string {
  const auth = config.apiKey ? 'auth' : 'noauth';
  return `${conversationKey}::${config.baseURL}::${config.model}::${auth}`;
}

/** Shared reactive config for ultramodern / independent / copilot. */
export const playgroundModelConfig = ref<PlaygroundModelConfig>(
  loadPlaygroundModelConfig(),
);

/** Bumped on save so provider factories drop stale XRequest instances. */
export const playgroundModelConfigVersion = ref(0);

export function applyPlaygroundModelConfig(
  config: PlaygroundModelConfig,
): SavePlaygroundModelConfigResult {
  const result = savePlaygroundModelConfig(config);
  playgroundModelConfig.value = result.config;
  playgroundModelConfigVersion.value += 1;
  return result;
}

export function resetPlaygroundModelConfig(): SavePlaygroundModelConfigResult {
  return applyPlaygroundModelConfig({ ...DEFAULT_PLAYGROUND_MODEL_CONFIG });
}

export function isCustomPlaygroundModelConfig(
  config: PlaygroundModelConfig = playgroundModelConfig.value,
): boolean {
  return (
    config.baseURL !== DEFAULT_PLAYGROUND_MODEL_CONFIG.baseURL ||
    config.model !== DEFAULT_PLAYGROUND_MODEL_CONFIG.model ||
    Boolean(config.apiKey)
  );
}
