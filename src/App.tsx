import { useEffect, useState } from "react";
import { Shell } from "./components/Shell";
import { Home } from "./pages/Home";
import { Puzzles } from "./pages/Puzzles";
import { EndgameDrill, EndgameList } from "./pages/Endgames";
import { PatternDrill, PatternList } from "./pages/Patterns";
import { OpeningDrill, OpeningList } from "./pages/Openings";
import { Play } from "./pages/Play";
import { ProgressPage } from "./pages/Progress";
import { ProgressProvider } from "./state/Progress";

function readRoute() {
  const raw = location.hash.replace(/^#/, "") || "/";
  const [pathPart, queryPart] = raw.split("?");
  const path = (pathPart || "/").startsWith("/") ? pathPart || "/" : `/${pathPart}`;
  return { path, params: new URLSearchParams(queryPart ?? "") };
}

export function App() {
  const [route, setRoute] = useState(readRoute);
  useEffect(() => {
    const onHash = () => setRoute(readRoute());
    window.addEventListener("hashchange", onHash);
    return () => window.removeEventListener("hashchange", onHash);
  }, []);

  const { path, params } = route;
  let page = <Home />;
  if (path === "/puzzles") page = <Puzzles />;
  else if (path === "/endgames") page = <EndgameList />;
  else if (path.startsWith("/endgames/")) page = <EndgameDrill id={decodeURIComponent(path.slice("/endgames/".length))} />;
  else if (path === "/patterns") page = <PatternList />;
  else if (path.startsWith("/patterns/")) page = <PatternDrill id={decodeURIComponent(path.slice("/patterns/".length))} />;
  else if (path === "/openings") page = <OpeningList />;
  else if (path.startsWith("/openings/")) page = <OpeningDrill id={decodeURIComponent(path.slice("/openings/".length))} />;
  else if (path === "/play") {
    page = (
      <Play
        key={params.toString()}
        startFen={params.get("fen") ?? undefined}
        startAnalysis={params.get("analysis") === "1"}
        startBottom={params.get("bottom") === "b" ? "b" : params.get("bottom") === "w" ? "w" : undefined}
      />
    );
  } else if (path === "/progress") page = <ProgressPage />;

  return (
    <ProgressProvider>
      <Shell path={path}>{page}</Shell>
    </ProgressProvider>
  );
}
