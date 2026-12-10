import { DialogConfig } from "../types/dialogConfig";
import { fetchMonolith } from "./monolithFetch";

const DIALOG_CONFIG_PATH = "/widget/dialog-config";

export const loadDialogConfig = async (
  apiKey: string,
  locale: string,
): Promise<DialogConfig> => {
  const query = new URLSearchParams({ locale });
  const response = await fetchMonolith(
    apiKey,
    `${DIALOG_CONFIG_PATH}?${query.toString()}`,
  );
  if (!response.ok) {
    throw new Error(`Dialog config request failed (${response.status}).`);
  }

  return (await response.json()) as DialogConfig;
};
