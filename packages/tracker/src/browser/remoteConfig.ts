export interface RemoteConfig {
  ignored: boolean;
  organizationSlug?: string;
}

interface ConfigResponse {
  organizationSlug?: unknown;
  gtmInstall?: { ignoredHostnames?: unknown } | null;
}

const readConfig = (config: ConfigResponse | null): RemoteConfig => {
  const organizationSlug = config?.organizationSlug;
  const hostnames = config?.gtmInstall?.ignoredHostnames;

  return {
    ignored:
      Array.isArray(hostnames) &&
      hostnames.includes(window.location.hostname.toLowerCase()),
    organizationSlug:
      typeof organizationSlug === "string" && organizationSlug !== ""
        ? organizationSlug
        : undefined,
  };
};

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
      return { ignored: false };
    }

    return readConfig((await response.json()) as ConfigResponse | null);
  } catch {
    return { ignored: false };
  }
};
