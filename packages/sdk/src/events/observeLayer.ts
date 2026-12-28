import { NATIVE_DELIVERED } from "@askdialog/tracker/registry";
import { questionName } from "./nativeDialogEvent";

const hasEvent = (entry: unknown): entry is { event: string } =>
  typeof entry === "object" &&
  entry !== null &&
  "event" in entry &&
  typeof entry.event === "string";

export const observeLayer = (
  layer: unknown[],
  handle: (name: string, properties: Record<string, unknown>) => void,
): void => {
  const read = (index: number): void => {
    const entry = layer[index];
    try {
      if (!hasEvent(entry)) return;
      const { event, ...properties } = entry;
      if (event === "dialog_consent_queue_fill") return;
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
      handle(event, properties);
    } catch {
      // A malformed host entry must not interrupt subsequent pushes.
    }
  };
  let cursor = 0;
  const drain = (): void => {
    while (cursor < layer.length) {
      read(cursor++);
    }
  };
  const push = layer.push.bind(layer);
  layer.push = (...entries) => {
    cursor = Math.min(cursor, layer.length);
    const length = push(...entries);
    drain();

    return length;
  };
  drain();
};
