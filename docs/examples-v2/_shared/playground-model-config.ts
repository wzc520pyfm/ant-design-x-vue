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

export const PLAYGROUND_MODEL_STORAGE_KEY =
  'ant-design-x-vue:playground-model-config';

export const DEFAULT_PLAYGROUND_MODEL_CONFIG: PlaygroundModelConfig = {
  baseURL: PLAYGROUND_GLM_URL,
  model: PLAYGROUND_GLM_MODEL,
  apiKey: '',
};

function sanitizeConfig(
  raw: Partial<PlaygroundModelConfig> | null | undefined,
): PlaygroundModelConfig {
  const baseURL =
    typeof raw?.baseURL === 'string' && raw.baseURL.trim()
      ? raw.baseURL.trim()
      : DEFAULT_PLAYGROUND_MODEL_CONFIG.baseURL;
  const model =
    typeof raw?.model === 'string' && raw.model.trim()
      ? raw.model.trim()
      : DEFAULT_PLAYGROUND_MODEL_CONFIG.model;
  const apiKey = typeof raw?.apiKey === 'string' ? raw.apiKey.trim() : '';
  return { baseURL, model, apiKey };
}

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

export function savePlaygroundModelConfig(
  config: PlaygroundModelConfig,
  storage: Pick<Storage, 'setItem' | 'removeItem'> | null =
    typeof localStorage !== 'undefined' ? localStorage : null,
): PlaygroundModelConfig {
  const next = sanitizeConfig(config);
  if (!storage) {
    return next;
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
  } catch {
    // Quota / private mode — keep in-memory config only.
  }
  return next;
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
): PlaygroundModelConfig {
  const next = savePlaygroundModelConfig(config);
  playgroundModelConfig.value = next;
  playgroundModelConfigVersion.value += 1;
  return next;
}

export function resetPlaygroundModelConfig(): PlaygroundModelConfig {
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
