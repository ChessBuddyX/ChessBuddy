/*!
 * Stockfish.js (http://github.com/nmrugg/stockfish.js)
 * License: GPL
 */

/*
 * Description of the universal chess interface (UCI)  https://gist.github.com/aliostad/f4470274f39d29b788c1b09519e67372/
 */

type EngineMessage = {
  /** stockfish engine message in UCI format*/
  uciMessage: string;
  /** found best move for current position in format `e2e4`*/
  bestMove?: string;
  /** found best move for opponent in format `e7e5` */
  ponder?: string;
  /**  material balance's difference in centipawns(IMPORTANT! stockfish gives the cp score in terms of whose turn it is)*/
  positionEvaluation?: string;
  /** count of moves until mate */
  possibleMate?: string;
  /** the best line found */
  pv?: string;
  /** number of halfmoves the engine looks ahead */
  depth?: number;
  multipv?: number;
};

export default class Engine {
  stockfish?: Worker;
  onMessage: (callback: (messageData: EngineMessage) => void) => () => void;
  isReady: boolean;
  private listeners = new Set<(messageData: EngineMessage) => void>();
  private pendingPosition?: { fen: string; depth: number };
  private activeSearch = false;
  private stopRequested = false;

  constructor() {
    this.isReady = false;
    this.onMessage = (callback) => {
      this.listeners.add(callback);
      return () => this.listeners.delete(callback);
    };

    if (typeof Worker !== "undefined") {
      this.stockfish = new Worker("/stockfish-19-lite-single.js");
      this.stockfish.addEventListener("message", (e) => {
        const message = this.transformSFMessageData(e);

        if (!(this.stopRequested && message.uciMessage.startsWith("info "))) {
          this.listeners.forEach((callback) => callback(message));
        }

        if (message.bestMove) {
          this.activeSearch = false;

          if (this.stopRequested) {
            this.stopRequested = false;
            const pendingPosition = this.pendingPosition;
            this.pendingPosition = undefined;

            if (pendingPosition) {
              this.sendPosition(pendingPosition.fen, pendingPosition.depth);
            }
          }
        }
      });
      this.init();
    }
  }

  private transformSFMessageData(e: MessageEvent<string>) {
    const uciMessage = e?.data ?? e;

    return {
      uciMessage,
      bestMove: uciMessage.match(/bestmove\s+(\S+)/)?.[1],
      ponder: uciMessage.match(/ponder\s+(\S+)/)?.[1],
      positionEvaluation: uciMessage.match(/cp\s+(\S+)/)?.[1],
      possibleMate: uciMessage.match(/mate\s+(\S+)/)?.[1],
      pv: uciMessage.match(/ pv\s+(.*)/)?.[1],
      depth: Number(uciMessage.match(/ depth\s+(\S+)/)?.[1] ?? 0),
      multipv: Number(uciMessage.match(/ multipv\s+(\S+)/)?.[1] ?? 0),
    };
  }

  init() {
    this.stockfish?.postMessage("uci");
    this.stockfish?.postMessage("isready");
    this.onMessage(({ uciMessage }) => {
      if (uciMessage === "readyok") {
        this.isReady = true;
        if (this.pendingPosition) {
          const { fen, depth } = this.pendingPosition;
          this.pendingPosition = undefined;
          this.sendPosition(fen, depth);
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

  evaluatePosition(fen: string, depth = 12) {
    if (depth > 24) depth = 24;

    if (!this.isReady) {
      this.pendingPosition = { fen, depth };
      this.stockfish?.postMessage("isready");
      return;
    }

    if (this.activeSearch) {
      this.pendingPosition = { fen, depth };

      if (!this.stopRequested) {
        this.stopRequested = true;
        this.stockfish?.postMessage("stop");
      }

      return;
    }

    this.sendPosition(fen, depth);
  }

  private sendPosition(fen: string, depth: number) {
    this.activeSearch = true;
    this.stockfish?.postMessage("setoption name MultiPV value 5");
    this.stockfish?.postMessage(`position fen ${fen}`);
    this.stockfish?.postMessage(`go depth ${depth}`);
  }

  stop() {
    this.pendingPosition = undefined;

    if (this.activeSearch && !this.stopRequested) {
      this.stopRequested = true;
      this.stockfish?.postMessage("stop");
    }
  }

  terminate() {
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
