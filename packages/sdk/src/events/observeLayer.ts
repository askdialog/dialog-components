import {
  createDialogLayerReader,
  type LayerAllows,
  NATIVE_DELIVERED,
} from "@askdialog/tracker/registry";
import { CONSENT_QUEUE_FILL } from "./definitions/consentQueueFill";
import { questionName } from "./legacyProductQuestion";

const hasEvent = (entry: unknown): entry is { event: string } =>
  typeof entry === "object" &&
  entry !== null &&
  "event" in entry &&
  typeof entry.event === "string";

export const observeLayer = (
  layer: unknown[],
  handle: (
    name: string,
    properties: Record<string, unknown>,
    allows: LayerAllows,
  ) => void,
): void => {
  const read = (index: number) => {
    try {
      const entry = layer[index];
      if (!hasEvent(entry)) return;
      const { event, ...properties } = entry;
      if (event === CONSENT_QUEUE_FILL) return;
      Reflect.deleteProperty(properties, NATIVE_DELIVERED);
      if (event.startsWith("dialog_")) {
        // Old receivers spread the symbol into track(), except for translated
        // questions which use the layer's existing catalogue marker.
        const marked =
          questionName(event) !== undefined
            ? { ...entry, catalogue_tracked: true }
            : { ...entry, [NATIVE_DELIVERED]: event };
        if (!Reflect.set(layer, index, marked)) return;
      }

      return { event, properties };
    } catch {
      return undefined;
    }
  };
  const watch = createDialogLayerReader();
  watch(layer, (index, allows) => {
    const entry = read(index);
    if (entry === undefined) return;
    try {
      handle(entry.event, entry.properties, allows);
    } catch {
      // A retry could duplicate a native send that preceded a callback failure.
      console.warn("Dialog: could not process a layer interaction.");
    }
  });
};
