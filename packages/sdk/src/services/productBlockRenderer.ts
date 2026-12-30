import type { PageOptions } from "@askdialog/tracker/registry";
import { config } from "../config";
import type { ProductBlockOptions } from "./productBlock";

interface Renderer {
  mountProductBlock(
    productId: string,
    target: HTMLElement,
    options: Omit<ProductBlockOptions, "productId" | "assistant"> & {
      scope: "component";
      apiKey: string;
      apiUrl: string;
      activateAssistant(): Promise<void>;
    },
  ): { unmount(): void };
}

const key = Symbol.for("@askdialog/page/product-block");
type Page = Readonly<PageOptions> & {
  [key]?: { pending?: Promise<Renderer>; incompatible?: Renderer };
};

const current = (): Renderer | undefined => {
  const host: Window & { __dialogProductBlock?: Renderer } = window;

  const renderer = host.__dialogProductBlock;

  return typeof renderer?.mountProductBlock === "function"
    ? renderer
    : undefined;
};

const fetchRenderer = (retry: boolean): Promise<Renderer> =>
  new Promise((resolve, reject) => {
    const script = document.createElement("script");
    const finish = (renderer?: Renderer) => {
      clearTimeout(timer);
      script.remove();
      script.onload = script.onerror = null;
      if (renderer !== undefined) resolve(renderer);
      else reject(new Error("Dialog: product block failed to load."));
    };
    const timer = setTimeout(finish, 30_000);
    script.onload = () => finish(current());
    script.onerror = () => finish();
    script.src = retry
      ? `${config.productBlockUrl}?retry=${Date.now()}`
      : config.productBlockUrl;
    document.head.append(script);
  });

const stateOf = (page: Page) => (page[key] ??= {});

export const loadRenderer = (page: Page): Promise<Renderer> => {
  const state = stateOf(page);
  const renderer = current();
  if (renderer !== undefined && renderer !== state.incompatible)
    return Promise.resolve(renderer);

  return (state.pending ??= fetchRenderer(
    state.incompatible !== undefined,
  ).finally(() => {
    state.pending = undefined;
  }));
};

export const rejectRenderer = (page: Page, renderer: Renderer): void => {
  stateOf(page).incompatible = renderer;
};
