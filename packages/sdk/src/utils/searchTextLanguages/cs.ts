import type { TextsFactory } from "./types";

export const cs: TextsFactory = (n, plural) => ({
  searching: (query) => `Hledání „${query}“…`,
  noResults: "Žádné odpovídající produkty",
  retry: "Zkusit znovu",
  collectionsLabel: "Kolekce",
  productsLabel: "Produkty",
  rankingLabel: (ranking) =>
    ranking === undefined
      ? "Naše produkty"
      : {
          best_sellers: "Nejprodávanější",
          newest: "Novinky",
          price_asc: "Nízké ceny",
          price_desc: "Vysoké ceny",
        }[ranking],
  collectionsCount: (count) =>
    plural(count, {
      one: `${n(count)} kolekce`,
      few: `${n(count)} kolekce`,
      other: `${n(count)} kolekcí`,
    }),
  resultsCount: (count) =>
    plural(count, {
      one: `${n(count)} výsledek`,
      few: `${n(count)} výsledky`,
      many: `${n(count)} výsledku`,
      other: `${n(count)} výsledků`,
    }),
  seeAllLabel: (count) =>
    plural(count, {
      one: "Zobrazit výsledek",
      few: `Zobrazit všechny ${n(count)} výsledky`,
      many: `Zobrazit všech ${n(count)} výsledku`,
      other: `Zobrazit všech ${n(count)} výsledků`,
    }),
  previous: "Předchozí",
  next: "Další",
  pageOf: (page, pages) => `Strana ${n(page)} / ${n(pages)}`,
  filterFields: {
    price: "Cena",
    brand: "Značka",
    category: "Kategorie",
    productType: "Typ produktu",
    color: "Barva",
    size: "Velikost",
  },
  filterComparison: (field, operator, value) =>
    ({
      "<": `${field} pod ${value}`,
      "<=": `${field} do ${value} včetně`,
      "=": `${field}: ${value}`,
      "!=": `${field} jiné než ${value}`,
      ">=": `${field} od ${value}`,
      ">": `${field} nad ${value}`,
    })[operator],
  filterBetween: (field, min, max) => `${field} mezi ${min} a ${max}`,
  filterExclusion: (field, value) => `${field}: kromě ${value}`,
  filterValueRange: (min, max) => `${min} – ${max}`,
  seeMore: (count) => `Zobrazit více (${n(count)})`,
  seePrevious: (count) => `Zobrazit předchozí (${n(count)})`,
  seeLess: "Zobrazit méně",
  clearAll: "Vymazat vše",
  clearFilters: "Vymazat filtry",
  filteredEmptyTitle: "S těmito filtry nejsou žádné výsledky",
  filteredEmptyBody: "Odeberte některé filtry a zobrazí se více produktů.",
  priceMin: "Min",
  priceMax: "Max",
  priceMinAboveMax: "Minimální cena nesmí převyšovat maximální.",
  removeFilter: (text) => `Odebrat filtr: ${text}`,
  filtersLabel: "Filtry",
  appliedFiltersLabel: "Použité filtry",
  sortLabel: "Seřadit podle",
  sortOptions: {
    relevance: "Relevance",
    price_asc: "Cena: od nejnižší",
    price_desc: "Cena: od nejvyšší",
  },
});
