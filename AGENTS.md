# AGENTS.md — Standard Electron Development Instructions

Version: 1.0

## 1. Purpose and authority

These mandatory instructions apply to all applications developed from this standard. The human project owner is the architect and approval authority. The AI agent implements approved work, verifies results, and requests review. MUST and MUST NOT indicate mandatory requirements; SHOULD indicates a preferred practice. Application-specific documents may refine these rules but must not override them without explicit human approval. Stop and ask if requirements conflict, essential information is missing, or an exception is needed. Do not modify this file without approval.

## 2. Technology standards

- Use Electron for desktop applications, Node.js for the trusted backend, TypeScript in strict mode, and React for the user interface.
- Use CSS or an explicitly approved component library for styling.
- Use npm for package management, Vitest for unit and integration testing, Playwright for critical Electron end-to-end workflows, ESLint for static analysis, Prettier for formatting, Git for version control, and Electron Forge for packaging.
- Use supported, compatible technology versions. Record project-specific versions and target operating systems in project documentation; do not independently upgrade them.
- Database technology is application-specific and requires human approval. Do not introduce a database, HTTP server, or other infrastructure unless required by the approved specification.
- Commit the npm lockfile; use reproducible installation (`npm ci`) where applicable.

## 3. Architecture principles

Apply SOLID to modules, functions, interfaces, and classes as appropriate:

- **Single Responsibility:** Each component has one primary responsibility and one reason to change.
- **Open/Closed:** Prefer focused extension points when justified; avoid unnecessary changes to stable behavior.
- **Liskov Substitution:** Implementations of an abstraction must preserve its behavioral contract.
- **Interface Segregation:** Prefer small, focused interfaces that expose only what consumers need.
- **Dependency Inversion:** High-level business logic depends on abstractions, not concrete infrastructure implementations.

Also apply DRY (avoid meaningful duplication), KISS (keep solutions simple), and YAGNI (do not implement speculative functionality). Do not introduce abstractions or design patterns merely for their own sake.

## 4. Application architecture

Use a layered architecture with explicit boundaries:

| Layer | Responsibility |
|---|---|
| Presentation / renderer | React components, presentation state, user interaction and display |
| Preload / context bridge | Narrow, typed IPC interface exposed to the renderer |
| Main / IPC interface | Electron lifecycle, IPC sender and payload validation, routing to use cases, dependency composition |
| Application | Use cases, orchestration and application-level policies |
| Domain | Business entities, rules, invariants and relevant abstractions |
| Infrastructure | Repository implementations, database access, filesystem and external service adapters |
| Shared | Serializable contracts and genuinely shared types, without privileged code |

Runtime request flow: renderer → preload bridge → main IPC handler → application use case → domain and repository abstraction → infrastructure implementation → storage or external service.

Source-code dependencies are distinct from runtime flow:

- Domain code must not depend on Electron, React, databases or infrastructure.
- Application code depends on domain logic and abstract ports, not concrete infrastructure.
- Infrastructure implements the ports defined by the application or domain layers.
- The main process composition root wires concrete implementations into use cases using dependency injection where appropriate.
- The renderer must never directly access the data layer, filesystem, Node.js APIs or privileged external-service clients. Route business operations through approved application interfaces.
- Keep business rules out of UI components, preload scripts and IPC handlers. Presentation-only behavior may remain in the UI.
- Access external systems through explicit interfaces or adapters. Prohibit circular dependencies and cross-layer shortcuts.
- Do not change architecture, layer boundaries, persistence strategy or public contracts outside approved scope without human approval.

## 5. Standard project structure

Use this structure for new projects. Create directories as needed; do not add empty layers or unnecessary features. Changes to established structure require approval.

```text
MyApplication/
├── AGENTS.md
├── spec.md
├── plan.md
├── README.md
├── package.json
├── package-lock.json
├── .gitignore
├── docs/
│   ├── architecture.md
│   └── adr/
├── src/
│   ├── main/
│   ├── preload/
│   ├── renderer/
│   ├── application/
│   ├── domain/
│   ├── infrastructure/
│   └── shared/
├── tests/
│   ├── unit/
│   ├── integration/
│   └── e2e/
└── resources/
```

## 6. Coding standards

- Use meaningful, descriptive names for variables, functions, types and modules. Follow consistent TypeScript naming conventions.
- Document public functions and interfaces with TSDoc/JSDoc, including purpose, parameters, return values and relevant error behavior. Explain non-obvious decisions rather than restating code.
- Prefer explicit types at public boundaries. Avoid `any`, unsafe assertions and suppression of compiler or lint errors; request approval for necessary exceptions.
- Keep functions focused and modules cohesive. Reuse existing suitable code and avoid duplication.
- Validate all user inputs, including file selections and imported data. UI validation improves usability but does not replace trusted-boundary validation or domain invariants.
- Follow established formatting and lint rules. Do not reformat unrelated files or perform unrelated refactoring.
- Avoid blocking Electron's main or renderer event loops with expensive synchronous work. Use approved background execution when needed.

## 7. Security standards

- Explicitly enable `contextIsolation` and renderer sandboxing; disable `nodeIntegration` for renderer windows. Do not weaken Electron web security settings.
- Expose only narrowly scoped, typed methods through `contextBridge`. Never expose raw `ipcRenderer`, arbitrary channel invocation or unrestricted filesystem access.
- Validate IPC sender identity, frame/origin as applicable, channel payloads and authorization before privileged operations. Treat renderer input as untrusted.
- Use a restrictive Content Security Policy. Restrict navigation, new windows, permissions and external URL opening to approved destinations and protocols. Do not load untrusted remote content into privileged windows.
- Never hardcode or commit credentials, tokens or secrets. Use approved environment configuration or OS-backed secure storage as appropriate. Do not expose secrets to the renderer or logs.
- Use parameterized database queries or equivalent safe bindings. Validate paths and constrain file operations to approved locations.
- Never disable certificate validation. Use secure transport for external communications.
- Apply least privilege. Do not introduce telemetry, network transmission of user data or sensitive-data collection without approval.
- Report dependency vulnerabilities and security issues. Do not silently bypass security checks or apply unapproved dependency changes.

## 8. Error handling and logging

- Never silently swallow errors. Handle expected failures at appropriate boundaries and preserve diagnostic context.
- Provide understandable user-facing messages without exposing stack traces, secrets or internal implementation details.
- Use a consistent logging mechanism with DEBUG, INFO, WARN and ERROR levels. Use an approved logger; do not install one without approval.
- Log useful technical context without credentials, tokens or unnecessary personal data.
- Release files, database connections, subscriptions and other resources reliably.
- Recover gracefully where safe; do not continue in an invalid or corrupted state. Report unexpected failures and protect data integrity.

## 9. Testing and verification

- Use Vitest for isolated unit tests of business rules, use cases and validation. Cover normal, boundary and failure cases.
- Use integration tests for IPC handlers, HTTP API endpoints when present, repository implementations and database operations when present. Verify invalid input and rejected unauthorized requests where applicable.
- Use Playwright for critical end-to-end desktop workflows, including the renderer-to-backend path. Verify the actual Electron application where supported.
- Apply test-driven development (TDD) to business logic and defect corrections: write a failing test, confirm the expected failure, implement the minimum solution, rerun tests, then refactor safely.
- Add or update tests for every changed behavior. Never weaken, skip, delete or rewrite tests simply to conceal failures.
- Use isolated test data and temporary databases; never run destructive tests against production or personal data.
- Before requesting review, run the existing automated test suite and applicable type checking, linting, formatting checks and build checks. Verify packaging when packaging behavior changes.
- Use the project's documented npm scripts. Establish standard scripts for tests, type checking, linting, formatting and build during approved project setup.
- Report actual commands and outcomes. If checks cannot run or pre-existing failures exist, record them, explain the impact and stop for human guidance. Do not claim unexecuted checks passed.

## 10. Documentation standards

| File | Purpose |
|---|---|
| `AGENTS.md` | Reusable development governance and standards |
| `spec.md` | Approved requirements, constraints and acceptance criteria |
| `plan.md` | Approved implementation tasks, dependencies, status and development diary |
| `README.md` | Application purpose, setup, configuration, execution, testing and packaging instructions |
| `docs/architecture.md` | Application-specific architecture, boundaries, data flow, technology decisions and deployment assumptions |
| `docs/adr/` | Architecture decision records for significant decisions, alternatives and consequences |

Keep affected documentation synchronized with code. Do not change approved requirements, acceptance criteria or architectural decisions without approval. Record significant architectural decisions in ADRs after approval.

## 11. Dependency management

- Do not add, remove, replace or upgrade direct dependencies, development dependencies or frameworks without explicit human approval.
- Before proposing a dependency, explain its purpose, alternatives, security and maintenance implications, license and impact on packaging.
- Do not use installation commands that silently alter approved dependency versions. Review lockfile changes and report unexpected changes.
- Prefer existing approved capabilities and standard library functionality when sufficient.

## 12. Mandatory AI development workflow

### Before coding

1. Read this file, `spec.md`, `plan.md`, relevant architecture documentation and any applicable directory-level instructions.
2. Identify exactly one approved task. Confirm its scope, dependencies and acceptance criteria. An unchecked task is not automatically approved. If approval is unclear, stop and ask.
3. Inspect relevant code, tests and Git status. Preserve existing human changes and identify baseline problems.
4. If starting a new project, propose a small walking skeleton demonstrating end-to-end communication, followed by incremental, independently testable tasks. Obtain approval before implementation.
5. If requirements are ambiguous or an architecture or dependency change is necessary, stop and request approval before proceeding.

### During coding

6. Create or update tests; use TDD where required.
7. Implement only the approved task. Keep changes small and coherent. Do not add speculative features, modify unrelated code or remove existing functionality outside scope.
8. Run applicable verification checks and fix regressions introduced by the task. Escalate unrelated failures rather than expanding scope without approval.

### After coding

9. Review the diff against requirements, architecture, security and coding standards. Update affected documentation.
10. Update `plan.md` with task ID, status, files changed, implementation summary, decisions, test commands and actual results, blockers and proposed next task. Mark work as **Ready for review**, not accepted, until the human approves it. Use **Blocked** if verification or implementation is incomplete.
11. Provide a concise review summary including acceptance criteria, changes, verification results, limitations, risks and decisions requiring approval.
12. Stop and request human review. Do not start the next task or commit until explicitly authorized. After approval, record acceptance and commit only if authorized.

## 13. Git and source control

- Use Git for every application. Follow the One Prompt, One Commit principle: one approved, coherent implementation task per commit where practical.
- Use meaningful commit messages describing the purpose of the change.
- Do not commit, push, merge or publish without explicit human authorization. Do not stage unrelated changes.
- Never overwrite or revert human changes. Do not perform destructive operations such as hard resets, forced pushes or destructive cleans without explicit approval.
- Exclude secrets, local configuration, generated artifacts, dependency directories and private application data from version control as appropriate.

## 14. Definition of done

A task is ready for human review only when all applicable criteria are satisfied:

- [ ] Approved scope and acceptance criteria are satisfied.
- [ ] Architecture, SOLID, coding and security standards are followed.
- [ ] New and modified behavior has appropriate tests.
- [ ] Existing automated tests pass.
- [ ] Type checking, linting, formatting and applicable build checks pass.
- [ ] No unauthorized dependency or architecture changes were made.
- [ ] No unrelated code or human changes were modified.
- [ ] Relevant documentation is current.
- [ ] `plan.md` records actual verification results, status and outstanding issues.
- [ ] Review summary is provided and human review is requested.

If any applicable criterion cannot be met, report it explicitly and mark the task blocked unless the human approves an exception. A task is accepted only after human approval; a commit requires explicit authorization.

## 15. Review summary format

```text
Task ID and title:
Status: Ready for review / Blocked
Acceptance criteria and results:
Implementation summary:
Files changed:
Tests and verification (commands and outcomes):
Architecture/dependency changes: None / Approved details
Outstanding issues, limitations and risks:
Documentation and plan.md updates:
Proposed next task:
Human approval requested:
```

Stop after presenting this summary. Wait for human direction.
