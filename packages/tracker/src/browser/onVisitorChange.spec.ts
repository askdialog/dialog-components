import { afterEach, expect, it, vi } from "vitest";

afterEach(() => {
  vi.unstubAllGlobals();
  vi.resetModules();
});

it("isolates observers across bundles and stops notifying after unsubscribe", async () => {
  vi.stubGlobal("window", { location: new URL("https://store.example/") });
  let id = "first";
  vi.stubGlobal("document", {
    get cookie() {
      return `_dialog_visitor_id=${id}`;
    },
  });
  const script = await import("../index.js");
  script.init({ apiKey: "test", pageViews: false });
  script.consent(true);
  vi.resetModules();
  const sdk = await import("../index.js");
  const changed = vi.fn();
  const stopThrowing = sdk.onVisitorChange(() => {
    throw new Error("broken consumer");
  });
  const unsubscribe = sdk.onVisitorChange(changed);
  await script.identifiers();
  script.consent(true);
  await sdk.identifiers();
  expect(changed).not.toHaveBeenCalled();
  id = "second";
  expect((await script.identifiers()).dialog_visitor_id).toBe("second");
  expect(changed).toHaveBeenCalledOnce();
  script.consent(false);
  expect(changed).toHaveBeenCalledTimes(2);
  unsubscribe();
  stopThrowing();
  script.consent(true);
  await script.identifiers();
  script.consent(false);
  expect(changed).toHaveBeenCalledTimes(2);
});
