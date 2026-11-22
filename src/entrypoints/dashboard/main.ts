import "#src/assets/main.css";

import { mount } from "svelte";

import App from "./App.svelte";

const target = document.getElementById("app");
if (!target) throw new Error("Missing dashboard mount element");
mount(App, { target });
