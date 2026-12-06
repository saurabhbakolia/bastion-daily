import type { ApiResponse } from "../shared/types";

export async function api<T>(path: string, body?: unknown, signal?: AbortSignal): Promise<T> {
  const response = await fetch(`/api/${path}`, { method: body === undefined ? "GET" : "POST", credentials: "same-origin", headers: body === undefined ? {} : { "Content-Type": "application/json" }, ...(body === undefined ? {} : { body: JSON.stringify(body) }), signal });
  const result = await response.json() as ApiResponse<T>;
  if (!response.ok || !result.ok || result.data === undefined) throw new Error(result.error || "The request failed. Please retry.");
  return result.data;
}
