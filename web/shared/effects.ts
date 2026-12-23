const key = "effects";

export function effectsEnabled(reduced: MediaQueryList) {
  return !reduced.matches && localStorage.getItem(key) !== "off";
}

export function saveEffects(enabled: boolean) {
  localStorage.setItem(key, enabled ? "on" : "off");
}
