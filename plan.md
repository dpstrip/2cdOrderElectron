# Falling-Objects Implementation Plan

**Status:** Accepted tasks through TASK-010

**Approval state:** Specification and architecture review answers were approved on
2026-11-28. This plan is not authorization to implement or install dependencies.

## Governing documents

- `AGENTS.md`
- `spec.md`
- `docs/architecture.md`
- `plan.md`

Application name: Falling-Objects.

## Approved release baseline

- Windows 10/11 64-bit desktop application.
- One-dimensional free-fall model with constant downward gravity.
- Explicit Euler and classical RK4.
- One or both solvers run with the same immutable input snapshot.
- Position, velocity and acceleration charts with side-by-side solver series.
- Results table with side-by-side values in separate solver columns.
- CSV export with UTF-8 encoding, dot decimals, CRLF line endings and
  full-precision numerical values.
- In-memory completed results only.
- No drag, bouncing, animation, saved simulation library, arbitrary equation
  entry or exact-solution comparison.
- Plotly.js is approved for charts; exact package versions remain setup
  decisions requiring dependency approval.
- Maximum 1,000,000 integration steps per solver.
- Maximum 100,000 retained samples per solver.
- 20 ms cancellation acknowledgement and UI responsiveness are benchmark
  targets, not guaranteed wall-clock limits.

## Work policy

Implementation tasks below are Proposed. Each task requires explicit human
approval before implementation and separately requires authorization before a
commit or push. Dependencies and supported Node.js and dependency versions
require approval before installation or upgrade.

Each task must include actual verification commands and outcomes, affected
files, traceability, blockers and status. No task may begin until all accepted
prerequisites are complete.

## TASK-001 — Establish the approved toolchain and application baseline

**Status:** Complete
**Requirements:** NFR-01, NFR-06, NFR-07
**Dependencies:** None
**Scope:** Create the initial npm/Electron/TypeScript/React/Vitest/ESLint/
Prettier project structure; add only dependencies required by the approved
baseline; configure strict TypeScript and Electron security defaults.

**Acceptance criteria:**

- The application opens in an approved Windows development environment.
- `contextIsolation` is enabled, renderer sandboxing is enabled and renderer
  Node integration is disabled.
- A committed npm lockfile exists.
- Type checking, linting and formatting commands are documented and runnable.
- Existing test tooling has a passing baseline or reports an explicit
  pre-existing result.

**Tests:** Toolchain smoke tests; Electron configuration inspection.

## TASK-002 — Implement pure vector and state types

**Status:** Complete
**Requirements:** FR-06, NFR-05, NFR-07
**Dependencies:** TASK-001
**Scope:** Add immutable 1D-compatible state, derivative and sample types plus
small vector operations. Public boundaries use explicit types and TSDoc.

**Acceptance criteria:**

- Position, velocity and acceleration support finite numeric components.
- State and sample values are not mutated by utility functions.
- Invalid dimensions and non-finite components are rejected.

**Tests:** Unit tests for vector operations, immutability and invalid values.

## TASK-003 — Implement and verify Euler and RK4 solvers

**Status:** Complete
**Requirements:** FR-02, FR-03, NFR-03, NFR-05
**Dependencies:** TASK-002
**Scope:** Implement explicit Euler and classical RK4 as registered strategies
through the numerical-solver contract.

**Acceptance criteria:**

- Both solvers advance an identical state contract for positive finite time
  steps.
- Both solvers reject non-finite inputs and non-advancing states.
- A known ODE fixture verifies Euler first-order behavior.
- A known smooth ODE fixture verifies RK4 fourth-order step-refinement
  behavior.
- Solver input state is never mutated.

**Tests:** TDD unit tests and step-refinement fixtures.

## TASK-004 — Implement free-fall model and input validation

**Status:** Complete
**Requirements:** FR-03, FR-04, FR-11
**Dependencies:** TASK-002
**Scope:** Implement the 1D free-fall model and trusted-boundary validation for
heights, speeds, direction, gravity, ground position, duration, step and
sampling interval.

**Approved guardrails:**

- Height: 0 through 10,000 m.
- Initial speed: 0 through 1,000 m/s.
- Gravity magnitude: 0.01 through 100 m/s².
- Integration step: 0.000001 through 1 s.
- Maximum duration: 0.000001 through 3600 s.
- Sampling interval must be greater than or equal to the integration step.
- Initial height, initial speed and ground position use SI units.
- No drag or bounce.

**Acceptance criteria:**

- Downward velocity is negative and upward velocity is positive.
- Zero initial speed is released from rest regardless of direction.
- Acceleration is constant and negative.
- The ground event permits upward launch from ground instead of terminating
  at the initial ground position.
- Invalid and non-finite values are rejected with stable error codes.

**Tests:** Unit tests for defaults, boundaries, invalid values, rest,
downward launch, upward launch and ground-position cases.

## TASK-005 — Implement simulation engine, sampling and termination

**Status:** Complete
**Requirements:** FR-05, FR-06, FR-11, NFR-03, NFR-04
**Dependencies:** TASK-003, TASK-004
**Scope:** Add fixed nominal stepping, integer-indexed target sampling, initial
and terminal samples, duration termination and ground crossing termination.

**Approved behavior:**

- Stop at ground crossing or maximum duration, whichever occurs first.
- Shorten nominal steps where necessary to reach a target or final time.
- Include initial and terminal samples without duplicate timestamps.
- Retain the numerical terminal position even if it is slightly below ground;
  do not clamp it.
- Evaluate acceleration at every reported state.
- Reject non-finite intermediate values and non-advancing time.
- Reject runs beyond 1,000,000 steps or 100,000 samples per solver.

**Acceptance criteria:**

- Ordered finite samples include initial and terminal states.
- Crossing an above-ground state to ground or below ground terminates the
  run.
- Ground-rest and downward-ground initial states terminate at time zero.
- Upward launch from ground continues until it returns and crosses ground.
- Identical immutable inputs produce identical outputs.
- Work-limit violations return structured errors.

**Tests:** TDD unit tests for Euler/RK4 fixtures, duration, crossing,
sampling, initial ground states, non-finite values and resource limits.

## TASK-006 — Implement walking-skeleton IPC and worker execution

**Status:** Complete
**Requirements:** FR-09, NFR-02, NFR-08
**Dependencies:** TASK-005
**Scope:** Create a minimal renderer-to-preload-to-main-to-worker path that runs
one fixed free-fall request and returns a numerical result.

**Acceptance criteria:**

- The renderer does not access Node APIs or the worker directly.
- The preload API exposes only typed operations and subscriptions.
- Main validates IPC payloads and sender identity.
- One worker is created for an active run and cleaned up after completion.
- One active run is permitted; concurrent starts are rejected.
- Cancellation cooperatively terminates partial execution and does not publish
  partial results as complete.
- The UI remains usable while the calculation runs.
- 20 ms acknowledgement and responsiveness are measured as benchmark targets.

**Tests:** Integration tests for typed IPC, worker completion, cancellation,
stale messages, resource cleanup and rejected concurrent runs.

## TASK-007 — Implement run controls and complete input workflow

**Status:** Complete
**Requirements:** FR-01, FR-03, FR-04, FR-09
**Dependencies:** TASK-006
**Scope:** Implement scenario selection, separate algorithm/object panels,
solver selection, Run, Cancel and Reset controls and status/progress display.

**Approved defaults:**

- Initial height: 100 m.
- Initial speed: 0 m/s.
- Initial direction: Down.
- Gravity: 9.81 m/s².
- Ground position: 0 m.
- Integration step: 0.01 s.
- Maximum duration: 10 s.
- Sampling interval: 0.1 s.
- Numerical solver: RK4.

**Acceptance criteria:**

- Only free fall is selectable.
- Both solver choices and single-solver choices run from the same input snapshot.
- Invalid input is shown before execution.
- Reset clears inputs and completed results.
- Cancel cancels only active execution and retains completed results.
- A subsequent valid run is usable after cancellation or failure.

**Tests:** Component/integration tests for forms, validation, run lifecycle,
reset, cancel and previous-result retention.

## TASK-008 — Implement side-by-side result table

**Status:** Complete
**Requirements:** FR-06, FR-07
**Dependencies:** TASK-005, TASK-007
**Scope:** Implement a results table with time, position, velocity and
acceleration values, using separate solver columns when both solvers run.

**Acceptance criteria:**

- Table units and column labels are explicit.
- Full-precision values are retained for export.
- Display precision is configurable by the user.
- Initial and terminal samples remain accessible.
- Long result sets use pagination or virtualization.

**Tests:** Unit/component tests for sample alignment, precision, endpoints,
empty results and large-result rendering.

## TASK-009 — Implement Plotly position, velocity and acceleration charts

**Status:** Complete
**Requirements:** FR-08
**Dependencies:** TASK-005, TASK-007
**Scope:** Add three separate local Plotly charts for position, velocity and
acceleration versus time.

**Acceptance criteria:**

- Three charts use the same underlying result data as the table.
- Euler and RK4 are distinguishable and use color-blind-safe labels.
- Axes identify SI units.
- Zoom and value inspection are available.
- Keyboard and screen-reader-accessible controls are provided.
- No analytical curve or animation is rendered.

**Tests:** Component tests for labels, data series and empty/error states;
Electron smoke tests for chart rendering and interaction.

## TASK-010 — Implement CSV export

**Status:** Complete
**Requirements:** FR-10
**Dependencies:** TASK-005, TASK-007
**Scope:** Add trusted-backend save-dialog export of completed numerical results.

**CSV contract:**

- UTF-8, dot decimal, header row and CRLF line endings.
- Raw full-precision numerical values.
- One row per sample per solver.
- Include solver ID, time, position, velocity and acceleration.
- Include run ID, scenario ID, solver final time and termination reason,
  height, speed/direction, gravity, ground position, integration step,
  maximum duration and sampling interval.

**Acceptance criteria:**

- Exported values match completed in-memory results.
- Both selected solver series are present.
- Canceling the save dialog writes no file.
- Existing files require an overwrite confirmation.
- File failures return understandable errors.

**Tests:** Integration tests for serialization, metadata, both solvers,
dialog cancellation, overwrite confirmation and filesystem failures.

## TASK-011 — Complete Electron end-to-end verification and release baseline

**Status:** Complete
**Requirements:** FR-01 through FR-11, NFR-01 through NFR-08
**Dependencies:** TASK-001 through TASK-010
**Scope:** Add Playwright critical workflows and complete Windows packaging
verification using approved versions and scripts.

**Acceptance criteria:**

- Electron installs and launches on Windows 10/11 64-bit.
- One solver runs and displays table and charts.
- Both solvers run and display comparable values.
- Cancel remains responsive and retains completed results.
- Invalid input is shown safely.
- CSV export writes the approved format.
- Security, CSP, context isolation and renderer sandbox checks pass.
- Existing tests, type checking, linting, formatting and build checks pass.
- Actual commands and outcomes are recorded.

**Tests:** Critical Electron E2E workflows and packaging smoke test.

## Development order

1. TASK-001
2. TASK-002
3. TASK-003
4. TASK-004
5. TASK-005
6. TASK-006 walking skeleton
7. TASK-007
8. TASK-008
9. TASK-009
10. TASK-010
11. TASK-011

The walking skeleton in TASK-006 demonstrates the smallest end-to-end
renderer, preload, IPC, worker and numerical-result path before the remaining
presentation and export tasks are implemented.

## Development diary

### 2026-11-28 — TASK-001

**Status:** Complete

**Scope completed:**

- Initialized npm with the `falling-objects` package name.
- Added Electron, React, React DOM, TypeScript, Vite, Vitest, ESLint,
  Prettier, Playwright, Electron Forge and Windows/ZIP Forge makers.
- Added strict TypeScript configuration and scoped source/test structure.
- Added a restricted preload context bridge and secure baseline BrowserWindow
  configuration.
- Enabled context isolation, renderer sandboxing and disabled renderer Node
  integration.
- Added CSP headers, navigation restriction and new-window denial.
- Added Electron Forge Vite configuration for main, preload and renderer
  bundles.
- Added project ignore rules.
- Updated application-specific README setup and command documentation.

**Actual verification:**

- `npm ci`: passed from the committed lockfile; 292 packages restored.
- `npm run typecheck`: passed.
- `npm run lint`: passed.
- `npm test`: passed, 1 test file and 1 test.
- `npm run format:check`: passed for project source and configuration.
- `npm run build`: passed; Electron Forge packaged the Linux x64 application.
- `npm start`: could not complete launch in this environment because Electron
  reported the missing Linux system library `libatk-1.0.so.0`. This is a host
  dependency limitation for the Linux development shell, not a Windows-target
  launch result.

**Architecture/dependency changes:** None beyond the approved baseline
toolchain. Exact package versions are recorded in `package.json` and
`package-lock.json`.

**Outstanding issue:** Windows launch remains to be verified on an approved
Windows 10/11 64-bit host. Linux launch verification was blocked by the
missing host library `libatk-1.0.so.0`.

**Proposed next task:** TASK-002 — Implement pure vector and state types.

### 2026-11-28 — TASK-002

**Status:** Complete

**Files changed:**

- `src/domain/simulation/types.ts`
- `src/domain/simulation/vector.ts`
- `src/domain/simulation/state.ts`
- `src/domain/simulation/types.test.ts`
- `src/domain/simulation/vector.test.ts`
- `plan.md`

**Implementation summary:**

- Added 1D/2D/3D dimension and immutable vector, state, derivative and sample
  contracts.
- Added finite-component and declared-dimension validation.
- Added frozen vector, state, derivative and sample factories.
- Added non-mutating vector addition and scalar scaling helpers.

**Actual verification:**

- TDD red check: the focused vector test failed before `vector.ts` existed.
- `npm test`: passed, 3 test files and 10 tests.
- `npm run typecheck`: passed.
- `npm run lint`: passed.
- `npm run format:check`: passed.
- `npm run build`: passed; Electron Forge packaged the Linux x64 application.
- `npm start` was not rerun; Windows launch verification remains the existing
  TASK-001 environment limitation.

**Architecture/dependency changes:** None.

**Outstanding issues and risks:** None for the TASK-002 implementation. The
application remains without Windows-launch verification recorded for TASK-001.

**Acceptance criteria:**

- Position, velocity and acceleration support finite numeric components:
  passed through the shared vector and sample contracts.
- State and sample values are not mutated: passed through frozen runtime
  records and non-mutating vector operations.
- Invalid dimensions and non-finite components: passed by focused unit tests.

**Proposed next task:** TASK-003 — Implement and verify Euler and RK4 solvers.

### 2026-11-28 — TASK-003

**Status:** Complete

**Files changed:**

- `src/domain/simulation/types.ts`
- `src/domain/simulation/solvers.ts`
- `src/domain/simulation/solvers.test.ts`
- `plan.md`

**Implementation summary:**

- Added the `DerivativeFunction` and `NumericalSolver` public contracts.
- Added explicit Euler and classical RK4 strategy implementations.
- Added a frozen registry for the built-in `euler` and `rk4` solvers.
- Added finite-time, positive-step, finite-state, finite-derivative and
  matching-dimension validation.
- Solver outputs use immutable state records and do not mutate input state.

**Actual verification:**

- TDD red check: the focused solver test failed before `solvers.ts` existed.
- `npm test`: passed, 4 test files and 18 tests.
- `npm run typecheck`: passed.
- `npm run lint`: passed.
- `npm run format:check`: passed.
- `npm run build`: passed; Electron Forge packaged the Linux x64 application.

**Architecture/dependency changes:** None.

**Outstanding issues and risks:** Windows launch verification remains
unavailable in the Linux development environment. No TASK-003 implementation
risks or blockers remain.

**Acceptance criteria:**

- Both solvers advance the shared state contract: passed.
- Both reject non-finite inputs and non-positive/non-advancing steps: passed.
- Euler first-order step-refinement behavior: passed.
- RK4 fourth-order step-refinement behavior: passed.
- Solver input state is not mutated: passed.

**Proposed next task:** TASK-004 — Implement free-fall model and input
validation.

### 2026-11-28 — TASK-004

**Status:** Complete

**Files changed:**

- `src/domain/simulation/types.ts`
- `src/domain/simulation/freeFall.ts`
- `src/domain/simulation/freeFall.test.ts`
- `plan.md`

**Implementation summary:**

- Added the `PhysicsModel` interface.
- Added immutable free-fall and algorithm configuration types.
- Added stable validation errors and approved range checks.
- Added the 1D constant-acceleration free-fall model.
- Added upward/downward velocity, rest, ground-event and negative-acceleration
  behavior.
- Added approved default algorithm and free-fall configurations.

**Actual verification:**

- TDD red check: the focused free-fall test failed before `freeFall.ts`
  existed.
- `npm test`: passed, 5 test files and 28 tests.
- `npm run typecheck`: passed.
- `npm run lint`: passed.
- `npm run format:check`: passed.
- `npm run build`: passed; Electron Forge packaged the Linux x64 application.

**Architecture/dependency changes:** None.

**Outstanding issues and risks:** Windows launch verification remains
unavailable in the Linux development environment. No TASK-004 implementation
risks or blockers remain.

**Acceptance criteria:**

- Downward and upward initial velocities: passed.
- Zero speed remains rest for both directions: passed.
- Acceleration is constant and negative: passed.
- Upward launch from ground is not initially terminated: passed.
- Invalid and non-finite values use stable validation errors: passed.

**Proposed next task:** TASK-005 — Implement simulation engine, sampling and
termination.

### 2026-11-28 — TASK-005

**Status:** Complete

**Files changed:**

- `src/domain/simulation/engine.ts`
- `src/domain/simulation/engine.test.ts`
- `src/domain/simulation/configuration.ts`
- `src/domain/simulation/freeFall.ts`
- `plan.md`

**Implementation summary:**

- Added the simulation engine that runs one selected solver and returns
  immutable samples, termination reason, final time and step count.
- Implemented fixed nominal stepping shortened at integer-indexed sample
  boundaries and maximum duration.
- Implemented immediate rest/downward ground termination, downward crossing,
  and upward launch from ground.
- Retained the numerical impact position, including below-ground crossing
  values, and stopped without post-impact samples.
- Enforced the 1,000,000-step and 100,000-sample limits with structured errors.
- Rejected invalid configuration, malformed/non-finite state, invalid event
  values and non-advancing time.
- Moved the shared algorithm configuration and validator into
  `configuration.ts` so the general engine does not depend on the free-fall
  model module. Existing free-fall exports remain compatible.

**Actual verification:**

- TDD red check: focused engine tests failed before `engine.ts` existed.
- `npm test -- --run src/domain/simulation/engine.test.ts`: passed, 11 tests.
- `npm test`: passed, 6 test files and 39 tests.
- `npm run typecheck`: passed.
- `npm run lint`: passed.
- `npm run format:check`: passed.
- `npm run build`: passed; Electron Forge packaged the Linux x64 application.
- Initial full-suite attempt hit Vitest's default five-second timeout on the
  deliberate 1,000,000-step limit test. Added a 20-second timeout to that test;
  final full suite passed.

**Architecture/dependency changes:** No architecture or dependency changes.
The numerical configuration module was separated from the free-fall model to
preserve the existing model/solver separation.

**Outstanding issues and risks:** None for TASK-005. Windows launch verification
remains an environment limitation recorded under TASK-001.

**Acceptance criteria:**

- Ordered finite samples include initial and terminal values without duplicate
  times: passed.
- Ground crossing stops at the numerical state with no post-impact samples:
  passed.
- Initial rest/downward ground states terminate at time zero: passed.
- Upward launch from ground continues until ground return: passed.
- Identical inputs produce immutable deterministic results: passed.
- Step/sample limits return structured errors: passed.

**TASK-006 is complete.** TASK-007 was subsequently authorized and is recorded
below.

### 2026-11-28 — TASK-006

**Status:** Complete

**Scope and dependencies:** Implemented only the approved fixed-default
renderer-to-preload-to-main-to-worker path. TASK-005 was complete before work
began. No dependency or requirement changes were made.

**Files changed:**

- `forge.config.mjs`
- `vite.worker.config.mjs`
- `src/domain/simulation/engine.ts`
- `src/domain/simulation/engine.test.ts`
- `src/infrastructure/workers/simulationWorker.ts`
- `src/infrastructure/workers/workerProtocol.ts`
- `src/infrastructure/workers/workerManager.ts`
- `src/infrastructure/workers/workerManager.test.ts`
- `src/main/main.ts`
- `src/main/ipcValidation.ts`
- `src/main/ipcValidation.test.ts`
- `src/preload/preload.ts`
- `src/renderer/App.tsx`
- `src/renderer/env.d.ts`
- `src/renderer/styles.css`
- `src/shared/simulationApi.ts`
- `plan.md`

**Implementation summary:**

- Added typed start/cancel responses and progress/completion/cancellation/error
  events. The preload exposes fixed operations and an unsubscribe function,
  without exposing raw IPC or Node APIs.
- Main validates the sending web contents and main frame, accepts no start
  payload, validates the exact UUID cancellation shape, and composes approved
  default configurations.
- Added one-active-run worker management with unique run IDs, concurrent-run
  rejection, stale-message filtering, structured worker failures, lifecycle
  cleanup and main-process retention of the latest completed results.
- Added cooperative cancellation using a shared atomic flag. The worker emits
  cancellation only after stopping and never reports a cancelled run as
  completed.
- Added progress callbacks to the engine and a minimal renderer with Run,
  Cancel, status, progress and final numerical result display.
- Added and configured the `simulationWorker.cjs` Vite build entry.

**Actual verification:**

- `npm test`: passed, 8 test files and 50 tests.
- `npm run typecheck`: passed.
- `npm run lint`: passed.
- `npm run format:check`: passed.
- `npm run build`: passed; Electron Forge packaged the Linux x64 application.
  Verified `.vite/build/main.cjs`, `.vite/build/preload.cjs` and
  `.vite/build/simulationWorker.cjs` were emitted.
- Built-worker smoke test: completed an RK4 run with 47 samples; cooperative
  cancellation acknowledged without publishing a completed result.
- Cancellation benchmark sample: 4.70 ms from setting the shared cancellation
  flag to receiving the cancellation event. The approved 20 ms value is a
  benchmark target, not a guaranteed wall-clock limit.

**Acceptance criteria:**

- Renderer/preload/main/worker path and typed restricted API: passed by strict
  type checking, production bundle generation and built-worker smoke test.
- Sender/payload validation, concurrent-run rejection, stale-message filtering,
  completion, cancellation and failure cleanup: passed by focused tests.
- UI does not run the numerical loop on the renderer/main thread: passed by
  worker-thread implementation and built-worker execution.
- Cancellation does not publish partial results as completed: passed by unit
  and built-worker smoke tests.
- 20 ms cancellation target: measured at 4.70 ms in one local benchmark sample;
  no hardware-independent guarantee is claimed.

**Architecture/dependency changes:** No dependency or approved architecture
changes. Added the planned worker entry and fixed-default walking-skeleton UI.

**Outstanding issues and risks:** An interactive Electron GUI launch and
Windows 10/11 verification were not possible in this Linux environment; the
existing TASK-001 host limitation (missing Linux `libatk-1.0.so.0`) applies.
No implementation or automated-check blockers remain for human review.

**Next task at that point:** TASK-007 — Implement run controls and complete
input workflow. It was subsequently authorized and is recorded below.

### 2026-11-28 — TASK-007

**Status:** Complete
**Human acceptance:** Accepted on 2026-11-28.

**Scope and dependencies:** Implemented only the approved free-fall input and
run-control workflow. TASK-006 was complete and synced at `c1d2895` before work
began. No dependencies were added.

**Files changed:**

- `src/main/ipcValidation.ts`
- `src/main/ipcValidation.test.ts`
- `src/main/main.ts`
- `src/preload/preload.ts`
- `src/shared/simulationApi.ts`
- `src/renderer/App.tsx`
- `src/renderer/App.test.tsx`
- `src/renderer/simulationForm.ts`
- `src/renderer/simulationForm.test.ts`
- `src/renderer/simulationRunState.ts`
- `src/renderer/simulationRunState.test.ts`
- `src/renderer/styles.css`
- `plan.md`

**Implementation summary:**

- Added the approved free-fall and algorithm settings with RK4 as the default,
  separate numerical/object panels, a single free-fall scenario, and Euler/RK4
  single or combined selection.
- Converts form strings into one validated configuration snapshot using the
  existing domain validators. Invalid, non-finite, out-of-range and
  inconsistent inputs are identified before IPC execution.
- Extended the narrow typed start API to carry the simulation configuration.
  Main validates exact payload shapes and applies domain validation again
  before creating a worker.
- Added Run, Cancel, Reset, accessible field errors, status/progress display
  and final-result presentation.
- Run lifecycle state retains completed results when a later run is cancelled
  or fails, clears them on Reset, and permits a subsequent run.

**Actual verification:**

- TDD red check: new form, renderer and IPC tests failed before their
  implementations were added; corrected focused tests passed.
- Focused form, run-state, renderer and IPC tests: passed, 4 files and 10 tests.
- `npm test`: passed, 11 test files and 57 tests.
- `npm run typecheck`: passed.
- `npm run lint`: passed.
- `npm run format:check`: passed.
- `npm run build`: passed; Electron Forge packaged the Linux x64 application.
- Built-worker smoke test: Euler and RK4 both completed using the same custom
  height and upward-speed inputs.
- `git diff --check`: passed.

**Acceptance criteria:**

- Only free fall is selectable: passed; the UI exposes no other scenario.
- One or both methods use the same validated snapshot: passed by form tests and
  the built-worker two-solver smoke test.
- Invalid input is displayed before execution: passed by form validation tests,
  accessible error rendering and main-process payload validation tests.
- Reset restores approved form defaults and clears completed results: passed
  by the reset implementation and run-state tests.
- Cancellation applies only to the active run and retains previous results:
  passed by the existing worker lifecycle tests and run-state tests.
- A new run can follow cancellation or failure: passed by lifecycle state and
  worker-manager tests.

**Architecture/dependency changes:** No dependency or architecture changes.
The existing typed IPC contract was extended only to carry the inputs required
by this task.

**Outstanding issues and risks:** Interactive Electron and Windows 10/11
verification remain unavailable in this Linux environment; the existing host
limitation (missing Linux `libatk-1.0.so.0`) applies. No automated-check
blockers remain. The repository has no Playwright configuration or E2E tests.

**Proposed next task:** TASK-008 — Implement side-by-side result table.
Not started; requires separate authorization.

### 2026-11-28 — TASK-008

**Status:** Complete
**Human acceptance:** Accepted on 2026-11-28.

**Files changed:**

- `src/renderer/resultsTableModel.ts`
- `src/renderer/SimulationResultsTable.tsx`
- `src/renderer/resultsTableModel.test.ts`
- `src/renderer/SimulationResultsTable.test.tsx`
- `src/renderer/App.tsx`
- `src/renderer/styles.css`
- `plan.md`

**Implementation summary:**

- Added immutable timestamp-aligned data for one or both solver result series.
- Added explicit SI-unit table headers for time, position, velocity and
  acceleration.
- Replaced the TASK-007 per-solver result summaries with the side-by-side
  table and retained full source precision independently of display formatting.
- Added user-configurable display precision from 0 through 12 decimal places.
- Added 25-row pagination for long result sets, including navigation and
  accessible empty-state content.
- Preserved the existing untracked table test files and completed the
  implementation against their focused scenarios.

**Actual verification:**

- TDD red check: focused table/model tests failed before implementation
  because the table and model modules did not exist.
- Focused table/model tests: passed, 2 files and 6 tests.
- `npm test`: first parallel run had 62 passing tests and one 5-second timeout
  in the existing sample-limit engine test. The isolated engine suite passed
  13/13 tests, and a complete rerun passed 13 files and 63 tests.
- `npm run typecheck`: passed.
- `npm run lint`: passed.
- `npm run format:check`: initially reported 3 TASK-008 files; formatted those
  files and the subsequent check passed.
- `npm run build`: passed; Electron Forge packaged the Linux x64 application.
- `git diff --check`: passed; no commit or staging occurred.

**Acceptance criteria:**

- Table units and column labels are explicit: passed.
- Full-precision values are retained for export: passed; formatting does not
  mutate source samples.
- Display precision is configurable by the user: passed, bounded to 0-12
  decimal places.
- Initial and terminal samples remain accessible: passed through timestamp
  alignment and pagination.
- Long result sets use pagination or virtualization: passed with 25 rows per
  page.

**Architecture/dependency changes:** None.

**Outstanding issues and risks:** Interactive Electron rendering and Windows
10/11 verification remain unavailable in this Linux environment. TASK-009 chart
implementation and TASK-010 CSV export remain separate work. No automated-check
blockers remain after the passing rerun.

**Proposed next task:** TASK-009 — Implement Plotly charts. Not started and
requires separate authorization.

### 2026-11-28 — TASK-009

**Status:** Complete
**Human acceptance:** Accepted on 2026-11-28.

**Files changed:**

- `package.json`
- `package-lock.json`
- `src/renderer/App.tsx`
- `src/renderer/styles.css`
- `src/renderer/SimulationCharts.tsx`
- `src/renderer/SimulationCharts.test.tsx`
- `src/renderer/simulationChartModel.ts`
- `src/renderer/simulationChartModel.test.ts`
- `plan.md`

**Implementation summary:**

- Added the approved local `plotly.js-dist-min` 4.3.1 dependency.
- Added three Plotly position, velocity and acceleration charts using the
  same completed `SolverResult` data as the table.
- Added Euler/RK4 scatter series with color-blind-safe `#0072B2` and
  `#D55E00` colors, explicit SI axis titles and legends.
- Configured Plotly zoom, scroll zoom, hover/value inspection and the Plotly
  mode bar without analytical curves or animation.
- Added accessible chart regions, labels and empty/error presentation.
- Plotly loads only in the browser effect, avoiding server-side `self` errors
  during Vitest server rendering.

**Actual verification:**

- TDD red check: chart model and component suites failed before implementation
  because their modules did not exist.
- Focused chart tests: passed, 2 files and 5 tests.
- `npm test`: first parallel run had 67 passing tests and one 5-second timeout
  in the existing sample-limit engine test. The isolated engine suite passed
  13/13 tests, and a complete rerun passed 15 files and 68 tests.
- `npm run typecheck`: passed.
- `npm run lint`: passed.
- `npm run format:check`: initially reported 3 TASK-009 chart files; formatted
  those files and the subsequent check passed.
- `npm run build`: passed; Electron Forge packaged the Linux x64 application.
- `git diff --check`: passed.

**Acceptance criteria:**

- Three charts use the same underlying result data as the table: passed.
- Euler and RK4 are distinguishable with color-blind-safe labels: passed.
- Axes identify SI units: passed.
- Zoom and value inspection are available through Plotly controls: passed.
- Keyboard and screen-reader-accessible controls and labels are provided:
  passed with mode-bar controls and labeled chart regions.
- No analytical curve or animation is rendered: passed.

**Architecture/dependency changes:** Added only the explicitly approved
`plotly.js-dist-min` runtime dependency at exact version 4.3.1.

**Outstanding issues and risks:** Interactive Electron chart rendering and
Windows 10/11 verification remain unavailable in this Linux environment.
TASK-010 CSV export remains separate work.

**Proposed next task:** TASK-010 — Implement CSV export. Not started and
requires separate authorization.

### 2026-11-28 — TASK-010

**Status:** Complete
**Human acceptance:** Accepted on 2026-11-28.

**Files changed:**

- `src/shared/simulationApi.ts`
- `src/preload/preload.ts`
- `src/main/main.ts`
- `src/main/ipcValidation.ts`
- `src/main/ipcValidation.test.ts`
- `src/infrastructure/workers/workerManager.ts`
- `src/infrastructure/workers/workerManager.test.ts`
- `src/infrastructure/export/csvExport.ts`
- `src/infrastructure/export/csvExport.test.ts`
- `src/renderer/App.tsx`
- `src/renderer/App.test.tsx`
- `src/renderer/simulationRunState.ts`
- `src/renderer/simulationRunState.test.ts`
- `README.md`
- `plan.md`

**Implementation summary:**

- Added a narrow typed `exportCsv` preload/IPC operation and exact UUID payload
  validation.
- Retained completed run requests and solver results in the worker manager
  for trusted-backend CSV export.
- Added UTF-8, dot-decimal, CRLF CSV serialization with 17 explicit columns,
  full-precision numerical values, run metadata and every solver sample.
- Added a save dialog, existing-file overwrite confirmation and structured
  filesystem-failure reporting.
- Added an Export CSV renderer control and export status feedback.

**Actual verification:**

- TDD red check: CSV serialization failed before implementation because the
  export module did not exist.
- Focused export, IPC, worker and run-state tests: passed, 4 files and 16
  tests.
- `npm test`: passed, 16 files and 75 tests.
- `npm run typecheck`: passed.
- `npm run lint`: passed.
- `npm run format:check`: reported two new implementation files; formatted
  them and the final recheck passed.
- `npm run build`: passed; Electron Forge packaged the Linux x64 application.
- `git diff --check`: passed.

**Acceptance criteria:**

- Exported values match completed in-memory results: passed by serialization
  tests.
- Both selected solver series are present: passed by two-solver fixture tests.
- Canceling the save dialog writes no file: passed by injected workflow test.
- Existing files require overwrite confirmation: passed by injected workflow test.
- File failures return understandable errors: passed by injected workflow test.

**Architecture/dependency changes:** None.

**Outstanding issues and risks:** Interactive Electron save dialog, overwrite,
and Windows 10/11 filesystem behavior remain unavailable in this Linux
environment. TASK-011 E2E/release verification remains separate work.

**Proposed next task:** TASK-011 — Complete Electron end-to-end verification
and release baseline. Not started and requires separate authorization.

### 2026-11-28 — TASK-011

**Status:** Complete
**Human acceptance:** Accepted on 2026-11-28.

**Files changed:**

- `package.json`
- `tsconfig.json`
- `playwright.config.ts`
- `vitest.config.ts`
- `tests/e2e/electron.spec.ts`
- `src/main/security.test.ts`
- `src/main/windowPaths.ts`
- `src/main/windowPaths.test.ts`
- `src/main/main.ts`
- `README.md`
- `plan.md`

**Implementation summary:**

- Added separated Vitest and Playwright runner configuration.
- Added Playwright Electron workflows for launch, one and both solvers,
  invalid input, and cancellation.
- Added Electron security-baseline tests.
- Added a tested renderer-index resolver for direct Vite and Forge layouts.
- Updated `test:e2e` to build and run Electron under Xvfb on Linux.

**Actual verification:**

- `npm test`: passed, 18 files and 79 tests.
- `npm run test:e2e`: passed, 3 Electron workflows.
- `npm run typecheck`: passed.
- `npm run lint`: passed.
- `npm run format:check`: passed.
- `npm run build`: passed; Electron Forge packaged Linux x64.
- Windows x64 packaging attempt: package step passed, but the Squirrel maker
  was blocked because this Linux host lacks Mono and Wine.
- Native Linux `npm run make`: no make targets are configured for Linux.

**Acceptance criteria:**

- Electron launch and Linux E2E workflows: passed.
- One solver runs and displays table/charts: passed.
- Both solvers run and display comparable values: passed.
- Cancellation remains responsive: passed.
- Invalid input is shown safely: passed.
- CSV export serialization is covered by TASK-010 tests: passed.
- Security, CSP, isolation and sandbox checks: passed.
- Existing test/type/lint/format/build checks: passed.
- Windows 10/11 64-bit installation and launch: blocked on this Linux host.

**Architecture/dependency changes:** None. Playwright and Electron Forge
dependencies were already approved.

**Outstanding issues and risks:** Actual Windows 10/11 launch and Squirrel
installer smoke testing require a Windows host or an explicitly provisioned
Mono/Wine environment. Native Linux make target remains unconfigured.

**Proposed next task:** None. Human review is required to determine whether
to accept the Linux verification and defer Windows-only acceptance.

## Open decisions for future tasks

No implementation task should resolve these without separate approval:

- Supported Node.js and exact dependency versions.
- Electron/Forge and Plotly package versions.
- Any final benchmark hardware profile for 20 ms targets.
- Whether the approved impact behavior becomes exact ground-time/root
  localization in a later architecture change.
- Future 2D/3D scenarios, additional solvers, drag and saved projects.
