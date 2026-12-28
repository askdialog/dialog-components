// @vitest-environment jsdom
import { onVisitorChange } from "@askdialog/tracker";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { Dialog } from "../Dialog";
import { bridgeKey } from "../events/bridgeState";
import { DIALOG_CUSTOM_EVENT, DialogEvents } from "../types/events";

const options = { apiKey: "shop", locale: "fr-FR", currency: "EUR" };
const events: string[] = [];
const capture = (event: Event) =>
  events.push((event as CustomEvent).detail.type);
const ready = () =>
  window.dialog?.instance?.eventsHandler.notifyConsumerReady();

beforeEach(() => {
  vi.useFakeTimers();
  vi.stubGlobal("__dialogTracker", {
    supportsPageRegistry: true,
    api: { init: vi.fn(), track: vi.fn() },
  });
  window.addEventListener(DIALOG_CUSTOM_EVENT, capture);
});

afterEach(() => {
  window.removeEventListener(DIALOG_CUSTOM_EVENT, capture);
  window.removeEventListener("dialog:sdk-events-ready", ready);
  events.length = 0;
  document.body.replaceChildren();
  delete window.dialog;
  Reflect.deleteProperty(window, bridgeKey);
  Reflect.deleteProperty(window, Symbol.for("@askdialog/page/v1"));
  localStorage.clear();
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

it.each(["sdk announcement", "direct widget notification"])(
  "connects a missing handler through %s without replacing its client",
  (path) => {
    const instance = { apiKey: options.apiKey };
    vi.stubGlobal("dialog", { instance });
    if (path === "sdk announcement") {
      window.addEventListener("dialog:sdk-events-ready", ready);
    }
    const client = new Dialog(options);
    client.trackOpenedSearch({
      surface: "autocomplete",
      search_type: "lexical",
    });
    if (path === "direct widget notification") {
      expect(events).toEqual([]);
      ready();
      ready();
    }
    expect(window.dialog?.instance).toBe(instance);
    expect(events).toEqual([DialogEvents.TRACK_OPENED_SEARCH]);
  },
);

it("reconnects a previous bundle's queue only for a matching key", () => {
  const owner = new Dialog(options);
  owner.trackOpenedSearch({ surface: "search_page", search_type: "lexical" });
  window.addEventListener("dialog:sdk-events-ready", ready);
  new Dialog({ ...options, apiKey: "other" });
  expect(events).toEqual([]);
  const client = new Dialog(options);
  client.registerSubmitCheckoutEvent({ orderValue: 9 });
  expect(events).toEqual([
    DialogEvents.TRACK_OPENED_SEARCH,
    DialogEvents.TRACK_SUBMIT_CHECKOUT,
  ]);
});

it("keeps a legacy UI emitter without delegating analytics to an ungated handler", () => {
  const emitted: string[] = [];
  const eventsHandler = {
    emitExternalEvent: (type: string) => emitted.push(type),
  };
  vi.stubGlobal("dialog", {
    instance: { apiKey: options.apiKey, eventsHandler },
  });
  const client = new Dialog(options);
  client.trackOpenedSearch({ surface: "search_page", search_type: "lexical" });
  client.closeAssistant();
  expect(emitted).toEqual([DialogEvents.CLOSE_ASSISTANT]);
});

const consentSource = () => {
  let decide: (granted: boolean) => void = () => {};
  vi.stubGlobal("__dialogTracker", {
    supportsPageRegistry: true,
    api: { init: vi.fn(), track: vi.fn() },
    subscribeConsent(listener: typeof decide) {
      decide = listener;

      return () => {};
    },
  });

  return (value: boolean) => decide(value);
};

const opened = { surface: "autocomplete", search_type: "lexical" } as const;

it("keeps the first 50 early callbacks across clients and waits for both readiness and consent", () => {
  const grant = consentSource();
  const first = new Dialog(options);
  const second = new Dialog(options);
  for (let i = 0; i < 50; i++) first.trackOpenedSearch(opened);
  second.registerSubmitCheckoutEvent({ orderValue: 1 });
  ready();
  expect(events).toEqual([]);
  grant(true);
  expect(events).toEqual(Array(50).fill(DialogEvents.TRACK_OPENED_SEARCH));
  first.eventsHandler.notifyConsumerGone();
  for (let i = 0; i < 51; i++) first.trackOpenedSearch(opened);
  ready();
  expect(events).toHaveLength(101);
});

it("discards refused callbacks and leaves assistant commands usable", () => {
  const decide = consentSource();
  const client = new Dialog(options);
  client.trackOpenedSearch(opened);
  decide(false);
  client.registerSubmitCheckoutEvent({ orderValue: 1 });
  client.closeAssistant();
  decide(true);
  client.trackOpenedSearch(opened);
  ready();
  expect(events).toEqual([
    DialogEvents.CLOSE_ASSISTANT,
    DialogEvents.TRACK_OPENED_SEARCH,
  ]);
});

it("stops a replay on withdrawal and keeps only new actions after a synchronous regrant", () => {
  const decide = consentSource();
  const client = new Dialog(options);
  client.trackOpenedSearch(opened);
  client.trackOpenedSearch(opened);
  decide(true);
  window.addEventListener(
    DIALOG_CUSTOM_EVENT,
    () => {
      decide(false);
      client.trackOpenedSearch(opened);
      decide(true);
      client.registerSubmitCheckoutEvent({ orderValue: 1 });
    },
    { once: true },
  );
  ready();
  ready();
  expect(events).toEqual([
    DialogEvents.TRACK_OPENED_SEARCH,
    DialogEvents.TRACK_SUBMIT_CHECKOUT,
  ]);
});

it("ignores callbacks emitted synchronously by a visitor listener during withdrawal", () => {
  vi.stubGlobal("__dialogTracker", undefined);
  vi.stubGlobal("dialogDataLayer", []);
  const client = new Dialog(options);
  vi.stubGlobal("DialogTracking", {});
  const stop = onVisitorChange(() => client.trackOpenedSearch(opened));
  client.consent(true);
  ready();
  client.trackOpenedSearch(opened);
  client.consent(false);
  stop();
  expect(events).toEqual([DialogEvents.TRACK_OPENED_SEARCH]);
});
