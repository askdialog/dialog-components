export interface RemoteConfig {
  organizationSlug?: string;
}

export const fetchRemoteConfig = async (
  apiUrl: string,
  apiKey: string,
): Promise<RemoteConfig> => {
  try {
    const locale =
      document.documentElement.lang.slice(0, 2).toLowerCase() || "en";
    const query = new URLSearchParams({ locale });
    const response = await fetch(
      `${apiUrl.replace(/\/$/, "")}/widget/dialog-config?${query}`,
      { headers: { "x-dialog-api-key": apiKey } },
    );
    if (!response.ok) {
      return {};
    }

    const config = (await response.json()) as {
      organizationSlug?: unknown;
    } | null;
    const organizationSlug = config?.organizationSlug;

    return typeof organizationSlug === "string" && organizationSlug !== ""
      ? { organizationSlug }
      : {};
  } catch {
    return {};
  }
};
