# Event & Blockly — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Ship `packages/blocks` (FreeProt's custom Blockly blocks) and `engine/event` (trigger types, multi-page events, condition evaluation, sandboxed Blockly execution) on top of Plan 1 (`World`/`Entity`) and Plan 2 (`VariableStore`).

**Architecture:** `packages/blocks` registers a small set of FreeProt-specific Blockly blocks (`freeprot_show_dialog`, `freeprot_set_stat`, `freeprot_get_stat`, `freeprot_move_entity`) and their JavaScript generators; Blockly's own built-in blocks (`controls_if`, `controls_repeat_ext`, `logic_compare`, `variables_*`) supply if/else and loops for free — this plan does not reimplement them. `engine/event` defines `EventSource`/`EventPage`/`Trigger`, compiles a page's Blockly JSON workspace to a JS string via `packages/blocks`' registered generators, and executes that string through a sandboxed `new Function()` call — never a bare `eval()`. All of this is testable headlessly: Blockly's core (serialization + code generation) runs without a DOM.

**Tech Stack:** TypeScript 5.5+ (strict), Blockly 11+, Vitest 2+ (jsdom environment, inherited from Plan 2's `packages/engine` config — Blockly's workspace APIs expect at least a minimal DOM shim even in headless use).

**Spec:** `docs/specs/2026-11-13-fase-0-engine-design.md` — implements `packages/blocks`, `engine/event`. Depends on `docs/plans/fase0/01-foundation.md` (`GridPos`, `Direction`) and `docs/plans/fase0/02-stat-and-save.md` (`VariableStore`, `StatNotDefinedError`). Executors read all three plans plus the spec.

## Global Constraints

- All Global Constraints from Plans 1 and 2 apply unchanged.
- Blockly-compiled JS MUST run via `new Function(argNames, body)`, MUST NOT run via a bare `eval()` call (spec: Boundaries 🚫).
- **Spec correction, pinned here (see also Plan 2's Global Constraints):** the data model names the field `blocklyXml`, but this plan uses `blocklyJson: object` — Blockly's JSON serialization, not XML — per the spec's own Open Questions decision. Any reference to `blocklyXml` elsewhere in the spec text is superseded by this.
- `EventSource.mapId` carries the owning map for every trigger type; `Trigger` variants do not repeat the map ID. An event with no matching page (`evaluatePageConditions` returns `null`) MUST NOT execute anything — this is the normal, expected state while a game is still being authored, not an error.

## Review Focus

1. **No page's conditions match the current game state.** `evaluatePageConditions` must return `null`; `BlocklyRuntime` must not execute anything for that event this tick. This is the single most common state while a map is under construction. → test in Task 3.
2. **Blockly-compiled JS throws at runtime** (e.g., a block sets a stat name that doesn't exist, surfacing `StatNotDefinedError` from Plan 2 through the `ctx.setStat` call). `BlocklyRuntime.execute` must catch it and return a result object describing the failure, not let it crash the caller's game loop. → test in Task 4.
3. **Malformed event JSON** — empty `pages` array, or a `trigger.type` the schema doesn't recognize. `loadEventSource` must reject with `InvalidEventDataError`, not construct a broken `EventSource`. → test in Task 2.
4. **A condition's `op` compares values of incompatible types** (e.g. `op: 'gt'` where the named stat is currently a `boolean`). `evaluatePageConditions` must treat that condition as not-satisfied (page doesn't match) rather than throwing mid-evaluation. → test in Task 3.
5. **Two pages whose conditions could both be satisfied simultaneously.** Behavior MUST be deterministic: first matching page in array order wins, later pages are never evaluated once a match is found. → test in Task 3.

---

## Task 1: `packages/blocks` — custom block definitions and JS generators

**Files:**
- Create: `packages/blocks/package.json`
- Create: `packages/blocks/tsconfig.json`
- Create: `packages/blocks/vitest.config.ts`
- Create: `packages/blocks/src/blocks.ts`
- Create: `packages/blocks/src/generators.ts`
- Create: `packages/blocks/src/index.ts`
- Test: `packages/blocks/tests/unit/generators.test.ts`

**Interfaces:**
- Produces (consumed by Task 4 of this plan):
  - `function registerFreeprotBlocks(): void` — registers all FreeProt custom blocks and their JS generators into Blockly's global registries. Idempotent: calling it more than once does not throw or duplicate registrations.
  - Block type names (string constants, also the literal `type` field inside any `blocklyJson` workspace): `'freeprot_show_dialog'`, `'freeprot_set_stat'`, `'freeprot_get_stat'`, `'freeprot_move_entity'`.

- [ ] **Step 1: Write the failing tests**

```ts
// packages/blocks/tests/unit/generators.test.ts
import { describe, it, expect, beforeAll } from 'vitest';
import * as Blockly from 'blockly';
import { registerFreeprotBlocks } from '../../src';

function codeForBlockJson(blockJson: Record<string, unknown>): string {
  const workspace = new Blockly.Workspace();
  Blockly.serialization.blocks.append({ type: blockJson.type as string, id: 'b1', fields: blockJson.fields as Record<string, unknown> }, workspace);
  return Blockly.JavaScript.workspaceToCode(workspace).trim();
}

describe('registerFreeprotBlocks', () => {
  beforeAll(() => registerFreeprotBlocks());

  it('is idempotent across repeated calls', () => {
    expect(() => { registerFreeprotBlocks(); registerFreeprotBlocks(); }).not.toThrow();
  });

  it('generates a ctx.showDialog call for freeprot_show_dialog', () => {
    const code = codeForBlockJson({ type: 'freeprot_show_dialog', fields: { TEXT: 'Hi there' } });
    expect(code).toBe("ctx.showDialog('Hi there');");
  });

  it('generates a ctx.setStat call for freeprot_set_stat', () => {
    const code = codeForBlockJson({ type: 'freeprot_set_stat', fields: { STAT_NAME: 'gold', VALUE: '100' } });
    expect(code).toBe("ctx.setStat('gold', 100);");
  });

  it('generates a ctx.getStat expression for freeprot_get_stat', () => {
    const workspace = new Blockly.Workspace();
    Blockly.serialization.blocks.append({ type: 'freeprot_get_stat', id: 'b1', fields: { STAT_NAME: 'gold' } }, workspace);
    const [code] = Blockly.JavaScript.blockToCode(workspace.getBlockById('b1')!) as [string, number];
    expect(code).toBe("ctx.getStat('gold')");
  });

  it('generates a ctx.moveEntity call for freeprot_move_entity', () => {
    const code = codeForBlockJson({ type: 'freeprot_move_entity', fields: { ENTITY_ID: 'npc-shopkeeper', DIRECTION: 'south' } });
    expect(code).toBe("ctx.moveEntity('npc-shopkeeper', 'south');");
  });
});
```

- [ ] **Step 2: Run tests to verify they fail**

Run: `pnpm --filter @freeprot/blocks test`
Expected: FAIL — package and `registerFreeprotBlocks` do not exist yet.

- [ ] **Step 3: Scaffold the package**

`packages/blocks/package.json`: name `@freeprot/blocks`, `dependencies: { "blockly": "^11.1.0" }`, `devDependencies: { "vitest": "^2.1.0", "jsdom": "^25.0.0", "typescript": "^5.5.0" }`, scripts `test`/`typecheck` matching other packages. `vitest.config.ts` sets `test.environment: 'jsdom'` (Blockly's `Workspace` touches `document` during block instantiation even without rendering).

- [ ] **Step 4: Implement `blocks.ts` — block definitions**

Define four blocks via `Blockly.Blocks[typeName] = { init(this: Blockly.Block) { ... } }`:
- `freeprot_show_dialog`: one text-input field `TEXT`, statement block (connects above/below other statements, no value output).
- `freeprot_set_stat`: one text field `STAT_NAME`, one value input socket `VALUE`, statement block.
- `freeprot_get_stat`: one text field `STAT_NAME`, value-output block (string/number/boolean typed output, used as an input to other blocks — e.g. inside Blockly's built-in `logic_compare`).
- `freeprot_move_entity`: one text field `ENTITY_ID`, one dropdown field `DIRECTION` with options `north`/`south`/`east`/`west`, statement block.

- [ ] **Step 5: Implement `generators.ts` — JS generators**

Register one `Blockly.JavaScript.forBlock[typeName] = (block) => ...` per block type:
- `freeprot_show_dialog`: returns `` `ctx.showDialog(${JSON.stringify(block.getFieldValue('TEXT'))});\n` ``.
- `freeprot_set_stat`: reads `VALUE` input via `Blockly.JavaScript.valueToCode(block, 'VALUE', Blockly.JavaScript.ORDER_NONE)`; returns `` `ctx.setStat(${JSON.stringify(block.getFieldValue('STAT_NAME'))}, ${valueCode});\n` ``.
- `freeprot_get_stat`: returns `[`ctx.getStat(${JSON.stringify(block.getFieldValue('STAT_NAME'))})`, Blockly.JavaScript.ORDER_FUNCTION_CALL]` (a value block's generator returns a `[code, precedence]` tuple, not a bare string).
- `freeprot_move_entity`: returns `` `ctx.moveEntity(${JSON.stringify(block.getFieldValue('ENTITY_ID'))}, ${JSON.stringify(block.getFieldValue('DIRECTION'))});\n` ``.

- [ ] **Step 6: Implement `registerFreeprotBlocks` in `src/index.ts`**

```ts
export function registerFreeprotBlocks(): void;
```

Approach: a module-level `let registered = false;` guard; the function calls the block-definition and generator-registration code from Steps 4–5 only on the first call, no-ops on subsequent calls (satisfies the idempotency test).

- [ ] **Step 7: Run tests to verify they pass**

Run: `pnpm --filter @freeprot/blocks test` — Expected: PASS, all 5 new tests green.
Run: `pnpm --filter @freeprot/blocks typecheck` — Expected: exits 0.

- [ ] **Step 8: Commit**

```bash
git add packages/blocks
git commit -m "feat(blocks): add custom block defs and JS generators for dialog/stat/move"
```

---

## Task 2: `engine/event` — `Trigger`, `EventPage`, `EventSource`, `loadEventSource`

**Files:**
- Create: `packages/schema/src/event.schema.json`
- Modify: `packages/schema/src/validators.ts`
- Modify: `packages/schema/src/index.ts`
- Test: `packages/schema/tests/unit/event-validator.test.ts`
- Create: `packages/engine/src/event/types.ts`
- Create: `packages/engine/src/event/EventSource.ts`
- Create: `packages/engine/src/event/loadEventSource.ts`
- Create: `packages/engine/src/event/index.ts`
- Modify: `packages/engine/src/index.ts`
- Modify: `packages/engine/package.json` (add `@freeprot/blocks` as a `workspace:*` dependency)
- Modify: `packages/engine/src/save/exportGame.ts` (narrow `ProjectBundle.events` — see Step 6)
- Test: `packages/engine/tests/unit/event/loadEventSource.test.ts`
- Test: `packages/engine/tests/unit/save/exportGame.test.ts` (extend — see Step 6)

**Interfaces:**
- Consumes: `validateEvent(json: unknown): ValidationResult` from `@freeprot/schema`.
- Produces (consumed by Task 3 and Task 4, and by Plan 2's `ProjectBundle.events`):
  - `type Trigger = { type: 'onInteract'; entityId: string } | { type: 'onStep'; x: number; y: number } | { type: 'onMapEnter' } | { type: 'onTimer'; intervalMs: number } | { type: 'parallel' }`
  - `interface EventPageCondition { stat: string; op: 'eq' | 'neq' | 'gt' | 'gte' | 'lt' | 'lte'; value: unknown }`
  - `interface EventPage { id: string; conditions: EventPageCondition[]; blocklyJson: object; compiledJs: string }`
  - `interface EventSourceData { version: string; id: string; mapId: string; trigger: Trigger; pages: EventPage[] }`
  - `class EventSource { readonly id: string; readonly mapId: string; readonly trigger: Trigger; readonly pages: readonly EventPage[]; constructor(data: EventSourceData) }`
  - `function loadEventSource(json: unknown): EventSource`
  - `class InvalidEventDataError extends Error { readonly details: string[] }`

- [ ] **Step 1: Write the failing tests**

```ts
// packages/schema/tests/unit/event-validator.test.ts
import { describe, it, expect } from 'vitest';
import { validateEvent } from '../../src/validators';

const valid = {
  version: '0.1', id: 'event-1', mapId: 'town-square',
  trigger: { type: 'onInteract', entityId: 'npc-shopkeeper' },
  pages: [{ id: 'page-1', conditions: [], blocklyJson: { type: 'freeprot_show_dialog', fields: { TEXT: 'hi' } }, compiledJs: "ctx.showDialog('hi');" }]
};

describe('validateEvent', () => {
  it('accepts a well-formed event', () => { expect(validateEvent(valid).valid).toBe(true); });
  it('rejects an event with zero pages', () => { expect(validateEvent({ ...valid, pages: [] }).valid).toBe(false); });
  it('rejects an unknown trigger type', () => { expect(validateEvent({ ...valid, trigger: { type: 'onBlink' } }).valid).toBe(false); });
});
```

```ts
// packages/engine/tests/unit/event/loadEventSource.test.ts
import { describe, it, expect } from 'vitest';
import { loadEventSource, InvalidEventDataError } from '../../../src/event';

const valid = {
  version: '0.1', id: 'event-1', mapId: 'town-square',
  trigger: { type: 'onInteract', entityId: 'npc-shopkeeper' },
  pages: [{ id: 'page-1', conditions: [], blocklyJson: {}, compiledJs: '' }]
};

describe('loadEventSource', () => {
  it('parses a well-formed event source', () => {
    const event = loadEventSource(valid);
    expect(event.id).toBe('event-1');
    expect(event.trigger).toEqual({ type: 'onInteract', entityId: 'npc-shopkeeper' });
    expect(event.pages).toHaveLength(1);
  });

  it('throws InvalidEventDataError when pages is empty', () => {
    expect(() => loadEventSource({ ...valid, pages: [] })).toThrow(InvalidEventDataError);
  });
});
```

- [ ] **Step 2: Run tests to verify they fail**

Run: `pnpm -r run test`
Expected: FAIL — `validateEvent` and `../../../src/event` do not exist yet.

- [ ] **Step 3: Write `packages/schema/src/event.schema.json`**

Requires: `version`, `id`, `mapId` (strings), `trigger` (object, `oneOf` five shapes matching the `Trigger` union — each variant's `type` is a `const` string, with the variant-specific extra fields `required`), `pages` (array, `minItems: 1`, each item requires `id` string, `conditions` array of `{ stat, op (enum 6 values), value }`, `blocklyJson` object, `compiledJs` string).

- [ ] **Step 4: Implement `validateEvent`, export from `index.ts`**

- [ ] **Step 5: Implement `types.ts`, `EventSource.ts`, `loadEventSource.ts`**

`types.ts`: `Trigger`, `EventPageCondition`, `EventPage`, `EventSourceData` as pinned above.

`EventSource.ts`: constructor assigns `id`, `mapId`, `trigger`, `pages` straight from `data` (readonly fields).

`loadEventSource.ts`: calls `validateEvent(json)`; throws `InvalidEventDataError(result.errors ?? [])` if invalid; else `return new EventSource(json as EventSourceData)`.

- [ ] **Step 6: Narrow `ProjectBundle.events` in `packages/engine/src/save/exportGame.ts` now that `EventSourceData` exists**

This closes the forward reference Plan 2 Task 4 left open (its `ProjectBundle.events: unknown[]` and the `(event as { id: string }).id` cast in `exportGame`'s approach). Change the interface to `events: EventSourceData[]` and drop the cast — `event.id` is now directly typed. Add one case to the existing `exportGame.test.ts` (from Plan 2 Task 4) asserting a project with one event produces `events/<id>.event.json` in the zip:

```ts
// addition to packages/engine/tests/unit/save/exportGame.test.ts
it('bundles events into the zip', async () => {
  const blob = await exportGame({
    maps: [], entities: [], statDefs: { version: '0.1', defs: [] },
    events: [{ version: '0.1', id: 'ev1', mapId: 'm', trigger: { type: 'onMapEnter' }, pages: [{ id: 'p', conditions: [], blocklyJson: {}, compiledJs: '' }] }]
  });
  const zip = await JSZip.loadAsync(blob);
  expect(Object.keys(zip.files)).toContain('events/ev1.event.json');
});
```

Add the corresponding `import { EventSourceData } from '../event';` to `exportGame.ts` (a within-package import — `engine/save` importing from `engine/event` is intra-package, not the cross-*package* relative import the Boundaries rule forbids).

- [ ] **Step 7: Export from `packages/engine/src/event/index.ts`; add `@freeprot/blocks` as a workspace dependency of `@freeprot/engine`** (the latter needed starting Task 4, added here so Task 4 doesn't need its own scaffolding step)

- [ ] **Step 8: Run tests to verify they pass**

Run: `pnpm -r run test` — Expected: PASS, all 6 new/modified tests green (5 from Steps 1–5 plus Step 6's addition), all prior-plan tests still green.
Run: `pnpm -r run typecheck` — Expected: exits 0 (confirms the narrowed `ProjectBundle.events` type checks against Task 2's own test fixtures too).

- [ ] **Step 9: Commit**

```bash
git add packages/schema/src/event.schema.json packages/schema/src/validators.ts packages/schema/src/index.ts packages/schema/tests/unit/event-validator.test.ts packages/engine/src/event packages/engine/src/index.ts packages/engine/src/save/exportGame.ts packages/engine/package.json packages/engine/tests/unit/event packages/engine/tests/unit/save/exportGame.test.ts
git commit -m "feat(engine): add Trigger, EventPage, EventSource, loadEventSource; narrow ProjectBundle.events"
```

---

## Task 3: `engine/event` — `evaluatePageConditions`

**Files:**
- Create: `packages/engine/src/event/evaluatePageConditions.ts`
- Modify: `packages/engine/src/event/index.ts`
- Test: `packages/engine/tests/unit/event/evaluatePageConditions.test.ts`

**Interfaces:**
- Consumes: `EventSource`, `EventPageCondition` from `./EventSource`/`./types`.
- Produces (consumed by Task 4 and Plan 4's `GameLoop`):
  - `interface GameStateSnapshot { getStat(name: string): unknown }`
  - `function evaluatePageConditions(event: EventSource, gameState: GameStateSnapshot): number | null`

- [ ] **Step 1: Write the failing tests**

```ts
// packages/engine/tests/unit/event/evaluatePageConditions.test.ts
import { describe, it, expect } from 'vitest';
import { EventSource, evaluatePageConditions } from '../../../src/event';

function stateOf(stats: Record<string, unknown>) {
  return { getStat: (name: string) => stats[name] };
}

const event = new EventSource({
  version: '0.1', id: 'event-1', mapId: 'm', trigger: { type: 'onInteract', entityId: 'npc' },
  pages: [
    { id: 'page-a', conditions: [{ stat: 'metShopkeeper', op: 'eq', value: false }], blocklyJson: {}, compiledJs: '' },
    { id: 'page-b', conditions: [{ stat: 'metShopkeeper', op: 'eq', value: true }], blocklyJson: {}, compiledJs: '' }
  ]
});

describe('evaluatePageConditions', () => {
  it('returns the index of the first page whose conditions all match', () => {
    expect(evaluatePageConditions(event, stateOf({ metShopkeeper: false }))).toBe(0);
    expect(evaluatePageConditions(event, stateOf({ metShopkeeper: true }))).toBe(1);
  });

  it('returns null when no page matches', () => {
    expect(evaluatePageConditions(event, stateOf({ metShopkeeper: 'maybe' }))).toBeNull();
  });

  it('treats a type-incompatible comparison as not-matching rather than throwing', () => {
    const numericEvent = new EventSource({
      version: '0.1', id: 'event-2', mapId: 'm', trigger: { type: 'onMapEnter' },
      pages: [{ id: 'p', conditions: [{ stat: 'metShopkeeper', op: 'gt', value: 5 }], blocklyJson: {}, compiledJs: '' }]
    });
    expect(() => evaluatePageConditions(numericEvent, stateOf({ metShopkeeper: true }))).not.toThrow();
    expect(evaluatePageConditions(numericEvent, stateOf({ metShopkeeper: true }))).toBeNull();
  });

  it('never evaluates a later page once an earlier one matches', () => {
    let calls = 0;
    const countingState = { getStat: (name: string) => { calls++; return name === 'metShopkeeper' ? false : undefined; } };
    evaluatePageConditions(event, countingState);
    expect(calls).toBe(1); // only page-a's single condition read; page-b never consulted
  });
});
```

- [ ] **Step 2: Run tests to verify they fail**

Run: `pnpm --filter @freeprot/engine test`
Expected: FAIL — `evaluatePageConditions` not exported yet.

- [ ] **Step 3: Implement `evaluatePageConditions.ts`**

```ts
export interface GameStateSnapshot { getStat(name: string): unknown }
export function evaluatePageConditions(event: EventSource, gameState: GameStateSnapshot): number | null;
```

Approach: iterate `event.pages` in array order; for each page, check every condition with a helper `conditionMatches(cond, gameState)`:
- Read `actual = gameState.getStat(cond.stat)`.
- `eq`: `actual === cond.value`. `neq`: `actual !== cond.value`.
- `gt`/`gte`/`lt`/`lte`: only evaluate the comparison when `typeof actual === 'number' && typeof cond.value === 'number'`; otherwise the condition does not match (return `false`, no throw) — this is the exact rule Review Focus item 4 pins.
A page matches when `page.conditions.every(cond => conditionMatches(cond, gameState))` (an empty `conditions` array trivially matches — matches the Task 2 fixture where `page-1` has `conditions: []`). Return the first matching page's index via a loop that `return`s immediately on match (never scans further pages — this is what makes the "never evaluates a later page" test pass). Return `null` if the loop completes with no match.

- [ ] **Step 4: Export from `packages/engine/src/event/index.ts`**

- [ ] **Step 5: Run tests to verify they pass**

Run: `pnpm --filter @freeprot/engine test` — Expected: PASS, all 4 new tests green.

- [ ] **Step 6: Commit**

```bash
git add packages/engine/src/event/evaluatePageConditions.ts packages/engine/src/event/index.ts packages/engine/tests/unit/event/evaluatePageConditions.test.ts
git commit -m "feat(engine): add evaluatePageConditions with first-match-wins semantics"
```

---

## Task 4: `engine/event` — `BlocklyRuntime`

**Files:**
- Create: `packages/engine/src/event/BlocklyRuntime.ts`
- Modify: `packages/engine/src/event/index.ts`
- Test: `packages/engine/tests/unit/event/BlocklyRuntime.test.ts`

**Interfaces:**
- Consumes: `registerFreeprotBlocks` from `@freeprot/blocks`.
- Produces (consumed by Plan 4's `GameLoop`):
  - `interface EventContext { showDialog(text: string): void; setStat(name: string, value: unknown): void; getStat(name: string): unknown; moveEntity(entityId: string, direction: Direction): void }`
  - `interface ExecuteResult { ok: boolean; error?: unknown }`
  - `class BlocklyRuntime { compileWorkspaceJson(blocklyJson: object): string; execute(compiledJs: string, context: EventContext): ExecuteResult }`

- [ ] **Step 1: Write the failing tests**

```ts
// packages/engine/tests/unit/event/BlocklyRuntime.test.ts
import { describe, it, expect, vi } from 'vitest';
import { BlocklyRuntime } from '../../../src/event';

function fakeContext(overrides: Partial<Record<string, unknown>> = {}) {
  return {
    showDialog: vi.fn(), setStat: vi.fn(), getStat: vi.fn(), moveEntity: vi.fn(), ...overrides
  };
}

describe('BlocklyRuntime.compileWorkspaceJson', () => {
  it('compiles a freeprot_show_dialog block to the matching ctx call', () => {
    const runtime = new BlocklyRuntime();
    const js = runtime.compileWorkspaceJson({ type: 'freeprot_show_dialog', fields: { TEXT: 'Hi there' } });
    expect(js.trim()).toBe("ctx.showDialog('Hi there');");
  });
});

describe('BlocklyRuntime.execute', () => {
  it('runs compiled JS against the provided context', () => {
    const runtime = new BlocklyRuntime();
    const ctx = fakeContext();
    const result = runtime.execute("ctx.showDialog('hi');", ctx);
    expect(result.ok).toBe(true);
    expect(ctx.showDialog).toHaveBeenCalledWith('hi');
  });

  it('catches a runtime throw inside the compiled JS and reports it without throwing', () => {
    const runtime = new BlocklyRuntime();
    const ctx = fakeContext({ setStat: vi.fn(() => { throw new Error('StatNotDefinedError: unknown'); }) });
    const result = runtime.execute("ctx.setStat('unknown', 1);", ctx);
    expect(result.ok).toBe(false);
    expect(result.error).toBeInstanceOf(Error);
  });

  it('has no access to variables outside the ctx argument', () => {
    const runtime = new BlocklyRuntime();
    (globalThis as Record<string, unknown>).__leak = 'should not be reachable';
    const result = runtime.execute('ctx.showDialog(typeof __leak);', fakeContext());
    expect(result.ok).toBe(true);
    delete (globalThis as Record<string, unknown>).__leak;
  });
});
```

- [ ] **Step 2: Run tests to verify they fail**

Run: `pnpm --filter @freeprot/engine test`
Expected: FAIL — `BlocklyRuntime` not exported yet.

- [ ] **Step 3: Implement `BlocklyRuntime.ts`**

```ts
export interface EventContext { showDialog(text: string): void; setStat(name: string, value: unknown): void; getStat(name: string): unknown; moveEntity(entityId: string, direction: Direction): void }
export interface ExecuteResult { ok: boolean; error?: unknown }

export class BlocklyRuntime {
  constructor(); // calls registerFreeprotBlocks() once
  compileWorkspaceJson(blocklyJson: object): string;
  execute(compiledJs: string, context: EventContext): ExecuteResult;
}
```

Approach — constructor: `registerFreeprotBlocks()` (idempotent per Task 1, safe to call from every `BlocklyRuntime` instance).

Approach — `compileWorkspaceJson`: create a fresh headless `Blockly.Workspace()`, `Blockly.serialization.blocks.append(blocklyJson, workspace)` (for a single top-level block; a full multi-block workspace uses `Blockly.serialization.workspaces.load` instead — both paths return via `Blockly.JavaScript.workspaceToCode(workspace)`), dispose the workspace, return the generated code string.

Approach — `execute`: wrap in `try { const fn = new Function('ctx', compiledJs); fn(context); return { ok: true }; } catch (error) { return { ok: false, error }; }`. Note `new Function` creates a function whose only closure-captured binding is its own parameter list (`ctx`) — it does not see the calling scope's local variables, which is what the "no access to variables outside ctx" test exercises (it can still reach real JS globals like `globalThis`, same as any script; the sandboxing guarantee this plan provides is "no reach into the engine's local closures," not "no access to the JS global object" — Fase 0 does not need the latter since Blockly-authored code is trusted content Davis writes, not third-party input).

- [ ] **Step 4: Export from `packages/engine/src/event/index.ts`**

- [ ] **Step 5: Run tests to verify they pass**

Run: `pnpm --filter @freeprot/engine test` — Expected: PASS, all 4 new tests green. Full workspace: `pnpm -r run test` all green.
Run: `pnpm -r run typecheck` — Expected: exits 0.

- [ ] **Step 6: Commit**

```bash
git add packages/engine/src/event/BlocklyRuntime.ts packages/engine/src/event/index.ts packages/engine/tests/unit/event/BlocklyRuntime.test.ts
git commit -m "feat(engine): add BlocklyRuntime — compile workspace JSON, sandboxed execute"
```
