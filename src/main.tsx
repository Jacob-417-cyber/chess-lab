import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { App } from "./App";
import { primeSounds } from "./lib/sound";
import { applyTheme, readTheme } from "./lib/theme";
import "./styles.css";

applyTheme(readTheme());
primeSounds();

const root = document.getElementById("root");
if (root) createRoot(root).render(<StrictMode><App /></StrictMode>);
