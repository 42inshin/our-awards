// Supabase constructs its socket transport even on the server.
const { spawnSync } = require("node:child_process");
const flags =
  typeof WebSocket === "undefined" ? ["--experimental-websocket"] : [];
const result = spawnSync(
  process.execPath,
  [...flags, require.resolve("next/dist/bin/next"), ...process.argv.slice(2)],
  {
    stdio: "inherit",
    env: flags.length
      ? {
          ...process.env,
          NODE_OPTIONS: (
            (process.env.NODE_OPTIONS || "") + " --experimental-websocket"
          ).trim(),
        }
      : process.env,
  },
);
process.exit(result.status ?? 1);
