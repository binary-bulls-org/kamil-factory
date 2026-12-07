import path from "node:path";
import { fileURLToPath } from "node:url";

import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

const frontendRoot = path.dirname(fileURLToPath(import.meta.url));
const testsRoot = path.resolve(frontendRoot, "../tests/frontend");
const backendUrl = process.env.VITE_BACKEND_URL || "http://127.0.0.1:8000";

/**
 * Tests live outside this folder (in ../tests/frontend), where there is no
 * node_modules. Resolve their bare imports ("react", "vitest", ...) as if
 * they were imported from inside the frontend.
 */
function resolveTestDependencies() {
  const anchor = path.join(frontendRoot, "src", "main.jsx");
  return {
    name: "resolve-test-dependencies",
    enforce: "pre",
    async resolveId(source, importer, options) {
      if (!importer || !importer.startsWith(testsRoot)) return null;
      if (source.startsWith(".") || source.startsWith("/") || source.startsWith("@/") || source.startsWith("\0")) {
        return null;
      }
      return this.resolve(source, anchor, { ...options, skipSelf: true });
    },
  };
}

export default defineConfig({
  plugins: [react(), resolveTestDependencies()],
  resolve: {
    alias: { "@": path.join(frontendRoot, "src") },
  },
  server: {
    port: 5173,
    proxy: {
      "/api": { target: backendUrl },
      "/admin": { target: backendUrl },
      "/django-static": { target: backendUrl },
    },
    fs: { allow: [frontendRoot, testsRoot] },
  },
  test: {
    root: frontendRoot,
    dir: testsRoot,
    include: [path.join(testsRoot, "**/*.test.{js,jsx}")],
    environment: "jsdom",
    globals: true,
    setupFiles: [path.join(testsRoot, "setup.js")],
    css: false,
    server: { deps: { inline: [/tests\/frontend/] } },
  },
});
