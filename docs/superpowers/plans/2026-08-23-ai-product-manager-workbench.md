# AI Product Manager Workbench Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build and deploy a real, persistent AI product manager workbench that securely calls the configured Coze workflow.

**Architecture:** A dependency-light Node.js server serves a responsive vanilla web application and exposes two same-origin endpoints for connection checks and workflow execution. The browser stores only non-sensitive project, task, and version data; the server reads the Coze workflow ID and PAT from platform environment variables and never returns them to the browser.

**Tech Stack:** Node.js 20+, native HTTP server and test runner, HTML, CSS, ES modules, Coze Workflow API, Playwright for browser acceptance checks.

---

### Task 1: Runtime and secure workflow client

**Files:**
- Create: `package.json`
- Create: `server.js`
- Create: `src/coze-client.js`
- Test: `tests/coze-client.test.js`

- [ ] Write tests for request construction, success parsing, follow-up, risk, empty output, timeout, cancellation, and authorization error classification.
- [ ] Run `npm test` and confirm the client tests fail because the modules do not exist.
- [ ] Implement `runWorkflow({ project, taskType, input, followUpContext, signal })` and `checkConnection()` using `COZE_WORKFLOW_ID` and `COZE_PAT` from the server environment.
- [ ] Ensure all public error objects contain only user-facing categories and messages, never request headers, credentials, or raw environment data.
- [ ] Run `npm test` and confirm the client tests pass.

### Task 2: Persistent domain store and demo seed

**Files:**
- Create: `public/js/store.js`
- Create: `public/js/demo.js`
- Test: `tests/store.test.js`

- [ ] Write tests for first-run demo seeding, two-project isolation, project editing, deletion, task history, saved versions, single-version deletion, draft persistence, and storage migration.
- [ ] Run `npm test` and confirm the store tests fail before implementation.
- [ ] Implement a versioned localStorage store that never stores workflow credentials.
- [ ] Add the required “零售 AI 客服 MVP” project and a complete demonstration requirement-analysis document with an explicit demonstration banner.
- [ ] Run `npm test` and confirm all store tests pass.

### Task 3: Responsive workbench shell

**Files:**
- Replace: `index.html`
- Create: `public/styles.css`
- Create: `public/js/icons.js`
- Create: `public/js/app.js`

- [ ] Build the deep-plum sidebar, top project bar, five task choices, editable background, task input, execution panel, formal result document, evidence drawer, dialogs, and help center.
- [ ] Use clear text labels for workflow status and SVG icons for secondary actions; avoid gradients, glow, floating decoration, chat bubbles, and nested card clutter.
- [ ] Add the mobile single-column layout with a collapsible project drawer and controls that stay within the viewport.
- [ ] Add accessible labels, keyboard focus states, dialog focus handling, text wrapping, and reduced-motion behavior.
- [ ] Run the application and confirm the demo project renders without console errors at desktop and mobile widths.

### Task 4: Project, task, result, and version interactions

**Files:**
- Modify: `public/js/app.js`
- Create: `public/js/task-config.js`
- Create: `public/js/markdown.js`
- Test: `tests/task-config.test.js`

- [ ] Add project creation, switching, editing, confirmed deletion, project/task search, task history selection, and background isolation.
- [ ] Add dynamic title, description, placeholder, examples, character count, clear action, empty-input validation, submit locking, cancellation, retry, and check-connection actions.
- [ ] Render safe business-document Markdown with headings, lists, tables, and long-line wrapping without injecting HTML.
- [ ] Add copy, save, edit/cancel/save, regenerate, next-task recommendation, evidence drawer, version browsing, version comparison metadata, and confirmed version deletion.
- [ ] Run unit tests and browser smoke checks for all local interactions.

### Task 5: Workflow execution and state machine

**Files:**
- Modify: `server.js`
- Modify: `public/js/app.js`
- Test: `tests/server.test.js`

- [ ] Add `GET /api/connection` and `POST /api/workflow/run` with JSON limits, same-origin responses, cancellation propagation, a bounded timeout, and cache prevention.
- [ ] Map workflow responses to completed, needs-input, risk, insufficient-data, empty-result, connection-error, timeout, and cancelled states.
- [ ] Display the four honest execution stages without a percentage and keep the current input on every non-success path.
- [ ] Ensure an empty response never creates a deliverable and a failed real task never falls back to demo content.
- [ ] Run server and browser tests with stubbed Coze responses for every state.

### Task 6: Platform configuration, deployment, and acceptance

**Files:**
- Modify: `.gitignore`
- Create: `docs/acceptance-2026-08-23.md`

- [ ] Import the local project into Coze Coding and set `COZE_WORKFLOW_ID` plus `COZE_PAT` with the platform secret environment mechanism.
- [ ] Verify the secret values do not appear in source, browser storage, rendered text, test fixtures, Git history, or acceptance screenshots.
- [ ] Preview the application, execute the 17 required acceptance checks at desktop and mobile sizes, and record pass/fail evidence without claiming untested behavior.
- [ ] Commit only the workbench source and documentation to the provided GitHub repository and push the main branch.
- [ ] Deploy after Coze development status is complete, verify the production URL, and report remaining failure conditions such as remote workflow schema changes, token revocation, provider outage, and browser storage clearing.
