# Numerical Physics Simulator — Functional Specification

**Version:** 1.0  
**Status:** Draft for owner review; extracted from approved architecture direction and existing design proposals  
**Repository location:** `spec.md`  
**Governing standard:** `AGENTS.md`  
**Companion design:** `docs/architecture.md` v2.0

## 1. Purpose and scope

Provide a desktop application for exploring numerical solutions of second-order ordinary differential equations through physical scenarios. Users configure a numerical method and a physical object independently, execute a simulation, and inspect its results.

Initial release: Windows, one-dimensional free fall under constant gravity, explicit Euler and classical RK4, numerical solver comparison, tabular and graphical results, background execution, progress, cancellation and CSV export. Results are held in memory.

Out of scope: analytical/exact-solution comparison or error display, air resistance, bouncing, animation, arbitrary user-entered equations, additional physics scenarios, saved simulation library and database. Future 2D/3D scenarios are supported by the architecture but not exposed as initial features.

## 2. Functional requirements and acceptance criteria

The requirements below capture the existing direction. Details explicitly marked proposed or TBD require owner confirmation before affected implementation. Acceptance criteria are newly structured from the source document and are proposed for review.

### FR-01 — Scenario selection

The user shall be able to select the free-fall scenario. The scenario determines the physical inputs and model, independently of the numerical method.

**Acceptance:** Free fall is available; its object inputs are shown; no unimplemented scenario is selectable.

### FR-02 — Numerical method selection and comparison

The user shall be able to select explicit Euler, classical RK4, or both. Both methods shall receive identical physical inputs and nominal integration/sampling settings. Each solver produces its own result series and may have a different numerical impact time. No exact-solution comparison is displayed.

**Acceptance:** Each method can run independently; selecting both produces two distinctly labeled numerical result sets using the same input snapshot.

### FR-03 — Algorithm inputs

Provide a dedicated algorithm settings area, separate from object inputs.

| Input | Unit | Illustrative default (pending approval) | Validation |
|---|---|---|---|
| Numerical solver(s) | — | RK4 | At least one supported solver |
| Integration time step | s | 0.01 | Finite, greater than zero |
| Maximum duration | s | 10 | Finite, greater than zero |
| Output sampling interval | s | 0.1 | Finite, greater than zero; proposed >= integration step |

Maximum values, permitted precision and resource limits are TBD. Integration step and sampling interval are separate controls.

**Acceptance:** Valid settings are accepted; missing, non-finite, nonpositive or unsupported settings are rejected with meaningful messages; the proposed interval relationship is enforced if approved.

### FR-04 — Object inputs and free-fall behavior

Provide a separate scenario input area.

| Input | Unit | Illustrative default (pending approval) | Validation |
|---|---|---|---|
| Initial height above ground | m | 100 | Finite, nonnegative |
| Initial speed | m/s | 0 | Finite, nonnegative |
| Initial direction | — | Down | Up or Down |
| Gravity magnitude | m/s² | 9.81 | Finite, positive |
| Ground position | m | 0 | Finite |

Use SI units and an upward-positive vertical coordinate. Absolute initial position equals ground position plus initial height. Up gives positive initial velocity, down gives negative initial velocity; zero speed means release from rest regardless of direction. Acceleration is constant and negative, equal to minus the gravity magnitude. Mass is not needed. No drag or bounce.

**Acceptance:** Initial output reflects the entered position and signed velocity; acceleration remains negative and constant throughout free fall; invalid object values are rejected.

### FR-05 — Simulation termination

Stop at ground impact or maximum duration, whichever occurs first. Include initial and terminal states. A ball at ground with zero or downward velocity terminates immediately; upward launch from ground is permitted. Do not report below-ground samples or post-impact dynamics. Report acceleration immediately before contact at impact. The numerical impact tolerance is TBD.

**Acceptance:** A falling object terminates at ground within approved tolerance; a short-duration run ends at the specified duration; zero-height rest/downward cases end at time zero; upward launch is not prematurely terminated.

### FR-06 — Result sampling and numerical data

Return time, absolute position, signed velocity and acceleration at output sampling times, including the initial and terminal states even if the terminal time is off-grid. Avoid duplicate timestamps. Acceleration is evaluated at each reported state. Retain solver identity, input configuration, termination reason, final time and step count with results. Preserve numerical precision internally and round only for display.

**Acceptance:** Samples are time ordered, have finite values and include both endpoints without duplication. When two methods are selected, each result has its own timestamps and termination information. Display sampling does not imply that every integration step is shown.

### FR-07 — Tabular results

Show a results table with time (s), position (m), velocity (m/s), acceleration (m/s²). Proposed: a solver selector displays one completed series at a time. Display precision is TBD.

**Acceptance:** All four columns have units and match the selected numerical series; the initial and final samples are accessible; changing the selected solver shows its results without rerunning the simulation.

### FR-08 — Graphical results

Display three separate graphs: position versus time, velocity versus time, and acceleration versus time. Time is the horizontal axis; axes identify SI units. When both solvers run, overlay their numerical series with consistent labels and legends. Support zoom and value inspection. No analytical curves, analytical error columns or animation.

**Acceptance:** All three plots use the same underlying numerical data as the table; both selected solver series are distinguishable; axes are labeled and users can inspect values and zoom.

### FR-09 — Run controls and lifecycle

Provide Run, Cancel, Reset and Export CSV controls, status and progress in a single desktop window. Calculations shall run in the background without freezing the UI. Proposed: one active run at a time, selected solvers executed sequentially. Cancellation must not publish partial results as completed. Completed results remain in memory; no saved simulation library.

**Acceptance:** Valid inputs start a run; progress/status are visible; cancellation remains responsive; canceled or failed runs are not labeled completed; a subsequent valid run can execute. Reset behavior and handling of previously completed results after cancellation/failure are TBD.

### FR-10 — CSV export

Allow export of completed numerical results through a save dialog. Include all selected completed solver series, solver ID, time, position, velocity and acceleration with explicit SI column labels and each solver's own timestamps. Proposed: include input configuration metadata. Exact CSV schema is TBD. Canceling the dialog is not an error; do not silently overwrite files.

**Acceptance:** Exported values match completed results at retained precision; both selected solver series are present when applicable; cancellation writes no new file; file failures are reported meaningfully.

### FR-11 — Validation and error behavior

Validate all inputs and reject invalid or excessive requests before execution. Detect non-finite intermediate results, non-advancing time and execution failures. Display safe, meaningful errors rather than silently failing. Enforce approved work and result-size limits during execution.

**Acceptance:** Invalid input, numerical failure, resource-limit violations and export failures produce understandable feedback; the application remains usable after failure.

## 3. Non-functional requirements

| ID | Requirement | Proposed verification |
|---|---|---|
| NFR-01 | Windows-first desktop operation; no required network service | Launch and run locally on approved Windows target |
| NFR-02 | Responsive UI during calculation and cancellation | Background run responsiveness test; measurable thresholds TBD |
| NFR-03 | Numerical correctness and deterministic results for identical inputs and solver configuration | Known internal test fixtures and step-refinement tests; tolerances TBD |
| NFR-04 | Bounded computation and memory use | Verify approved step/sample/work limits and rejection behavior; limits TBD |
| NFR-05 | Independent extensibility of numerical algorithms and physics models; engine contracts support 1D/2D/3D | Architecture review and isolated tests; no additional scenario implementation required |
| NFR-06 | Secure local operation and validated inputs; no arbitrary executable expressions | Review Electron security configuration and test trusted boundaries per AGENTS.md |
| NFR-07 | Maintainable, testable implementation compliant with AGENTS.md | Review layer boundaries, automated tests, type checking and lint results |
| NFR-08 | Reproducible numerical results | Verify immutable input snapshot and solver identity accompany each completed run |

Internal numerical verification may use known mathematical results as test fixtures; this does not introduce an exact-solution feature. Free fall alone is insufficient to verify general RK4 convergence.

## 4. User workflow

1. Select free fall and one or both numerical methods.
2. Enter algorithm settings and object settings in their separate areas.
3. Run the simulation; observe progress or cancel if needed.
4. Inspect completed results in the table and three graphs.
5. Optionally export CSV, reset or configure another run.

## 5. Open decisions and proposed refinements

No item in this register is automatically approved by splitting the documents.

| ID | Decision | Status / proposed direction |
|---|---|---|
| D-01 | Input defaults | Confirm illustrative defaults in FR-03/04 |
| D-02 | Input ranges, decimal precision and output formatting | TBD |
| D-03 | Numerical verification and ground-impact tolerances | TBD |
| D-04 | Maximum steps, samples, duration, memory and responsiveness targets | TBD |
| D-05 | Sampling policy | Proposed shortened steps at sample/duration boundaries; interval >= step |
| D-06 | Impact localization | Proposed numerical substeps/root bracketing; see architecture |
| D-07 | Background execution | Proposed Node worker threads, sequential solvers and one active run |
| D-08 | Table comparison | Proposed selected-solver table; graph overlays retained |
| D-09 | CSV schema and configuration metadata | Confirm metadata proposal and exact columns/format |
| D-10 | Reset, cancellation and previous result retention | TBD |
| D-11 | Supported dependency versions and any wrapper packages | TBD in approved setup; AGENTS.md approval applies |

## 6. Traceability and release acceptance

Every implementation task in plan.md should identify the applicable FR/NFR IDs, dependencies, acceptance criteria and tests. All approved requirements must be covered before release acceptance. Unresolved decisions must be approved before implementing affected tasks. The owner approves completed work; the agent records actual verification results and stops for review per AGENTS.md.

This document is a requirements baseline for review, not authorization to begin coding. No application code or tests have been executed as part of the document split.
