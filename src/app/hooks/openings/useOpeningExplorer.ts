
"use client";

import { useEffect, useState } from "react";

import type {
  OpeningExplorerData,
  OpeningExplorerSource,
} from "@/types/opening-explorer";

type ExplorerStatus =
  | "idle"
  | "loading"
  | "success"
  | "error";

export function useOpeningExplorer(
  fen: string,
  source: OpeningExplorerSource,
) {
  const [data, setData] = useState<OpeningExplorerData | null>(null);

  const [status, setStatus] = useState<ExplorerStatus>("idle");

  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const controller = new AbortController();

    const timer = window.setTimeout(() => {
      async function fetchExplorer() {
        setStatus("loading");
        setError(null);

        try {
          const params = new URLSearchParams({
            fen,
            source,
          });

          const response = await fetch(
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
            setData(result.data);
            setStatus("success");
          }
        } catch (error) {
          if (controller.signal.aborted) return;

          setError(
            error instanceof Error
              ? error.message
              : "Something went wrong.",
          );

          setStatus("error");
        }
      }

      void fetchExplorer();
    }, 450);

    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [fen, source]);

  return {
    data,
    status,
    error,
  };
}
