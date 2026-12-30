import { isCommand } from "./layerEntries.js";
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

/** Read queued and future tracker commands once, even across bundled copies. */
export const watchTrackerCommands = (): boolean => {
  if (typeof window === "undefined") return false;
  const instance = getTrackerInstance();
  if (instance.watchingLayer === true) return true;
  if (instance.api === undefined || !Object.isExtensible(instance))
    return false;
  instance.watchingLayer = true;
  const page: Window & { dialogDataLayer?: unknown[] } = window;
  const layer = (page.dialogDataLayer ??= []);
  watchCommands(getTrackerLayers(), layer, handleCommand);

  return true;
};
