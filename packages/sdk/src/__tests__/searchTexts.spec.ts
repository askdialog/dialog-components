import { describe, expect, it } from "vitest";
import { getSearchTexts } from "../utils/searchTexts";

describe("getSearchTexts", () => {
  it.each([
    [
      "en",
      [
        "Our products",
        "Best sellers",
        "New arrivals",
        "Low prices",
        "High prices",
      ],
    ],
    [
      "fr-BE",
      [
        "Nos produits",
        "Meilleures ventes",
        "Nouveautés",
        "Petits prix",
        "Prix décroissants",
      ],
    ],
    [
      "de",
      [
        "Unsere Produkte",
        "Bestseller",
        "Neuheiten",
        "Niedrige Preise",
        "Hohe Preise",
      ],
    ],
    [
      "es",
      [
        "Nuestros productos",
        "Más vendidos",
        "Novedades",
        "Precios bajos",
        "Precios altos",
      ],
    ],
    [
      "it",
      [
        "I nostri prodotti",
        "Più venduti",
        "Novità",
        "Prezzi bassi",
        "Prezzi alti",
      ],
    ],
  ])("titles the empty-query products in %s", (locale, titles) => {
    const { rankingLabel } = getSearchTexts(locale);

    expect([
      rankingLabel(undefined),
      rankingLabel("best_sellers"),
      rankingLabel("newest"),
      rankingLabel("price_asc"),
      rankingLabel("price_desc"),
    ]).toEqual(titles);
  });

  it.each([
    ["ar-SA", "المنتجات"],
    ["cs-CZ", "Produkty"],
    ["da-DK", "Produkter"],
    ["de-DE", "Produkte"],
    ["en-US", "Products"],
    ["es-ES", "Productos"],
    ["fr-FR", "Produits"],
    ["it-IT", "Prodotti"],
    ["ja-JP", "商品"],
    ["ko-KR", "상품"],
    ["nl-NL", "Producten"],
    ["pl-PL", "Produkty"],
    ["pt-PT", "Produtos"],
  ])("answers in the widget's language %s", (locale, productsLabel) => {
    expect(getSearchTexts(locale).productsLabel).toBe(productsLabel);
  });

  it("falls back to English for an unknown or missing language", () => {
    expect(getSearchTexts("sv-SE").noResults).toBe("No matching products");
    expect(getSearchTexts(undefined).noResults).toBe("No matching products");
    expect(getSearchTexts("constructor").noResults).toBe(
      "No matching products",
    );
    expect(getSearchTexts("__proto__").noResults).toBe("No matching products");
  });

  it("formats counts in the locale", () => {
    expect(getSearchTexts("de-DE").resultsCount(1234)).toBe("1.234 Ergebnisse");
  });

  it.each([
    [1, "1 wynik"],
    [3, "3 wyniki"],
    [5, "5 wyników"],
    [22, "22 wyniki"],
  ])("counts %d results by Polish plural forms", (count, text) => {
    expect(getSearchTexts("pl-PL").resultsCount(count)).toBe(text);
  });

  it.each([
    [1, "1 výsledek"],
    [3, "3 výsledky"],
    [5, "5 výsledků"],
    [22, "22 výsledků"],
  ])("counts %d results by Czech plural forms", (count, text) => {
    expect(getSearchTexts("cs-CZ").resultsCount(count)).toBe(text);
  });

  it.each([
    [0, "لا نتائج"],
    [1, "نتيجة واحدة"],
    [2, "نتيجتان"],
    [3, "3 نتائج"],
    [11, "11 نتيجة"],
  ])("counts %d results by Arabic plural forms", (count, text) => {
    expect(getSearchTexts("ar").resultsCount(count)).toBe(text);
  });

  it("replaces only the keys an override names", () => {
    const texts = getSearchTexts("fr", { noResults: "Rien trouvé" });

    expect(texts.noResults).toBe("Rien trouvé");
    expect(texts.retry).toBe("Réessayer");
    expect(texts.productsLabel).toBe("Produits");
  });
});
