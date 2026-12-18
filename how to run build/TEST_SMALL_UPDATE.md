# Test a Small Update Safely

This guide uses a copy of the production package. It does **not** update your
real customer installation.

The test makes a tiny frontend change, builds a new package, installs it into
the test copy, and checks that customer data remains.

## Important

- Use the test folder only.
- Do not run the update command against a real customer installation until
  this test has succeeded.
- The test copy has its own `data`, `config`, `logs`, and backups.
- The test update keeps the current version number `1.0.0`. This is enough to
  test the update process, but a real release should use a new version number.

## Step 1: Make a tiny source change

Open:

```text
frontend\index.html
```

Find:

```html
<title>Todo Room</title>
```

Change it to:

```html
<title>Todo Room - Update Test</title>
```

Save the file.

This is only a test change. You can restore the original title after the test.

## Step 2: Build the new package

Open Command Prompt and run:

```bat
cd C:\Users\ASUS\Desktop\AR\Work\todo-clean
npm run build
```

The new package is created at:

```text
dist\TodoPlatform
```

## Step 3: Create an isolated test installation

The test installation must be separate from the package used for the update.

Run:

```bat
cd C:\Users\ASUS\Desktop\AR\Work\todo-clean
Copy-Item -Recurse -Force .\dist\TodoPlatform .\dist\TodoPlatform-test
```

The command above uses PowerShell syntax. If you are in Command Prompt, open
PowerShell and run it there.

The test installation is:

```text
dist\TodoPlatform-test
```

## Step 4: Add a data marker

A marker proves that the update did not delete customer data.

In PowerShell, run:

```powershell
Set-Content -LiteralPath ".\dist\TodoPlatform-test\data\customer-marker.txt" -Value "keep this data"
```

You can also create this file manually in:

```text
dist\TodoPlatform-test\data\
```

## Step 5: Run the update against the test installation

The update package is `dist\TodoPlatform`. The installation being updated is
`dist\TodoPlatform-test`.

Run:

```bat
cd C:\Users\ASUS\Desktop\AR\Work\todo-clean\dist\TodoPlatform-test
update.bat C:\Users\ASUS\Desktop\AR\Work\todo-clean\dist\TodoPlatform
```

The update script:

1. Stops the test application.
2. Creates a timestamped backup under `TodoPlatform-test\backups`.
3. Saves the current `app` under `previous-app`.
4. Replaces `app` with the newly built application.
5. Keeps `data` and `config`.
6. Starts the test application.

If the command returns an error, read the message and check:

```text
dist\TodoPlatform-test\logs\workerd-error.log
```

## Step 6: Check that data was kept

Open:

```text
dist\TodoPlatform-test\data\customer-marker.txt
```

It should still contain:

```text
keep this data
```

If the marker is missing, stop the test and do not use the update process on a
real customer installation.

## Step 7: Check the new frontend

Open:

```text
http://127.0.0.1:8787
```

The browser tab title should be:

```text
Todo Room - Update Test
```

The application should load and the health endpoint should respond:

```text
http://127.0.0.1:8787/api/health
```

You can also run:

```bat
curl.exe http://127.0.0.1:8787/api/health
```

The response should contain `"environment":"production"`.

## Step 8: Stop the test installation

Run:

```bat
cd C:\Users\ASUS\Desktop\AR\Work\todo-clean\dist\TodoPlatform-test
stop.bat
```

## Step 9: Restore the original source

Change `frontend\index.html` back to:

```html
<title>Todo Room</title>
```

Run the build again if you need a clean package with the original title:

```bat
cd C:\Users\ASUS\Desktop\AR\Work\todo-clean
npm run build
```

The test folder can remain for future tests. It is not a real customer
installation.

## What to inspect after a real update

Before updating a real customer:

- Confirm `data` and `config` are kept.
- Confirm the backup folder contains `data`, `config`, `version.json`, and
  `backup.json`.
- Confirm `previous-app` contains the previous application.
- Confirm the new version starts and the health endpoint responds.
- Confirm an existing account and Todo list still work.

If a database migration cannot be reversed, restore the database backup only
after stopping the application and following the backup restoration procedure.
