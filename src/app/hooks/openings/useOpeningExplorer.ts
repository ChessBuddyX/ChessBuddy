"use client";

import { apiFetch } from "@/app/clientRequests";
import { useEffect, useState } from "react";

import type {
  OpeningExplorerData,
  OpeningExplorerSource,
} from "@/types/opening-explorer";

type ExplorerStatus = "idle" | "loading" | "success" | "error";

interface ExplorerState {
  key: string;
  data: OpeningExplorerData | null;
  status: ExplorerStatus;
  error: string | null;
}

const MAX_CLIENT_CACHE = 200;
const clientExplorerCache = new Map<string, OpeningExplorerData>();

export function useOpeningExplorer(
  fen: string,
  source: OpeningExplorerSource,
  enabled = true,
  moves = 5,
) {
  const requestKey = `${source}:${moves}:${fen}`;
  const cachedData = enabled
    ? (clientExplorerCache.get(requestKey) ?? null)
    : null;

  const [state, setState] = useState<ExplorerState>({
    key: "",
    data: null,
    status: "idle",
    error: null,
  });

  useEffect(() => {
    if (!enabled || !fen || cachedData) {
      return;
    }

    const controller = new AbortController();

    const timer = window.setTimeout(() => {
      async function fetchExplorer() {
        setState({
          key: requestKey,
          data: null,
          status: "loading",
          error: null,
        });

        try {
          const params = new URLSearchParams({
            fen,
            source,
            moves: String(moves),
          });

          const response = await apiFetch(
            `/api/openings/explorer?${params.toString()}`,
            {
              method: "GET",
              signal: controller.signal,
            },
          );

          const result = await response.json();

          if (!response.ok) {
            throw new Error(
              result.message ?? "Unable to load opening explorer.",
            );
          }

          if (!controller.signal.aborted) {
            const nextData = result.data as OpeningExplorerData;

            if (clientExplorerCache.size >= MAX_CLIENT_CACHE) {
              const oldestKey = clientExplorerCache.keys().next().value;
              if (oldestKey) {
                clientExplorerCache.delete(oldestKey);
              }
            }
            clientExplorerCache.set(requestKey, nextData);

            setState({
              key: requestKey,
              data: nextData,
              status: "success",
              error: null,
            });
          }
        } catch (err) {
          if (controller.signal.aborted) return;

          setState({
            key: requestKey,
            data: null,
            status: "error",
            error:
              err instanceof Error ? err.message : "Something went wrong.",
          });
        }
      }

      void fetchExplorer();
    }, 450);

    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [fen, source, enabled, moves, requestKey, cachedData]);

  if (!enabled || !fen) {
    return {
      data: null,
      status: "idle" as ExplorerStatus,
      error: null,
    };
  }

  if (cachedData) {
    return {
      data: cachedData,
      status: "success" as ExplorerStatus,
      error: null,
    };
  }

  const isCurrent = state.key === requestKey;

  return {
    data: isCurrent ? state.data : null,
    status: isCurrent ? state.status : ("loading" as ExplorerStatus),
    error: isCurrent ? state.error : null,
  };
}
