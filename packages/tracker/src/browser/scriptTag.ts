import {
  consent,
  init,
  type InitOptions,
  type StorefrontSource,
  track,
  type TrackedEventName,
  type TrackOptions,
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
      consent(command[1] as boolean);
      break;
    case "track":
    case "event":
      track(
        command[1] as TrackedEventName,
        command[2] as Record<string, unknown> | undefined,
        command[3] as StorefrontSource | TrackOptions | undefined,
      );
  }
};

const watchDialogLayer = (): void => {
  const instance = getTrackerInstance();
  if (instance.watchingLayer === true) {
    return;
  }
  instance.watchingLayer = true;
  const page: Window & { dialogLayer?: unknown[] } = window;
  const layer = (page.dialogLayer ??= []);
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
  watchDialogLayer();
}
