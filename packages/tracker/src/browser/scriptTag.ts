import { watchCommands } from "./dialogLayer.js";
import {
  consent,
  type ConsentOptions,
  init,
  type InitOptions,
  type StorefrontSource,
  track,
  type TrackedEventName,
} from "../index.js";
import { getTrackerInstance, getTrackerLayers } from "./instance.js";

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
  watchCommands(getTrackerLayers(), layer, handleCommand);
};

if (typeof window !== "undefined") {
  watchDialogDataLayer();
}
