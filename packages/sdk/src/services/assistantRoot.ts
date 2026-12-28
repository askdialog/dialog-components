export const ASSISTANT_ROOT_ID = "dialog-shopify-ai";

export const getAssistantRoot = (): HTMLElement | null =>
  typeof document === "undefined"
    ? null
    : document.getElementById(ASSISTANT_ROOT_ID);
