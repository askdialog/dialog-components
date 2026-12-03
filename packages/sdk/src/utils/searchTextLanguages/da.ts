import type { TextsFactory } from "./types";

export const da: TextsFactory = (n) => ({
  searching: (query) => `Søger efter “${query}”…`,
  noResults: "Ingen matchende produkter",
  retry: "Prøv igen",
  collectionsLabel: "Kollektioner",
  productsLabel: "Produkter",
  rankingLabel: (ranking) =>
    ranking === undefined
      ? "Vores produkter"
      : {
          best_sellers: "Bestsellere",
          newest: "Nyheder",
          price_asc: "Lave priser",
          price_desc: "Høje priser",
        }[ranking],
  collectionsCount: (count) =>
    count === 1 ? "1 kollektion" : `${n(count)} kollektioner`,
  resultsCount: (count) =>
    count === 1 ? "1 resultat" : `${n(count)} resultater`,
  seeAllLabel: (count) =>
    count === 1 ? "Se resultatet" : `Se alle ${n(count)} resultater`,
  previous: "Forrige",
  next: "Næste",
  pageOf: (page, pages) => `Side ${n(page)} / ${n(pages)}`,
  filterFields: {
    price: "Pris",
    brand: "Mærke",
    category: "Kategori",
    productType: "Produkttype",
    color: "Farve",
    size: "Størrelse",
  },
  filterComparison: (field, operator, value) =>
    ({
      "<": `${field} under ${value}`,
      "<=": `${field} op til ${value}`,
      "=": `${field}: ${value}`,
      "!=": `${field} andet end ${value}`,
      ">=": `${field} mindst ${value}`,
      ">": `${field} over ${value}`,
    })[operator],
  filterBetween: (field, min, max) => `${field} mellem ${min} og ${max}`,
  filterExclusion: (field, value) => `${field}: undtagen ${value}`,
  filterValueRange: (min, max) => `${min} – ${max}`,
  seeMore: (count) => `Vis flere (${n(count)})`,
  seePrevious: (count) => `Vis forrige (${n(count)})`,
  seeLess: "Vis færre",
  clearAll: "Ryd alle",
  clearFilters: "Ryd filtre",
  filteredEmptyTitle: "Ingen resultater med disse filtre",
  filteredEmptyBody: "Fjern nogle filtre for at se flere produkter.",
  priceMin: "Min",
  priceMax: "Maks",
  priceMinAboveMax: "Minimumsprisen må ikke overstige maksimumsprisen.",
  removeFilter: (text) => `Fjern filter: ${text}`,
  filtersLabel: "Filtre",
  appliedFiltersLabel: "Anvendte filtre",
  sortLabel: "Sortér efter",
  sortOptions: {
    relevance: "Relevans",
    price_asc: "Pris: lav til høj",
    price_desc: "Pris: høj til lav",
  },
});
