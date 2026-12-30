export const config = {
  // Nest monolith (staging) — serves POST /public/search/lexical and
  // GET /public/product-page-questions.
  monolithApiUrl: "https://api-staging.askdialog.ai",
  productBlockUrl:
    "https://d3f72zs8c5zdry.cloudfront.net/assets/dialog-product-block.js",
  assistantUrl: "https://d2bycosa71tnxv.cloudfront.net/assets/index.js",
};
export type Config = typeof config;
