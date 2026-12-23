export const element = <T extends HTMLElement = HTMLElement>(selector: string) =>
  document.querySelector<T>(selector)!;

export const input = (id: string) => element<HTMLInputElement>("#" + id);

export function button(label: string, action: () => void, selected = false) {
  const b = document.createElement("button");
  b.textContent = label;
  b.onclick = action;
  b.classList.toggle("selected", selected);
  return b;
}
