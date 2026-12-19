export function analysisHash(fen: string, bottom?: "w" | "b") {
  const params = new URLSearchParams({ analysis: "1", fen });
  if (bottom) params.set("bottom", bottom);
  return `#/play?${params.toString()}`;
}

export function openAnalysis(fen: string, bottom?: "w" | "b") {
  location.hash = analysisHash(fen, bottom);
}
