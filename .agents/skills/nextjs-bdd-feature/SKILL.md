---
name: nextjs-bdd-feature
description: implement or change behavior in a next.js clean-architecture project by working from a small gherkin scenario/spec to tests and then code. use this skill for features, bug fixes, component changes, endpoint changes, query or command behavior that should be validated with vitest and/or playwright e2e tests. Do not use it for first-time project setup or boilerplate-only tasks.
---

# Next.js Feature delivery

Use this skill for behavior changes. Start from a small scenario, then tests, then implementation.

## Default workflow

> **Cadence is governed by `AGENTS.md` → "Autonomous delivery mode" (the default).** It reduces the
> only approval checkpoints to (1) the alignment gate and (2) the `.feature` + its scenarios.
>
> **Once the `.feature` is validated, run the slice to completion without stopping.** Do not ask for
> permission per command, per file, or per step: write all tests needed starting with e2e tests, then
> implement the code, run `test:run`, `typecheck`, `lint` and the Playwright e2e scoped to the feature
> touched (yes, even against the shared DB — the suite cleans up after itself), run seed or fixture
> scripts, fix what breaks, and only then report — with numbers, and saying what you wrote to any
> shared resource and how to undo it. A report is not a gate. **Never run the complete e2e suite
> (`pnpm run test:e2e:run` with no path) unless the user explicitly asks for it.**
>
> **Corridas de e2e: sigue `AGENTS.md` → «Corridas de e2e».** El porqué y los síntomas de cada
> regla (borrar `.next`, calentar rutas nuevas, el servidor del usuario en el 3000, shards, sandbox)
> están en `docs/testing/001-2026-11-30-corridas-e2e.md`; no los repitas aquí.
>
> The single exception is a **truly irreversible** action: destroying or overwriting data that isn't
> yours, a schema migration on the shared DB, `git push --force`, exposing secrets, or a discovery that
> invalidates the agreed model/scope. Everything else — routine blockers, tooling hiccups, "which
> option" choices — you decide yourself and note in the report.
>
> If the user asks for «modo paso a paso» / «pregúntame en cada paso», add the gates in
> «Modo paso a paso» at the end of this skill, for that task only. This repo uses **pnpm**.

## Branching (mandatory)

**Every feature or behavior change starts on its own branch.** Never commit onto `dev` (the main
branch) directly.

- Create it before the first artifact-changing step: `git checkout -b feat/<feature>` (or
  `fix/<bug>`). Name it after the feature area, not the slice — one branch carries a roadmap's
  slices, each as its own commit.
- If work has already started on `dev`, branch immediately: uncommitted changes follow you across
  `git checkout -b`, so nothing is lost.
- Commit per zone or per slice, not in one gigantic commit. Push and open the PR only when the user
  asks. Un slice es un commit que se revisa solo: si su diff de producción pasa de ~150 líneas, el
  slice era demasiado grande (ver el roadmap en `AGENTS.md` → "Autonomous delivery mode").
- If the slice/code was already tested and validated before committing, create the semantic commits
  with `--no-verify`. The relevant validation (`test:run`, `typecheck`, `lint`, and scoped e2e when
  applicable) must already be run and reported with numbers; do not rerun hooks only to write the
  commit.
- Every commit is the user's alone: never add a `Co-Authored-By` trailer, a session link, or any
  other AI-attribution to the message (see `AGENTS.md` → "Commit authorship").

## Instruction mirrors (mandatory)

- When this skill changes under either `.agents/skills/nextjs-bdd-feature/SKILL.md` or
  `.claude/skills/nextjs-bdd-feature/SKILL.md`, update the other copy in the same change.
- When a workflow rule in this skill also belongs at repo level, update `AGENTS.md` and `CLAUDE.md`
  when the instruction applies to both agents.
- The mirror rule is bidirectional: changes that start in either copy must be reflected in the other
  when they apply to both agents.

## Database migrations

- For this repository, database migrations are created, applied, and versioned from the sibling
  project `bot-whatsapp`. Do not generate or run Drizzle migrations from this web repo; only update
  the Drizzle schema mirror after the real migration exists there.

## Tamaño del cambio (clasifica antes de empezar)

El proceso se ajusta al tamaño del cambio, no al revés. Antes del paso 0, mide el pedido con las
tres señales de la tabla, quédate con el nivel **más alto** que alcance cualquiera de ellas y dilo
en una línea («Tamaño: small — un componente, sin contrato nuevo») para que el usuario pueda
corregirlo.

| Tamaño   | Archivos                           | Dependencia o contrato nuevo                               | Ambigüedad                  |
| -------- | ---------------------------------- | ---------------------------------------------------------- | --------------------------- |
| trivial  | 1, pocas líneas                    | ninguno                                                    | ninguna: el cambio es obvio |
| small    | 1–2, o una función                 | ninguno                                                    | se aclara leyendo el código |
| standard | 3–5, quizá un módulo interno nuevo | a lo más uno interno                                       | una decisión real que tomar |
| large    | muchos, o transversal              | dependencia externa, contrato público o espejo del esquema | varias preguntas abiertas   |

Qué corre en cada uno:

- **trivial:** puerta en un mensaje, arreglo, validación y commit. Sin roadmap, sin `.feature` y sin
  bitácora: el mensaje del commit lleva el porqué.
- **small:** puerta en un mensaje, test primero y validación. Sin roadmap; si cambia un
  comportamiento e2e, se actualiza el `.feature` que ya existe, y va una entrada corta en la
  bitácora del área si la hay.
- **standard:** el flujo completo: puerta, roadmap con el `.feature` y slices.
- **large:** el flujo completo y, antes del reporte de cada slice, las revisiones
  `review-silent-failures` y `review-behavior-coverage` sobre su diff.

En cualquier tamaño:

- **Desempate:** si el cambio toca autenticación o permisos, entrada del usuario, consultas o el
  espejo del esquema, pagos, APIs externas o secretos, es **al menos standard**, aunque sea un solo
  archivo.
- **La puerta de alineación no desaparece en ningún tamaño.** En trivial y small se resuelve en un
  solo mensaje (Problema, Ahorro y Para qué inferidos, más la rebanada) y sigue esperando el sí.
- **Las revisiones de large van con contexto limpio:** en Claude Code, cada una en un subagente al
  que le pasas el diff; en Codex, aplícalas tú al diff. Arregla en la misma corrida los hallazgos
  críticos e importantes; lo que quede va al reporte y a la bitácora como deuda con nombre.
  Cualquiera puede pedirlas en otro tamaño.

## Workflow steps

0. Alignment gate (mandatory, no exceptions; its form depends on the size — see «Tamaño del cambio»):
   1. Read the repo before asking. Lo técnico (qué existe, qué rutas, qué esquema, qué pruebas)
      se averigua, no se pregunta. Lo que solo el usuario sabe (reglas de negocio, prioridades,
      para quién es, qué se cobra) no se deduce del código: si lo propones, márcalo como
      **supuesto** para que lo confirme. El código dice cómo se comporta hoy el sistema, no lo que
      el negocio necesita.
   2. Ask the user for:
      - **The Problem:** What real friction exists?
      - **The Savings:** What do we save? (time, money, frustration, risk, operational load)
      - **The Why:** How does it connect to the bigger goal? Purpose and direction
   3. Propose the smallest valuable behavior slice based on the request.
   4. Ask for explicit agreement before writing any feature code/tests.
   5. If agreement is missing, stop and wait. Do not scaffold or implement.
1. Ask clarifying questions only if a real blocker prevents implementation. Maximum: three concise questions.
2. Create or update one Gherkin spec in `src/e2e/<feature_area>/<scenario>.feature` for scenarios that are genuinely end-to-end (cross-route navigation, form submission, API round-trip). Skip the `.feature` file for pure unit-level bug fixes with no observable end-to-end behavior change; state explicitly why it was skipped.
3. Choose one priority scenario that can be implemented end-to-end in a small slice: un día de trabajo y ~150 líneas de diff de producción como mucho. Si no cabe, pártelo antes de escribir tests.
4. Add or update tests first (red), then implement (green):
   - Unit tests for the new/changed `src/domain/`/`src/use_cases/` logic.
   - A Playwright spec in the same `src/e2e/<feature_area>/` folder as the `.feature`, driving the same Given/When/Then steps end-to-end, when step 2 produced one.
5. Implement from inner layers outward:
   - `src/domain/`
   - `src/use_cases/`
   - `src/infra/`
   - `src/app/` (routes, Server/Client Components, Route Handlers/Server Actions) — the only place this scenario becomes visible to a user.
6. If new dependencies are genuinely needed, add them. Prefer existing libraries already in `package.json` over new ones that overlap.
7. Run validations: `pnpm run test:run`, `pnpm run typecheck`, `pnpm run lint`, and the scoped Playwright per `AGENTS.md` → «Corridas de e2e». If the size is large, also the two reviews (see «Tamaño del cambio»).
8. In the final response, include the exact validation commands you ran (or that the user should run if blocked), and how to see the slice working (route, seeded data or screenshot), closing with «¿esto es lo que esperabas?». It is a functional checkpoint, not a gate.
9. Suggest the next scenario instead of forcing an artificial loop.
10. After each slice, append an entry to the matching bitacora under `docs/features/<semantic-area>/<NNN>-<YYYY-MM-DD>-<feature>-bitacora.md` (append-only): objective, decisions + rationale, files touched (grouped), key commands, validation results (with numbers), deviations, follow-ups, la deuda técnica que se deja (con nombre) y la señal de valor (qué dato real confirmaría que el slice sirvió, y si ya se tiene). **Every entry MUST end with a `Recap` (one-paragraph current state) and `Próximos pasos (opciones)` (concrete next choices + any actions pending on the user).** Mandatory for every slice. See "Autonomous delivery mode" and "Documentation organization" in `AGENTS.md` for the full flow.

## Documentation naming

- New feature roadmaps and bitacoras live in semantic subfolders under `docs/features/`, not in the root of `docs/features/`.
- Name them `<NNN>-<YYYY-MM-DD>-<feature>.md` and `<NNN>-<YYYY-MM-DD>-<feature>-bitacora.md`, using the current local date and the next three-digit sequence number in that semantic folder.
- If continuing an existing legacy roadmap or bitacora, append to that existing file. Do not rename old docs during unrelated feature delivery.

## Blocker handling

Do not pause for routine blockers (permissions, missing tooling, network restrictions, failed
tests or installs, scope that is unclear but decidable): decide with best judgment, proceed, and
note the decision in the report. Interrupt only for a **truly irreversible** action (see "Default
workflow"); a test run or a reversible seed against the shared DB is not one. When a command fails
because of the sandbox, rerun it with escalation before diagnosing code.

## Gherkin rules

Use a compact feature file with business context when it is known or can be inferred safely.

```gherkin
Feature: [Feature Name]

  Context:
  - Problem: [real friction]
  - Savings: [time, money, risk, or frustration saved]
  - Why: [connection to the broader goal]

  As a [role]
  I want to [action]
  So that [benefit]

  Scenario: [short name]
    Given [initial context/route/state]
    When [the user or system does something]
    Then [the observable outcome on the page/API]
```

### Scenario writing rules (mandatory)

- **The `Context:` block lives inside the `.feature` itself**, not only in the feature roadmap under `docs/features/<semantic-area>/`.
  A reader who never opens another document must still know the Problem, the Savings and the Why.
- **Use concrete, real data — never placeholders.** Take the values from the shared/production
  database, the seeds or the existing UI: `"Jugo Verde"` at `40`, not `"a product"` at `"some price"`.
  Concrete data exposes disagreements about the model that abstract wording hides.
- **Use `Scenario Outline` + `Examples` whenever the rule has more than one case.** This is the desk
  check ("corrida de escritorio"): input columns and the expected result, so the rule can be verified
  by reading the table. Reach for it for allowlists, per-locale labels, boundary values, field-by-field
  mappings, and scoring or ranking rules.

```gherkin
@slice-1
Scenario Outline: The label follows the visitor's locale, never the database
  Given a product published with sub-category "<key>"
  When a visitor opens its detail page in locale "<locale>"
  Then the sub-category is shown as "<label>"

  Examples:
    | key       | locale | label     |
    | jugos     | es     | Jugos     |
    | jugos     | en     | Juices    |
    | panaderia | en     | Bakery    |
```

- **Name the `Examples` blocks** when one outline covers accepted and rejected input
  (`Examples: rejected — labels and unknown keys never reach the database`). A trailing `reason`
  column that no step consumes is fine: it documents why each row exists.
- **Use a data table in a `Then`** to desk-check stored state — field/value rows read better than a
  chain of `And the X is Y`.
- **Escribe el efecto prohibido cuando el daño importa.** Si romper el escenario puede enseñar datos
  de otra tienda, cobrar dos veces o publicar sin confirmar, el escenario lleva un `But` negativo
  explícito y la spec lo asegura. Ya es práctica del repo: `But no me ofrece además "marcar agotado"`
  en `src/e2e/inventory/inventario.feature`. No lo añadas por costumbre a cada escenario.
- **Tag every scenario by slice** (`@slice-1`, `@slice-2`, …). Scenarios of slices not built yet carry
  `@future` so they neither run in CI nor block. Only the current slice's scenarios are detailed and
  wired to executable tests; future slices stay coarse — do not add detail you will rewrite once the
  current slice teaches you something. Add `@component` when Vitest covers the scenario instead of
  Playwright, with a comment saying why.

The `.feature` file is the authoritative scenario spec. Pair it with a Playwright spec of the same name that implements those exact Given/When/Then steps. If the repository later adopts a Gherkin step-runner (e.g. `playwright-bdd`), wire the `.feature` file directly into Playwright instead of duplicating it as prose plus a hand-written spec.

Do not skip this framing stage for end-to-end scenarios. If context is incomplete, ask concise clarification questions and wait for explicit agreement on feature scope and the first scenario.

## Testing rules

- Apply SOLID, clean code, and clean architecture principles to the tests as well as the implementation.
- Keep test files small and responsibility-focused; when setup data, fakes, HTTP stubs, or assertions start repeating, extract them into dedicated test helpers/builders instead of growing one large test module.
- Preserve test-layer separation: keep end-to-end scenario orchestration in Playwright specs, domain data builders in helper/factory modules, and transport or persistence fakes in dedicated test-double helpers.
- Apply the testing pyramid:
  1. Unit tests for `src/domain/` and `src/use_cases/` logic (fast, isolated, with fakes/mocks for `src/infra/` ports).
  2. Component tests with Vitest + `@testing-library/react` for non-trivial Client Components.
  3. Behavior-level Playwright tests for the selected end-to-end scenario (validating the full flow from the `.feature` file).
  4. Integration tests against real `src/infra/` wiring only if the behavior genuinely depends on it (e.g. the actual Drizzle query against Postgres, or `StripePaymentGateway` with Stripe stubbed at the HTTP boundary).
- Colocate unit/component tests next to what they test (`entities.test.ts` beside `entities.ts`, `Component.test.tsx` beside `Component.tsx`); keep Playwright specs next to their `.feature` under `src/e2e/<feature_area>/`.
- Mock outer layers (`src/infra/`, `next/navigation`, `next/headers`) when testing `src/domain/`/`src/use_cases/` logic — inner layers must never need a real DB/HTTP call to be unit-tested.
- Keep test data minimal and focused on the scenario under implementation.
- Do not overbuild multiple scenarios before the first one is green.

### Write specs that survive a redesign (mandatory)

**A spec you have to edit every time the design moves is a badly written spec.** It is asserting
**how** the screen is built instead of **what it promises**. Editing it back to green is not
maintenance, it is the test costing more than it protects.

Six patterns that always rot, and what to write instead:

| Rots                                        | Why                                                                           | Write instead                                                                                                                                      |
| ------------------------------------------- | ----------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------- |
| `toBe("rgb(27, 30, 24)")`                   | Freezes a token's current value                                               | Read the token in the browser and assert the **relation**: "the price is body ink, not the accent"                                                 |
| `toHaveText("0")` on a count                | Depends on what the community published today                                 | Assert the shape (`/^\d+$/`), or an invariant between two numbers on the same screen                                                               |
| `page.getByRole("link", { name })` unscoped | The footer and bottom nav repeat labels, and `getByRole` matches by substring | Scope to a region: `page.getByTestId("region").getByRole(...)`. A `data-testid` on the container is cheaper than an `exact: true` somebody forgets |
| Pixel gap between two named pieces          | Adding a third piece between them breaks it, though nothing detached          | Measure from the **last** piece, whatever it is                                                                                                    |
| `toEqual({ ...exact shape })`               | Any added field breaks it with nothing wrong                                  | Assert the fields the scenario is about                                                                                                            |
| A route list copied into the spec           | Drifts from the `.feature` and from the app                                   | One list, derived; or assert the rule ("it is on every route, exactly once")                                                                       |

**Editing a spec is right when the behaviour actually changed** (a section became desktop-only) or
**when the spec found a real defect** (two controls sharing one `data-testid`). That is not
brittleness — that is the test doing its job. Say which of the two it was in the report.

Clean code applies to the suite itself: repeated setup becomes a builder, repeated navigation
becomes a page object, and a spec file keeps one responsibility — exactly the rules the production
code follows.

When closing the task, always surface the exact validation commands you ran, or the exact manual commands the user should run if validation was skipped or blocked.

## Implementation rules

- Follow repository conventions before introducing new abstractions.
- Keep `src/domain/` free of Next.js, React, and any ORM/DB client (Drizzle, `pg`, etc.) — plain TypeScript only.
- `src/use_cases/` depends only on `src/domain/`; it must not import `src/infra/` or Next.js APIs directly — `src/app/` wires the concrete `src/infra/` adapter in.
- Handle mutations via Next.js Route Handlers (`src/app/api/**/route.ts`, the established pattern in this repo) or Server Actions when that fits the flow better; either way, delegate the actual logic to `src/use_cases/`.
- Default to Server Components; keep Client Components (`"use client"`) small and leaf-focused to minimize the client bundle.
- Every new or changed route must define `metadata`/`generateMetadata` consistent with sibling routes; use `next/image` with meaningful `alt` text and `priority` for above-the-fold images.
- Catch specific exceptions in `src/app/` and map them to structured HTTP responses or React error boundaries — never let a use case's domain error surface as an unhandled 500 or blank UI.
- Write only the code needed to satisfy the selected scenario cleanly.
- Keep files small and responsibility-focused; extract collaborators before a file becomes a mixed implementation unit (e.g. move a growing `page.tsx` section into `ui/`).
- Do not use lazy imports for organizational reasons; keep imports explicit at module top level. Use `next/dynamic` only for genuine client-side code-splitting.
- If a route or feature area grows too many sibling files, reorganize into shallow responsibility-based subfolders (`ui/`, `data.ts`, `types.ts`, `helpers.ts`) instead of expanding a flat directory.

## Reusability across verticals (mandatory)

See `AGENTS.md` → "Reusability across verticals" for the full rationale and precedent. Apply it while
designing the slice, not as an afterthought:

- When a slice touches `src/domain/` or `src/infra/dataAccess/db/schema/`, decide first whether the
  concept is generic (listing/product/service/event, seller/branch, order, payment, user) or specific
  to this fair-food/wellness vertical. Generic concepts extend the shared core; vertical-specific ones
  get their own bounded module (the `src/domain/habits/`, `src/domain/practices/`, `src/domain/pillars/`
  pattern), which may depend on the core but never the reverse.
- Do not hardcode a privileged tenant/brand as a special case in domain logic. Do not scatter a new
  closed vocabulary (`kind`, `origin`, `category`, …) across string literals — one named allowlist file.
- This does not license extra abstraction, config flags, or speculative generality beyond the slice's
  actual scope — it only steers which layer a new concept lands in.

## Component placement (mandatory)

**Never write a new component before searching for an existing one.** Grep the three homes below for
the concern first. If something close already exists, extend or parameterize it; if two routes are
about to grow the same component, extract one reusable version instead of copying. A second
near-duplicate component is a design failure, not a shortcut.

Placement follows **how widely the component can be used**, and is decided when it is created:

| Reach                                          | Home                              | Examples                                     |
| ---------------------------------------------- | --------------------------------- | -------------------------------------------- |
| Reusable anywhere, carries no app knowledge    | `src/presentation/design_system/` | `buttons/`, `forms/`, `styling/`, `tokens/`  |
| Specific to this app, shared by several routes | `src/presentation/`               | header, footer, badges, cards, media pickers |
| Usable **only** in one route                   | `src/app/[locale]/<route>/ui/`    | `PostDetail`, `StoreHeader`, `EditPostForm`  |

- A component in `design_system/` must not import from `src/domain/`, `src/use_cases/` or
  `src/app/`. If it needs to know what a "post" or a "seller" is, it is not design system — it
  belongs one row down.
- A component under a route's `ui/` that a second route starts wanting is the signal to promote it
  to `src/presentation/`. Promote it; do not import across routes.
- Promotion is a move, not a copy. Leave no duplicate behind.

> **La mudanza ya se hizo.** `src/infra/UI/components/` está vacía y borrada: los veinte
> componentes compartidos viven en `src/presentation/`, agrupados por concern (`chrome/`,
> `navigation/`, `post/`, `media/`, `search/`, `user/`, `auth/`, `money/`, `directory/`). En
> `src/infra/UI/` solo quedan `hooks/`, `labels/`, `mappers/`, `metadata/` y `stories/`.

## Coding Standards (STRICT)

You already know clean code, clean architecture, and component-driven design for React/Next.js. Apply them ruthlessly. Additionally, enforce these specific rules:

- **Typing:** EVERY function signature, component prop type, and exported value MUST have explicit TypeScript types where inference isn't obvious/safe. No implicit `any`.
- **Docstrings:** Use JSDoc ONLY for complex business logic. Do not write obvious docstrings/comments for simple getters or straightforward components.
- **Error Handling:** Avoid throwing bare strings. Throw custom `Error` subclasses defined in `src/domain/<feature>/errors.ts`, or return a distinct Result/union type where that fits the use case better.
- **Naming:** Variables and functions in `camelCase`; Components and Classes in `PascalCase`; files named after their default export.
- **Refactoring and Clean Architecture:** If a file (especially a use case or component) grows too long or takes on multiple responsibilities, proactively propose and execute a refactor into a cohesive package with smaller, single-responsibility modules.

## What to avoid

- Do not turn every task into a multi-round ceremony; the alignment gate and checkpoints exist to protect scope, not to slow down small, well-understood changes.
- Do not stop after writing the Gherkin spec if the task can be implemented now.
- Do not let outer layers (`src/app/`, `src/infra/`) leak into inner layers (`src/domain/`, `src/use_cases/`).
- Do not assume everything runs in the Node.js runtime; some Next.js Edge runtimes and Client Components have API limitations (no `pg`/Drizzle, no Node-only SDKs in Client Components or Edge routes).
- Do not jump into coding before the alignment gate and the `.feature` review are approved.

## Modo paso a paso (solo si el usuario lo pide)

Applies only when the user says «modo paso a paso» / «pregúntame en cada paso», and only for that
task. It adds these gates on top of the workflow above:

- Before any step that will create or modify repository artifacts, say which files or generated
  artifacts it will affect, using repository paths.
- After each such step, stop and report the files created or changed, the purpose of the step, and
  what the user should validate next. Wait for explicit acceptance before the next
  artifact-changing step.
- Do not batch several artifact-changing steps into one approval unless the user asks for that. A
  step that produces no repository artifact needs no checkpoint.
- On a blocker, ask whether to resolve it now or leave the task paused; if it looks like a sandbox
  restriction, ask for permission to rerun the command with escalation.
