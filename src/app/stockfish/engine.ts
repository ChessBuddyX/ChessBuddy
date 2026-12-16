
/*!
 * Stockfish.js (http://github.com/nmrugg/stockfish.js)
 * License: GPL
 */

export type EngineMessage = {
  uciMessage: string;
  bestMove?: string;
  ponder?: string;
  positionEvaluation?: string;
  possibleMate?: string;
  pv?: string;
  depth?: number;
  multipv?: number;
};

export default class Engine {
  stockfish?: Worker;
  onMessage: (callback: (messageData: EngineMessage) => void) => () => void;
  isReady: boolean;

  private listeners = new Set<
    (messageData: EngineMessage) => void
  >();

  private pendingPosition?: {
    fen: string;
    depth: number;
    multipv: number;
  };

  private activeSearch = false;
  private stopRequested = false;

  // Resolves the currently active analyzePosition() promise on cancellation.
  private activeAnalysis?: {
    cancel: () => void;
  };

  constructor() {
    this.isReady = false;

    this.onMessage = (callback) => {
      this.listeners.add(callback);
      return () => this.listeners.delete(callback);
    };

    if (typeof Worker !== "undefined") {
      this.stockfish = new Worker(
        "/stockfish-19-lite-single.js",
      );

      this.stockfish.addEventListener("message", (e) => {
        const message = this.transformSFMessageData(e);

        const shouldSuppress =
          this.stopRequested &&
          (
            message.uciMessage.startsWith("info ") ||
            Boolean(message.bestMove)
          );

        if (!shouldSuppress) {
          this.listeners.forEach((callback) => callback(message));
        }

        if (message.bestMove) {
          this.activeSearch = false;

          if (this.stopRequested) {
            this.stopRequested = false;

            const pendingPosition = this.pendingPosition;
            this.pendingPosition = undefined;

            if (pendingPosition) {
              this.sendPosition(
                pendingPosition.fen,
                pendingPosition.depth,
                pendingPosition.multipv,
              );
            }
          }
        }
      });

      this.init();
    }
  }

  private transformSFMessageData(
    e: MessageEvent<string>,
  ): EngineMessage {
    const uciMessage = e?.data ?? String(e);

    return {
      uciMessage,
      bestMove: uciMessage.match(/bestmove\s+(\S+)/)?.[1],
      ponder: uciMessage.match(/ponder\s+(\S+)/)?.[1],
      positionEvaluation: uciMessage.match(/cp\s+(\S+)/)?.[1],
      possibleMate: uciMessage.match(/mate\s+(\S+)/)?.[1],
      pv: uciMessage.match(/ pv\s+(.*)/)?.[1],
      depth: Number(
        uciMessage.match(/ depth\s+(\S+)/)?.[1] ?? 0,
      ),
      multipv: Number(
        uciMessage.match(/ multipv\s+(\S+)/)?.[1] ?? 0,
      ),
    };
  }

  init() {
    this.stockfish?.postMessage("uci");
    this.stockfish?.postMessage("isready");

    this.onMessage(({ uciMessage }) => {
      if (uciMessage === "readyok") {
        this.isReady = true;

        if (this.pendingPosition) {
          const { fen, depth, multipv } = this.pendingPosition;
          this.pendingPosition = undefined;

          this.sendPosition(fen, depth, multipv);
        }
      }
    });
  }

  onReady(callback: () => void) {
    this.onMessage(({ uciMessage }) => {
      if (uciMessage === "readyok") {
        callback();
      }
    });
  }

  evaluatePosition(
    fen: string,
    depth = 24,
    multipv = 5,
  ) {
    depth = Math.min(24, Math.max(1, depth));
    multipv = Math.min(10, Math.max(1, multipv));

    if (!this.isReady) {
      this.pendingPosition = { fen, depth, multipv };
      this.stockfish?.postMessage("isready");
      return;
    }

    if (this.activeSearch) {
      this.pendingPosition = { fen, depth, multipv };

      if (!this.stopRequested) {
        this.stopRequested = true;
        this.stockfish?.postMessage("stop");
      }

      return;
    }

    this.sendPosition(fen, depth, multipv);
  }

  private sendPosition(
    fen: string,
    depth: number,
    multipv = 5,
  ) {
    this.activeSearch = true;

    this.stockfish?.postMessage(
      `setoption name MultiPV value ${multipv}`,
    );

    this.stockfish?.postMessage(`position fen ${fen}`);
    this.stockfish?.postMessage(`go depth ${depth}`);
  }

  analyzePosition(
    fen: string,
    depth = 18,
    multipv = 5,
  ): Promise<EngineMessage[]> {
    // Do not allow two analyzePosition requests to share one search.
    if (this.activeAnalysis) {
      return Promise.reject(
        new Error("Stockfish is already analyzing a position."),
      );
    }

    return new Promise((resolve) => {
      const lines = new Map<number, EngineMessage>();
      let settled = false;

      let unsubscribe = () => {};

      const finish = (result: EngineMessage[]) => {
        if (settled) return;

        settled = true;
        unsubscribe();

        if (this.activeAnalysis?.cancel === cancel) {
          this.activeAnalysis = undefined;
        }

        resolve(result);
      };

      const cancel = () => {
        // An empty result tells the caller that this search was cancelled.
        finish([]);
      };

      unsubscribe = this.onMessage((message) => {
        if (
          message.depth &&
          message.pv &&
          message.multipv
        ) {
          lines.set(message.multipv, message);
        }

        if (message.bestMove) {
          finish(
            [...lines.values()].sort(
              (a, b) =>
                (a.multipv ?? 0) - (b.multipv ?? 0),
            ),
          );
        }
      });

      this.activeAnalysis = { cancel };

      this.evaluatePosition(fen, depth, multipv);
    });
  }

  stop() {
    this.pendingPosition = undefined;

    // Resolve the pending promise immediately.
    this.activeAnalysis?.cancel();

    if (this.activeSearch && !this.stopRequested) {
      this.stopRequested = true;
      this.stockfish?.postMessage("stop");
    }
  }

  terminate() {
    // Ensure no analyzePosition() promise remains pending.
    this.activeAnalysis?.cancel();

    this.isReady = false;
    this.activeSearch = false;
    this.stopRequested = false;
    this.pendingPosition = undefined;

    this.listeners.clear();

    this.stockfish?.postMessage("quit");
    this.stockfish?.terminate();
    this.stockfish = undefined;
  }
}
