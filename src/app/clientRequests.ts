"use client";

import type { AxiosRequestConfig, AxiosResponse, AxiosStatic } from "axios";

type Pending<T> = {
  controller: AbortController;
  result: Promise<T>;
  subscribers: number;
};

const pending = new Map<string, Pending<unknown>>();
const observers = new Set<(request: Promise<unknown>) => void>();

export function onClientRequest(notify: (request: Promise<unknown>) => void) {
  observers.add(notify);
  return () => { observers.delete(notify); };
}

function track<T>(request: Promise<T>) {
  for (const notify of observers) notify(request);
  return request;
}

// A new account must never join the previous account's requests.
export function resetClientRequests() {
  pending.clear();
}

// Share only work that is still running. Never cache a completed write or a failure.
export function shareRequest<T>(
  identity: unknown[],
  start: (signal: AbortSignal) => Promise<T>,
  signal?: AbortSignal | null,
): Promise<T> {
  if (signal?.aborted) return Promise.reject(signal.reason);
  if (typeof window === "undefined") return start(signal ?? new AbortController().signal);

  const key = JSON.stringify(identity);
  let entry = pending.get(key) as Pending<T> | undefined;
  if (!entry) {
    const controller = new AbortController();
    const result = start(controller.signal).finally(() => {
      if (pending.get(key)?.controller === controller) pending.delete(key);
    });
    entry = { controller, result, subscribers: 0 };
    pending.set(key, entry);
  }
  const request = entry;
  request.subscribers++;
  if (!signal) return track(request.result);

  // Unmounting one view must not cancel a request another view still needs.
  return track(new Promise<T>((resolve, reject) => {
    function cancel() {
      reject(signal?.reason);
      request.subscribers--;
      // A React remount can subscribe again in the same turn.
      queueMicrotask(() => {
        if (!request.subscribers && pending.get(key) === request) {
          pending.delete(key);
          request.controller.abort();
        }
      });
    }
    signal.addEventListener("abort", cancel, { once: true });
    request.result.then(resolve, reject).finally(() => signal.removeEventListener("abort", cancel));
  }));
}

// These endpoints return JSON, CSV or audio. Wait for the body and give each caller
// its own readable Response, including when the server returns an error.
export async function apiFetch(url: string, init: RequestInit = {}) {
  const { signal, headers, body, method = "GET", ...options } = init;
  if (body != null && typeof body !== "string") return track(fetch(url, init));
  const result = await shareRequest(
    ["fetch", method.toUpperCase(), url, [...new Headers(headers)], body, options],
    async sharedSignal => {
      const response = await fetch(url, { ...init, signal: sharedSignal });
      return { response, body: response.body ? await response.blob() : null };
    },
    signal,
  );
  return new Response(result.body, result.response);
}

type Options = Pick<AxiosRequestConfig, "params" | "headers" | "fetchOptions"> & { signal?: AbortSignal };

export function createApiClient(client: Pick<AxiosStatic, "get" | "delete" | "post" | "patch" | "isAxiosError">) {
  function send<T>(method: "get" | "delete" | "post" | "patch", url: string, data?: unknown, options: Options = {}) {
    const { signal, ...config } = options;
    return shareRequest(["axios", method, url, data, config], sharedSignal => {
      const request = { ...config, signal: sharedSignal };
      return method === "get" || method === "delete"
        ? client[method]<T>(url, request)
        : client[method]<T>(url, data, request);
    }, signal);
  }

  return {
    get: <T = AxiosResponse["data"]>(url: string, options?: Options) => send<T>("get", url, undefined, options),
    delete: <T = AxiosResponse["data"]>(url: string, options?: Options) => send<T>("delete", url, undefined, options),
    post: <T = AxiosResponse["data"]>(url: string, data?: unknown, options?: Options) => send<T>("post", url, data, options),
    patch: <T = AxiosResponse["data"]>(url: string, data?: unknown, options?: Options) => send<T>("patch", url, data, options),
    isAxiosError: client.isAxiosError,
  };
}
