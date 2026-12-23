export const element = <T extends HTMLElement = HTMLElement>(selector: string) =>
  document.querySelector<T>(selector)!;

export const input = (id: string) => element<HTMLInputElement>("#" + id);
