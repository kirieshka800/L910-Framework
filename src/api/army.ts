import type { Resource } from "../types";
export const army = {
  title: "Годен, следующий",
  resources: [
    { path: "army/recruits", title: "Призывники", metric: "Возраст" },
    { path: "army/units", title: "Подразделения", metric: "Личный состав" },
  ] satisfies Resource[],
};
