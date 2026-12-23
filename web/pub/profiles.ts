import type { Item as Drink } from "../../shared/contracts";

// Карточки привязаны к стилю, чтобы название и объём можно было менять в панели.
export const styles = [
  {
    style: "Лагер",
    light: "#ffcf27",
    dark: "#bc4700",
    text: "Сначала хрустит хлебная корочка. Следом идут луговые травы и лёгкая горчинка.",
  },
  {
    style: "Вайсбир",
    light: "#ffe675",
    dark: "#d38016",
    text: "Мягкая пшеница и банан. В послевкусии — гвоздика и лимонная цедра.",
  },
  {
    style: "Красный эль",
    light: "#f66a1e",
    dark: "#740c05",
    text: "Ириска и жареный орех сменяются пряной горечью.",
  },
  {
    style: "IPA",
    light: "#ffa70d",
    dark: "#9b3301",
    text: "Яркий аромат хвои и грейпфрута. За фруктовой сладостью тянется долгая смолистая горечь.",
  },
  {
    style: "Стаут",
    light: "#542411",
    dark: "#100806",
    text: "Густой тёмный стаут с нотами эспрессо и горького шоколада. В финале — дымок жареного солода.",
  },
  {
    style: "Крик",
    light: "#f6274c",
    dark: "#660422",
    text: "Кислая вишня и гранатовый сок. За терпкой ягодной кожицей угадывается миндаль.",
  },
];
export type Profile = (typeof styles)[number];
export const tileIndex = (d: Drink) => styles.findIndex((style) => d.tags.includes(style.style));
export const profile = (d: Drink): Profile | undefined => styles[tileIndex(d)];
export const facts = (d: Drink) =>
  d.tags
    .filter((t) => t !== "Пиво")
    .join(" · ")
    .replace(/(\d)\.(\d+%)/, "$1,$2");
