// The build of the app.
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";
import { canvasCopy } from "./scripts/canvas-dev.ts";
import { deployment } from "./scripts/deployment-plugin.ts";
import { LOCAL_PORT, localToken, tokenFile } from "./scripts/local-token.ts";
import { widgets } from "./scripts/widgets-dev.ts";

// One port for the development server and for `vite preview`, which neither moves off quietly:
// the local deployment configuration names the origin. NOVATRAIL_PORT names another, for a second
// server in one container, whose widgets' domain is on the port after it.
const port = Number(process.env.NOVATRAIL_PORT || LOCAL_PORT);
const widgetsPort = port + 1;

// The paths of api — its services and the files of packages' device parts — which a local run sends
// to a local api: in deployment.local.json api is app's own origin, so that both layers of the CSP
// let them through as 'self'. The local api is api's devcontainer by its name on the Docker
// network novatrail-api, which app's container joins too, or wherever NOVATRAIL_API
// says. Plain HTTP: api's development server has no TLS, the requests stay on the Docker network of
// this machine, and a release's build has no proxy.
const apiTarget = process.env.NOVATRAIL_API || "http://api:8080"; // NOSONAR: plain HTTP, see above
const proxy = {
  "^/novatrail\\.": { target: apiTarget, changeOrigin: true },
  "^/packages/": { target: apiTarget, changeOrigin: true },
};

export default defineConfig(({ command, isPreview }) => {
  // A working copy of canvas, on the development server alone, by `just dev-canvas`;
  // `just dev` clears the variable, and neither the build nor `vite preview` reads it.
  const folder = process.env.NOVATRAIL_CANVAS;
  const copy = command === "serve" && isPreview !== true && folder ? canvasCopy(folder) : undefined;
  return {
    // The route to api's development token and the widgets' domain, on the development server alone.
    plugins: [
      react(),
      deployment({ widgetsPort }),
      localToken(tokenFile()),
      widgets(apiTarget, widgetsPort),
    ],
    resolve: { alias: copy?.aliases ?? [] },
    // No fallback to index.html for a path that is not there, as on a hosting with no rules: the
    // screens live in the hash, and a missing /deployment.json answers 404, not the page.
    appType: "mpa",
    build: {
      // Not dist/: that folder holds the files of a release alone.
      outDir: "build",
      emptyOutDir: true,
      // lightningcss, Vite's default, handles nothing that ships.
      cssMinify: "esbuild",
      // No data: addresses, which the CSP does not allow.
      assetsInlineLimit: 0,
    },
    server: {
      host: "127.0.0.1",
      port,
      strictPort: true,
      // Without a list, the development server would hand out the whole repository. NOTICE and
      // LICENSE the page of notices takes in as text.
      fs: {
        strict: true,
        allow: [
          "index.html",
          "src",
          "node_modules",
          "NOTICE",
          "LICENSE",
          ...(copy ? [copy.allow] : []),
        ],
      },
      proxy,
    },
    preview: {
      host: "127.0.0.1",
      port,
      strictPort: true,
      proxy,
    },
  };
});
