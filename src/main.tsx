import { render } from "solid-js/web";
import "@fontsource-variable/funnel-display";
import "@fontsource-variable/funnel-sans";
import "@fontsource-variable/spline-sans-mono";
import "./styles/base.css";
import "./styles/app.css";
import "./styles/landing.css";
import { App } from "./App.js";

const root = document.getElementById("root");
if (root) render(() => <App />, root);
