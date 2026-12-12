import { spawn } from "node:child_process";

const children = [
  spawn(process.execPath, ["sandbox-app/server.mjs"], { stdio: "inherit" }),
  spawn(process.execPath, ["lab-ui/server.mjs"], { stdio: "inherit" })
];

const shutdown = () => {
  for (const c of children) c.kill("SIGINT");
  process.exit(0);
};
process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);