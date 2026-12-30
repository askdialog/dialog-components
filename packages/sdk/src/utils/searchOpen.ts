import {
  COMPONENT_OPEN,
  DialogEventComponent,
  DialogEventFeature,
} from "../events";
import type { SearchSurface } from "../types/searchAnalytics";
import type { SearchControllerAnalytics } from "../types/searchController";

// `smart_discovery` is retired: it sends no catalogue event.
const SURFACE_COMPONENTS: Partial<Record<SearchSurface, DialogEventComponent>> =
  {
    autocomplete: DialogEventComponent.SearchBar,
    search_page: DialogEventComponent.SearchPage,
    ai_bar: DialogEventComponent.AiBar,
  };

type SearchLocation = {
  feature: typeof DialogEventFeature.Search;
  component: DialogEventComponent;
};

export const searchLocation = (
  surface: SearchSurface,
): SearchLocation | undefined => {
  const component = SURFACE_COMPONENTS[surface];
  if (component === undefined || typeof window === "undefined")
    return undefined;

  return { feature: DialogEventFeature.Search, component };
};

export const trackSearchOpen = (
  surface: SearchSurface,
  analytics: Pick<SearchControllerAnalytics, "trackOpenedSearch">,
  track?: (event: typeof COMPONENT_OPEN, location: SearchLocation) => void,
): void => {
  const location = track === undefined ? undefined : searchLocation(surface);
  analytics.trackOpenedSearch?.({
    surface,
    search_type: "lexical",
    ...(location === undefined ? {} : { catalogue_tracked: true }),
  });
  if (location !== undefined) track?.(COMPONENT_OPEN, location);
};
