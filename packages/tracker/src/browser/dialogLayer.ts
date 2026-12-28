import { currentLayer, isConsentCommand } from "./layerEntries.js";
import { MAX_PENDING_EVENTS } from "./registry.js";

export type LayerAllows = (destination: "native" | "posthog") => boolean;

interface Reader {
  cursor: number;
  read: (index: number) => void;
}

interface LayerState {
  commands?: Reader;
  actions?: Reader & { waitingForScript: (index: number) => boolean };
  commandPosition?: number;
  firstAllowed: number;
  grantedAt?: number;
  nativeSlots: number;
  drain?: () => void;
}

// Shared by separately bundled copies through the page tracker. Keep indices,
// never a second copy of the merchant's interactions or consent commands.
export interface Layers {
  refused: boolean;
  states: WeakMap<unknown[], LayerState>;
}

export const createLayers = (): Layers => ({
  refused: false,
  states: new WeakMap<unknown[], LayerState>(),
});
export const layers = createLayers();

const stateFor = (owner: Layers, layer: unknown[]): LayerState => {
  const existing = owner.states.get(layer);
  if (existing !== undefined) return existing;
  const state = {
    firstAllowed: owner.refused ? Infinity : 0,
    nativeSlots: MAX_PENDING_EVENTS,
  };
  owner.states.set(layer, state);

  return state;
};

export const recordLayerDecision = (
  granted: boolean,
  nativeSlots: number,
  owner = layers,
): void => {
  const wasRefused = owner.refused;
  owner.refused = !granted;
  const layer = currentLayer();
  if (!Array.isArray(layer)) return;
  const state = stateFor(owner, layer);
  if (!granted) {
    state.firstAllowed = Infinity;

    return;
  }
  const position = state.commandPosition ?? layer.length;
  if (wasRefused) state.firstAllowed = position;
  state.grantedAt = position;
  state.nativeSlots = nativeSlots;
};

const nextIndex = ({ commands, actions }: LayerState): number =>
  Math.min(commands?.cursor ?? Infinity, actions?.cursor ?? Infinity);

const readAt = (reader: Reader | undefined, index: number): void => {
  if (reader?.cursor === index) reader.read(reader.cursor++);
};

// A single push can contain several consent changes interleaved with actions.
// Each consumer catches up independently, then both advance in array order.
const watch = (layer: unknown[], state: LayerState): void => {
  if (state.drain !== undefined) return state.drain();
  const push = layer.push.bind(layer);
  let reading = false;
  const drain = (): void => {
    if (reading) return;
    reading = true;
    try {
      let index = nextIndex(state);
      while (index < layer.length) {
        // An SDK-only page can read immediately. A queued consent command
        // belongs to the incoming tracker script, which must resolve it first.
        if (
          state.commands === undefined &&
          state.actions?.waitingForScript(index) === true
        )
          break;
        readAt(state.commands, index);
        readAt(state.actions, index);
        index = nextIndex(state);
      }
    } finally {
      reading = false;
    }
  };
  layer.push = (...entries) => {
    for (const reader of [state.commands, state.actions]) {
      if (reader !== undefined)
        reader.cursor = Math.min(reader.cursor, layer.length);
    }
    if (state.firstAllowed !== Infinity)
      state.firstAllowed = Math.min(state.firstAllowed, layer.length);
    if (state.grantedAt !== undefined)
      state.grantedAt = Math.min(state.grantedAt, layer.length);
    const length = push(...entries);
    drain();

    return length;
  };
  state.drain = drain;
  drain();
};

export const watchCommands = (
  owner: Layers,
  layer: unknown[],
  handle: (entry: unknown) => void,
): void => {
  const state = stateFor(owner, layer);
  state.commands = {
    cursor: 0,
    read(index) {
      state.commandPosition = index + 1;
      try {
        handle(layer[index]);
      } finally {
        state.commandPosition = undefined;
      }
    },
  };
  watch(layer, state);
};

export const layerReader = (
  getOwner: () => Layers,
  hasCommandReader: () => boolean,
) => {
  let current: unknown[] | undefined;
  let cursor = 0;
  let native = 0;
  let posthog = 0;
  let detach: (() => void) | undefined;

  return (
    layer: unknown[],
    handle: (index: number, allows: LayerAllows) => void,
  ): (() => void) => {
    detach?.();
    if (current !== layer) {
      current = layer;
      cursor = 0;
      native = posthog = 0;
    }
    const state = stateFor(getOwner(), layer);
    const actions = {
      cursor,
      waitingForScript: (index: number) =>
        isConsentCommand(layer[index]) && !hasCommandReader(),
      read(index: number) {
        cursor = index + 1;
        handle(index, (destination) => {
          if (index < state.firstAllowed) return false;
          if (state.grantedAt === undefined) {
            // Live queues enforce their own caps. A grant records the slots
            // still free in the native queue, including direct track() calls.
            if (destination === "posthog") posthog++;

            return true;
          }
          if (index >= state.grantedAt) return true;

          return destination === "native"
            ? native++ < state.nativeSlots
            : posthog++ < MAX_PENDING_EVENTS;
        });
      },
    };
    state.actions = actions;
    const stop = (): void => {
      if (state.actions === actions) state.actions = undefined;
      if (detach === stop) detach = undefined;
    };
    detach = stop;
    watch(layer, state);

    return stop;
  };
};
