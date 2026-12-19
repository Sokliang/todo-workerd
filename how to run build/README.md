# How to Build Todo Platform

This guide is for a beginner. It explains how to create a production package
from the existing Todo Platform source.

## What a build does

The build command reads the existing project and creates a ready-to-copy
folder:

```text
dist\TodoPlatform\
```

The build:

- Creates a minified `app\worker.js` backend file.
- Minifies the frontend JavaScript and CSS into `app\frontend\`.
- Copies the Windows Workerd runtime to `app\workerd.exe`.
- Copies the production startup, stop, backup, update, and autostart scripts.
- Creates the `data`, `config`, `logs`, `backups`, and `previous-app` folders.
- Creates `version.json`.

The build does **not** start the application.

## Before you start

You need:

- This repository on your computer.
- Node.js and npm installed.
- The repository dependencies already installed.

The repository already contains `workerd\node_modules` on this computer. On a
different computer, install the exact dependencies before building:

```bat
cd C:\Users\ASUS\Desktop\AR\Work\todo-clean\workerd
npm ci
```

Do not run `npm install` unless the dependency files have changed.

## Build the production package

Open **Command Prompt** or **PowerShell**.

Change to the repository root:

```bat
cd C:\Users\ASUS\Desktop\AR\Work\todo-clean
```

Run:

```bat
npm run build
```

When it succeeds, the last line is:

```text
Production package created at C:\Users\ASUS\Desktop\AR\Work\todo-clean\dist\TodoPlatform
```

The build is complete when this line appears and the command returns without
an error.

## What is inside the package

```text
dist\TodoPlatform\
│
├── app\
│   ├── frontend\       Production frontend files
│   ├── scripts\        PowerShell helper scripts
│   ├── worker.js       Minified production backend
│   └── workerd.exe     Windows production runtime
│
├── data\
│   ├── databases\
│   ├── durable-objects\
│   ├── kv\
│   ├── queues\
│   └── workerd\        Actual Workerd state directory
│
├── config\
│   ├── production.env
│   └── wrangler.production.jsonc
│
├── logs\
├── backups\
├── previous-app\
├── start.bat
├── stop.bat
├── backup.bat
├── update.bat
├── enable-autostart.bat
├── disable-autostart.bat
└── version.json
```

`data\workerd` is the actual state directory used by Workerd. The four
feature folders shown under `data` are logical folders from the installation
layout. The installed Workerd version currently stores all local service state
in one `--data-dir`, so it cannot split Durable Objects, KV, and Queues into
separate physical directories.

The optional `enable-autostart.bat` command creates a true Windows service
named `TodoPlatform`:

- The service has startup type `Automatic`.
- It starts Todo Platform when Windows boots.
- Windows sends a stop request to the service before shutdown.
- The service runs `stop.bat` so Workerd closes its storage safely.

`disable-autostart.bat` stops and removes the Windows service. The command
requests administrator permission through UAC.

The startup script supports installation folders with spaces in their names,
such as `C:\Users\Customer\Desktop\Todo Platform`.

## Start and stop the built package

Start:

```bat
cd C:\Users\ASUS\Desktop\AR\Work\todo-clean\dist\TodoPlatform
start.bat
```

Open:

```text
http://127.0.0.1:8787
```

Stop:

```bat
stop.bat
```

Do not use `npm run dev` for the production package. `npm run dev` is the
development Wrangler server.

## Check the build

Run the TypeScript check:

```bat
npm run typecheck
```

Run the existing manager syntax test:

```bat
npm run test
```

These checks are separate from the build. A successful build does not replace
the need to run them.

## Customer configuration

The production package contains:

```text
config\production.env
```

The default values are:

```text
TODO_PLATFORM_HOST=127.0.0.1
TODO_PLATFORM_PORT=8787
```

Edit this file only when the customer needs a different local host or port.
Keep `config\wrangler.production.jsonc` and the application files separate:

- `app\` can be replaced during an update.
- `data\` must be kept.
- `config\` must be kept.

## Development is separate

The production build does not change the development server or development
state.

Development commands are still run from `workerd\`:

```bat
cd C:\Users\ASUS\Desktop\AR\Work\todo-clean\workerd
npm run dev
```

Development data remains under the existing `.wrangler\state\dev` area.
Production data remains under `dist\TodoPlatform\data\workerd`.

## Common problems

### `npm` is not recognized

Node.js or npm is not available in the current Command Prompt. Install Node.js,
open a new Command Prompt, and try again.

### `Required file not found`

The build could not find one of the source files or the installed Workerd
runtime. Run `npm ci` from `workerd\`, then run the build again.

### The build succeeds but startup fails

Check:

```text
dist\TodoPlatform\logs\workerd-error.log
```

Also check that `config\production.env` contains a valid host and port.

## Build again after a source change

Run:

```bat
cd C:\Users\ASUS\Desktop\AR\Work\todo-clean
npm run build
```

The build replaces only `dist\TodoPlatform`. It does not modify a running
customer installation.

For a safe update test, follow:

```text
TEST_SMALL_UPDATE.md
```
