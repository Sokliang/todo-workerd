
const { spawn } = require("child_process");
const path = require("path");

const ROOT = path.resolve(__dirname, "..");
const environment = process.argv[2] ?? "dev";
const environmentPorts = {
  dev: 8787,
  staging: 8788,
  production: 8789,
};

if (!["dev", "staging", "production"].includes(environment)) {
  console.error(
    `[ERROR] Unsupported environment "${environment}". Use dev, staging, or production.`,
  );
  process.exit(1);
}

const apps = [
  {
    name: "Todo Backend",
    cwd: path.join(ROOT, "workerd"),
    script: path.join(
      ROOT,
      "workerd",
      "node_modules",
      "wrangler",
      "bin",
      "wrangler.js"
    ),
    args: [
      "dev",
      "--env", environment,
      "--ip", "*",
      "--port", String(environmentPorts[environment]),
      "--persist-to", `.wrangler/state/${environment}`,
    ],
  },
  {
    name: "Todo Frontend",
    cwd: path.join(ROOT, "frontend"),
    script: path.join(
      ROOT,
      "frontend",
      "node_modules",
      "http-server",
      "bin",
      "http-server"
    ),
    args: ["-p", "5500", "-a", "0.0.0.0"],
  },
];

let shuttingDown = false;
const children = new Map();
const restartTimers = new Map();

function startApp(app) {
  if (shuttingDown) return;

  console.log(`[START] ${app.name}`);

  const child = spawn(process.execPath, [app.script, ...app.args], {
    cwd: app.cwd,
    stdio: "inherit",
    windowsHide: true,
  });

  children.set(app.name, child);

  child.on("exit", (code) => {
    console.log(`[EXIT] ${app.name} (code: ${code})`);

    if (children.get(app.name) === child) {
      children.delete(app.name);
    }

    if (shuttingDown) return;

    if (code === 0) {
      console.log(`[STOP] ${app.name} exited normally.`);
      shutdown("child exited normally");
      return;
    }

    console.log(`[RESTART] ${app.name} in 5 seconds...`);

    const timer = setTimeout(() => {
      restartTimers.delete(app.name);
      startApp(app);
    }, 5000);

    restartTimers.set(app.name, timer);
  });

  child.on("error", (error) => {
    console.error(`[ERROR] ${app.name}:`, error);
  });
}

function shutdown(signal) {
  if (shuttingDown) return;

  shuttingDown = true;
  console.log(`[STOP] Received ${signal}. Shutting down apps...`);

  for (const timer of restartTimers.values()) {
    clearTimeout(timer);
  }
  restartTimers.clear();

  const running = [...children.values()];

  if (running.length === 0) {
    process.exit(0);
  }

  let remaining = running.length;

  for (const child of running) {
    child.once("exit", () => {
      remaining--;

      if (remaining === 0) {
        console.log("[STOP] All applications stopped.");
        process.exit(0);
      }
    });

    if (child.pid) {
      child.kill();
    } else {
      remaining--;
    }
  }

  setTimeout(() => {
    console.error("[STOP] Shutdown timeout.");
    process.exit(1);
  }, 10000);
}

process.on("SIGINT", () => shutdown("SIGINT"));
process.on("SIGTERM", () => shutdown("SIGTERM"));

for (const app of apps) {
  startApp(app);
}
