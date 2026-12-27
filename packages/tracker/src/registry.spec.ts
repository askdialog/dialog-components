import { afterEach, expect, it, vi } from "vitest";
import { reservePage } from "./registry.js";

const key = { apiKey: "test" };

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

it("shares one reservation across bundles in the same window only", async () => {
  vi.resetModules();
  const second = await import("./registry.js");
  const frame = {};
  vi.stubGlobal("window", frame);
  const reservation = reservePage(key);
  expect(reservation).toEqual(key);
  expect(second.reservePage(key)).toBe(reservation);

  vi.stubGlobal("window", {});
  expect(second.reservePage(key)).not.toBe(reservation);
  vi.stubGlobal("window", frame);
  expect(reservePage(key)).toBe(reservation);
});

it("never keeps a server-side reservation", () => {
  expect(reservePage(key)).toBeUndefined();
});
