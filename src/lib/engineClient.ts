import { Engine, type SearchResult } from "./engine";

type Job = { id: number; fen: string; depth: number; movetime: number; skill: number };

let worker: Worker | null = null;
let failed = false;
let seq = 0;
const pending = new Map<number, (result: SearchResult) => void>();
let fallback: Engine | null = null;

function local(job: Job): SearchResult {
  fallback ??= new Engine();
  try {
    return fallback.search(job.fen, { depth: job.depth, movetime: job.movetime, skill: job.skill });
  } catch {
    return { uci: "", cp: 0, mate: null, depth: 0, pv: [] };
  }
}

function getWorker(): Worker | null {
  if (failed) return null;
  if (worker) return worker;
  try {
    worker = new Worker(new URL("../engine.worker.ts", import.meta.url), { type: "module" });
    worker.onmessage = (event: MessageEvent<{ id: number; result: SearchResult }>) => {
      const resolve = pending.get(event.data.id);
      if (!resolve) return;
      pending.delete(event.data.id);
      resolve(event.data.result);
    };
    worker.onerror = () => {
      failed = true;
      for (const [id, resolve] of pending) {
        pending.delete(id);
        resolve({ uci: "", cp: 0, mate: null, depth: 0, pv: [] });
      }
    };
    return worker;
  } catch {
    failed = true;
    return null;
  }
}

export function engineGo(fen: string, opts: { depth: number; movetime: number; skill: number }): Promise<SearchResult> {
  const id = ++seq;
  const job = { id, fen, ...opts };
  const thread = getWorker();
  if (!thread) return Promise.resolve(local(job));
  return new Promise((resolve) => {
    const timer = window.setTimeout(() => {
      if (!pending.has(id)) return;
      pending.delete(id);
      resolve(local(job));
    }, opts.movetime + 700);
    pending.set(id, (result) => {
      window.clearTimeout(timer);
      resolve(result);
    });
    thread.postMessage(job);
  });
}
