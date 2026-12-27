// @vitest-environment jsdom
import { afterEach, expect, it, vi } from "vitest";

import type { StorefrontEvent } from "../core/envelope.js";

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  vi.resetModules();
});

it.each([
  { first: undefined, views: 0 },
  { first: true, views: 2 },
])(
  "applies an explicit page view opt-out after pageViews=$first",
  async ({ first, views }) => {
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
    firstBundle.init({ apiKey: "test", pageViews: first });
    const initial = await firstBundle.identifiers();
    secondBundle.init({ apiKey: "test", pageViews: false });
    secondBundle.consent(true);
    page.location.pathname = "/next";
    page.dispatchEvent(new Event("popstate"));
    firstBundle.track("add_to_cart");
    const current = await firstBundle.identifiers();

    expect(
      events.filter((event) => event.type.endsWith(".page_view")),
    ).toHaveLength(views);
    expect(current.page_view_id).not.toBe(initial.page_view_id);
    expect(events.at(-1)).toMatchObject({
      type: "com.dialog.storefront.add_to_cart",
      data: { context: { page_view_id: current.page_view_id } },
    });
  },
);
