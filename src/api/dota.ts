import type { Resource } from "../types";
export const dota = {
  title: "Мид или фид",
  resources: [
    { path: "dota/memes", title: "Мемы", metric: "Лайки" },
    { path: "dota/heroes", title: "Герои", metric: "Матчи" },
  ] satisfies Resource[],
};
