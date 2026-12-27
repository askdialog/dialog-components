// @vitest-environment jsdom
import { afterEach, expect, it, vi } from "vitest";

import type { StorefrontEvent } from "../core/envelope.js";

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  vi.resetModules();
});

it.each([
  { first: undefined, second: false, views: [] },
  { first: true, second: false, views: ["sdk", "sdk"] },
  { first: undefined, second: true, views: ["gtm", "gtm"] },
  {
    first: undefined,
    second: true,
    source: "sdk" as const,
    views: ["sdk", "sdk"],
  },
  { first: undefined, second: true, sent: true, views: ["sdk", "sdk"] },
])(
  "resolves pageViews=$second after pageViews=$first, source=$source, sent=$sent",
  async ({ first, second, source, sent, views }) => {
    const page = Object.assign(new EventTarget(), {
      location: new URL("https://example.invalid/"),
      history: {},
      screen,
    });
    vi.stubGlobal("window", page);
    const identity = await import("./identity.js");
    vi.spyOn(identity, "readDialogIdentity").mockResolvedValue({
      dialog_visitor_id: "visitor",
    });
    const events: StorefrontEvent[] = [];
    const sender = await import("../core/sender.js");
    vi.spyOn(sender, "sendStorefrontEvent").mockImplementation(
      async (_url, event) => {
        events.push(event);
      },
    );
    const firstBundle = await import("../index.js");
    vi.resetModules();
    const secondBundle = await import("../index.js");
    firstBundle.init({ apiKey: "test", pageViews: first, source });
    if (sent === true) firstBundle.consent(true);
    const initial = await firstBundle.identifiers();
    const { reservePage } = await import("../registry.js");
    if (second) {
      reservePage({ apiKey: "test", pageViewSource: "gtm" });
    }
    secondBundle.init({ apiKey: "test", pageViews: second });
    secondBundle.consent(true);
    page.location.pathname = "/next";
    page.dispatchEvent(new Event("popstate"));
    firstBundle.track("add_to_cart");
    const current = await firstBundle.identifiers();

    expect(
      events
        .filter((event) => event.type.endsWith(".page_view"))
        .map((event) => event.source),
    ).toEqual(views);
    expect(current.page_view_id).not.toBe(initial.page_view_id);
    expect(events.at(-1)).toMatchObject({
      type: "com.dialog.storefront.add_to_cart",
      data: { context: { page_view_id: current.page_view_id } },
    });
  },
);
