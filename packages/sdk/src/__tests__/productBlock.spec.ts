// @vitest-environment jsdom
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { createDialog } from "../createDialog";

const settings = { apiKey: "shop" };
const labels = {
  title: "title",
  description: "",
  inputPlaceholder: "ask",
  diagnostic: "",
  reopenConversation: "",
  askSomethingElse: "",
  dictate: "",
  send: "send",
};

const install = (legacy = false) => {
  vi.stubGlobal("__dialogProductBlock", {
    mountProductBlock(
      id: string,
      slot: HTMLElement,
      options: { scope: string },
    ) {
      const host = document.createElement("div");
      slot.append(host);
      if (!legacy && options.scope === "component")
        host.attachShadow({ mode: "open" });
      host.id = id;

      return { unmount: () => host.remove() };
    },
  });
  document.scripts[0].dispatchEvent(new Event("load"));
};

beforeEach(() => {
  vi.spyOn(console, "warn").mockImplementation(() => undefined);
  vi.stubGlobal("__dialogTracker", {
    supportsPageRegistry: true,
    api: { init: vi.fn(), consent: vi.fn(), track: vi.fn() },
  });
});

afterEach(() => {
  Reflect.deleteProperty(window, Symbol.for("@askdialog/page/v1"));
  document.head.querySelectorAll("script").forEach((script) => script.remove());
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

it("shares loading across targets and cancels only the replaced mount", async () => {
  const client = createDialog(settings);
  const a = document.createElement("div");
  const b = document.createElement("div");
  expect(document.scripts).toHaveLength(0);
  const stale = client.mountProductBlock(a, { productId: "first", labels });
  const other = createDialog(settings).mountProductBlock(b, {
    productId: "other",
    labels,
  });
  const current = client.mountProductBlock(a, { productId: "current", labels });
  expect(await stale.ready).toBe(false);
  expect(document.scripts).toHaveLength(1);
  install();
  expect(await other.ready).toBe(true);
  expect(await current.ready).toBe(true);
  stale.dispose();
  expect(a.querySelector("[id]")?.id).toBe("current");
  const refused = createDialog({ apiKey: "wrong" }).mountProductBlock(a, {
    productId: "wrong",
    labels,
  });
  expect(await refused.ready).toBe(false);
  expect(a.querySelector("[id]")?.id).toBe("current");
  current.dispose();
  expect(a.childElementCount).toBe(0);
  expect(b.querySelector("[id]")?.id).toBe("other");
});

it("retries after a blocked script and isolates an outdated renderer until a fresh request", async () => {
  const client = createDialog(settings);
  const target = document.createElement("div");
  const mount = () =>
    client.mountProductBlock(target, { productId: "product", labels });
  const blocked = mount();
  document.scripts[0].dispatchEvent(new Event("error"));
  expect(await blocked.ready).toBe(false);
  const legacy = mount();
  const url = document.scripts[0].src;
  install(true);
  expect(await legacy.ready).toBe(false);
  expect(target.childElementCount).toBe(0);
  const fresh = mount();
  expect(document.scripts[0].src).not.toBe(url);
  install();
  expect(await fresh.ready).toBe(true);
  expect(target.querySelector("[id]")?.id).toBe("product");
});
