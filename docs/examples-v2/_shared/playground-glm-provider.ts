import {
  DeepSeekChatProvider,
  XRequest,
  type SSEFields,
  type XModelParams,
  type XModelResponse,
} from 'ant-design-x-vue';
import {
  PLAYGROUND_GLM_MODEL,
  PLAYGROUND_GLM_URL,
  playgroundAuthHeaders,
  playgroundModelCacheKey,
  playgroundModelConfig,
  playgroundModelConfigVersion,
} from './playground-model-config';

export { PLAYGROUND_GLM_MODEL, PLAYGROUND_GLM_URL };

export type PlaygroundGlmProvider = DeepSeekChatProvider;

/**
 * One DeepSeekChatProvider per conversation key + model config fingerprint
 * (React playground parity; docs demos can override URL / model / API key).
 */
export function createGlmProviderFactory(options?: {
  thinkingDisabled?: boolean;
}) {
  const caches = new Map<string, DeepSeekChatProvider>();
  const thinkingDisabled = options?.thinkingDisabled ?? false;
  let seenVersion = playgroundModelConfigVersion.value;

  const factory = (conversationKey: string) => {
    if (seenVersion !== playgroundModelConfigVersion.value) {
      caches.clear();
      seenVersion = playgroundModelConfigVersion.value;
    }
    const config = playgroundModelConfig.value;
    const key = playgroundModelCacheKey(
      conversationKey || 'default',
      config,
    );
    let provider = caches.get(key);
    if (!provider) {
      provider = new DeepSeekChatProvider({
        request: XRequest<XModelParams, Partial<Record<SSEFields, XModelResponse>>>(
          config.baseURL,
          {
            manual: true,
            params: {
              stream: true,
              model: config.model,
              // GLM demo only — OpenAI / DeepSeek reject unknown `thinking`.
              ...(thinkingDisabled && config.baseURL === PLAYGROUND_GLM_URL
                ? { thinking: { type: 'disabled' as const } }
                : {}),
            },
            headers: playgroundAuthHeaders(config.apiKey),
          },
        ),
      });
      caches.set(key, provider);
    }
    return provider;
  };

  factory.caches = caches;
  return factory as ((conversationKey: string) => DeepSeekChatProvider) & {
    caches: Map<string, DeepSeekChatProvider>;
  };
}

/**
 * Stable provider instance for Vue `useXChat` (setup runs once).
 * Delegates to the per-conversation cached provider from `getConversationKey()`.
 */
export function createLiveGlmProvider(
  getConversationKey: () => string,
  options?: { thinkingDisabled?: boolean },
): DeepSeekChatProvider {
  const factory = createGlmProviderFactory(options);
  const getMessagesFns = new Set<() => any>();

  const current = () => {
    const provider = factory(getConversationKey());
    getMessagesFns.forEach((fn) => provider.injectGetMessages(fn));
    return provider;
  };

  const seed = factory('__playground_glm_seed__');
  /** Provider that last called `run()` — keep aborting it after config swaps. */
  let activeProvider: DeepSeekChatProvider | null = null;

  const requestFacade = {
    get manual() {
      return current().request.manual;
    },
    get options() {
      return current().request.options;
    },
    get baseURL() {
      return (current().request as any).baseURL;
    },
    get isRequesting() {
      if (activeProvider?.request.isRequesting) {
        return true;
      }
      return current().request.isRequesting;
    },
    get asyncHandler() {
      return (current().request as any).asyncHandler;
    },
    abort(...args: any[]) {
      const target = activeProvider ?? current();
      return (target.request.abort as any)(...args);
    },
    run(...args: any[]) {
      activeProvider = current();
      return (activeProvider.request.run as any)(...args);
    },
  };

  return new Proxy(seed, {
    get(_target, prop) {
      if (prop === 'request') {
        return requestFacade;
      }
      if (prop === 'injectGetMessages') {
        return (fn: () => any) => {
          getMessagesFns.add(fn);
          current().injectGetMessages(fn);
        };
      }
      const provider = current();
      const value = (provider as any)[prop];
      return typeof value === 'function' ? value.bind(provider) : value;
    },
  }) as DeepSeekChatProvider;
}
