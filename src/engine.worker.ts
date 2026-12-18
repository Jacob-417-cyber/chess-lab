import { Engine, type SearchResult } from "./lib/engine";

const engine = new Engine();

self.onmessage = (event: MessageEvent<{ id: number; fen: string; depth: number; movetime: number; skill: number }>) => {
  const { id, fen, depth, movetime, skill } = event.data;
  let result: SearchResult = { uci: "", cp: 0, mate: null, depth: 0, pv: [] };
  try {
    result = engine.search(fen, { depth, movetime, skill });
  } catch {
    result = { uci: "", cp: 0, mate: null, depth: 0, pv: [] };
  }
  self.postMessage({ id, result });
};
