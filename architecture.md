# Numerical Physics Simulator — Architecture

**Version:** 2.0  
**Status:** Approved architectural direction; implementation details subject to specification and task approval  
**Repository location:** `docs/architecture.md`  
**Governing standard:** Root `AGENTS.md`
**Requirements baseline:** Root `spec.md`

## 1. Purpose and scope

Define the technical design for the Numerical Physics Simulator specified in `spec.md`. The architecture supports independent numerical solvers and physics models, with a Windows-first Electron shell and a pure TypeScript core. Functional scope, user-facing behavior and acceptance criteria are owned by `spec.md`. Engine contracts support 1D, 2D and 3D vectors; initial delivery implements only the approved 1D model.

## 2. Architecture drivers

- Extensibility: add solvers and physics models independently through focused interfaces.
- Numerical correctness: consistent state representation, units, time stepping and termination.
- Maintainability: SOLID, DRY, KISS and YAGNI; pure TypeScript business logic.
- Responsiveness: expensive calculations must not block Electron main or renderer event loops.
- Security: narrow typed IPC, validated inputs and controlled filesystem access.
- Reproducibility: retain solver identity, configuration and model parameters with each result.
- Testability: deterministic solver and model tests independent of Electron.

## 3. Technology architecture

| Area | Standard |
|---|---|
| Desktop shell | Electron |
| Language | TypeScript, strict mode |
| Runtime | Node.js |
| UI | React and CSS |
| Scientific charts | Plotly.js, bundled locally |
| Background execution | Node.js worker threads in trusted backend |
| Package management | npm with committed lockfile |
| Testing | Vitest; Playwright for critical Electron workflows |
| Quality | ESLint, Prettier, TypeScript type checking |
| Packaging | Electron Forge |
| Version control | Git, human-authorized commits |
| Persistence | In-memory results; CSV file export only |
| Target | Windows initially; portable architecture for future platforms |

Select compatible supported versions during approved setup and document them in README and package manifests. Plotly.js is an approved technology choice; specific wrapper packages and other dependencies require approval under AGENTS.md. No HTTP server is required.

## 4. Logical architecture

```mermaid
flowchart TD
    UI[React renderer: inputs, table, charts] --> Bridge[Preload: typed context bridge]
    Bridge --> IPC[Main: validated IPC handlers]
    IPC --> Use[Application: simulation use cases]
    Use --> Port[Simulation execution port]
    Port --> Worker[Infrastructure: worker adapter]
    Worker --> Engine[Domain: simulation engine]
    Engine --> Solver[Numerical solver strategy]
    Engine --> Model[Physics model strategy]
    Use --> Export[CSV export port and adapter]
```

Arrows represent runtime calls, not source-code dependency direction.

| Component | Responsibility |
|---|---|
| Renderer | Input forms, presentation state, progress, tables and charts |
| Preload | Explicit, restricted IPC methods; no business rules |
| Main | Electron lifecycle, sender/payload validation, composition root |
| Application | Run, cancel and export use cases; orchestration and result ownership |
| Domain engine | Time stepping, sampling, termination and numerical state |
| Solver | Advance state using a supplied derivative function |
| Physics model | Define acceleration, initial state and scenario-specific events |
| Infrastructure | Worker lifecycle, CSV serialization and approved file access |
| Shared | Serializable DTOs, IPC contracts and error codes |

Domain code must not import Electron, React, Node filesystem APIs or infrastructure. Application code depends on domain and ports; infrastructure implements ports. The renderer cannot access the worker, filesystem or data layer directly. Main wires implementations. Avoid circular dependencies.

## 5. Physical architecture

The sandboxed renderer hosts React and Plotly. Preload exposes a narrow API using contextBridge. Main validates requests and routes them to application use cases. A worker thread executes the pure TypeScript engine using a serializable request; solver and model instances are constructed inside the worker from registered identifiers, not passed as functions across IPC. Main retains completed result sets in memory and sends bounded serializable result data to the renderer. CSV export is performed by the trusted backend through a save dialog.

Run selected solvers sequentially in a background job for the initial implementation. Associate progress, completion, cancellation and errors with a run ID. Reject concurrent runs initially; cancellation must remain responsive even during computation. Use cooperative checks or terminate the worker if necessary, and clean up listeners and resources. Ignore stale messages after cancellation. Do not publish partial results as completed runs.

## 6. Component design and extension points

Use Strategy for numerical solvers and physics models, with explicit registries and dependency injection at composition boundaries. No dynamic plugin loading is needed.

- `SimulationEngine`: integrates state, coordinates events and produces samples.
- `EulerSolver`: explicit Euler step.
- `RK4Solver`: classical four-stage Runge–Kutta step.
- `FreeFallModel`: constant downward acceleration and ground event.
- `SimulationService`: validates configuration, manages run lifecycle and delegates execution.
- `SimulationExecutor`: application port for background computation.
- `CsvExporter`: application port for exporting completed results.

Future solvers (Heun, semi-implicit Euler, Verlet or adaptive RK methods) and models (projectile motion, springs, pendulums) are extension examples, not implementation tasks. Solver-specific capabilities may require additional contracts when approved.

## 7. Interface definitions

Illustrative TypeScript contracts; refine in approved implementation tasks without changing architectural boundaries. All public functions require TSDoc.

```typescript
type Dimension = 1 | 2 | 3;
type Vector = readonly number[];
interface State {
  readonly position: Vector;
  readonly velocity: Vector;
}
interface Derivative {
  readonly position: Vector;
  readonly velocity: Vector;
}
type DerivativeFunction = (time: number, state: State) => Derivative;
interface NumericalSolver {
  readonly id: string;
  step(time: number, state: State, dt: number,
       derivative: DerivativeFunction): State;
}
interface PhysicsModel {
  readonly id: string;
  readonly dimension: Dimension;
  initialState(): State;
  acceleration(time: number, state: State): Vector;
  eventValue(time: number, state: State): number | undefined;
}
interface SimulationSample {
  readonly time: number;
  readonly position: Vector;
  readonly velocity: Vector;
  readonly acceleration: Vector;
}
```

Vectors must have the declared dimension and finite components. Models are configured from validated scenario parameters. Derivative evaluation returns position derivative = velocity and velocity derivative = model acceleration. Solvers must not mutate input state or assume a particular physics model. The event contract initially represents a downward crossing of a scalar ground event; future event types require explicit contract review.

## 8. Mathematical architecture

Represent a second-order ODE as a first-order system:

- dx/dt = v
- dv/dt = a(t, x, v)
- State y = (x, v); derivative F(t,y) = (v,a(t,x,v)).

Explicit Euler: `yNext = y + h * F(t,y)`.

Classical RK4:

```text
k1 = F(t, y)
k2 = F(t + h/2, y + h*k1/2)
k3 = F(t + h/2, y + h*k2/2)
k4 = F(t + h, y + h*k3)
yNext = y + h*(k1 + 2*k2 + 2*k3 + k4)/6
```

Use JavaScript double-precision numbers and round only for presentation. Apply vector arithmetic componentwise. Euler has first-order global accuracy and RK4 fourth-order global accuracy for suitable smooth problems. The equation order is independent of solver accuracy order.

### Free-fall model and termination

Implement the coordinate convention and acceleration defined in SPEC FR-04. The model supplies a scalar event value (position minus ground position). The engine evaluates initial and crossing conditions, and delegates numerical stepping to the selected solver. Proposed impact localization uses numerical substeps/root bracketing with an approved tolerance; do not clamp position while retaining a later time and velocity.

### Time stepping and sampling

Proposed policy: use fixed nominal steps shortened to hit output times or maximum duration exactly. Generate target times from integer indices to reduce accumulated floating-point drift. Include initial and terminal samples without duplicates. Reject non-finite intermediate values and non-advancing time. Document the shortened-step policy because it can affect numerical results. See FR-05 and FR-06 for behavior and pending limits.

## 9. Data model and validation

| Record | Key fields |
|---|---|
| Algorithm configuration | Solver IDs, integration step (s), maximum duration (s), sample interval (s) |
| Free-fall configuration | Initial height (m), initial speed (m/s), direction, gravity magnitude (m/s²), ground position (m) |
| Run request | Run ID, scenario ID, algorithm configuration, scenario configuration |
| Sample | Time, position vector, velocity vector, acceleration vector |
| Solver result | Solver ID, samples, termination reason, actual final time, step count |
| Run result | Run ID, immutable input snapshot, per-solver results |
| Progress | Run ID, solver ID, completed work estimate |
| Error | Run ID, stable error code, safe user message |

Implement the validation rules in SPEC FR-03 and FR-04 at the UI for usability and again at trusted IPC and domain boundaries. Bound work and result size before starting and during execution. No database schema is needed. Limits, tolerances and precision are governed by spec.md.

## 10. UI architecture

Single desktop window with scenario selection, two independent input panels, run/cancel/reset controls, status/progress, and two output areas.

```text
+----------------------------------------------------------+
| Numerical Physics Simulator       Scenario: Free Fall    |
+-----------------------------+----------------------------+
| Algorithm settings          | Object / scenario settings |
| Euler / RK4 (one or both)   | Initial height             |
| Integration time step       | Initial speed / direction  |
| Maximum duration            | Gravity / ground position  |
| Output sampling interval    |                            |
+-----------------------------+----------------------------+
| Run   Cancel   Reset   Export CSV       Progress / status|
+----------------------------------------------------------+
| Results table: select solver                             |
| Time | Position | Velocity | Acceleration                |
+----------------------------------------------------------+
| Position vs time | Velocity vs time | Acceleration vs time|
+----------------------------------------------------------+
```

Use separate React components for algorithm form, scenario form, run controls, result table and charts. Forms do not contain physics or integration logic. Use three separate Plotly charts with time on the horizontal axis and labeled SI units; overlay numerical solver series when both are selected. Use consistent solver labels and legends. Permit zoom and inspection. Table shows selected solver samples; preserve full result precision for export. Use pagination or virtualization if necessary. No analytical curves, error columns or animation.

Input defaults and user-facing output rules are defined in spec.md (FR-03, FR-04, FR-07 and FR-08).

## 11. Runtime behavior and IPC

1. User selects scenario and solver(s), enters parameters and requests a run.
2. Renderer validates basic input and invokes the preload API.
3. Main validates sender and payload; application validates domain constraints and work limits.
4. Worker receives a serialized configuration and constructs registered model and solver instances.
5. Engine advances each solver, samples state, checks termination and reports progress.
6. Application retains completed results; renderer receives results and renders table and charts.
7. User may export completed results through a trusted save dialog or run a new simulation.

Expose only typed operations such as `startSimulation`, `cancelSimulation`, `getResult`, `exportCsv` and scoped progress/completion subscriptions. Return structured success/error responses. Subscriptions must provide cleanup and must not expose raw IPC events. Do not send arbitrary channel names, file paths or executable expressions from the renderer.

The export adapter serializes completed results according to SPEC FR-10. Main owns the save dialog and filesystem access; handle cancellation and prevent silent overwrites.

## 12. Project structure

```text
AGENTS.md
spec.md
plan.md
README.md
package.json
package-lock.json
docs/
  architecture.md
  adr/
src/
  main/                 # Electron lifecycle, IPC, composition
  preload/              # Restricted bridge
  renderer/             # React forms, table, charts
  application/          # Use cases and execution/export ports
  domain/
    simulation/         # Engine, state, sampling, termination
    solvers/            # Euler and RK4
    models/             # Free fall
  infrastructure/
    workers/            # Worker adapter and entry point
    export/             # CSV and file adapter
  shared/               # Serializable contracts
tests/
  unit/
  integration/
  e2e/
resources/
```

Create only directories needed by approved work. Electron Forge and build configuration files belong at the appropriate project locations.

## 13. Security and reliability

Follow AGENTS.md: context isolation and sandboxing enabled, renderer Node integration disabled, restrictive CSP, local bundled assets, restricted navigation/windows, validated IPC senders and payloads. Never expose unrestricted filesystem or shell operations. Do not use eval or arbitrary equation execution. No network service is needed. Use consistent logging with run IDs and error codes; never silently swallow failures. Show safe, meaningful errors and preserve UI responsiveness. Release worker resources on cancellation, failure and application shutdown.

## 14. Testing architecture

- Unit: vector operations, solver steps, model acceleration, input validation, sampling, ground event and duration termination; test upward launch, rest, downward launch, zero-height edge cases and non-finite values.
- Numerical verification: use known mathematical results as internal test fixtures only, and step-refinement tests on suitable nontrivial ODEs to verify expected convergence. Constant-gravity free fall alone is insufficient to demonstrate general RK4 fourth-order convergence. Define tolerances in test requirements. No analytical comparison feature is exposed to users.
- Integration: typed IPC contracts, worker lifecycle, progress/cancellation, error propagation, result serialization and CSV export.
- E2E: launch Electron, enter inputs, run one/both solvers, inspect table and charts, cancel a run, handle invalid input and export results.
- Use TDD for business logic and defects. Run existing tests, type checking and linting before task review. Report actual outcomes; do not claim tests were executed if they were not.

## 15. Architecture decisions

| ID | Decision | Rationale |
|---|---|---|
| AD-01 | Electron, React, strict TypeScript | Approved reusable desktop standard |
| AD-02 | Separate pure solver and physics model strategies | Independent extension and testing |
| AD-03 | First-order state-vector representation | General reusable integration |
| AD-04 | Euler and RK4 initially | Compare numerical methods |
| AD-05 | SI units; upward-positive vertical axis | Consistent physics conventions |
| AD-06 | Background worker execution | Responsive desktop UI |
| AD-07 | In-memory results and CSV export | Avoid unnecessary persistence |
| AD-08 | Three Plotly charts | Distinct units and readable solver comparisons |
| AD-09 | No analytical comparison feature | Explicit owner decision |
| AD-10 | Windows-first, portable core | Initial delivery focus |

Record significant changes in docs/adr/ after human approval.

## 16. Extensibility

To add a solver, implement the solver contract, register its ID and supported configuration, and add numerical tests. To add a scenario, implement the model contract, define its validated configuration and event behavior, register it, and provide scenario-specific input/output presentation. Extend UI presentation for vector components when multidimensional scenarios are approved. Do not implement speculative scenarios, adaptive solvers or animation now.

## 17. Governance and next steps

AGENTS.md governs all implementation. Read spec.md, plan.md and this document before coding. Implement only approved tasks; do not change architecture, dependencies or public contracts without approval. Update plan.md with actual test results, modified files and blockers; stop for human review before committing or starting another task.

Review the extracted spec.md and resolve its open decisions before approving affected implementation tasks. Then have the AI create plan.md with small independently testable tasks, starting with a walking skeleton from renderer through IPC and worker to a simple numerical result. No application code has been created or tested by this architecture document.

### Design refinements requiring confirmation

The architecture direction is approved. The following detailed choices are proposed to make implementation unambiguous: Node worker threads, sequential solver execution, one active run, shortened steps at sampling boundaries, numerical impact localization, selected-solver table, sample interval >= integration step, and CSV configuration metadata. Confirm these in specification/architecture review before implementing affected tasks. See the decision register in spec.md; technical design proposals remain unapproved. Exact dependency versions, resource limits and numerical tolerances remain open. These refinements do not authorize new dependencies or coding tasks.
