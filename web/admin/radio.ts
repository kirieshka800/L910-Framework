import { element as el, input } from "../shared/dom.js";

const chatLines = [
  ["КАПИТАН", "Кто-нибудь видел мой ключ от внешнего люка?", "#8ad6d2"],
  ["МЕХАНИК", "Реактор работает. Не уточняйте, на чём.", "#e9b86d"],
  ["МЕДИК", "У пациента три укуса и четыре мнения о лечении.", "#9dd49b"],
  ["КЛОУН", "HONK HONK. Я назначен ответственным за безопасность.", "#e6a1e8"],
  ["СОНАР", "Обнаружен крупный объект. Он тоже смотрит на нас.", "#79b9f4"],
];
function addRadioLine(line: string[]) {
  const feed = el<HTMLDivElement>("#baro-feed");
  const item = document.createElement("div");
  item.className = "radio-line";
  const who = document.createElement("b");
  who.textContent = line[0];
  who.style.color = line[2];
  const msg = document.createElement("span");
  msg.textContent = line[1];
  item.append(who, msg);
  feed.prepend(item);
  while (feed.children.length > 4) feed.lastElementChild?.remove();
}
chatLines.slice(0, 3).forEach(addRadioLine);
input("sonar-btn").onclick = () => {
  document.body.classList.remove("sonar-ping");
  void document.body.offsetWidth;
  document.body.classList.add("sonar-ping");
  const line = chatLines[Math.floor(Math.random() * chatLines.length)];
  el("#sonar-readout").textContent = [
    "Контакт на 2 часах",
    "Что-то большое. Очень.",
    "Пинг… пинг… HONK?",
    "Обнаружена картошка",
  ][Math.floor(Math.random() * 4)];
  addRadioLine(line);
  window.setTimeout(() => document.body.classList.remove("sonar-ping"), 1500);
};
input("shift-btn").onclick = () => {
  const lines = [
    ["КАПИТАН", "Новая смена назначена. Старую не нашли."],
    ["МЕХАНИК", "Я ухожу спать. Если реактор заговорит — не отвечайте."],
    ["КЛОУН", "Я теперь старший помощник. HONK."],
    ["МЕДИК", "Все здоровы. По документам."],
  ];
  const next = lines[Math.floor(Math.random() * lines.length)];
  addRadioLine([next[0], next[1], "#b5d8d8"]);
};
input("panic-btn").onclick = () => {
  document.body.classList.add("panic-flash");
  addRadioLine([
    "СИСТЕМА",
    "ТРЕВОГА! Кто-то нажал кнопку. Кто именно — уже неважно.",
    "#ff796f",
  ]);
  input("panic-btn").textContent = "🚨 ТРЕВОГА УЖЕ ИДЁТ";
  window.setTimeout(() => {
    document.body.classList.remove("panic-flash");
    input("panic-btn").textContent = "⚠ НЕ НАЖИМАТЬ";
  }, 2300);
};
