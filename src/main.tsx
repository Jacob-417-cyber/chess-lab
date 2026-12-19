import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { App } from "./App";
import { primeSounds } from "./lib/sound";
import "./styles.css";

primeSounds();

const root = document.getElementById("root");
if (root) createRoot(root).render(<StrictMode><App /></StrictMode>);
