import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import { VitePWA } from "vite-plugin-pwa";

export default defineConfig({
  plugins: [
    react(),
    tailwindcss(),
    VitePWA({
      registerType: "autoUpdate",
      includeAssets: ["apple-touch-icon.png"],
      // The app moved to /app so the marketing landing page could take over
      // "/" as the homepage (see PRODUCT.md). The installable PWA must only
      // ever claim the /app subtree - a service worker's scope can be
      // narrower than its own script location but never wider, so pinning
      // scope (and the manifest's start_url/scope) to "/app/" guarantees it
      // can never intercept navigation to the public landing page at "/",
      // regardless of which HTML entry happens to load the registration
      // script in this multi-page build.
      scope: "/app/",
      // mcp-login.html (a standalone static page, not part of the React
      // app) must be served as-is - without this, the PWA's service
      // worker treats it as an unknown route and serves the cached app
      // shell (index.html) instead, since that's the default SPA
      // navigation fallback. Workbox matches this against the full
      // request URL (path + query string), not just the pathname, so the
      // regex can't anchor "$" right after ".html" - this page is always
      // reached with query params (client_id, redirect_uri, ...) attached.
      workbox: {
        // Without this, Workbox's default navigateFallback picks the build's
        // root-level index.html (the public marketing page) as the app
        // shell for every navigation inside this SW's /app/ scope, since
        // that's its convention for a single-entry SPA - `scope` only
        // controls which URLs the service worker intercepts, not which
        // cached document it falls back to. That silently broke every
        // navigation into /app/ (e.g. "Get started" -> /app/?mode=signup):
        // the URL changed but the landing page rendered again instead of
        // the React app, since the service worker served the wrong cached
        // HTML for the (query-string-bearing) navigation request.
        navigateFallback: "/app/index.html",
        navigateFallbackDenylist: [/^\/mcp-login\.html/],
      },
      manifest: {
        name: "MyHouse OS",
        short_name: "MyHouse OS",
        description: "Track your home's systems, maintenance, costs, and documents.",
        start_url: "/app/",
        scope: "/app/",
        display: "standalone",
        background_color: "#F5F8F0",
        theme_color: "#16240F",
        icons: [
          { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png" },
          { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png" },
          { src: "/icons/icon-512-maskable.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
        ],
      },
    }),
  ],
  build: {
    rollupOptions: {
      // Three independent HTML entries in one build: the public marketing
      // landing page at the real repo root (see scripts/sync-landing.mjs,
      // which regenerates it from marketing/ before every build/dev run),
      // and the React app, relocated from root to app/ so the landing page
      // could take "/" as the homepage. support-photos.html is the sign-in
      // page that support issues and emails link to for attached photos.
      input: {
        main: "index.html",
        app: "app/index.html",
        supportPhotos: "support-photos.html",
      },
    },
  },
  server: {
    host: true,
    port: 5173,
    strictPort: true,
  },
});
