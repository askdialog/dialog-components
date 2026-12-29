// @vitest-environment jsdom
// @vitest-environment-options {"url":"https://localhost/"}
import { consent, identifiers, init, track } from "@askdialog/tracker";
import { afterEach, expect, it, vi } from "vitest";
import { startDialogEventBridge } from "../events/bridge";
import { PRODUCT_QUESTION_CLICK, PRODUCT_QUESTION_CLICKED } from "../events";

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

const pair = (id: number) => [
  {
    event: PRODUCT_QUESTION_CLICKED,
    product_question_id: id,
    catalogue_tracked: true,
  },
  { event: PRODUCT_QUESTION_CLICK, product_question_id: id },
];

it("counts paired questions once per destination and respects native slots already used", async () => {
  vi.useFakeTimers();
  const layer: unknown[] = [];
  const native: number[] = [];
  const posthog: number[] = [];
  vi.stubGlobal("dialogDataLayer", layer);
  vi.stubGlobal("fetch", async (_url: string, { body }: RequestInit) => {
    const events: {
      type: string;
      data: { properties: { product_question_id: number } };
    }[] = JSON.parse(String(body));
    for (const event of events) {
      if (event.type.endsWith(PRODUCT_QUESTION_CLICK))
        native.push(event.data.properties.product_question_id);
    }

    return { status: 202 };
  });
  init({ apiKey: "shop", pageViews: false });
  track("view_item");
  const pending = Array.from({ length: 60 }, (_, i) => i);
  layer.push(...pending.flatMap(pair));
  consent(true);
  layer.push(...pair(100));
  const owner = startDialogEventBridge("shop");
  owner?.attachPostHog((name, properties) => {
    if (name === PRODUCT_QUESTION_CLICKED)
      posthog.push(Number(properties.product_question_id));
  });
  layer.push(...pair(101));
  await identifiers();
  await vi.runAllTimersAsync();
  expect(native).toEqual([...pending.slice(0, 49), 100, 101]);
  expect(posthog).toEqual([...pending.slice(0, 50), 100, 101]);
});
