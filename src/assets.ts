import { readFile } from "node:fs/promises";
import { extname, resolve } from "node:path";
import { appRoot } from "./config";
import type { App } from "./app";

const mime: Record<string, string> = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".jpg": "image/jpeg",
  ".png": "image/png",
  ".webp": "image/webp",
};

const pages = { "/": "home", "/admin": "index", "/pub": "pub", "/army": "army" };
const styles = ["home", "style", "pub", "army"];
const scripts = ["home", "client", "pub", "army",
  "shared/dom", "shared/http", "shared/effects", "pub/profiles", "pub/motion", "pub/drawing",
  "admin/dota", "admin/radio", "admin/images", "admin/crew-cards"];
const images = [
  "dota.png", "barotrauma-bg.png", "hall.jpg", "departments.jpg", "gorynych.jpg",
  ...["tavern", "labels", "tap"].map((name) => "pub/" + name + ".webp"),
  ...["emblem", "flag", "hero", "c1", "c2", "c3", "mayo", "python", "boxes",
    "i1", "i2", "i3", "i4"].map((name) => "army/" + name + ".jpg"),
];

/** Only listed files are public. The request URL is never used as a filesystem path. */
export function mountAssets(app: App) {
  function asset(url: string, file: string) {
    const filename = resolve(appRoot, file);
    app.get(url, async (_, res) => {
      const bytes = await readFile(filename);
      res.setHeader("Content-Type", mime[extname(file)]);
      res.end(bytes);
    });
  }
  for (const [url, name] of Object.entries(pages)) asset(url, "web/" + name + ".html");
  for (const name of styles) asset("/" + name + ".css", "web/" + name + ".css");
  for (const name of scripts) asset("/" + name + ".js", "dist/web/" + name + ".js");
  for (const image of images) asset("/" + image, "web/" + image);
}
