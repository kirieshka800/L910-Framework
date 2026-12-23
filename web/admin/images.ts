import { element as el } from "../shared/dom.js";

export function thumbnail(src: string, title: string) {
  const open = document.createElement("button");
  open.type = "button";
  open.className = "thumb";
  open.title = "Открыть картинку";
  const img = document.createElement("img");
  img.src = src;
  img.alt = title;
  open.append(img);
  open.onclick = () => {
    const viewer = el<HTMLDialogElement>("#viewer");
    el<HTMLImageElement>("#viewer img").src = src;
    viewer.showModal();
  };
  return open;
}
// Уменьшаем картинку, чтобы запрос уложился в лимит сервера 64 КБ.
export async function shrink(file: File) {
  const bitmap = await createImageBitmap(file).catch(() => {
    throw new Error("Не получилось открыть картинку");
  });
  try {
    const canvas = document.createElement("canvas");
    for (let side = 640; side >= 160; side -= 80) {
      const scale = Math.min(1, side / Math.max(bitmap.width, bitmap.height));
      canvas.width = Math.max(1, Math.round(bitmap.width * scale));
      canvas.height = Math.max(1, Math.round(bitmap.height * scale));
      const ctx = canvas.getContext("2d")!;
      ctx.fillStyle = "#fff";
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
      const data = canvas.toDataURL("image/jpeg", 0.8);
      if (data.length < 50000) return data;
    }
    throw new Error("Картинка слишком большая");
  } finally {
    bitmap.close();
  }
}
