# TaHub Hybrid Automation Template

End-to-end test automation framework for **TaHub** web workspaces and native desktop dialogs using **Playwright + Appium Windows Driver + Cucumber TypeScript**.

---

## Stack

| Layer | Technology |
|---|---|
| Web automation | Playwright (CDP connect to TaHub browser) |
| Desktop automation | Appium Windows Driver (wraps WinAppDriver internally) |
| Test framework | Cucumber-JS 13.3.0 (BDD / Gherkin) |
| Language | TypeScript (ts-node transpile-only) |
| Reporting | cucumber-html-reporter (Bootstrap HTML) + optional Allure |

---

## Prerequisites

- **Windows** machine or CI agent
- **Node.js** 18+
- **Google Chrome** at `C:\Program Files\Google\Chrome\Application\chrome.exe`
- **Microsoft Edge** (optional) at `C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe`
- **TaHub** (`TaLaunch.exe`) installed at the path set in `TALAUNCH_PATH`
- **Appium Windows Driver** — installed automatically via `npm install` (project-local, no global install needed)

---

## Getting Started

```bash
npm install
```

---

## Running Tests

### Web sample
```bash
npm run test:websample
```
### Desktop sample — native dialogs via Appium Windows Driver
```bash
npm run test:desktopsample
```

### Run with Edge browser (default is Chrome)
```bash
npm run test:websample:edge
npm run test:desktopsample:edge
```

---

## Desktop Automation (Appium Windows Driver)

> **Run the test runner as Administrator.** Appium inherits the elevation from the parent process — TA2000 native dialogs (`#32770`) are owned by elevated processes and are invisible to non-admin UIA access.

To start Appium manually from an admin terminal:

```bash
npx appium --port 4724 --use-drivers=windows --relaxed-security
```

### How it works

- `AppiumDriver.ts` spawns Appium on the configured port (default `4724`, override with `APPIUM_PORT`) and polls until ready
- A **Root session** (`appium:app: 'Root'`) attaches to the entire desktop
- Dialogs and buttons are located using **raw axios HTTP** calls to the Appium REST API (`POST /session/{id}/elements` with `{using: 'name', value: '...'}`)
- Button clicks within a dialog use scoped child search (`POST /element/{parentId}/elements`) to avoid false matches across other windows
- Native Win32 buttons require a **double-click** (first sets UIA focus, second invokes the action)


---

## Project Structure

```
.
├─ features/
│  ├─ Application1/                    # Feature folder for your first application (.gitkeep)
│  ├─ Application2/                    # Feature folder for your second application (.gitkeep)
│  └─ sample/                          # Sample features (placeholders only)
├─ env/                                # Per-workspace env files (git-ignored; *.example committed)
│  ├─ ExampleWorkspace/.env.ENV.example
│  └─ Database/.env.ENV.example
├─ specs/                              # Test plans / specs (kept via .gitkeep)
├─ src/
│  ├─ drivers/                         # Appium server lifecycle + shared singleton
│  ├─ models/                          # Cucumber JSON report interfaces
│  ├─ pages/
│  │  ├─ common/                       # TaHub.page, TA2000Desktop.page, AWDPortalLogin.page
│  │  ├─ example/exampleWorkspace.page.ts   # Example page object (dummy selectors)
│  │  ├─ Application1/                 # Page objects for application 1 (.gitkeep)
│  │  └─ Application2/                 # Page objects for application 2 (.gitkeep)
│  ├─ steps/
│  │  ├─ common/                       # TaHub + AWD login steps
│  │  ├─ example/example.steps.ts      # Example steps showing the pattern
│  │  ├─ Application1/                 # Steps for application 1 (.gitkeep)
│  │  └─ Application2/                 # Steps for application 2 (.gitkeep)
│  ├─ scripts/coverageReport.cjs       # Feature coverage report (HTML + Markdown)
│  ├─ support/                         # hooks, utils (incl. Xray helpers), config, world, db-helper, reporters
│  ├─ utils/logger.ts
│  └─ types/
├─ .claude/
│  ├─ agents/                          # playwright-test-planner / generator / healer
│  └─ skills/                          # coverage, upload-jira-tests, playwright-cli
├─ .github/workflows/ui-automation.yml # Manually triggered UI run
├─ .vscode/mcp.json                    # MCP server config (entries commented out)
├─ registry/                           # Chrome/Edge CDP registry tweaks
├─ .env.example
├─ cucumber.js                         # Profiles: default, websample, desktopsample, example
├─ htmlReportGenerator.cjs
└─ package.json
```

---

## Using this template

1. **Clone/copy** this folder into a new repository and rename the package in `package.json`.
2. **Install**: `npm install` (use `npm ci` in CI). If your organisation uses a private npm registry, configure it in your own `.npmrc` (not committed).
3. **Create env files**: copy `.env.example` to `.env`, and `env/ExampleWorkspace/.env.ENV.example` to `env/<YourWorkspace>/.env.<ENV>`. Fill in credentials, `TALAUNCH_PATH`, etc. Real env files are git-ignored.
4. **Set run selection** with `WORKSPACE` and `ENV` (these choose `env/<WORKSPACE>/.env.<ENV>`).
5. **Add your pages/steps**: copy `src/pages/example/exampleWorkspace.page.ts` and `src/steps/example/example.steps.ts`, replace the dummy selectors, tab titles and frame names.
6. **Write features** under `features/<area>/`. Replace `<PLACEHOLDER>` values in `features/sample/*.feature` with real data (keep secrets in env vars, never in features).
7. **Add a profile** in `cucumber.js` and an npm script for your area.
8. **CI**: edit `.github/workflows/ui-automation.yml` (runner label) and add the referenced secrets (`TAHUB_USERNAME`, `TAHUB_PASSWORD`, `XRAY_CLIENT_ID`, ...) in repository settings.
9. Apply `registry/*.reg` only after editing the paths to match your machine.

---

## Naming convention

`Application1` and `Application2` are generic placeholders. Rename them to your real applications; the name appears only as folder names:

- `src/pages/<ApplicationN>/` - page objects
- `src/steps/<ApplicationN>/` - step definitions
- `features/<ApplicationN>/` - feature files

### Adding a new application

1. Create `src/pages/<NewApp>/`, `src/steps/<NewApp>/` and `features/<NewApp>/`.
2. Copy `src/pages/example/exampleWorkspace.page.ts` and `src/steps/example/example.steps.ts` into them and replace the dummy selectors, tab titles and frame names.
3. Add `env/<NewApp>/.env.<ENV>` (copy `env/ExampleWorkspace/.env.ENV.example`) and run with `WORKSPACE=<NewApp> ENV=<ENV>`.
4. Add a profile in `cucumber.js` and an `npm run` script for it.

---

## Claude agents and skills

| Item | Purpose |
|---|---|
| `.claude/agents/playwright-test-planner` | Explores the live TaHub page over CDP and writes a test plan into `specs/` |
| `.claude/agents/playwright-test-generator` | Turns a plan into Cucumber features and step definitions |
| `.claude/agents/playwright-test-healer` | Runs failing tests, diagnoses and fixes them |
| `.claude/skills/coverage` | Runs `npm run coverage` and summarises automation status per scenario |
| `.claude/skills/upload-jira-tests` | Creates Xray Test issues from a feature file and tags the scenarios (`/upload-jira-tests <feature path>`) |
| `.claude/skills/playwright-cli` | Reference for driving a browser with `playwright-cli` |

### Coverage report

`npm run coverage` runs `src/scripts/coverageReport.cjs` and writes HTML + Markdown into `reports/`. It counts the tags `@automated`, `@notautomated`, `@in-progress` and `@skip`. Configure it with environment variables: `COVERAGE_FEATURE_DIR` (default `features`), `COVERAGE_REPORT_TITLE`, `COVERAGE_REPORT_NAME` (default `coverage-report`), `COVERAGE_JIRA_PREFIX` (default `PROJ`), `COVERAGE_TC_PREFIX` (default `TC`) and `COVERAGE_SKIP_SCENARIOS`.

---

## Configuration

### Browser selection (`DEFAULT` env var)

| `DEFAULT` | Browser | Exe path |
|---|---|---|
| `chrome` (default) | Google Chrome | `C:\Program Files\Google\Chrome\Application\chrome.exe` |
| `edge` | Microsoft Edge | `C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe` |

### Key environment variables

| Variable | Default | Description |
|---|---|---|
| `DEFAULT` | `chrome` | CDP browser: `chrome` or `edge` |
| `BROWSER` | `TAHub` | Always `TAHub` (no standalone mode) |
| `WORKSPACE` | - | Folder name under `env/`; with `ENV` selects `env/<WORKSPACE>/.env.<ENV>` |
| `ENV` | - | Environment suffix of the env file (e.g. `DEV`) |
| `TALAUNCH_PATH` | `C:/Program Files/TaHub/TaLaunch.exe` | TaHub launcher path |
| `CDP_USER_DATA_DIR` | `C:/dev/ChromeforCDP/UserData` | Browser profile used for remote debugging |
| `APPIUM_PORT` | `4724` | Appium Windows Driver port |
| `USE_ALLURE` | `false` | Add the Allure reporter |
| `ExecutionKey` | - | Xray Test Execution key for result import |
| `TAHUB_USERNAME` / `TAHUB_PASSWORD` | - | TaHub login |
| `AWD_USERNAME` / `AWD_PASSWORD` / `AWD_HOST` | - | AWD portal login |
| `ENABLE_DB_VALIDATION` | `false` | Enable PostgreSQL event validation |
| `ENABLE_DESKTOP_VALIDATION` | `false` | Start Appium server in BeforeAll hook |
| `XRAY_CLIENT_ID` | — | Xray Cloud client ID (used by `importJSONResultsToJiraXray`) |
| `XRAY_CLIENT_SECRET` | — | Xray Cloud client secret |

### JIRA / Xray credentials

`importJSONResultsToJiraXray()` authenticates with Xray Cloud using `XRAY_CLIENT_ID` and `XRAY_CLIENT_SECRET`.

**Local execution** — create a `.env` file at the project root (not committed to git):

```
XRAY_CLIENT_ID=<your-client-id>
XRAY_CLIENT_SECRET=<your-client-secret>
```

**CI/CD** — add `XRAY_CLIENT_ID` and `XRAY_CLIENT_SECRET` as GitHub repository secrets. The workflow (`ui-automation.yml`) injects them automatically.

---

## Reporting

Reports land in `reports/`:
- `cucumber_report_{timestamp}_.html` — Bootstrap HTML (auto-generated after each run)
- `allure-results/` — Raw Allure data (run `npm run allure` to serve)

---

## Known issue

`src/support/custom-world.ts` imports the ESM-only `@cucumber/messages` from CommonJS, which may produce TS1479 on a full `tsc` typecheck. Runs are unaffected because `cucumber.js` uses `ts-node/register/transpile-only`.

---

## CI (GitHub Actions)

See [`.github/workflows/ui-automation.yml`](.github/workflows/ui-automation.yml) - manually triggered (`workflow_dispatch`). All credentials are read via `${{ secrets.NAME }}`; set the runner label for your self-hosted Windows runner.

Secrets the workflow expects: `TAHUB_USERNAME`, `TAHUB_PASSWORD`, `AWD_USERNAME`, `AWD_PASSWORD`, `XRAY_CLIENT_ID`, `XRAY_CLIENT_SECRET`, `DB_USER`, `DB_PASSWORD`. Inputs: `tag`, `workspace`, `environment`, `execution_key`.
