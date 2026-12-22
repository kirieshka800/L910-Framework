import type { Resource } from "../types";
export const barotrauma = {
  title: "2000 часов спустя",
  resources: [
    { path: "barotrauma/crew", title: "Экипаж", metric: "Часы" },
    { path: "barotrauma/incidents", title: "Инциденты", metric: "Ущерб, ₽" },
  ] satisfies Resource[],
};
