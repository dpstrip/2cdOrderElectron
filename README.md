# AI-assisted Electron application development

**Reusable project playbook | Version 1.0**

Use this guide when starting a new Electron and TypeScript application. The human project owner defines requirements, approves architecture and authorizes work. The AI coding agent proposes plans, implements approved tasks, tests changes and maintains project documentation. `AGENTS.md` is the mandatory development standard; this README explains how to apply it.

> For each new application, add its name, purpose, prerequisites, configuration, actual npm commands and packaging instructions to this README as they become known. Do not describe unimplemented commands as working.

## 1. Required project documents

| File                   | Purpose                                                | Author / maintainer             | Approval                                 |
| ---------------------- | ------------------------------------------------------ | ------------------------------- | ---------------------------------------- |
| `AGENTS.md`            | HOW: reusable engineering rules and governance         | Human, with AI assistance       | Human; changes require explicit approval |
| `spec.md`              | WHAT: application requirements and acceptance criteria | Human and AI collaboratively    | Human                                    |
| `docs/architecture.md` | HOW: application-specific technical design             | AI with human guidance          | Human                                    |
| `plan.md`              | WHAT NEXT: implementation tasks and development diary  | AI                              | Human approves tasks and accepts results |
| `README.md`            | Project onboarding, setup, operation and workflow      | Human and AI                    | Human reviews changes                    |
| `docs/adr/`            | Significant architectural decision records             | AI after decisions are approved | Human                                    |

### AGENTS.md — development standards

Copy the approved master file unchanged into the repository root. It defines the technology stack, SOLID principles, layer boundaries, coding conventions, security, testing, dependency approval, Git rules and definition of done. Do not put application-specific requirements here. Do not let the agent modify this file without approval.

### spec.md — application specification

Include:

- Purpose, intended users, objectives, scope and exclusions.
- Functional requirements with unique IDs (for example FR-01), user workflows, business rules, inputs, defaults, validation, outputs and error behavior.
- Non-functional requirements with IDs (for example NFR-01): performance, accuracy, security, usability, reliability and supported platforms as relevant.
- Measurable acceptance criteria for each requirement.
- Assumptions, constraints, unresolved decisions and approval status.

Describe what the application must do, not the internal class structure. The AI should interview you, propose missing requirements and flag assumptions rather than invent approved requirements. Approve the specification before implementation.

### docs/architecture.md — application architecture

Include:

- Architecture drivers and references to requirement IDs in `spec.md`.
- Approved technology stack, versions when known, and deployment assumptions.
- Logical layers, component responsibilities, source dependency direction and runtime data flow.
- Electron main, preload and renderer boundaries; typed IPC contracts and security controls.
- Application use cases, domain models, interfaces, data storage and external adapters where required.
- Significant algorithms, design patterns, background processing and error handling where relevant.
- Directory structure, testing strategy, packaging approach, extensibility and significant trade-offs.
- Proposed versus approved decisions, open questions and ADR references.

Keep business logic independent of Electron, React and infrastructure. The renderer must never access the data layer directly. Keep requirements in `spec.md` and reference them rather than duplicating them. Significant approved decisions belong in `docs/adr/` (context, alternatives, decision, rationale, consequences and status).

### plan.md — implementation plan and diary

The AI creates and maintains this file after the specification and architecture are approved. Include phases, a walking skeleton, small independently testable tasks, requirement traceability, dependencies, acceptance criteria, test activities, task status, blockers and a development diary.

Example task:

```markdown
## TASK-001 — Establish walking skeleton

Status: Proposed
Requirements: FR-01, NFR-01 (illustrative IDs; use actual requirements)
Dependencies: None
Scope: Establish approved project tooling and demonstrate a minimal
renderer-to-preload-to-main-to-application request and response.
Acceptance criteria:

- Application starts and displays the response through approved IPC.
- Applicable tests and build checks pass.
  Testing: Unit, IPC integration and Electron end-to-end smoke test.
  Approval: Pending human authorization.
```

Task lifecycle: Proposed → Approved → In Progress → Ready for review → Accepted. Use Blocked when work or verification cannot proceed. Only the human authorizes implementation and acceptance. Approval of the overall plan is not automatic approval of every task.

For every task, record the date, task ID, changes, files, decisions, actual verification commands and outcomes, blockers, status and proposed next task. Record human acceptance after it is given. Never claim an unexecuted test passed.

## 2. Create a new repository

1. Choose an application name, a local workspace and a Git hosting service if desired. Prefer a private remote for unpublished projects unless you intentionally want public access.
2. Install Git, a supported Node.js version with npm, and your preferred editor and AI coding tool. Verify `git --version`, `node --version` and `npm --version`. Select compatible versions during approved setup.
3. Create a new empty repository on your Git host if using one. Avoid initializing it remotely with a README if you will initialize locally; alternatively clone an already initialized remote and skip `git init`.
4. Create the local repository and documentation directories. The following commands use Windows PowerShell and assume an empty local workspace:

```powershell
New-Item -ItemType Directory -Path MyApplication
Set-Location MyApplication
git init -b main
New-Item -ItemType Directory -Force -Path docs, docs/adr
```

5. Copy the master `AGENTS.md` and this `README.md` into the root. Create `spec.md` collaboratively and `docs/architecture.md` after requirements are understood. Let the AI create `plan.md`. Do not use empty placeholders as approved documents.
6. Create a `.gitignore` before installing dependencies. Example starting rules (adjust to actual tooling and approved data locations):

```gitignore
node_modules/
.vite/
dist/
out/
coverage/
playwright-report/
test-results/
.env
.env.*
!.env.example
*.log
```

Never commit secrets, private application data or generated packages. Commit `package-lock.json` once generated. Review `.gitignore` for application-specific data and build directories. 7. Review and commit the initial documentation when ready. The following are commands for **you**, not authorization for the agent to commit:

```powershell
git status
git add AGENTS.md README.md .gitignore
git diff --cached
git commit -m "Initialize project development standards"
```

Add specification and architecture documents in reviewed commits when available. Configure Git identity if prompted. If using an empty remote, replace the placeholder URL with its actual URL:

```powershell
git remote add origin <repository-url>
git push -u origin main
```

If you cloned an existing remote, do not add origin again. Review staged changes and confirm the destination before pushing. Never put credentials in the URL.

## 3. Directory structure

### Initial documentation-first repository

```text
MyApplication/
├── AGENTS.md
├── README.md
├── .gitignore
├── spec.md                 # Create collaboratively
├── plan.md                 # AI creates after design approval
└── docs/
    ├── architecture.md     # Application-specific design
    └── adr/                # Add records as decisions are approved
```

Only create the documents and directories needed at each stage. Git does not track empty directories. Do not scaffold application code before approval.

### Target structure after approved walking-skeleton setup

```text
MyApplication/
├── AGENTS.md
├── README.md
├── spec.md
├── plan.md
├── package.json
├── package-lock.json
├── .gitignore
├── docs/
│   ├── architecture.md
│   └── adr/
├── src/
│   ├── main/              # Electron lifecycle, IPC, composition root
│   ├── preload/           # Narrow typed context bridge
│   ├── renderer/          # React UI and presentation state
│   ├── application/       # Use cases and orchestration
│   ├── domain/            # Business rules and abstractions
│   ├── infrastructure/    # Storage, filesystem and external adapters
│   └── shared/            # Safe serializable contracts and types
├── tests/
│   ├── unit/
│   ├── integration/
│   └── e2e/
└── resources/             # Application assets as needed
```

Tool configuration files are added during approved setup. Create layers only when needed. The agent must obtain approval for structural deviations. Electron Forge scaffolding may generate a different layout; review its proposed changes and dependencies before running it, especially in a nonempty repository.

## 4. Development workflow and AI prompts

Open the repository root in your AI coding tool. Confirm it can read the project files and run approved local commands. Not all tools automatically recognize `AGENTS.md`; explicitly instruct the agent to read it. Review tool permissions and avoid unrestricted access to secrets or unrelated directories.

### Step 1 — Define requirements

Give the agent this prompt:

```text
Read the following existing project documents:

- README.md
- AGENTS.md
- spec.md
- docs/architecture.md

Review the specification and architecture for completeness, consistency and compliance with AGENTS.md.

Identify:

1. Missing requirements.
2. Unresolved decisions.
3. Architectural inconsistencies.
4. Requirements not supported by the architecture.
5. Potential implementation risks.
6. Questions that need to be answered before development begins.

Ask me questions to resolve these issues.

Do not recreate or modify existing documents without my approval.

Once I have approved the specification and architecture, create a proposed plan.md containing small, independently testable implementation tasks, beginning with a walking skeleton.

Stop and request my approval of the implementation plan.

Do not write application code.
```

Review the specification, resolve blocking questions and explicitly approve it.

### Step 2 — Design the architecture - Only run this if you do not have a architecture.md file

```text
Read AGENTS.md, README.md and the approved spec.md.
Create docs/architecture.md using the approved Electron, TypeScript and
React standards. Define layers, components, interfaces, dependency
boundaries, runtime data flow, security, testing and deployment design.
Trace significant decisions to requirements. Identify alternatives,
trade-offs, proposed dependencies and unresolved decisions. Do not
change approved requirements or install dependencies.
Stop and request architecture approval. Do not write application code.
```

Review the design and dependency proposals. Approve decisions explicitly; ask the agent to record significant approved decisions as ADRs.

### Step 3 — Generate the implementation plan

```text
Read AGENTS.md, README.md, spec.md, docs/architecture.md and applicable ADRs.
Confirm the specification and architecture are approved and identify
any unresolved decisions that block planning or implementation.
Create plan.md with phases and small independently testable tasks.
Begin with a walking skeleton that demonstrates a minimal end-to-end
request through the approved layers. Include setup, dependency proposals,
unique task IDs, requirement references, dependencies, acceptance criteria,
test activities, status, blockers and a development diary.
Mark tasks Proposed unless explicitly authorized. Present the plan for
review and stop. Do not write application code or install packages.
```

Review task size, order, coverage and tests. Approve the plan and explicitly authorize the first task and any dependency changes it requires.

### Step 4 — Implement one approved task (repeat for every task)

```text
Read AGENTS.md, README.md, spec.md, docs/architecture.md, relevant ADRs
and plan.md. Implement only approved task [TASK-ID]. Confirm its scope,
acceptance criteria and dependencies. Inspect Git status and existing
code and tests; preserve human changes.
Use TDD for business logic and defect corrections. Add appropriate tests.
Do not change requirements, architecture or dependencies without approval.
Run the existing test suite and applicable type checking, linting,
formatting, build and packaging checks. Report actual results.
Update affected documentation and plan.md with the task status, files,
changes, commands, outcomes and blockers. Mark Ready for review only
if all applicable criteria pass; otherwise mark Blocked.
Stop and request human review. Do not commit, push or start another task.
```

### Step 5 — Review, accept and commit

Inspect the diff, run the application where appropriate, verify acceptance criteria and review actual test results. Ask for corrections if needed. When satisfied, use this prompt (only if you intend to authorize a commit):

```text
I accept task [TASK-ID]. Record my acceptance in plan.md. I authorize
one Git commit containing only this task and its documentation changes.
Review the staged diff, use a meaningful commit message and report the
commit ID. Do not push or start another task.
```

Authorize pushing separately if desired. Repeat Step 4 with the next explicitly approved task. One coherent task per commit is preferred.

### Step 6 — Resume work or handle a change

```text
Read AGENTS.md, spec.md, docs/architecture.md, relevant ADRs and plan.md.
Inspect Git status. Summarize accepted work, pending reviews, blockers
and the next proposed task. Do not implement anything until I authorize
one specific task.
```

For a new feature or architecture change, ask the agent to propose updates to the specification, architecture, ADRs and plan as applicable. Review and approve those changes before coding. Do not allow a feature request to bypass the approved architecture or dependency controls.

## 5. Approved technology and verification

The master AGENTS.md specifies Electron, Node.js, strict TypeScript, React, npm, Vitest, Playwright, ESLint, Prettier, Git and Electron Forge. Database and other dependencies are application-specific and require approval. Establish compatible versions, configuration and reproducible scripts during the approved walking skeleton.

Suggested npm script names (proposals until implemented):

| Command                | Purpose                                                      |
| ---------------------- | ------------------------------------------------------------ |
| `npm ci`               | Install from the approved lockfile in an established project |
| `npm start`            | Launch the desktop application                               |
| `npm test`             | Run unit and integration tests                               |
| `npm run test:e2e`     | Run Electron end-to-end tests                                |
| `npm run typecheck`    | TypeScript checking                                          |
| `npm run lint`         | Static analysis                                              |
| `npm run format:check` | Formatting verification                                      |
| `npm run build`        | Build verification                                           |
| `npm run make`         | Produce distributable packages with Electron Forge           |

Use the actual scripts defined in `package.json`. The first setup task may not have existing tests; establish them as part of that task and report the baseline accurately. Never install or upgrade dependencies simply because a command fails. Report pre-existing failures and stop for guidance if required checks cannot pass.

## 6. Human review checklist

- [ ] Exactly one authorized task was implemented.
- [ ] Acceptance criteria and architecture boundaries are satisfied.
- [ ] Appropriate new tests and existing tests pass; actual results are reported.
- [ ] Applicable type, lint, format, build and packaging checks pass.
- [ ] No unauthorized dependencies, architecture changes or unrelated edits.
- [ ] Documentation and plan diary are current.
- [ ] Limitations, blockers and risks are disclosed.
- [ ] Human acceptance is recorded before the task is marked Accepted.
- [ ] Commit and push are separately authorized as applicable.

## 7. Application-specific onboarding (complete during development)

- Application name and purpose: Falling-Objects calculates the position,
  velocity and acceleration of an object in a one-dimensional constant-gravity
  free-fall model.
- Supported operating systems and prerequisites: Windows 10/11 64-bit is the
  initial target. Development requires Node.js and npm.
- Approved Node.js/npm versions: Node.js 24.22.2 and npm 11.19.1 were used for
  the initial setup; supported project versions remain to be confirmed by the
  owner before release.
- Dependency versions: Exact versions are recorded in `package.json` and
  `package-lock.json`.
- Configuration and environment variables: No environment variables are
  required for the baseline application. Never commit secrets.
- Installation: `npm ci`.
- Launch: `npm start`.
- Unit tests: `npm test`.
- End-to-end tests: `npm run test:e2e`; the command builds the Electron
  application and runs Playwright Electron workflows under Xvfb on Linux.
- Type checking: `npm run typecheck`.
- Linting: `npm run lint`.
- Formatting: `npm run format:check`; apply formatting with `npm run format`.
- Build/package: `npm run build`.
- Distribution: `npm run make` produces approved Electron Forge packages.
- Local data locations and troubleshooting: Completed simulations are held in
  memory only. CSV export writes UTF-8 results to a user-selected local file
  and prompts before overwriting an existing file.

## 8. Starting the next project

Keep a master copy of AGENTS.md and this README.md in a reusable template repository or folder. Copy them into each new project, then create application-specific specification, architecture and plan documents. Do not copy another application's requirements, decisions, task history, secrets or data unless intentionally reviewed and adapted.

The operating principle is simple: define what to build, approve how it will be built, plan the work, implement one approved task, verify it, review it and repeat. AGENTS.md governs the process throughout.
