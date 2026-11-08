import tailwindcss from "@tailwindcss/vite";
import { defineConfig } from "wxt";

export default defineConfig({
    srcDir: "src",
    modules: ["@wxt-dev/module-svelte"],
    vite: () => ({ plugins: [tailwindcss()] }),
    manifest: {
        name: "Qube",
        host_permissions: ["https://api.bilibili.com/*"],
        action: { default_title: "Open Qube" },
    },
});
