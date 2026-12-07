export const TEA_KINDS = ["green", "white", "yellow", "oolong", "red", "dark", "herbal", "other"];
export const METHODS = ["gongfu", "western", "kyusu", "grandpa", "cold"];
export const VESSELS = ["gaiwan", "yixing", "kyusu", "teapot", "mug", "glass", "other"];
export const DIMENSIONS = ["aroma", "body", "sweetness", "bitterness", "astringency", "aftertaste"];
export const FLAVOR_TAGS = [
  "floral", "fruity", "citrus", "honey", "sweet", "vegetal", "grassy", "marine", "nutty", "roasted",
  "smoky", "malty", "chocolate", "spicy", "woody", "earthy", "mineral", "creamy", "umami", "camphor",
];

/** A single character that stands for each kind of tea. */
export const KIND_GLYPHS = {
  green: "緑",
  white: "白",
  yellow: "黄",
  oolong: "烏",
  red: "紅",
  dark: "黒",
  herbal: "草",
  other: "茶",
};

/** Traditional numerals used to label infusions. */
const NUMERALS = ["一", "二", "三", "四", "五", "六", "七", "八", "九", "十"];

export function numeral(n) {
  if (n >= 1 && n <= 10) return NUMERALS[n - 1];
  if (n > 10 && n < 20) return `十${NUMERALS[n - 11]}`;
  if (n >= 20 && n < 100) {
    const tens = Math.floor(n / 10);
    const ones = n % 10;
    return `${NUMERALS[tens - 1]}十${ones ? NUMERALS[ones - 1] : ""}`;
  }
  return String(n);
}

export const RATING_MIN = 1;
export const RATING_MAX = 10;
export const MAX_INFUSIONS = 30;
