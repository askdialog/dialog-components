// @vitest-environment jsdom
import {
  createSearchController,
  type SearchProductHit,
} from "@askdialog/dialog-sdk";
import { expect, it } from "vitest";
import { createApp, h, nextTick, ref, shallowRef } from "vue";
import DialogSearchProductCard from "../DialogSearchProductCard.vue";

it("observes the mounted card once per response, even for the same product", async () => {
  const hit = shallowRef<SearchProductHit>({
    objectID: "v101",
    id: 101,
    tags: [],
    options: {},
    option_names: [],
    inventory_available: true,
    _display: { title: "Boot", url: "/boot", price: "12 €", lines: [] },
  });
  const controller = createSearchController({
    language: "fr",
    country: "FR",
    config: {},
    transport: async () => ({ results: [] }),
    analytics: {
      surface: "search_page",
      trackViewSearchResults() {},
      trackSelectSearchResult() {},
    },
  });
  const observed: Element[] = [];
  controller.observeHit = (element) => observed.push(element);
  const layout = ref("list");
  const app = createApp(() =>
    h(DialogSearchProductCard, {
      controller,
      hit: hit.value,
      index: 0,
      class: layout.value,
    }),
  );
  const root = document.createElement("div");
  app.mount(root);
  await nextTick();
  const card = root.querySelector("li");
  expect(observed).toEqual([card]);

  layout.value = "grid";
  await nextTick();
  expect(observed).toEqual([card]);

  hit.value = { ...hit.value };
  await nextTick();
  app.unmount();
  controller.dispose();
  expect(observed).toEqual([card, card]);
});
