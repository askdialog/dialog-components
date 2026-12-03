import { describe, expect, it } from "vitest";
import {
  attributeStorefrontEvent,
  createStorefrontEvent,
} from "../envelope.js";

const UUID_V7 =
  /^[0-9a-f]{8}-[0-9a-f]{4}-7[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;

const page = {
  page_location: "https://boutique.fr/produits/bol",
  page_title: "Bol",
  viewport_width: 1280,
};

describe("createStorefrontEvent", () => {
  it("wraps the event in a CloudEvents envelope typed by its name", () => {
    const event = createStorefrontEvent({
      name: "add_to_cart",
      properties: { currency: "EUR", value: 12 },
      page,
      context: { shop_domain: "boutique.fr", page_view_id: "pv-1" },
    });

    expect(event).toEqual({
      specversion: "1.0",
      id: expect.stringMatching(UUID_V7),
      type: "com.dialog.storefront.add_to_cart",
      time: expect.any(String),
      data: {
        context: {
          shop_domain: "boutique.fr",
          page_view_id: "pv-1",
          page_location: page.page_location,
          page_title: page.page_title,
          page_referrer: undefined,
          viewport_width: page.viewport_width,
          viewport_height: undefined,
        },
        properties: { currency: "EUR", value: 12 },
      },
    });
  });

  it("moves the page fields of the properties to the context, over the page's own", () => {
    const event = createStorefrontEvent({
      name: "page_view",
      properties: { page_title: "Bol en grès" },
      page,
      context: { shop_domain: "boutique.fr" },
    });

    expect(event.data.context.page_title).toBe("Bol en grès");
    expect(event.data.properties).toEqual({});
  });

  it("keeps the id and the time the platform gave", () => {
    const event = createStorefrontEvent({
      name: "dialog_product_question_viewed",
      properties: {},
      page,
      context: { shop_domain: "boutique.fr" },
      id: "sh-0f1e2d3c",
      time: "2026-10-08T10:00:00.000Z",
    });

    expect(event).toMatchObject({
      id: "sh-0f1e2d3c",
      type: "com.dialog.storefront.dialog_product_question_viewed",
      time: "2026-10-08T10:00:00.000Z",
    });
  });
});

describe("attributeStorefrontEvent", () => {
  it("adds the source and the attribution to the context", () => {
    const event = createStorefrontEvent({
      name: "page_view",
      properties: {},
      page,
      context: { shop_domain: "boutique.fr" },
    });

    const attributed = attributeStorefrontEvent(event, "gtm", {
      dialog_visitor_id: "visitor-1",
      dialog_session_id: "session-1",
      organization_slug: "boutique",
    });

    expect(attributed.source).toBe("gtm");
    expect(attributed.data.context).toEqual({
      ...event.data.context,
      dialog_visitor_id: "visitor-1",
      dialog_session_id: "session-1",
      organization_slug: "boutique",
    });
  });
});
