import type { ReviewDepth } from "./config";

export type ReviewJobStatus =
  | "queued"
  | "running"
  | "completed"
  | "failed";

export type ReviewJobPhase =
  | "queued"
  | "analyzing"
  | "saving"
  | "completed";


export interface ReviewJobProgress {
  currentMove: number;
  totalMoves: number;
  percent: number;
  currentNodeId: string | null;
  phase: ReviewJobPhase;
}


export interface ReviewJob {
  id: string;
  gameId: string;
  depth: ReviewDepth;
  mainlineSignature: string;
  status: ReviewJobStatus;
  progress: ReviewJobProgress;
  error: string | null;
  createdAt: number;
  startedAt: number | null;
}

export interface ReviewJobExecutionContext {
  depth: ReviewDepth;
  signal: AbortSignal;
  onProgress: (progress: Partial<ReviewJobProgress>) => void;
}

export type ReviewJobExecutor = (
  context: ReviewJobExecutionContext,
) => Promise<void>;

interface InternalReviewJob {
  job: ReviewJob;
  execute: ReviewJobExecutor;
  controller: AbortController | null;
}

const MAX_CONCURRENT_REVIEWS = 2;

class ReviewManager {
  private jobs = new Map<string, InternalReviewJob>();
  private queue: string[] = [];
  private listeners = new Set<() => void>();

  private runningCount = 0;
  private completions = 0;
  getCompletionCount = () => this.completions;
  private notifying = false;
  private snapshot: ReviewJob[] = [];

  subscribe = (listener: () => void) => {
    this.listeners.add(listener);

    return () => {
      this.listeners.delete(listener);
    };
  };

  getSnapshot = (): ReviewJob[] => {
    return this.snapshot;
};

  getJob = (
    gameId: string,
    mainlineSignature: string,
  ): ReviewJob | undefined => {
    const id = this.createJobId(gameId, mainlineSignature);
    return this.jobs.get(id)?.job;
  };

  enqueue = ({
    gameId,
    depth,
    mainlineSignature,
    totalMoves,
    execute,
    
  }: {
    gameId: string;
    depth: ReviewDepth;
    mainlineSignature: string;
    totalMoves: number;
    execute: ReviewJobExecutor;
    
  }): ReviewJob => {
    const id = this.createJobId(gameId, mainlineSignature);

    const existing = this.jobs.get(id);

    // Do not create duplicate queued or running jobs.
    if (
      existing &&
      (existing.job.status === "queued" ||
        existing.job.status === "running")
    ) {
      return existing.job;
    }

    const job: ReviewJob = {
      id,
      gameId,
      depth,
      mainlineSignature,
      status: "queued",
      progress: {
        currentMove: 0,
        totalMoves,
        percent: 0,
        phase: "queued",
        currentNodeId: null,
      },
      error: null,
      createdAt: Date.now(),
      startedAt: null,
    };

    this.jobs.set(id, {
      job,
      execute,
      controller: null,
    });

    this.queue.push(id);

    this.notify();
    this.processQueue();

    return job;
  };

  cancel = (jobId: string) => {
    const entry = this.jobs.get(jobId);

    if (!entry) return;

    if (entry.job.status === "queued") {
      this.queue = this.queue.filter((id) => id !== jobId);
      this.jobs.delete(jobId);

      this.notify();
      this.processQueue();
      return;
    }

    if (entry.job.status === "running" && entry.job.progress.phase !== "saving") {
      // Abort the running analysis. Its finally block releases the slot.
      entry.controller?.abort();
    }
  };

  forgetGame = (gameId: string) => {
    // Remove every signature, including a review that was still being saved.
    for (const [id, entry] of this.jobs) {
      if (entry.job.gameId !== gameId) continue;
      entry.controller?.abort();
      this.jobs.delete(id);
    }
    this.queue = this.queue.filter(id => this.jobs.has(id));
    this.notify();
    this.processQueue();
  };

  removeFinished = (jobId: string) => {
    const entry = this.jobs.get(jobId);

    if (
      !entry ||
      (entry.job.status !== "completed" &&
        entry.job.status !== "failed")
    ) {
      return;
    }

    this.jobs.delete(jobId);
    this.notify();
  };

  private createJobId(
    gameId: string,
    mainlineSignature: string,
  ) {
    return `${gameId}:${mainlineSignature}`;
  }

  private processQueue = () => {
    while (
      this.runningCount < MAX_CONCURRENT_REVIEWS &&
      this.queue.length > 0
    ) {
      const jobId = this.queue.shift();

      if (!jobId) continue;

      const entry = this.jobs.get(jobId);

      if (!entry || entry.job.status !== "queued") {
        continue;
      }

      void this.runJob(entry);
    }
  };

  private runJob = async (entry: InternalReviewJob) => {
    const controller = new AbortController();

    entry.controller = controller;
    entry.job = {
      ...entry.job,
      status: "running",
      startedAt: Date.now(),
      progress: {
        ...entry.job.progress,
        phase: "analyzing",
      },
    };

    this.runningCount += 1;
    this.notify();

    try {
      await entry.execute({
        depth: entry.job.depth,
        signal: controller.signal,

        onProgress: (progress) => {
          if (controller.signal.aborted) return;

          entry.job = {
            ...entry.job,
            progress: {
              ...entry.job.progress,
              ...progress,
            },
          };

          this.notify();
        },
      });

      if (controller.signal.aborted) return;

      this.completions++;
      entry.job = {
        ...entry.job,
        status: "completed",
        progress: {
          ...entry.job.progress,
          percent: 100,
          phase: "completed",
        },
      };
    } catch (error) {
      if (controller.signal.aborted) return;

      entry.job = {
        ...entry.job,
        status: "failed",
        error:
          error instanceof Error
            ? error.message
            : "Game review failed.",
      };
    } finally {
      entry.controller = null;
      this.runningCount = Math.max(0, this.runningCount - 1);

      // If cancellation happened, remove the cancelled job.
      if (controller.signal.aborted) {
        this.jobs.delete(entry.job.id);
      }

      this.notify();
      this.processQueue();
    }
  };

  private notify = () => {
    this.snapshot = Array.from(this.jobs.values())
        .map(({ job }) => job)
        .sort((a, b) => a.createdAt - b.createdAt);

    this.listeners.forEach((listener) => listener());
};
}

export const reviewManager = new ReviewManager();
