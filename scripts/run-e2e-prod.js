"use strict";

/**
 * Reproducible end-to-end entry point: boots the production build on a
 * dedicated port, runs tests/e2e/flows.js against it, then shuts it down.
 * Requires `npm run build` first so the tests never run against a dev server.
 */

const { spawn, spawnSync } = require("node:child_process");
const fs = require("node:fs");
const path = require("node:path");

const ROOT = path.resolve(__dirname, "..");
const PORT = Number(process.env.E2E_PORT || 3100);
const BASE_URL = `http://localhost:${PORT}`;
const BUILD_ID = path.join(ROOT, ".next", "BUILD_ID");
const NEXT_BIN = path.join(ROOT, "node_modules", "next", "dist", "bin", "next");

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function isReachable(url) {
  try {
    const response = await fetch(url, { redirect: "manual" });
    return response.status < 500;
  } catch {
    return false;
  }
}

async function waitForServer(url, timeoutMs = 45000) {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    if (await isReachable(url)) return true;
    await sleep(300);
  }
  return false;
}

function stopServer(child) {
  if (!child || child.exitCode !== null) return;
  if (process.platform === "win32") {
    spawnSync("taskkill", ["/pid", String(child.pid), "/T", "/F"], {
      stdio: "ignore",
    });
  } else {
    child.kill("SIGTERM");
  }
}

async function main() {
  if (!fs.existsSync(BUILD_ID)) {
    console.error(
      "No production build found (.next/BUILD_ID). Run `npm run build` first.",
    );
    process.exit(1);
  }
  if (!fs.existsSync(NEXT_BIN)) {
    console.error("next binary not found; run `npm install` first.");
    process.exit(1);
  }

  const alreadyRunning = await isReachable(BASE_URL);
  if (alreadyRunning) {
    console.error(
      `Port ${PORT} is already serving a server. Stop it (or set E2E_PORT to a free port) so the production build is tested, not a stale process.`,
    );
    process.exit(1);
  }

  console.log(`Starting production server on ${BASE_URL} ...`);
  const server = spawn(process.execPath, [NEXT_BIN, "start", "-p", String(PORT)], {
    cwd: ROOT,
    env: { ...process.env, NODE_ENV: "production" },
    stdio: ["ignore", "pipe", "pipe"],
  });
  let serverOutput = "";
  let stopping = false;
  server.stdout.on("data", (chunk) => {
    serverOutput += chunk.toString();
  });
  server.stderr.on("data", (chunk) => {
    serverOutput += chunk.toString();
  });
  server.on("exit", (code) => {
    // A forced stop during teardown exits non-zero on Windows; not a failure.
    if (!stopping && code !== 0 && code !== null) {
      console.error(`Production server exited with code ${code}:\n${serverOutput}`);
    }
  });

  try {
    const ready = await waitForServer(BASE_URL);
    if (!ready) {
      console.error(`Production server did not become ready.\n${serverOutput}`);
      process.exitCode = 1;
      return;
    }

    const result = await new Promise((resolve) => {
      const runner = spawn(process.execPath, [path.join(ROOT, "tests", "e2e", "flows.js")], {
        cwd: ROOT,
        env: {
          ...process.env,
          E2E_BASE_URL: BASE_URL,
          E2E_SERVER_TIMEOUT_MS: "10000",
        },
        stdio: "inherit",
      });
      runner.on("exit", (code, signal) => resolve({ code, signal }));
      runner.on("error", (error) => resolve({ code: 1, error }));
    });

    if (result.error) {
      console.error("Failed to launch E2E runner:", result.error);
      process.exitCode = 1;
    } else {
      process.exitCode = result.code ?? 1;
    }
  } finally {
    stopping = true;
    stopServer(server);
  }
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
