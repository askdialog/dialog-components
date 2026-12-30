import type { Dialog } from "../Dialog";

export const ASSISTANT_ROOT_ID = "dialog-shopify-ai";

// A standalone 0.5 tracker has no page registry. Keep the retry on the
// assistant owner so another SDK copy can resume it without claiming tracking.
const retryKey = Symbol.for("@askdialog/assistant/retry");
type Owner = Dialog & { [retryKey]?: { root: HTMLElement; run: () => void } };

const owner = (): Owner | undefined =>
  typeof window === "undefined" ? undefined : window.dialog?.instance;

const retryOf = (client: Owner | undefined) => client?.[retryKey];

const retryConfigKey = Symbol.for("@askdialog/widget/retry-config");
type WidgetRoot = HTMLElement & { [retryConfigKey]?: () => void };

const mountedRoot = (): WidgetRoot | null =>
  typeof document === "undefined"
    ? null
    : document.getElementById(ASSISTANT_ROOT_ID);

// Keep product and locale writes on the detached root until an explicit retry.
export const getAssistantRoot = (): HTMLElement | null =>
  mountedRoot() ?? retryOf(owner())?.root ?? null;

export const isAssistantReady = (): boolean => {
  const host: Window & { dialogAssistant?: { isReady?: boolean } } = window;

  return host.dialogAssistant?.isReady === true;
};

export const rememberRetry = (root: HTMLElement, run: () => void): void => {
  const client = owner();
  if (client !== undefined) client[retryKey] = { root, run };
};

export const retryAssistantScript = (): void => {
  const client = owner();
  const retry = retryOf(client);
  if (client === undefined || retry === undefined) return;
  client[retryKey] = undefined;
  if (mountedRoot() !== null || isAssistantReady()) return;
  document.body.appendChild(retry.root);
  retry.run();
};

export const retryAssistant = (): void => {
  const root = mountedRoot();
  if (root === null) return retryAssistantScript();
  root[retryConfigKey]?.();
};
