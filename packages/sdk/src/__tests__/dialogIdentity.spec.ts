// @vitest-environment jsdom
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { Dialog } from "../Dialog";
import { AssistantEvents } from "../types/assistantEvent";

const options = {
  apiKey: "fixture",
  locale: "fr-FR",
  currency: "EUR",
  pageViews: false,
};

beforeEach(() => {
  vi.useFakeTimers();
  const storage = new Map<string, string>();
  vi.stubGlobal("localStorage", {
    getItem: (key: string) => storage.get(key) ?? null,
    setItem: (key: string, value: string) => storage.set(key, value),
  });
});

afterEach(() => {
  vi.useRealTimers();
  document.body.replaceChildren();
  delete window.dialog;
  vi.unstubAllGlobals();
});

it("reuses the anonymous assistant identity even after a signed-in visit", () => {
  localStorage.setItem("ANONYMOUS_CUSTOMER_ID", "returning");
  localStorage.setItem("CUSTOMER_ID", "signed-in");

  const client = new Dialog(options);

  expect(client.userId).toBe("returning");
  expect(document.getElementById("dialog-shopify-ai")?.dataset.userId).toBe(
    "returning",
  );
});

it("keeps the anonymous identity when the merchant supplies a customer", () => {
  localStorage.setItem("ANONYMOUS_CUSTOMER_ID", "returning");

  const client = new Dialog({ ...options, userId: "signed-in" });

  expect(client.userId).toBe("signed-in");
  expect(localStorage.getItem("CUSTOMER_ID")).toBe("signed-in");
  expect(localStorage.getItem("ANONYMOUS_CUSTOMER_ID")).toBe("returning");
});

it("persists a new anonymous assistant identity without analytics consent", () => {
  const client = new Dialog(options);

  expect(client.userId).toBeTruthy();
  expect(localStorage.getItem("ANONYMOUS_CUSTOMER_ID")).toBe(client.userId);
  expect(localStorage.getItem("CUSTOMER_ID")).toBeNull();
});

it.each([
  { first: "customer", later: undefined, expected: "customer" },
  { first: undefined, later: "customer", expected: undefined },
])(
  "reports the first customer's identity with the listener's own locale when first is $first",
  ({ first, later, expected }) => {
    const owner = new Dialog({ ...options, userId: first });
    const client = new Dialog({ ...options, userId: later });
    const payloads: unknown[] = [];
    const unsubscribe = client.eventsHandler.onAssistantEvent(({ payload }) =>
      payloads.push(payload),
    );
    client.setLocale("de");
    owner.dispatchAssistantEvent({
      type: AssistantEvents.USER_OPENED_ASSISTANT,
      payload: {},
    });
    unsubscribe();
    expect(payloads).toEqual([
      expect.objectContaining({ locale: "de", userId: expected }),
    ]);
    expect(document.getElementById("dialog-shopify-ai")?.dataset.locale).toBe(
      "de",
    );
  },
);

it("does not promote a mounted assistant's unknown identity to a customer", () => {
  document.body.innerHTML =
    '<div id="dialog-shopify-ai" data-user-id="unknown"></div>';
  const client = new Dialog({ ...options, userId: "different" });
  const customers: (string | undefined)[] = [];
  const unsubscribe = client.eventsHandler.onAssistantEvent(({ payload }) =>
    customers.push(payload.userId),
  );
  client.dispatchAssistantEvent({
    type: AssistantEvents.USER_OPENED_ASSISTANT,
    payload: {},
  });
  unsubscribe();
  expect(customers).toEqual([undefined]);
  expect(client.userId).toBe("unknown");
});
