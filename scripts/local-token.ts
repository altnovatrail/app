// The development server's route to api's development token. api's `just dev-app` writes a
// Firebase custom token of its development account into the volume novatrail-dev-token, which app's
// container mounts read-only, again every half hour, and removes it when it stops. The
// plugin hands it to the local build's sign-in, src/signin/local.ts, on the development server
// alone: `vite build` and `vite preview` do not know the route.
import { readFileSync } from "node:fs";
import type { Plugin } from "vite";
import { LOCAL_TOKEN_PATH } from "../src/signin/token-path.ts";

/** Where api's `just dev-app` writes the token. */
export const TOKEN_FILE = "/home/vscode/.novatrail-token/custom-token";

/** The port of the development server unless NOVATRAIL_PORT names another. */
export const LOCAL_PORT = 5173;

/** The file of the token: TOKEN_FILE unless NOVATRAIL_TOKEN_FILE names another api's. */
export function tokenFile(): string {
  return process.env.NOVATRAIL_TOKEN_FILE || TOKEN_FILE;
}

/** The plugin of the route; the file is TOKEN_FILE unless given. */
export function localToken(file = TOKEN_FILE): Plugin {
  return {
    name: "app:local-token",
    // `vite preview` resolves serve plugins too, but calls only configurePreviewServer.
    apply: "serve",
    configureServer(server) {
      server.middlewares.use((request, response, next) => {
        if (request.url?.split("?")[0] !== LOCAL_TOKEN_PATH) {
          next();
          return;
        }
        // Read at each request: api writes the file again by a rename, and removes it.
        let token = "";
        try {
          token = readFileSync(file, "utf8").trim();
        } catch {
          // No file: `just dev-app` is not running.
        }
        if (token === "") {
          response.statusCode = 404;
          response.end();
          return;
        }
        response.setHeader("Content-Type", "text/plain; charset=utf-8");
        response.setHeader("Cache-Control", "no-store");
        response.end(token);
      });
    },
  };
}
