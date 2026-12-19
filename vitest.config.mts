import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

// Vite 8's ESBuildOptions type omits `jsx`, but the esbuild transform still
// honours it when OXC is disabled. Assigning via a variable avoids a fresh
// object literal's excess-property check.
const esbuildOptions = {
  jsx: "automatic",
  include: /\.(ts|tsx)$/,
} as const;

export default defineConfig({
  // Next sets `jsx: preserve` for its compiler; Vitest needs a real transform.
  // Vite 8 defaults to OXC, which ignores the esbuild JSX option, so fall back
  // to esbuild for the test transform.
  oxc: false,
  esbuild: esbuildOptions,
  resolve: {
    alias: {
      "@": fileURLToPath(new URL(".", import.meta.url)),
    },
  },
  test: {
    environment: "node",
    include: ["**/*.test.{ts,tsx}"],
    exclude: ["node_modules/**", ".next/**"],
  },
});
