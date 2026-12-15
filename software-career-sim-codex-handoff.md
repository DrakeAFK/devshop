# Software Career Simulator
## Initial game design and Codex implementation handoff

**Revision:** 0.1 — playable vertical slice  
**Project identifier:** `software-career-sim` (internal only; no public game name selected)  
**Target:** desktop browser, single-player, local saves, no external services  
**Status:** approved direction with provisional implementation and balance defaults. Treat the owner's later decisions as authoritative.

---

# 1. Instructions to the implementation agent

You are the lead implementation engineer and gameplay prototyper for this project. Read this entire document before changing anything. Build a working game, not a pitch, wireframe, dashboard mockup, scaffold, or collection of disconnected demonstrations.

The owner is an experienced software engineer. They want to experience the actual gameplay as early as possible and iterate from there. Make reasonable implementation decisions within this specification. Do not halt to ask for a name, art assets, exact balance numbers, or trivial technical preferences. If the repository already contains work, inspect it and preserve compatible changes rather than overwriting it. If empty, initialize it. Do not use real cloud accounts, paid APIs, or credentials.

Implement the vertical slice end to end in this session, prioritizing the essential path over optional polish. Work in small, coherent increments and run the game checks as you go. If implementation limits require cutting scope, preserve the complete contract-to-deployment-to-maintenance-to-upgrade loop, document what is missing, and leave a working build. Do not label a placeholder as implemented. Do not stop after writing a plan.

When complete, report the exact local launch command, the playable content, the checks actually run, the known limitations, and the most valuable next gameplay experiment. Leave the repository ready for further Codex sessions. Do not publish, deploy to a public service, or push to a remote without the owner's request.

# 2. The game

A career and business simulator about making software in a world where AI agents are widely available. The player begins with a used laptop, limited cash, a weak agent, no professional reputation, and a few unglamorous opportunities. They earn money by solving actual business problems, invest in tools and knowledge, develop a reputation, take on more complicated work, and eventually choose their own career.

Think about the *experience* of Motor Town, Farming Simulator and Lawn Mowing Simulator: the satisfaction of doing a job yourself, gradually replacing bad equipment, earning access to better opportunities, and deciding what to do next. Add the systemic construction and troubleshooting of an automation game. The player should be able to understand the causal mechanics even without knowing how to code.

The player might remain a one-person freelancer, become a specialist, build a studio, take corporate contracts, sell software, or operate their own SaaS. Becoming a large company is not the only winning path. The future sandbox is open-ended.

This is not a programming course with game elements, an idle clicker, a prompt-writing course, a corporate dashboard, or a quiz. Educational value comes from systems that behave recognizably like real software and from meaningful decisions. Do not require the player to write actual source code to enjoy the game.

## Design pillars

1. **Earn it.** Early limitations are tangible; the first successful delivery and first useful upgrade should feel good.
2. **Operate the equipment.** Players actively construct, configure, test, debug and deploy software. Agents assist, rather than replace the game.
3. **Choose your trade-offs.** Cost, time, control, convenience, reliability and future flexibility matter. No single technology or purchase wins in every situation.
4. **Build things that live.** Deployed projects continue to exist, incur expenses, handle requests and occasionally need attention.
5. **Learn by doing.** Show understandable evidence, then make accurate explanations available at the moment they matter.
6. **Respect the player's time.** No real-time waiting for simulated work. Let players advance time, pause, or take another action. No meaningless grind.

The primary audience is simulation-game players interested in technology, including non-programmers. Experienced developers should recognize the trade-offs and be able to use their real-world knowledge, without needing to learn a fictional trivia system.

# 3. Scope and definition of the first playable version

Build a small but genuinely complete game called internally **The First $1,000**. Target an initial 30–60 minute session, subject to playtesting; this is an aspirational pacing target, not a verified duration. The milestone is earning $1,000 in cumulative contract payments, not having $1,000 of cash on hand. The game continues after the milestone.

Required content: a starting workspace; a job board; at least six distinct playable contracts; reusable software building components; a functional simulated application preview; three agent options; hardware upgrades; basic knowledge progression; deployment choices including cloud and self-hosting; operating expenses and bookkeeping; repeatable maintenance work; at least three reproducible incident types; local save/load; adjustable game time; and a short contextual onboarding sequence.

A small optional self-owned product experiment is specified in section 13. Implement it if the core loop is stable; it is deliberately not a prerequisite for the first slice. No multiplayer, actual LLM integration, free-text prompt interpretation, real code execution, external hosting, procedural open world, physical office traversal, elaborate art pipeline, or production Steam integration in this version.

Do not build the entire imagined career tree now. Make the first few jobs fun and make the data model support later expansion.

## Primary loop

`Find opportunity → understand needs → choose solution → construct/implement → test/debug → deploy → deliver/get paid → operate/maintain → upgrade or invest → find next opportunity`

Secondary loops: experimenting with components, gaining knowledge, choosing between hardware and services, improving old projects, and taking on support work while agents handle another task.

# 4. Presentation and controls

Start with a desktop-first, browser-based 2D workspace. Use a full-screen game shell rather than a normal website. The player operates a fictional computer with a compact persistent status strip and a limited set of tools. Make the engineering workbench the most prominent view. A small original SVG/CSS workspace vignette can provide physical ownership and change with purchased hardware; it is optional if the main interaction needs more attention. No first-person room or 3D engine now.

Art direction is provisional: grounded, cozy technical workshop rather than generic SaaS UI, neon hacker fantasy, corporate gamification, or a toy-like educational interface. Use clear typography, restrained colors, subtle terminal/monitor motifs, readable iconography, and clear simulation feedback. Use original CSS/SVG graphics and local assets. Do not rely on remote fonts or copyrighted game art. Avoid huge cards, oversized headings, needless whitespace, modal overload, or grids of metrics as the main game.

The shell should expose:

- **Workspace:** owned equipment, active projects, contextual tasks, daily notices.
- **Jobs:** opportunities, client needs, payouts, deadlines, optional requirements, and why a job may be risky.
- **Workbench:** visual application construction, component inspector, agent/task controls, preview, tests and deployment tools.
- **Operations:** live projects, traffic, costs, health, logs, support requests and recovery actions.
- **Market:** used/new equipment, agent plans and hosting services, with clear recurring versus one-time cost.
- **Ledger/Skills:** cash transactions, knowledge unlocks, reputation and progress. May be compact drawers rather than separate large views.

Persistent status: cash, day/time, speed controls, reputation, active alerts, save status. The active project and client requirements should be easy to reach from every engineering tool.

All core actions must work with click/tap selection, not solely drag and drop. Support click-to-connect graph ports, clear keyboard focus, Escape to dismiss, readable text, and reduced-motion preferences. The primary viewport is desktop/laptop (test approximately 1280×800 and 1440×900). Do not invest heavily in phone layout in this version, but avoid broken layout. Animations should communicate connections, requests, task completion and failures, not merely decorate.

# 5. Time, starting state and economy

Use a deterministic simulated clock with game minutes as integers. The world does not run while the browser is closed. The player can pause, resume at 1×/4×/16×, advance one in-game hour, or advance to the next meaningful event (task completion, deadline, bill, or incident). Default to paused in onboarding and avoid a surprise drain on cash while reading. A provisional 1× rate is one simulated minute per wall-clock second. Speed is a presentation scheduler, not a multiplier in business formulas.

Manual implementation work, learning activities, deployment and agent jobs consume simulated time. Placing and inspecting a proposed component, reading logs, configuring a draft, and viewing UI do not advance time by themselves. An agent can work independently while the player schedules work or advances time. The player's own manual work occupies a single simulated work slot. The player may still inspect and schedule other work while it runs. No real-time timers inside the simulation rules.

Initial scenario (illustrative fictional currency, not a model of real living costs):

| Resource | Initial value |
|---|---|
| Cash | $180 |
| Owned hardware | Used notebook, 4 GB RAM, 2 CPU workload slots |
| Agent | Free-tier generalist, one concurrent remote task, 12 work credits per day |
| Knowledge | Web fundamentals available; other skills initially discoverable |
| Reputation | 0 |
| Time | Day 1, 09:00 |
| Weekly living bill | $70, first due at the start of Day 8 |
| Weekly internet bill | $7, first due at the start of Day 8 |
| Portfolio | Empty |

All money is stored as integer cents. Display a transparent ledger for payments, hardware purchases, usage costs, refunds and bills. Fixed subscription/hosting charges are billed at explicit game intervals (use daily billing for hosting in this slice). Never double-charge after a save/load. Starting cash should cover a basic first project with a cushion. First-job payments are immediate on accepted delivery in this version; later versions may model deposits, invoices and payment delays.

Do not implement a hard game-over spiral. If cash is low, expose emergency no-upfront-cost repair work, permit cancellation of unused services, and explain debt/overdue bills. Optional equipment can be resold for a clearly displayed fraction of purchase value. Do not use real-world financial systems or transactions.

Reputation is gained from completed contracts and reliable maintenance, and lost for failed or late commitments. Avoid opaque score penalties; show the reason. A late job may be salvageable with reduced payment/reputation rather than instantly lost. Prevent duplicate contract payments and duplicated rewards.

# 6. Contracts and opportunity design

A contract is a data-driven client brief plus acceptance scenarios, optional preferences, deadline, payment, and ongoing service terms. Requirements describe behavior (e.g. customers can submit requests), not a specific stack unless the fictional client explicitly requires it. Test the resulting behavior rather than simply whether a particular component exists.

Start with the first three opportunities visible; reveal more through reputation, demonstrated capabilities or time. Players can attempt a harder job when the risk is clear, except where an explicit client requirement makes them ineligible. Do not enforce artificial levels on basic engineering knowledge. A contract may offer alternative solutions and optional bonuses. All deadlines below are measured from acceptance.

| ID | Client/job | Base payout | Deadline | Core behaviors |
|---|---|---:|---|---|
| C01 | Local bakery — repair its contact form | $45 | 2 days | Inspect existing project, diagnose failing submission route, restore delivery, verify a sample message |
| C02 | Independent landscaper — business landing page | $100 | 3 days | Public site, business information, usable contact channel; no unnecessary backend needed |
| C03 | Local plumber — quote request intake | $245 | 4 days | Required fields, successful submission, durable delivery or storage, owner access to requests, no exposure of customer details |
| C04 | Bike repair shop — track repair jobs | $360 | 5 days | Persist job records, staff view, update status, authentication and server-side authorization for private data |
| C05 | Small wholesaler — inventory portal | $550 | 7 days | Persistent records, authenticated staff, search/filter, stock updates, validation and handling of simultaneous updates |
| C06 | Regional service company — customer booking system | $750 | 8 days | Public bookings, staff access, persistent records, reject conflicting booking times, notifications if requested |

C01 should be the tutorial but allow skipping onboarding. Seed a small deployed project with a broken link/configuration and actionable logs. C02 is the easiest from-scratch build. C03 is the signature early project and must offer genuinely different solutions. C04–C06 should extend the same tools, not be separate hardcoded quiz pages. At least C01–C04 must be deeply implemented if scope cuts become unavoidable; report any missing contracts honestly.

Optional quality bonuses (e.g. email notifications, accessibility checks, monitoring) must be clearly requested/priced, not arbitrary hidden grading. Client feedback should reference specific behaviors. For ongoing support, a player can accept a disclosed small daily service fee that covers work/hosting if chosen. Alternatively the client owns the bill after handoff. Project ownership, operating-cost responsibility and support obligations must be explicit before delivery; do not silently charge players forever for client-owned apps. Keep all delivered projects inspectable; only supported or player-owned projects generate routine player obligations. Include at least one starter support offer to make the maintenance loop observable.

# 7. Core mechanic: software construction workbench

Represent an application as a persistent directed graph of typed components, their configuration, capabilities, connections, and implementation state. This is a simplified simulation, not literal source code or an exact model of any framework. The graph is the shared source for the preview, request execution, acceptance tests, costs and runtime behavior. Do not create a decorative graph that has no bearing on actual project behavior.

The workbench should contain a component palette, a central graph with connections, an inspector, client requirements, task controls, and a preview/test/log panel. Players should build a proposed design, configure it, then implement tasks manually or delegate them. Moving a node should not change logic. Deleting/changing a node must invalidate dependent readiness where appropriate.

## Component catalog (minimum)

| Component | What the player configures | Simulation behavior |
|---|---|---|
| Public page | Title, basic content, contact link | Renders public content in the preview |
| Form | Fields, required flags, submission destination | Produces a structured submission request |
| API/handler | Route/action, accepted fields, storage target, protected/private setting | Validates route and invokes configured behavior; can read/write data |
| Hosted form service | Destination, access policy, retention | Accepts validated requests and stores them in a private owner inbox; paid recurring managed service |
| Database | Table, typed fields, required/unique rules | Stores simulated records, handles basic constraints and persistence |
| Staff dashboard | Data source, list fields, actions | Displays or updates records through an authorized interface |
| Authentication | Account/session settings | Identifies a user, but does not by itself authorize every request |
| Authorization policy | Allowed role(s), protected operations | Enforces role checks at the data/API operation boundary |
| Validation rule | Required, simple format or bounds | Rejects malformed input at the appropriate boundary |
| Notification service | Recipient, trigger | Adds a simulated outbound message with success/failure status |
| Monitoring | Thresholds/health checks | Reveals or alerts on selected runtime failures |

Where useful, validation or authorization may be a configuration on a component instead of requiring a separate graph node. Do not teach an artificial rule that every web app must have a separate API service, database or frontend framework. Prefer capability/port compatibility to one canonical graph shape. A full-stack route and standalone API can be equivalent ways to express an application operation in the simplified simulation.

Suggested port types: page/form request, operation, read/write storage, notification, identity/policy. Reject impossible connections with short explanations. Show request movement through the actual graph when the player runs the application. Guard against cycles or runaway traversal. Store node positions in saves. Include usable auto-layout or a sensible default position when adding a node.

## Functional application preview

This is essential, not decorative. Generate a safe, in-game interactive preview from the current implemented revision:

- A public page shows its configured content and links.
- A form shows its selected fields and accepts typed values.
- Submit executes the graph in a simulated request environment. The visible outcome follows routes, validation and persistence, not a canned success message.
- Owner/staff view displays the data from the same simulated environment. A public visitor cannot retrieve private records merely by switching a UI flag. Use explicit test actor identities with authorization checks at operation boundaries.
- Staff can update records/statuses in supported projects. Inventory and booking rules must enforce their configured consistency constraints in the simulation, not just hide conflicting UI controls.
- Notifications appear in a simulated inbox/outbox. There is no actual email delivery.
- Provide distinct test fixtures and production data. Publishing a new version should not copy fake test data into production.

The player should be able to see the application they built, submit a fake quote request, see it reach the business, and fix it when it does not. This is the software equivalent of seeing a field harvested.

No execution of arbitrary user/agent JavaScript, shell commands or generated HTML. Render controlled components, escape input, and model requests through typed operations. Do not pretend this is real internet hosting. All addresses, messages, accounts and clients are fictional/simulated.

## Implementation tasks and revisions

Draft graph edits are cheap; a proposed node or changed behavior is not ready for use until implemented. Create discrete tasks from nodes/changes, with dependencies, estimated work, assigned actor, status and result. Implementations should be inspectable and meaningful: show the affected component and its configuration/diff, not a generic XP award.

Player can perform tasks manually or delegate to available agents. For manual tasks, expose at least one real configuration decision or diagnostic action before scheduling work; do not simply use a universal 'build it' button. Experienced players can reuse prior templates later, but templates must not bypass testing or runtime rules.

Maintain at minimum a draft revision and an immutable deployed version snapshot. Tests act on the selected draft/implemented revision; production uses the deployed snapshot until release. Edits after deployment must not silently alter the live app. Preserve production data across compatible releases. Warn about destructive schema changes; simple rollback restores prior application configuration, not magically resurrected deleted data. If implementing schema migration is too much for the slice, block destructive changes and explain why.

# 8. Agents and skills

Agents are fictional, deterministic game workers, not real LLMs. Their work uses structured task scopes and a configurable specification, not arbitrary natural language interpreted by an API. You may support a player-written note for roleplay, but do not claim the simulation understands it. The player chooses target component, desired capability, relevant context and acceptance criteria. Clear task definition improves results and reduces rework.

Minimum agent roster (balance defaults):

| Agent | Access | Concurrency | Strength / limitation |
|---|---|---:|---|
| Free generalist | Included; 12 work credits/day | 1 | Cheap, good for simple tasks; limited context and less reliable on ambiguous work |
| Paid implementer | $2/game day while subscribed, 40 work credits/day | 2 | Faster implementation and larger scope; can still miss edge cases |
| Paid reviewer | $1/game day while subscribed, 20 work credits/day | 1 | Strong at inspecting errors, test design and targeted review; slower at broad implementation |

All work credits and game-day billing are simulated. Refill daily; show remaining capacity and cost before accepting. Agent concurrency is distinct from local computer capacity: remote reasoning is not made smarter or faster by upgrading RAM. Local build/test tasks consume local workload resources even when a remote agent prepares them. Let players pause or cancel future agent subscriptions according to clear billing rules; already completed work is not undone.

Implement seeded outcome rules based on task complexity, scope completeness, available context, agent specialization and overlapping write scopes. A poor result should produce a concrete, diagnosable issue (e.g. missing field validation, wrong route, unprotected operation), not an invisible minus-quality modifier. Give players a review/diff, then accept or reject changes. A reviewer may provide an observation and a proposed fix, but should not automatically solve every problem. If parallel tasks target the same revision/component, detect stale/conflicting results; do not silently overwrite accepted work.

Use predictable baseline behaviors and a saved seeded RNG only for bounded variance. Core onboarding should never fail purely through chance. Do not make using agents mandatory or make manual work always superior. Agent tasks should be time/resource decisions, not random loot boxes.

## Knowledge progression

Track five skills: Web, Data, Operations, Agent Orchestration and Business. Award XP for demonstrated new work, first successful repairs, completed meaningful tasks, and successful contracts. Repetition can reward less or not at all; avoid XP farming. Use small, transparent level thresholds (e.g. 0/40/100/200 XP). Record skill-specific capabilities instead of just generic levels.

New abilities should include reusable templates, more effective task planning, access to more sophisticated diagnostics, and eligibility for clients that require proof of experience. Basic component concepts may be explored without a level gate; player knowledge should matter. Show optional contextual guides with a concise explanation, a real-world example, and what it means inside the game. No multiple-choice tests as the primary learning mechanic.

# 9. Hardware, hosting and meaningful purchasing choices

Hardware is owned, not a generic percentage upgrade. Starting hardware limits how much work can run locally. Model CPU work throughput, RAM capacity and occupied workloads in a simplified and transparent manner. Example local workloads: implementation/build 1–2 GB, test environment 1–2 GB, small hosted app 1 GB. Reserve 1 GB for the simulated system; use a capacity check or queue rather than letting workloads exceed RAM. Choose exact throughput constants in central balance data. Display the reason for slow/queued work.

| Item | Price | RAM | CPU work slots | Role |
|---|---:|---:|---:|---|
| Used notebook (owned) | $0 at start | 4 GB | 2 | Small development tasks, constrained concurrency |
| Used RAM upgrade | $40 | +4 GB on notebook | unchanged | Affordable way to run more local workloads |
| Refurbished desktop | $240 | 16 GB | 4 | Better local build/test capacity; can host small apps |
| Professional workstation | $650 | 32 GB | 8 | Faster/more concurrent local work |
| Mini home server | $320 | 16 GB | 4 | Dedicated local hosting, separates production from development |

Use separate device IDs and allow selection of development machine and hosting machine. A replacement computer may be kept, repurposed or resold. Clearly show whether a RAM upgrade is compatible, whether it fits, and its actual effects. Avoid buying gear merely to satisfy artificial progression gates.

## Deployment options

Fictional in-game services, billed in game currency. Costs are game-balanced, not market price claims.

| Option | Cost | Capabilities / trade-offs |
|---|---:|---|
| Static hosting | Free base tier | Public pages; no server execution. Can connect to separately hosted managed services |
| Hosted form service | $1/day per subscribed service | Managed inbox and submission handling within configured limits; convenience and less customization |
| Shared managed app | $2/day | Simple backend deployment and managed runtime; low resource ceiling, little configuration burden |
| Cloud VPS | $3/day | Configurable server and app placement; more control, requires setup and maintenance |
| Own equipment | $1/day per active hosting device as simplified incremental power/network cost | No cloud rental, consumes owned capacity; requires reachability, runtime setup, backups and player attention |

A database may run on the same configured app host or use a managed option; it does not always require a separate billable server. Implement sufficient distinctions so selecting a host changes capabilities, capacity, costs and exposure to incidents. Costs must be attributable to the owner.

Self-hosting must be possible in the first slice. The player can try using existing equipment for a tiny compatible project, sacrificing local development capacity, or buy a dedicated machine. Model a public route as configured through a simplified simulated tunnel or reachable public endpoint, not a claim that all home internet connections support inbound ports. Provide an HTTPS/public-access readiness check and make local/private apps visibly different. For cloud options, simplify managed configuration but do not erase capacity, security or billing trade-offs.

Implement realistic high-level dependencies: a static host cannot run a server handler; a stateful app needs appropriate persistence; deployed secrets/configuration are distinct from local configuration; private data access must be enforced. Make it possible for a managed form plus static site to satisfy a simple contract, while a customized data-heavy app may need a backend. No real server, domain, firewall, DNS or provider actions occur.

# 10. Testing, deployment and live operations

## Tests

Provide built-in acceptance scenarios derived from each contract. Tests should execute the actual simulated application behavior: normal submission, missing fields, unauthorized read/write, persistence across a new session, invalid updates, conflicting bookings, etc. Each scenario shows expected versus actual behavior, the request path, and relevant logs. Optional regression tests can be saved for future revisions. Test results must be invalidated when affected components change; do not allow stale results to imply current readiness.

Separate client acceptance (requirements and minimum safety/privacy) from optional best-practice warnings. A valid solution without an optional component should not fail for that reason. A private-data exposure must not be accepted as a successful client delivery. A player may deploy a flawed candidate into a simulated staging/testing context; production delivery still requires mandatory checks. Do not claim passing these simulated tests guarantees security or production readiness in the real world.

## Deployment and delivery

Require the implemented revision, a compatible host, and explicit environment/configuration readiness. Show one-time and recurring costs, projected capacity and potential issues before confirming. Deploy consumes a little game time. Production state snapshots the application revision. Test a public/owner request against production and complete client handoff if accepted. Mark the contract paid exactly once. A release log records version, time, host, and result.

The player can decide which eligible host/service to use, who owns the bill, and whether to accept ongoing support. They can migrate or scale later with appropriate simulated work and costs. Terminating a host should stop its apps and charges according to clearly stated rules. Don't delete project records as a side effect of merely cancelling a service.

## Live system

Each active deployment has a deterministic baseline traffic profile, a request-capacity budget, basic error count, uptime/downtime, records and hosting costs. Use aggregate batches rather than simulating every network packet. Traffic and capacity should be observable, and resource contention for self-hosted apps should use the same device workload model as local development.

Implement a small set of causal incidents:

1. **Misconfigured submission route/environment:** requests fail with useful route/config logs. Inspect and correct the configuration; retest/redeploy. C01 is a seeded example.
2. **Storage/capacity pressure:** show capacity, request failures or delayed writes. Adjust capacity, clean up data safely, move the workload, or reduce resource use as appropriate. Do not equate buying the most expensive server with automatically fixing every cause.
3. **Production regression or notification failure:** a release or service/config problem makes an existing behavior fail. Compare versions, inspect logs, make a targeted fix, or roll back a compatible release.

Optional fourth incident: a simulated home-host connectivity or power interruption, recoverable through restoring the route or moving to a different host. Avoid unavoidable random failures every few minutes; early incidents should be understandable, sparse and teach a decision. Seed at least one post-delivery event that occurs during a reasonable first playthrough on a supported project. Alert only when monitoring is configured or the customer reports a symptom. Keep logs bounded. A stopped project should not process successful traffic.

Useful log examples: `POST /requests 404`, `POST /requests 422`, `GET /staff/requests 403`, `storage limit reached`, `notification provider unavailable`. Error semantics should be consistent: 401 unauthenticated, 403 forbidden, 404 missing route, 422 rejected input, 5xx simulated server/service failure. Expose user-friendly explanations alongside technical logs.

# 11. Example player session (acceptance walkthrough)

This is a gameplay target, not a script that the game must force.

1. Start with $180 and a poor laptop. The bakery offers $45 for a broken contact form. Inspect the existing application, submit a test message, observe a bad route, repair it personally or assign the agent a narrowly scoped task, verify it in preview and production, and deliver. Cash increases to $225 before other expenses.
2. Build a simple landscaper page. Discover that static hosting and a contact channel can be sufficient; spending money on a database is unnecessary unless the player adds a justified feature. Earn $100.
3. Take the plumber job. Consider two solutions: a simple static form with a managed private inbox, or a more customizable handler/database/staff interface. Both can be valid if behavior and privacy requirements are met. The former has fewer implementation tasks but a service dependency and recurring charge. The latter takes more work and resources but can be extended later.
4. Use the preview to submit a fake request. Observe rejected missing fields, persistent valid records, and private owner access. Assign a task to the free agent, inspect the proposed change, and catch a defect through tests. Fix it, deploy, deliver, and optionally agree to support the app.
5. Choose whether to spend $40 on compatible RAM, save for a refurbished desktop, subscribe to a stronger agent, or rent a better hosting option. The decision affects subsequent work rather than simply raising a score.
6. Experience a support incident while starting another contract. Use logs and monitoring, choose a temporary recovery or targeted repair, and verify the production result.
7. Reach $1,000 in cumulative contract income by selecting appropriate later jobs. Continue playing and keep the installed equipment, portfolio, skills, cash and operational obligations.

Each major action should have an observable result. A person unfamiliar with APIs should be able to infer what an API/handler does by tracing the request and reading a short contextual explanation.

# 12. Technical architecture

Use the owner's familiar browser stack unless the existing repository supplies an equally suitable foundation: Svelte 5, TypeScript and Vite (SvelteKit is acceptable if kept client-only/static for this game). Start with ordinary DOM/SVG for the shell, graph and preview; use Canvas/PixiJS only when there is a demonstrated rendering need. Do not add an engine merely for theoretical future scale. Keep dependencies small, with a checked-in lockfile. No backend, account system, external database or secret environment variables. Require only a standard compatible Node/npm setup for local development. Use compatible stable packages, not unverified version pins.

Keep the game simulation separate from Svelte. The world state is serializable and the rules run without DOM, Svelte stores, timers, browser storage or network. Prefer commands plus a deterministic step function and emitted domain events. UI renders state and dispatches commands; it does not calculate payouts or independently mutate simulation objects. Start in the main thread if responsive; move the simulation to a Web Worker only if measured complexity warrants it. Do not prematurely build distributed infrastructure.

Suggested structure (adapt sensibly to repository conventions):

```text
src/
  game/
    core/            # world, commands, events, clock, seeded RNG
    systems/         # contracts, tasks, graph, request execution, tests,
                     # deployment, operations, economy, equipment, skills
    content/         # versioned typed scenario/catalog/balance data
    persistence/     # schema version, validation, migration, save adapters
  ui/
    shell/
    jobs/
    workbench/
    operations/
    market/
    shared/
  App.svelte         # or equivalent client entry
```

Core interface, conceptual rather than a mandatory exact API:

```ts
createWorld(seed: number): WorldState
applyCommand(state: WorldState, command: GameCommand): CommandResult
advanceTo(state: WorldState, targetMinute: number): StepResult
executeRequest(revision: ProjectRevision, environment: RuntimeEnvironment,
               request: SimulatedRequest): RequestResult
```

Define typed domain IDs and use discriminated unions for commands, component kinds, task states, and simulation events. Validate commands in the domain layer and return readable rejection reasons. Do not use wall-clock time or `Math.random()` in simulation outcomes. Use a saved seed and stable iteration/order for determinism. Bound request traversal, event history and any catch-up processing. Batch aggregate live traffic efficiently. Ensure advancing 4 hours at once produces equivalent meaningful state to advancing through the same events in smaller intervals.

Minimum persisted entities: world clock/seed/RNG, cash/ledger/reputation/skills, equipment and assignments, agent plans/credits, opportunity and contract statuses, projects and draft revisions, node/edge configurations, implementation tasks, deployment revisions and environment, live records/metrics, incident status, recurring obligations and next billing events. Content definitions use stable IDs and versions. Prefer normal JSON-compatible data, no serialized closures or DOM objects.

For persistence, use IndexedDB (native or a tiny suitable wrapper) with versioned saves. Autosave on meaningful commands and periodic advancement, plus a manual save and JSON export/import. Keep a last-known-good backup or two-slot fallback. Validate imported state and reject incompatible/corrupt saves without destroying the existing one. No sensitive real data. New Game requires explicit confirmation if replacing a save. Persist paused/speed setting but load safely paused. Save/restore pending events and bill scheduling so neither payments nor incidents duplicate.

Future engine migration: separate content and rules, use portable versioned data formats, and document command/event semantics. A future UE5 or Godot implementation will need integration or reimplementation; do not promise the TypeScript simulation runs there unchanged. Do not add Rust/WASM or an engine bridge in this slice unless a real measured requirement emerges.

# 13. Optional stretch: a tiny self-owned product

After the required loop works, allow the player to launch an existing suitable template as their own micro-SaaS. For the prototype, use a single fictional niche, e.g. a simple quote-request inbox subscription for small businesses. Use the same workbench and deployment systems. The player funds development/hosting, chooses one of a few monthly-equivalent price points (display billing interval clearly), and can receive simulated paying users based on basic usefulness, reliability and price. A tiny deterministic market curve is enough. Poor reliability can cause churn. Cash flow must not be guaranteed.

Do not build full marketing, investment, multi-tenancy, payroll or enterprise simulation here. If the prototype supports multiple customers in the same app, enforce simulated tenant isolation at the operation boundary; otherwise use separate tenant/project instances and explicitly say multi-tenancy is not modeled. This feature is intended to demonstrate ownership and recurring revenue, not replace the initial contracting loop. It can be deferred if core gameplay is incomplete.

# 14. Future directions — preserve room, do not implement now

- Full career branching: corporate procurement, employment, high-value consulting, agencies and team management.
- Deeper market economy, invoices, negotiations, financing and acquisition offers.
- More technologies and engineering styles: integrated full-stack apps, APIs, mobile backends, background jobs, caching, queues, CI/CD, migrations, distributed systems, local models and private inference.
- Hardware marketplace, used components, networking, server racks, power/cooling, detailed homelab and cloud economics.
- Own products, competition, customer acquisition, tiered pricing, support, recurring revenue and churn.
- More expressive agent orchestration: separate branches/worktrees, context management, tools/permissions, review pipelines and workflows.
- Physical 2.5D or 3D office, character and world exploration if the core loop proves compelling. Avoid designing these solely for a future engine port.
- Optional isolated real-code/AI experimentation only as a separately scoped feature with security and cost controls.

# 15. Build sequence and verification

Implement in this order, keeping each stage runnable:

1. Bootstrap the application and define world/command/event types, initial content and a basic save model. Provide a basic playable shell and time/ledger status.
2. Build the graph, configuration and request executor together with the functional preview. Prove that two different C03 implementations can satisfy behavior checks. Do not spend the session polishing a job board before the workbench works.
3. Add the first repair job and from-scratch contracts, manual/agent tasks, revisions, test results and delivery. Connect cash and reputation to actual outcomes.
4. Add market choices, local workloads, hosting compatibility, deployment, operating charges, persistent live projects and incidents. Connect supported project operations back to player decisions.
5. Complete progression, content, saves/export/import, onboarding, failure recovery, UI feedback and accessibility basics. Add the optional self-owned product only after the core is playable.

Use a focused verification suite (e.g. Vitest for pure logic), not a massive enterprise test infrastructure. Required regression cases:

- Two valid C03 architectures pass acceptance; missing route, malformed input and unauthorized access are rejected for the right reasons.
- A submitted record persists in the correct environment; test data never becomes production data; draft changes do not alter the deployed revision.
- Agent task completion consumes expected credits/time; duplicate or overlapping results cannot silently overwrite accepted work.
- Delivery pays once; late/rejected work is handled as specified; no duplicate billing on time jumps or reload.
- Self-hosting competes for device capacity; incompatible hosts reject unsupported workloads; cloud and owned devices have distinguishable costs.
- Incidents change real simulated behavior and are recoverable through appropriate actions; rollback does not fabricate deleted records.
- Same seed plus same commands yields equivalent state; save/export/import round trip preserves pending work and money.
- If C05/C06 are implemented, demonstrate stock and booking consistency rules with targeted tests.

Run the project's type check, focused tests, and production build; verify the app launches. Prefer a lightweight browser smoke test if existing tools allow, or manually exercise the acceptance walkthrough with an available browser. Do not claim to have performed a visual/manual playthrough if no browser was available. Do not install huge testing infrastructure just to pretend to have tested the interface. If a test or command cannot run, report the specific limitation and provide the remaining verification steps.

# 16. Deliverables and definition of done

The repository must contain the playable game, install/run/check/build instructions in `README.md`, this design handoff (or a reference to its repository copy), and a concise `DEV_NOTES.md` with architecture decisions, balance defaults, verified behavior, known omissions and next experiments. Include `npm run dev` and equivalent type-check/test/build scripts appropriate to the selected tooling. A player must be able to begin a new game without supplying keys, accounts, a backend or manual seed commands.

Core done criteria:

- New Game starts with meaningful scarcity, equipment and at least one accessible contract.
- A player performs a repair, builds a new application, interacts with that application, finds a real simulated defect, fixes it, deploys and gets paid.
- The workbench actually determines outcomes. Multiple feasible architectures work, and bad configurations have observable consequences.
- Hardware, agent and hosting choices have actual distinct effects, including the cloud versus self-hosting decision.
- A deployed project persists and can require maintenance; operating economics affect subsequent choices.
- Time is controllable without waiting; no dead ends from onboarding, ordinary failure or early insolvency.
- Saves preserve relevant world state and resume reliably.
- The game can continue after the first $1,000 milestone.
- The interface is coherent, navigable and readable. No nonfunctional buttons masquerading as completed features.

## Playtest questions for the owner

After the first build, we need observations rather than theoretical agreement:

- Did you enjoy the act of building the application, or mostly enjoy the idea of building it?
- Did you feel like you were operating equipment or filling out a dashboard?
- Was there a decision where two options both seemed genuinely attractive?
- Did the first purchase or successful delivery feel earned? Were costs too trivial or too punishing?
- Did you understand why something failed and how to fix it?
- Would a non-developer understand what happened without an external tutorial?
- Did agents create interesting parallel work and risk, or just automate the fun away?
- Did you want to take another job after the first one? Did you want to buy something? Did you care about the project after shipping it?

The central unknown is the hands-on gameplay, especially whether the construction/preview/debugging workbench is satisfying over repeated jobs. Prioritize experiments there before increasing content volume or moving to 3D. All numbers, names, skill thresholds, time rates, and visual choices in this handoff are provisional defaults. Preserve the approved principles and iterate based on actual play.
