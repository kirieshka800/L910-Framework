/** Consume the framework's JSON contract, including responses from an upstream proxy. */
export async function api<T>(url: string, method = "GET", body?: unknown): Promise<T> {
  const response = await fetch(url, {
    method,
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  if (response.status === 204) return undefined as T;
  const type = response.headers.get("Content-Type")?.split(";")[0].trim().toLowerCase();
  const isJson = type === "application/json" || type?.endsWith("+json");
  if (!response.ok) {
    const data: unknown = isJson ? await response.json().catch(() => undefined) : undefined;
    if (data && typeof data === "object" && "error" in data && typeof data.error === "string")
      throw new Error(data.error);
    throw new Error("Не удалось выполнить запрос (HTTP " + response.status + ").");
  }
  if (!isJson) throw new Error("Ожидался ответ сервера в формате JSON (HTTP " + response.status + ").");
  try { return await response.json() as T; }
  catch { throw new Error("Некорректный JSON в ответе сервера (HTTP " + response.status + ")."); }
}
