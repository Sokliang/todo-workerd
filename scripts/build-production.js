const fs = require("fs");
const path = require("path");
const { execFileSync } = require("child_process");

const ROOT = path.resolve(__dirname, "..");
const WORKERD = path.join(ROOT, "workerd");
const DIST = path.join(ROOT, "dist", "TodoPlatform");
const APP = path.join(DIST, "app");
const FRONTEND = path.join(APP, "frontend");

function ensureFile(filePath) {
  if (!fs.existsSync(filePath)) {
    throw new Error(`Required file not found: ${filePath}`);
  }
}

async function bundleWorker() {
  const esbuild = require(path.join(WORKERD, "node_modules", "esbuild"));

  await esbuild.build({
    entryPoints: [path.join(WORKERD, "src", "index.ts")],
    outfile: path.join(APP, "worker.js"),
    bundle: true,
    minify: true,
    format: "esm",
    platform: "neutral",
    target: "es2022",
    external: ["cloudflare:workers"],
    loader: {
      ".sql": "text",
    },
  });
}

async function buildFrontend() {
  const esbuild = require(path.join(WORKERD, "node_modules", "esbuild"));

  fs.mkdirSync(FRONTEND, { recursive: true });

  await esbuild.build({
    entryPoints: [path.join(ROOT, "frontend", "app.js")],
    outfile: path.join(FRONTEND, "app.js"),
    bundle: true,
    minify: true,
    format: "iife",
    platform: "browser",
    target: "es2020",
    legalComments: "none",
  });

  await esbuild.build({
    entryPoints: [path.join(ROOT, "frontend", "style.css")],
    outfile: path.join(FRONTEND, "style.css"),
    bundle: true,
    minify: true,
    legalComments: "none",
  });
}

function buildServiceWrapper() {
  const source = path.join(__dirname, "service-source");

  execFileSync(
    "dotnet",
    [
      "publish",
      path.join(source, "TodoPlatformService.csproj"),
      "--configuration",
      "Release",
      "--output",
      APP,
      "--self-contained",
      "true",
      "-p:PublishSingleFile=true",
      "-p:PublishTrimmed=false",
    ],
    {
      cwd: source,
      stdio: "inherit",
      windowsHide: true,
    },
  );
}

async function copyProductionFiles() {
  const esbuild = require(path.join(WORKERD, "node_modules", "esbuild"));
  const runtime = path.join(
    WORKERD,
    "node_modules",
    "@cloudflare",
    "workerd-windows-64",
    "bin",
    "workerd.exe",
  );

  ensureFile(runtime);
  ensureFile(path.join(WORKERD, "wrangler.production.jsonc"));
  ensureFile(path.join(ROOT, "frontend", "index.html"));

  fs.copyFileSync(runtime, path.join(APP, "workerd.exe"));
  fs.copyFileSync(
    path.join(WORKERD, "wrangler.production.jsonc"),
    path.join(DIST, "config", "wrangler.production.jsonc"),
  );

  const scripts = [
    "start.ps1",
    "stop.ps1",
    "backup.ps1",
    "update.ps1",
    "enable-autostart.ps1",
    "disable-autostart.ps1",
  ];
  const scriptDir = path.join(APP, "scripts");
  fs.mkdirSync(scriptDir, { recursive: true });

  for (const script of scripts) {
    fs.copyFileSync(
      path.join(__dirname, script),
      path.join(scriptDir, script),
    );
  }

  for (const batch of [
    "start.bat",
    "stop.bat",
    "backup.bat",
    "update.bat",
    "enable-autostart.bat",
    "disable-autostart.bat",
  ]) {
    fs.copyFileSync(
      path.join(__dirname, batch),
      path.join(DIST, batch),
    );
  }

  fs.mkdirSync(FRONTEND, { recursive: true });
  fs.copyFileSync(
    path.join(ROOT, "frontend", "index.html"),
    path.join(FRONTEND, "index.html"),
  );

  const configSource = [
    "const apiBaseUrl = window.location.origin;",
    "window.CONFIG = {",
    "  API_BASE_URL: apiBaseUrl,",
    "  WS_BASE_URL: apiBaseUrl.replace(/^http/, \"ws\"),",
    "};",
  ].join("\n");
  const configResult = await esbuild.transform(configSource, {
    minify: true,
    format: "iife",
    target: "es2020",
  });

  fs.writeFileSync(
    path.join(FRONTEND, "config.js"),
    configResult.code,
  );
}

function writeInstallationFiles() {
  const workerdPackage = JSON.parse(
    fs.readFileSync(path.join(WORKERD, "package.json"), "utf8"),
  );
  const runtimePackage = JSON.parse(
    fs.readFileSync(
      path.join(
        WORKERD,
        "node_modules",
        "@cloudflare",
        "workerd-windows-64",
        "package.json",
      ),
      "utf8",
    ),
  );

  fs.writeFileSync(
    path.join(DIST, "version.json"),
    `${JSON.stringify({
      version: workerdPackage.version,
      runtime: "workerd",
      runtimeVersion: runtimePackage.version,
    }, null, 2)}\n`,
  );

  fs.writeFileSync(
    path.join(DIST, "config", "production.env"),
    [
      "TODO_PLATFORM_HOST=127.0.0.1",
      "TODO_PLATFORM_PORT=8787",
      "",
    ].join("\n"),
  );
}

async function main() {
  fs.rmSync(DIST, { recursive: true, force: true });
  fs.mkdirSync(path.join(DIST, "data", "databases"), { recursive: true });
  fs.mkdirSync(path.join(DIST, "data", "durable-objects"), {
    recursive: true,
  });
  fs.mkdirSync(path.join(DIST, "data", "kv"), { recursive: true });
  fs.mkdirSync(path.join(DIST, "data", "queues"), { recursive: true });
  fs.mkdirSync(path.join(DIST, "data", "workerd"), { recursive: true });
  fs.mkdirSync(path.join(DIST, "config"), { recursive: true });
  fs.mkdirSync(path.join(DIST, "logs"), { recursive: true });
  fs.mkdirSync(path.join(DIST, "backups"), { recursive: true });
  fs.mkdirSync(path.join(DIST, "previous-app"), { recursive: true });
  fs.mkdirSync(APP, { recursive: true });

  await bundleWorker();
  await buildFrontend();
  buildServiceWrapper();
  await copyProductionFiles();
  writeInstallationFiles();

  console.log(`Production package created at ${DIST}`);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
