# Stat & Save — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Ship `engine/stat` (typed, scoped stat/variable storage) and `engine/save` (save-state serialization, slot persistence, and the data-bundle export used by later plans) on top of the Foundation plan's `World`/`Entity` modules.

**Architecture:** `engine/stat` adds a `StatRegistry` (loaded from a new `stats.json` artifact, validated by `@freeprot/schema`) and a `VariableStore` that reads/writes values against that registry with type checking. `engine/save` adds `SaveSerializer` (turns a live `VariableStore` + world/player position into the `SaveState` JSON shape) and `SaveStore` (localStorage-backed slots) plus `exportGame` (bundles all project JSON artifacts into a zip via JSZip — the *data* bundle; a fully browser-playable export is assembled later once `apps/runtime` exists, in Plan 5). Everything here is pure TypeScript plus `localStorage`, no Phaser/Blockly/React.

**Tech Stack:** TypeScript 5.5+ (strict), Vitest 2+ (jsdom environment for `localStorage`), ajv 8+, JSZip 3+.

**Spec:** `docs/specs/2026-11-13-fase-0-engine-design.md` — implements `engine/stat`, `engine/save`. Depends on `docs/plans/fase0/01-foundation.md` (uses its `GridPos`, `Direction`). Executors read all three.

## Global Constraints

- All Global Constraints from `docs/plans/fase0/01-foundation.md` apply unchanged (strict TS, explicit `index.ts` exports, no cross-package relative imports, test-per-file).
- `packages/engine/vitest.config.ts` MUST set `test.environment: 'jsdom'` starting this plan — `SaveStore` and the persistent stat scope use `localStorage`, which does not exist under Vitest's default `node` environment. This is a superset of `node`'s APIs, so Foundation's existing tests MUST continue to pass unmodified.
- **Spec correction, pinned here:** the spec's example `EventPage` JSON (used by Plan 3, not this plan) names the Blockly field `blocklyXml`, but the spec's own Open Questions section decides Blockly state is serialized as **JSON**, not XML. This plan's `SaveState.eventStates` shape and Plan 3's `EventPage` both use `blocklyJson: object`, never `blocklyXml`. Noted here because `engine/save`'s `eventStates` field references event IDs and must stay consistent with Plan 3's naming.

## Review Focus

1. **Setting a stat to a value of the wrong type** (e.g. `set('gold', 'lots')` when `gold` is defined `number`). Every block-scripted mutation goes through `VariableStore.set`, so a silent coercion here corrupts save state invisibly. → test in Task 2.
2. **Setting or getting a stat name that has no `StatDef`.** A typo in a Blockly block's stat-name field is the single most common authoring mistake once Fase 1's editor exists. Must throw a named error, not return `undefined` silently. → test in Task 2.
3. **Loading a save slot that was written by a project with a different/older `stats.json`** (a stat def was removed or its type changed since the save was written). `SaveSerializer.deserialize` must not crash the whole load — unknown stat names in the save are dropped with a warning list, not thrown. → test in Task 3.
4. **`localStorage` quota exceeded or unavailable** (private browsing, or a very large save). `SaveStore.saveToSlot` must surface a typed error the caller can show to the user, not let a raw `DOMException` propagate uncaught. → test in Task 4.
5. **Exporting a project with zero maps or zero stat defs** (a brand-new, mostly-empty project). `exportGame` must still produce a valid, openable zip with an empty `maps/` and an empty-but-schema-valid `stats.json` — not throw on empty collections. → test in Task 4.

---

## Task 1: `engine/stat` — `StatDef`, `StatRegistry`, `loadStatDefs`

**Files:**
- Create: `packages/schema/src/stat-def.schema.json`
- Modify: `packages/schema/src/validators.ts`
- Modify: `packages/schema/src/index.ts`
- Test: `packages/schema/tests/unit/stat-def-validator.test.ts`
- Create: `packages/engine/src/stat/types.ts`
- Create: `packages/engine/src/stat/StatRegistry.ts`
- Create: `packages/engine/src/stat/loadStatDefs.ts`
- Create: `packages/engine/src/stat/index.ts`
- Modify: `packages/engine/src/index.ts`
- Test: `packages/engine/tests/unit/stat/loadStatDefs.test.ts`

**Interfaces:**
- Produces (consumed by Task 2, Task 3, and Plan 3):
  - `type StatType = 'number' | 'boolean' | 'string' | 'object' | 'array'`
  - `type Scope = 'global' | 'local' | 'persistent'`
  - `interface StatDef { name: string; type: StatType; scope: Scope; default: unknown }`
  - `class StatRegistry { constructor(defs: StatDef[]); getDef(name: string): StatDef | undefined; listDefs(): readonly StatDef[]; listByScope(scope: Scope): readonly StatDef[] }`
  - `function loadStatDefs(json: unknown): StatDef[]`
  - `class InvalidStatDefError extends Error { readonly details: string[] }`
  - `function validateStatDefs(json: unknown): ValidationResult` (from `@freeprot/schema`)

- [ ] **Step 1: Write the failing tests**

```ts
// packages/schema/tests/unit/stat-def-validator.test.ts
import { describe, it, expect } from 'vitest';
import { validateStatDefs } from '../../src/validators';

describe('validateStatDefs', () => {
  const valid = { version: '0.1', defs: [
    { name: 'gold', type: 'number', scope: 'global', default: 0 },
    { name: 'metShopkeeper', type: 'boolean', scope: 'global', default: false }
  ]};

  it('accepts a well-formed stat-def document', () => {
    expect(validateStatDefs(valid).valid).toBe(true);
  });

  it('accepts an empty defs array', () => {
    expect(validateStatDefs({ version: '0.1', defs: [] }).valid).toBe(true);
  });

  it('rejects a def with an unknown type', () => {
    const broken = { version: '0.1', defs: [{ name: 'x', type: 'weird', scope: 'global', default: 0 }] };
    expect(validateStatDefs(broken).valid).toBe(false);
  });
});
```

```ts
// packages/engine/tests/unit/stat/loadStatDefs.test.ts
import { describe, it, expect } from 'vitest';
import { loadStatDefs, StatRegistry, InvalidStatDefError } from '../../../src/stat';

const json = { version: '0.1', defs: [
  { name: 'gold', type: 'number', scope: 'global', default: 0 },
  { name: 'questLog', type: 'array', scope: 'global', default: [] },
  { name: 'metShopkeeper', type: 'boolean', scope: 'local', default: false }
]};

describe('loadStatDefs + StatRegistry', () => {
  it('parses defs and builds a registry that looks them up by name', () => {
    const registry = new StatRegistry(loadStatDefs(json));
    expect(registry.getDef('gold')?.type).toBe('number');
    expect(registry.getDef('nonexistent')).toBeUndefined();
  });

  it('lists defs filtered by scope', () => {
    const registry = new StatRegistry(loadStatDefs(json));
    expect(registry.listByScope('local').map(d => d.name)).toEqual(['metShopkeeper']);
    expect(registry.listByScope('global')).toHaveLength(2);
  });

  it('throws InvalidStatDefError on schema-invalid input', () => {
    expect(() => loadStatDefs({ version: '0.1', defs: [{ name: 'x' }] })).toThrow(InvalidStatDefError);
  });
});
```

- [ ] **Step 2: Run tests to verify they fail**

Run: `pnpm -r run test`
Expected: FAIL — `validateStatDefs` and `../../../src/stat` do not exist yet.

- [ ] **Step 3: Write `packages/schema/src/stat-def.schema.json`**

Requires: `version` (string), `defs` (array, `minItems: 0`, each item requires `name` string, `type` enum `["number","boolean","string","object","array"]`, `scope` enum `["global","local","persistent"]`, `default` — no type constraint on `default` in the schema itself; Task 2 cross-checks `default`'s runtime type against `type` at construction time, not at the JSON Schema level).

- [ ] **Step 4: Implement `validateStatDefs` in `packages/schema/src/validators.ts`, export from `index.ts`**

Same pattern as `validateMap`/`validateEntityDef`: compile `stat-def.schema.json` once, return `ValidationResult`.

- [ ] **Step 5: Implement `types.ts`, `StatRegistry.ts`, `loadStatDefs.ts` in `packages/engine/src/stat/`**

`types.ts`: `StatType`, `Scope`, `StatDef` as pinned above.

`StatRegistry.ts`: constructor stores `defs` in a `Map<string, StatDef>` keyed by `name`; `getDef` reads the map; `listDefs` returns `[...map.values()]`; `listByScope(scope)` filters that list.

`loadStatDefs.ts`: `loadStatDefs(json: unknown): StatDef[]` calls `validateStatDefs(json)`; throws `InvalidStatDefError(result.errors ?? [])` if invalid; otherwise returns `(json as { defs: StatDef[] }).defs`.

- [ ] **Step 6: Export from `packages/engine/src/stat/index.ts` and `packages/engine/src/index.ts`**

- [ ] **Step 7: Run tests to verify they pass**

Run: `pnpm -r run test` — Expected: PASS, including all Foundation-plan tests still green.
Run: `pnpm -r run typecheck` — Expected: exits 0.

- [ ] **Step 8: Commit**

```bash
git add packages/schema/src/stat-def.schema.json packages/schema/src/validators.ts packages/schema/src/index.ts packages/schema/tests/unit/stat-def-validator.test.ts packages/engine/src/stat packages/engine/src/index.ts packages/engine/tests/unit/stat
git commit -m "feat(engine): add StatDef, StatRegistry, loadStatDefs"
```

---

## Task 2: `engine/stat` — `VariableStore`

**Files:**
- Create: `packages/engine/src/stat/VariableStore.ts`
- Modify: `packages/engine/src/stat/index.ts`
- Test: `packages/engine/tests/unit/stat/VariableStore.test.ts`

**Interfaces:**
- Consumes: `StatRegistry`, `StatDef`, `Scope` from `./types`/`./StatRegistry`.
- Produces (consumed by Task 3 and Plan 3's `BlocklyRuntime` context):
  - `class StatNotDefinedError extends Error { readonly name: string }`
  - `class StatTypeMismatchError extends Error { readonly statName: string; readonly expected: StatType; readonly actual: string }`
  - `class VariableStore { constructor(registry: StatRegistry); get(name: string): unknown; set(name: string, value: unknown): void; getLocal(eventId: string, name: string): boolean; setLocal(eventId: string, name: string, value: boolean): void; getPersistent(name: string): unknown; setPersistent(name: string, value: unknown): void }`

- [ ] **Step 1: Write the failing tests**

```ts
// packages/engine/tests/unit/stat/VariableStore.test.ts
import { describe, it, expect } from 'vitest';
import { StatRegistry, VariableStore, StatNotDefinedError, StatTypeMismatchError } from '../../../src/stat';

const registry = new StatRegistry([
  { name: 'gold', type: 'number', scope: 'global', default: 0 },
  { name: 'metShopkeeper', type: 'boolean', scope: 'local', default: false }
]);

describe('VariableStore — global scope', () => {
  it('reads the default value before any set', () => {
    expect(new VariableStore(registry).get('gold')).toBe(0);
  });

  it('writes and reads back a value of the correct type', () => {
    const store = new VariableStore(registry);
    store.set('gold', 50);
    expect(store.get('gold')).toBe(50);
  });

  it('throws StatNotDefinedError for an unknown stat name', () => {
    const store = new VariableStore(registry);
    expect(() => store.set('unknown', 1)).toThrow(StatNotDefinedError);
    expect(() => store.get('unknown')).toThrow(StatNotDefinedError);
  });

  it('throws StatTypeMismatchError when the value type does not match the def', () => {
    const store = new VariableStore(registry);
    expect(() => store.set('gold', 'fifty')).toThrow(StatTypeMismatchError);
  });
});

describe('VariableStore — local scope (self-switch)', () => {
  it('defaults to false for an event/name pair never set', () => {
    const store = new VariableStore(registry);
    expect(store.getLocal('event-1', 'metShopkeeper')).toBe(false);
  });

  it('is independent per eventId', () => {
    const store = new VariableStore(registry);
    store.setLocal('event-1', 'metShopkeeper', true);
    expect(store.getLocal('event-1', 'metShopkeeper')).toBe(true);
    expect(store.getLocal('event-2', 'metShopkeeper')).toBe(false);
  });
});

describe('VariableStore — persistent scope', () => {
  it('reads and writes independently of global scope', () => {
    const store = new VariableStore(registry);
    store.setPersistent('ngPlusCount', 3);
    expect(store.getPersistent('ngPlusCount')).toBe(3);
    expect(store.get('ngPlusCount')).toBeUndefined();
  });
});
```

- [ ] **Step 2: Run tests to verify they fail**

Run: `pnpm --filter @freeprot/engine test`
Expected: FAIL — `VariableStore` not exported yet.

- [ ] **Step 3: Implement `VariableStore.ts`**

```ts
export class StatNotDefinedError extends Error { constructor(public readonly name: string) }
export class StatTypeMismatchError extends Error {
  constructor(public readonly statName: string, public readonly expected: StatType, public readonly actual: string);
}

export class VariableStore {
  constructor(registry: StatRegistry);
  get(name: string): unknown;
  set(name: string, value: unknown): void;
  getLocal(eventId: string, name: string): boolean;
  setLocal(eventId: string, name: string, value: boolean): void;
  getPersistent(name: string): unknown;
  setPersistent(name: string, value: unknown): void;
}
```

Approach:
- Constructor seeds an internal `Map<string, unknown>` for global scope from `registry.listByScope('global')`'s `default` values, and a separate `Map<string, unknown>` for persistent scope from `registry.listByScope('persistent')`'s defaults. Local scope uses a `Map<string, Map<string, boolean>>` keyed by `eventId` then `name`, with no upfront seeding (absent key reads as `false`).
- `get`/`set`/`getPersistent`/`setPersistent` all resolve the `StatDef` via `registry.getDef(name)` first; if `undefined`, throw `StatNotDefinedError(name)`. `set`/`setPersistent` additionally type-check: `typeof value` must match the JS runtime type implied by `def.type` (`'number'→'number'`, `'boolean'→'boolean'`, `'string'→'string'`, `'object'→'object'` non-null non-array, `'array'→Array.isArray(value)`); on mismatch throw `StatTypeMismatchError(name, def.type, typeof value)`.
- `getLocal`/`setLocal` do **not** consult the registry — local scope is always boolean, keyed only by the caller-provided `(eventId, name)` pair, matching the RPG Maker self-switch pattern this scope is modeled on.

- [ ] **Step 4: Export from `packages/engine/src/stat/index.ts`**

- [ ] **Step 5: Run tests to verify they pass**

Run: `pnpm --filter @freeprot/engine test` — Expected: PASS, all 7 new tests green.

- [ ] **Step 6: Commit**

```bash
git add packages/engine/src/stat/VariableStore.ts packages/engine/src/stat/index.ts packages/engine/tests/unit/stat/VariableStore.test.ts
git commit -m "feat(engine): add VariableStore with global/local/persistent scope"
```

---

## Task 3: `engine/save` — `SaveState` shape + `SaveSerializer`

**Files:**
- Create: `packages/engine/src/save/types.ts`
- Create: `packages/engine/src/save/SaveSerializer.ts`
- Create: `packages/engine/src/save/index.ts`
- Modify: `packages/engine/src/index.ts`
- Test: `packages/engine/tests/unit/save/SaveSerializer.test.ts`

**Interfaces:**
- Consumes: `VariableStore`, `StatRegistry`, `StatDef` from `../stat`; `GridPos`, `Direction` from `../world`/`../entity`.
- Produces (consumed by Task 4 and Plan 3/4):
  - `interface SaveState { version: string; savedAt: string; currentMap: string; player: { x: number; y: number; facing: Direction }; stats: Record<string, number | boolean | string>; variables: Record<string, unknown>; eventStates: Record<string, { activePage: string | null }> }`
  - `interface SerializeInput { currentMap: string; player: { x: number; y: number; facing: Direction }; variableStore: VariableStore; eventStates: Record<string, { activePage: string | null }> }`
  - `interface DeserializeResult { currentMap: string; player: { x: number; y: number; facing: Direction }; variableStore: VariableStore; eventStates: Record<string, { activePage: string | null }>; droppedStatNames: string[] }`
  - `class SaveSerializer { serialize(input: SerializeInput): SaveState; deserialize(json: unknown, registry: StatRegistry): DeserializeResult }`

- [ ] **Step 1: Write the failing tests**

```ts
// packages/engine/tests/unit/save/SaveSerializer.test.ts
import { describe, it, expect } from 'vitest';
import { StatRegistry, VariableStore } from '../../../src/stat';
import { SaveSerializer } from '../../../src/save';

const registry = new StatRegistry([
  { name: 'gold', type: 'number', scope: 'global', default: 0 },
  { name: 'metShopkeeper', type: 'boolean', scope: 'global', default: false },
  { name: 'questLog', type: 'array', scope: 'global', default: [] }
]);

describe('SaveSerializer.serialize', () => {
  it('splits scalar stats into `stats` and structured stats into `variables`', () => {
    const store = new VariableStore(registry);
    store.set('gold', 100);
    store.set('metShopkeeper', true);
    store.set('questLog', ['intro']);

    const state = new SaveSerializer().serialize({
      currentMap: 'town-square',
      player: { x: 5, y: 10, facing: 'south' },
      variableStore: store,
      eventStates: { 'event-npc-shopkeeper-interact': { activePage: 'page-first-meet' } }
    });

    expect(state.stats).toEqual({ gold: 100, metShopkeeper: true });
    expect(state.variables).toEqual({ questLog: ['intro'] });
    expect(state.currentMap).toBe('town-square');
    expect(state.eventStates['event-npc-shopkeeper-interact'].activePage).toBe('page-first-meet');
  });
});

describe('SaveSerializer.deserialize', () => {
  it('round-trips through serialize', () => {
    const store = new VariableStore(registry);
    store.set('gold', 42);
    const state = new SaveSerializer().serialize({
      currentMap: 'town-square', player: { x: 1, y: 1, facing: 'north' },
      variableStore: store, eventStates: {}
    });

    const result = new SaveSerializer().deserialize(state, registry);
    expect(result.variableStore.get('gold')).toBe(42);
    expect(result.currentMap).toBe('town-square');
    expect(result.droppedStatNames).toEqual([]);
  });

  it('drops stat names the current registry no longer defines, without throwing', () => {
    const staleState = {
      version: '0.1', savedAt: '2026-01-01T00:00:00.000Z', currentMap: 'town-square',
      player: { x: 0, y: 0, facing: 'south' },
      stats: { gold: 10, removedStat: 99 }, variables: {}, eventStates: {}
    };
    const result = new SaveSerializer().deserialize(staleState, registry);
    expect(result.variableStore.get('gold')).toBe(10);
    expect(result.droppedStatNames).toEqual(['removedStat']);
  });
});
```

- [ ] **Step 2: Run tests to verify they fail**

Run: `pnpm --filter @freeprot/engine test`
Expected: FAIL — `../../../src/save` does not exist.

- [ ] **Step 3: Implement `types.ts` and `SaveSerializer.ts`**

`types.ts`: `SaveState`, `SerializeInput`, `DeserializeResult` as pinned above.

`SaveSerializer.ts`:
```ts
export class SaveSerializer {
  serialize(input: SerializeInput): SaveState;
  deserialize(json: unknown, registry: StatRegistry): DeserializeResult;
}
```

Approach — `serialize`: for every `def` in `registry.listByScope('global')`, read `input.variableStore.get(def.name)`; if `def.type` is `'number' | 'boolean' | 'string'` put it under `stats[def.name]`, else (`'object' | 'array'`) put it under `variables[def.name]`. `version` is `'0.1'`, `savedAt` is `new Date().toISOString()` (this is live application code, not a Workflow script — `Date` is unrestricted here).

Approach — `deserialize`: build a fresh `VariableStore(registry)`; for every key in `json.stats` and `json.variables`, if `registry.getDef(key)` exists call `variableStore.set(key, value)`, else push the key onto `droppedStatNames` and skip it (no throw). Return `{ currentMap: json.currentMap, player: json.player, variableStore, eventStates: json.eventStates, droppedStatNames }`.

- [ ] **Step 4: Export from `packages/engine/src/save/index.ts` and `packages/engine/src/index.ts`**

- [ ] **Step 5: Run tests to verify they pass**

Run: `pnpm --filter @freeprot/engine test` — Expected: PASS, all 3 new tests green.

- [ ] **Step 6: Commit**

```bash
git add packages/engine/src/save/types.ts packages/engine/src/save/SaveSerializer.ts packages/engine/src/save/index.ts packages/engine/src/index.ts packages/engine/tests/unit/save
git commit -m "feat(engine): add SaveState shape and SaveSerializer with graceful stale-stat handling"
```

---

## Task 4: `engine/save` — `SaveStore` and `exportGame`

**Files:**
- Modify: `packages/engine/vitest.config.ts` (set `test.environment: 'jsdom'`)
- Create: `packages/engine/src/save/SaveStore.ts`
- Create: `packages/engine/src/save/exportGame.ts`
- Modify: `packages/engine/src/save/index.ts`
- Modify: `packages/engine/package.json` (add `jszip` dependency, `jsdom` devDependency)
- Test: `packages/engine/tests/unit/save/SaveStore.test.ts`
- Test: `packages/engine/tests/unit/save/exportGame.test.ts`

**Interfaces:**
- Consumes: `SaveState` from `./types`.
- Produces (consumed by Plan 5's export button):
  - `class SaveQuotaError extends Error { readonly cause: unknown }`
  - `class SaveStore { saveToSlot(slot: number, state: SaveState): void; loadFromSlot(slot: number): SaveState | null; listSlots(): Array<{ slot: number; savedAt: string } | null> }`
  - `interface ProjectBundle { maps: MapData[]; events: EventSourceData[]; entities: EntityDefData[]; statDefs: { version: string; defs: StatDef[] } }` — `EventSourceData` type is a forward reference to Plan 3; until Plan 3 lands, this plan types that field as `unknown[]` and Plan 3 narrows it (see Plan 3 Global Constraints).
  - `function exportGame(project: ProjectBundle): Promise<Blob>`

- [ ] **Step 1: Write the failing tests**

```ts
// packages/engine/tests/unit/save/SaveStore.test.ts
import { describe, it, expect, beforeEach } from 'vitest';
import { SaveStore, SaveQuotaError } from '../../../src/save';

const sampleState = {
  version: '0.1', savedAt: '2026-01-01T00:00:00.000Z', currentMap: 'town-square',
  player: { x: 0, y: 0, facing: 'south' }, stats: {}, variables: {}, eventStates: {}
};

describe('SaveStore', () => {
  beforeEach(() => localStorage.clear());

  it('returns null for an empty slot', () => {
    expect(new SaveStore().loadFromSlot(0)).toBeNull();
  });

  it('round-trips a save through a slot', () => {
    const store = new SaveStore();
    store.saveToSlot(0, sampleState);
    expect(store.loadFromSlot(0)).toEqual(sampleState);
  });

  it('lists slot metadata without the full state', () => {
    const store = new SaveStore();
    store.saveToSlot(2, sampleState);
    const slots = store.listSlots();
    expect(slots[2]).toEqual({ slot: 2, savedAt: sampleState.savedAt });
    expect(slots[0]).toBeNull();
  });

  it('wraps a localStorage write failure in SaveQuotaError', () => {
    const originalSetItem = Storage.prototype.setItem;
    Storage.prototype.setItem = () => { throw new DOMException('quota exceeded', 'QuotaExceededError'); };
    try {
      expect(() => new SaveStore().saveToSlot(0, sampleState)).toThrow(SaveQuotaError);
    } finally {
      Storage.prototype.setItem = originalSetItem;
    }
  });
});
```

```ts
// packages/engine/tests/unit/save/exportGame.test.ts
import { describe, it, expect } from 'vitest';
import JSZip from 'jszip';
import { exportGame } from '../../../src/save';

describe('exportGame', () => {
  it('bundles maps, stat defs, and entities into a valid zip', async () => {
    const blob = await exportGame({
      maps: [{ version: '0.1', id: 'm1', size: { width: 1, height: 1 }, layers: [], tilesetRefs: [], entityPlacements: [], eventRefs: [] }],
      events: [],
      entities: [{ version: '0.1', id: 'e1', kind: 'npc', spriteRef: 'x', displayName: 'X' }],
      statDefs: { version: '0.1', defs: [] }
    });

    const zip = await JSZip.loadAsync(blob);
    expect(Object.keys(zip.files)).toContain('maps/m1.map.json');
    expect(Object.keys(zip.files)).toContain('entities/e1.entity.json');
    expect(Object.keys(zip.files)).toContain('stats.json');
  });

  it('produces a valid, empty-but-well-formed zip for an empty project', async () => {
    const blob = await exportGame({ maps: [], events: [], entities: [], statDefs: { version: '0.1', defs: [] } });
    const zip = await JSZip.loadAsync(blob);
    const statsFile = await zip.file('stats.json')?.async('string');
    expect(JSON.parse(statsFile ?? '{}')).toEqual({ version: '0.1', defs: [] });
  });
});
```

- [ ] **Step 2: Run tests to verify they fail**

Run: `pnpm --filter @freeprot/engine test`
Expected: FAIL — `localStorage` undefined under the current `node` test environment, and `SaveStore`/`exportGame` not exported.

- [ ] **Step 3: Switch the engine package to the jsdom test environment**

In `packages/engine/vitest.config.ts`, set `test.environment: 'jsdom'`. Add `jsdom` to `devDependencies` in `packages/engine/package.json`.

- [ ] **Step 4: Implement `SaveStore.ts`**

```ts
export class SaveQuotaError extends Error { constructor(public readonly cause: unknown) }

export class SaveStore {
  saveToSlot(slot: number, state: SaveState): void;
  loadFromSlot(slot: number): SaveState | null;
  listSlots(): Array<{ slot: number; savedAt: string } | null>;
}
```

Approach: key format `freeprot:save:<slot>`. `saveToSlot` does `localStorage.setItem(key, JSON.stringify(state))` inside a `try/catch` that re-throws any caught error as `SaveQuotaError(error)`. `loadFromSlot` reads the key, returns `null` if absent, else `JSON.parse`s it. `listSlots` scans slots `0..9` (ten slots fixed for Fase 0), building `{ slot, savedAt }` from each present save's `savedAt` field, `null` for absent ones.

- [ ] **Step 5: Implement `exportGame.ts`**

```ts
export interface ProjectBundle { maps: MapData[]; events: unknown[]; entities: EntityDefData[]; statDefs: { version: string; defs: StatDef[] } }
export function exportGame(project: ProjectBundle): Promise<Blob>;
```

Approach: `new JSZip()`; for each map add `maps/${map.id}.map.json` with `JSON.stringify(map, null, 2)`; for each entity add `entities/${entity.id}.entity.json`; for each event (typed `unknown` here — Plan 3 narrows this) add `events/${(event as { id: string }).id}.event.json`; add one `stats.json` from `project.statDefs`. Return `zip.generateAsync({ type: 'blob' })`.

- [ ] **Step 6: Export from `packages/engine/src/save/index.ts`**

- [ ] **Step 7: Run tests to verify they pass**

Run: `pnpm --filter @freeprot/engine test` — Expected: PASS, all 6 new tests green, all prior tests (Task 1–3, Plan 1) still green under `jsdom`.
Run: `pnpm -r run typecheck` — Expected: exits 0.

- [ ] **Step 8: Commit**

```bash
git add packages/engine/vitest.config.ts packages/engine/package.json packages/engine/src/save packages/engine/tests/unit/save
git commit -m "feat(engine): add SaveStore slots and exportGame data-bundle zip"
```
