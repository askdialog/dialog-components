import {
  consent,
  type ConsentOptions,
  init,
  type InitOptions,
  type StorefrontSource,
  track,
  type TrackedEventName,
} from "../index.js";
import { getTrackerInstance } from "./instance.js";

const isCommand = (entry: unknown): entry is ArrayLike<unknown> => {
  if (typeof entry !== "object" || entry === null || "event" in entry) {
    return false;
  }

  return (
    Array.isArray(entry) ||
    Object.prototype.toString.call(entry) === "[object Arguments]"
  );
};

const handleCommand = (command: unknown): void => {
  if (!isCommand(command)) {
    return;
  }
  switch (command[0]) {
    case "init":
      init(command[1] as InitOptions);
      break;
    case "consent":
      consent(command[1] as boolean, command[2] as ConsentOptions | undefined);
      break;
    case "event":
      track(
        command[1] as TrackedEventName,
        command[2] as Record<string, unknown> | undefined,
        command[3] as StorefrontSource | undefined,
      );
  }
};

const watchDialogDataLayer = (): void => {
  const instance = getTrackerInstance();
  if (
    instance.watchingLayer === true ||
    instance.api === undefined ||
    !Object.isExtensible(instance)
  ) {
    return;
  }
  instance.watchingLayer = true;
  const page: Window & { dialogDataLayer?: unknown[] } = window;
  const layer = (page.dialogDataLayer ??= []);
  const push = layer.push.bind(layer);
  let cursor = 0;
  let reading = false;

  const read = (): void => {
    if (reading) {
      return;
    }
    reading = true;
    try {
      while (cursor < layer.length) {
        const entry = layer[cursor];
        cursor += 1;
        handleCommand(entry);
      }
    } finally {
      reading = false;
    }
  };

  // Keep the shared array and its existing push handler for the widget.
  layer.push = (...entries: unknown[]): number => {
    cursor = Math.min(cursor, layer.length);
    const length = push(...entries);
    read();

    return length;
  };
  read();
};

if (typeof window !== "undefined") {
  watchDialogDataLayer();
}
