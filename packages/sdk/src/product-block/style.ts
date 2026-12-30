import type { Theme } from "../types/theme";

const kebabCase = (label: string) =>
  label.replace(/([A-Z])/g, "-$1").toLowerCase();

// Public --dialog-theme-* variables stay in the cascade, ahead of these local defaults.
export function blockStyle(theme: Theme): Record<string, string> {
  const style: Record<string, string> = {};
  for (const [key, value] of Object.entries<unknown>({ ...theme })) {
    if (value == null) continue;
    const name = `--dialog-block-${kebabCase(key)}`;
    if (typeof value === "object") {
      Object.entries<unknown>({ ...value }).forEach(([child, setting]) => {
        if (setting != null)
          style[`${name}-${kebabCase(child)}`] = String(setting);
      });
    } else if (key === "ctaBorderType") {
      style[name] = value === "rounded" ? "24px" : "0";
    } else {
      style[name] = String(value);
    }
  }

  return style;
}
