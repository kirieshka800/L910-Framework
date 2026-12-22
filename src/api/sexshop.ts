import type { Resource } from "../types";
export const sexshop = {
  title: "Ночной отдел",
  resources: [
    { path: "sexshop/products", title: "Товары", metric: "Цена, ₽" },
    { path: "sexshop/orders", title: "Заказы", metric: "Сумма, ₽" },
  ] satisfies Resource[],
};
