import type { Handler, Request, Reply } from "./types";
export async function run(chain: Handler[], req: Request, res: Reply) {
  let last = -1;
  async function step(i: number): Promise<void> {
    if (i <= last) throw new Error("Повторный next");
    last = i;
    if (res.writableEnded || !chain[i]) return;
    let pending: Promise<void> | undefined;
    await chain[i](req, res, () => (pending = step(i + 1)));
    await pending;
  }
  await step(0);
}
