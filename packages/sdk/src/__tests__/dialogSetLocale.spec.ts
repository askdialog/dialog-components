import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { Dialog } from "../Dialog";
import { EventsHandler } from "../EventsHandler";
import { AssistantEvent, AssistantEvents } from "../types/assistantEvent";

// Built from the prototype: the constructor touches window and localStorage.
const buildDialog = (): Dialog => {
  const dialog = Object.create(Dialog.prototype) as Dialog;
  Object.assign(dialog, {
    _apiKey: "api-key-1",
    _userId: "user-1",
    _locale: "fr",
    _countryCode: "FR",
    _eventsHandler: new EventsHandler("fr"),
  });

  return dialog;
};

const FRENCH_DATASET = {
  apiKey: "api-key-1",
  userId: "user-1",
  shopIsoCode: "fr",
  countryCode: "FR",
  language: "French (France)",
  locale: "fr",
};

const stubMountNode = (mounted = true) => {
  const div = { dataset: { ...FRENCH_DATASET } };
  vi.stubGlobal("document", {
    getElementById: (id: string) =>
      mounted && id === "dialog-shopify-ai" ? div : null,
  });

  return div;
};

beforeEach(() => {
  vi.spyOn(console, "error").mockImplementation(() => undefined);
  vi.spyOn(console, "warn").mockImplementation(() => undefined);
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("Dialog.setLocale", () => {
  it("rewrites the four locale attributes and leaves the others", () => {
    const div = stubMountNode();
    const dialog = buildDialog();

    dialog.setLocale("de", "DE");

    expect(dialog.locale).toBe("de");
    expect(div.dataset).toEqual({
      apiKey: "api-key-1",
      userId: "user-1",
      shopIsoCode: "de",
      countryCode: "DE",
      language: "German (Germany)",
      locale: "de",
    });
  });

  it.each([
    ["de", "DE", "German"],
    ["de-AT", "AT", "Austrian German"],
  ])(
    "resolves the country of %s again when none is given",
    (locale, countryCode, language) => {
      const div = stubMountNode();
      const dialog = buildDialog();

      dialog.setLocale(locale);

      expect(div.dataset).toMatchObject({ countryCode, language });
      expect(dialog.getLocalizationInformations()?.countryCode).toBe(
        countryCode,
      );
    },
  );

  it("keeps the client and the mount node in the current language on an invalid locale", () => {
    const div = stubMountNode();
    const dialog = buildDialog();

    dialog.setLocale("de_DE", "DE");

    expect(dialog.locale).toBe("fr");
    expect(dialog.getLocalizationInformations()?.countryCode).toBe("FR");
    expect(div.dataset).toEqual(FRENCH_DATASET);
    expect(console.error).toHaveBeenCalled();
  });

  it("updates the client when the mount node is missing", () => {
    stubMountNode(false);
    const dialog = buildDialog();

    dialog.setLocale("de", "DE");

    expect(dialog.locale).toBe("de");
    expect(console.warn).toHaveBeenCalled();
  });

  it("reports the new locale to a listener attached before the change", () => {
    stubMountNode();
    vi.stubGlobal(
      "window",
      Object.assign(new EventTarget(), {
        location: { href: "https://shop.example/de" },
      }),
    );
    const dialog = buildDialog();
    const listener = vi.fn<(event: AssistantEvent) => void>();
    dialog.onAssistantEvent(listener);

    dialog.setLocale("de", "DE");
    dialog.dispatchAssistantEvent({
      type: AssistantEvents.USER_OPENED_ASSISTANT,
      payload: {},
    });

    expect(listener.mock.calls[0]?.[0].payload).toMatchObject({ locale: "de" });
  });
});
