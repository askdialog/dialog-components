// @vitest-environment node
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  attributeStorefrontEvent,
  createStorefrontEvent,
  getOrCreateDialogVisitor,
  sendStorefrontEvent,
} from "../index.js";
import { memoryCookieJar } from "./memoryCookieJar.js";

const COLLECTOR_URL = "https://collector.invalid/storefront-events/collect";

// The Shopify pixel's sandbox: a worker with no window and no document.
describe("the core without a page", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("sends the pixel's own organization slug at once without an API key", async () => {
    const fetch = vi.fn().mockResolvedValue({ status: 204 });
    vi.stubGlobal("fetch", fetch);
    const visitor = await getOrCreateDialogVisitor(memoryCookieJar(), {
      hostname: "boutique.fr",
      protocol: "https:",
    });
    const event = attributeStorefrontEvent(
      createStorefrontEvent({
        name: "page_view",
        properties: {},
        page: { page_location: "https://boutique.fr/" },
        context: { shop_domain: "boutique.fr" },
      }),
      "pixel",
      {
        dialog_visitor_id: visitor?.dialog_visitor_id ?? "",
        organization_slug: "boutique",
      },
    );

    await sendStorefrontEvent(COLLECTOR_URL, event);

    expect(typeof window).toBe("undefined");
    expect(typeof document).toBe("undefined");
    expect(visitor?.dialog_session_id).toEqual(expect.any(String));
    expect(fetch).toHaveBeenCalledOnce();
    expect(fetch.mock.calls[0]?.[1].headers).toEqual({
      "Content-Type": "application/json",
    });
    expect(JSON.parse(fetch.mock.calls[0]?.[1].body)).toEqual([event]);
  });
});
