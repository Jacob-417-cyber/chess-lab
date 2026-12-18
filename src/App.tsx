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

function readPath() {
  const raw = (location.hash.replace(/^#/, "") || "/").split("?")[0] || "/";
  return raw.startsWith("/") ? raw : `/${raw}`;
}

export function App() {
  const [path, setPath] = useState(readPath);
  useEffect(() => {
    const onHash = () => setPath(readPath());
    window.addEventListener("hashchange", onHash);
    return () => window.removeEventListener("hashchange", onHash);
  }, []);

  let page = <Home />;
  if (path === "/puzzles") page = <Puzzles />;
  else if (path === "/endgames") page = <EndgameList />;
  else if (path.startsWith("/endgames/")) page = <EndgameDrill id={decodeURIComponent(path.slice("/endgames/".length))} />;
  else if (path === "/patterns") page = <PatternList />;
  else if (path.startsWith("/patterns/")) page = <PatternDrill id={decodeURIComponent(path.slice("/patterns/".length))} />;
  else if (path === "/openings") page = <OpeningList />;
  else if (path.startsWith("/openings/")) page = <OpeningDrill id={decodeURIComponent(path.slice("/openings/".length))} />;
  else if (path === "/play") page = <Play />;
  else if (path === "/progress") page = <ProgressPage />;

  return (
    <ProgressProvider>
      <Shell path={path}>{page}</Shell>
    </ProgressProvider>
  );
}
