import { defineConfig } from "vite";
import tailwind from "@tailwindcss/vite";
import { VitePWA } from "vite-plugin-pwa";
export default defineConfig({
  base: "./",
  plugins: [
    tailwind(),
    VitePWA({
      registerType: "autoUpdate",
      workbox: { globPatterns: ["**/*.{html,js,css,png,svg,webmanifest,zip}"] },
      manifest: {
        name: "TangoJuku",
        short_name: "TangoJuku",
        start_url: "./",
        scope: "./",
        display: "standalone",
        background_color: "#101113",
        theme_color: "#101113",
        icons: [192, 512, 512].map((n, i) => ({
          src: n + ".png",
          sizes: n + "x" + n,
          type: "image/png",
          purpose: i === 2 ? "maskable" : "any",
        })),
      },
    }),
  ],
});
