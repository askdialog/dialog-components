import { track } from "@askdialog/tracker";
import { afterEach, expect, it, vi } from "vitest";
import { Dialog } from "../Dialog";

vi.mock("@askdialog/tracker");

afterEach(() => {
  vi.clearAllMocks();
  vi.unstubAllGlobals();
});

it("keeps dialog_* events on the widget path when tracking storefront events", () => {
  const dialogLayer: unknown[] = [];
  vi.stubGlobal("window", { dialogLayer });
  const dialog = Object.create(Dialog.prototype) as Dialog;

  dialog.track("dialog_product_question_view", { position: 1 });
  dialog.track("add_to_cart", { currency: "EUR" });

  expect(dialogLayer).toEqual([
    { event: "dialog_product_question_view", position: 1 },
  ]);
  expect(track).toHaveBeenCalledExactlyOnceWith(
    "add_to_cart",
    { currency: "EUR" },
    "sdk",
  );
});
