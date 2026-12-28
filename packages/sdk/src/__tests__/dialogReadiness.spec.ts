// @vitest-environment jsdom
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { Dialog } from "../Dialog";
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
