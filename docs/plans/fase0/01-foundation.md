# Foundation: Monorepo + Schema + World/Entity — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Scaffold the FreeProt pnpm monorepo and ship the headless, fully-tested `World` and `Entity` engine modules — map loading, elevation/ramp walkability, and entity movement — with no rendering, Blockly, or UI yet.

**Architecture:** Two new workspace packages: `@freeprot/schema` (JSON Schema + ajv validators for map and entity-def artifacts) and `@freeprot/engine` (world + entity sub-modules only — stat/event/runtime/save come in later plans). `@freeprot/engine` depends on `@freeprot/schema` for validation. Everything here is pure TypeScript, testable headlessly with no browser, Phaser, or Blockly involved.

**Tech Stack:** TypeScript 5.5+ (strict, `noUncheckedIndexedAccess`), pnpm 9+ workspaces, Vitest 2+, ajv 8+.

**Spec:** `docs/specs/2026-11-13-fase-0-engine-design.md` — this plan implements the `engine/world`, `engine/entity`, and `engine/schema` sections plus the root project structure. Executors read both this plan and the spec.

## Global Constraints

- TypeScript strict mode MUST be enabled: `"strict": true`, `"noUncheckedIndexedAccess": true` (spec: Contract).
- Every package MUST have an `index.ts` with explicit exports; internal files MUST NOT be imported from outside the package (spec: Contract, Boundaries 🚫).
- Every file in `packages/*/src/**` MUST have a corresponding test in that package's `tests/unit/` mirroring the source path (spec: Contract).
- All artifacts MUST be plain JSON, validated against schemas in `packages/schema/` (spec: Contract).
- Cross-package imports MUST use the package name (`@freeprot/schema`), never a relative path that reaches into another package (spec: Boundaries 🚫).
- `AGENTS.md` content-boundary rules (no age-coding, no explicit sexual prose) apply project-wide. No task in this plan authors character narrative or sprite content, so no task triggers them directly — noted for completeness per Global Constraints convention.

## Review Focus

1. **Movement toward the map edge.** A player walking into the boundary of the grid happens on essentially every playtest. `moveEntity` must return `{ moved: false, ... }` without throwing. → test in Task 6.
2. **Elevation boundary at exactly ±1 with and without a ramp tag.** This is the core "stairs are the only way up" mechanic the user explicitly called out twice. An off-by-one here breaks basic traversal. → test in Task 4.
3. **Malformed map JSON** (missing required field, wrong type for a layer's `data`). `loadMap` must throw a typed, catchable error — not a generic `TypeError` and not a silently-broken `World`. → test in Task 3.
4. **Layer dimension mismatch** (`size.width`/`size.height` disagree with a layer's actual `data` array dimensions). Easy mistake when a map is hand-authored before the editor exists. `loadMap` must reject it. → test in Task 3.
5. **Unknown `EntityDefData.kind` value** (anything other than `"player"` / `"npc"`). `loadEntityDef` must reject rather than silently accepting an arbitrary string. → test in Task 5.

---

## Task 1: Monorepo scaffold

**Files:**
- Create: `package.json` (root)
- Create: `pnpm-workspace.yaml`
- Create: `tsconfig.base.json`
- Create: `packages/schema/package.json`
- Create: `packages/schema/tsconfig.json`
- Create: `packages/schema/vitest.config.ts`
- Create: `packages/schema/src/index.ts` (placeholder: `export const SCHEMA_PACKAGE_VERSION = '0.1.0';`)
- Create: `packages/schema/tests/unit/index.test.ts`
- Create: `packages/engine/package.json`
- Create: `packages/engine/tsconfig.json`
- Create: `packages/engine/vitest.config.ts`
- Create: `packages/engine/src/index.ts` (placeholder: `export const ENGINE_PACKAGE_VERSION = '0.1.0';`)
- Create: `packages/engine/tests/unit/index.test.ts`

**Interfaces:**
- Produces: workspace packages `@freeprot/schema` and `@freeprot/engine`, both resolvable via `workspace:*` protocol, both runnable via `pnpm --filter <name> test` and `pnpm --filter <name> typecheck`.

- [ ] **Step 1: Write root config**

`package.json`:
```json
{
  "name": "freeprot",
  "private": true,
  "packageManager": "pnpm@9.12.0",
  "scripts": {
    "test": "pnpm -r run test",
    "typecheck": "pnpm -r run typecheck"
  }
}
```

`pnpm-workspace.yaml`:
```yaml
packages:
  - "packages/*"
  - "apps/*"
```

`tsconfig.base.json`:
```json
{
  "compilerOptions": {
    "target": "ES2022",
    "module": "ESNext",
    "moduleResolution": "Bundler",
    "strict": true,
    "noUncheckedIndexedAccess": true,
    "esModuleInterop": true,
    "skipLibCheck": true,
    "declaration": true,
    "composite": true
  }
}
```

- [ ] **Step 2: Write `packages/schema` scaffold**

`packages/schema/package.json`:
```json
{
  "name": "@freeprot/schema",
  "version": "0.1.0",
  "type": "module",
  "main": "./src/index.ts",
  "scripts": { "test": "vitest run", "typecheck": "tsc --noEmit" },
  "dependencies": { "ajv": "^8.17.1" },
  "devDependencies": { "vitest": "^2.1.0", "typescript": "^5.5.0" }
}
```

`packages/schema/tsconfig.json` extends `../../tsconfig.base.json`, `include: ["src"]`.
`packages/schema/vitest.config.ts`: default Vitest config, `test.include: ["tests/unit/**/*.test.ts"]`.
`packages/schema/src/index.ts`: `export const SCHEMA_PACKAGE_VERSION = '0.1.0';`
`packages/schema/tests/unit/index.test.ts`:
```ts
import { describe, it, expect } from 'vitest';
import { SCHEMA_PACKAGE_VERSION } from '../../src/index';

describe('schema package scaffold', () => {
  it('exposes a version string', () => {
    expect(SCHEMA_PACKAGE_VERSION).toBe('0.1.0');
  });
});
```

- [ ] **Step 3: Write `packages/engine` scaffold**

Same pattern as Step 2, package name `@freeprot/engine`, add `"@freeprot/schema": "workspace:*"` to `dependencies`. Placeholder export `ENGINE_PACKAGE_VERSION`, matching placeholder test.

- [ ] **Step 4: Install and verify**

Run: `pnpm install`
Expected: exits 0, `pnpm-lock.yaml` created, no missing-package errors.

Run: `pnpm -r run test`
Expected: both placeholder tests PASS.

Run: `pnpm -r run typecheck`
Expected: exits 0, no type errors.

- [ ] **Step 5: Commit**

```bash
git add package.json pnpm-workspace.yaml tsconfig.base.json packages/schema packages/engine
git commit -m "chore: scaffold pnpm monorepo with schema and engine packages"
```

---

## Task 2: Schema package — map and entity-def validators

**Files:**
- Create: `packages/schema/src/map.schema.json`
- Create: `packages/schema/src/entity.schema.json`
- Create: `packages/schema/src/validators.ts`
- Modify: `packages/schema/src/index.ts`
- Test: `packages/schema/tests/unit/validators.test.ts`

**Interfaces:**
- Produces: `validateMap(json: unknown): ValidationResult`, `validateEntityDef(json: unknown): ValidationResult`, `interface ValidationResult { valid: boolean; errors?: string[] }` — these are the exact names Task 3 and Task 5 import from `@freeprot/schema`.

- [ ] **Step 1: Write the failing tests**

```ts
// packages/schema/tests/unit/validators.test.ts
import { describe, it, expect } from 'vitest';
import { validateMap, validateEntityDef } from '../../src/validators';

describe('validateMap', () => {
  const validMap = {
    version: '0.1',
    id: 'town-square',
    size: { width: 2, height: 1 },
    layers: [
      { name: 'ground', type: 'tile', data: [[1, 1]] },
      { name: 'elevation', type: 'height', data: [[0, 0]] },
      { name: 'collision', type: 'mask', data: [[0, 0]] }
    ],
    tilesetRefs: ['default-grass'],
    entityPlacements: [],
    eventRefs: []
  };

  it('accepts a well-formed map', () => {
    expect(validateMap(validMap).valid).toBe(true);
  });

  it('rejects a map missing a required field', () => {
    const { version, ...withoutVersion } = validMap;
    const result = validateMap(withoutVersion);
    expect(result.valid).toBe(false);
    expect(result.errors?.length).toBeGreaterThan(0);
  });
});

describe('validateEntityDef', () => {
  const validEntity = {
    version: '0.1',
    id: 'npc-shopkeeper',
    kind: 'npc',
    spriteRef: 'placeholder-npc',
    displayName: 'Shopkeeper'
  };

  it('accepts a well-formed entity def', () => {
    expect(validateEntityDef(validEntity).valid).toBe(true);
  });

  it('rejects an entity def with an unknown kind', () => {
    const result = validateEntityDef({ ...validEntity, kind: 'monster' });
    expect(result.valid).toBe(false);
  });
});
```

- [ ] **Step 2: Run tests to verify they fail**

Run: `pnpm --filter @freeprot/schema test`
Expected: FAIL with "Cannot find module '../../src/validators'" (or similar — module does not exist yet).

- [ ] **Step 3: Write the JSON Schemas**

`packages/schema/src/map.schema.json` — JSON Schema (draft-07+) requiring: `version` (string), `id` (string), `size` (object with `width`, `height` integers ≥1), `layers` (array, min 1, each item requires `name` string, `type` enum `["tile","height","mask"]`, `data` array of arrays of numbers), `tilesetRefs` (array of strings), `entityPlacements` (array of objects with `entityId` string, `x` integer, `y` integer), `eventRefs` (array of strings). All seven top-level keys `required`.

`packages/schema/src/entity.schema.json` — requires: `version` (string), `id` (string), `kind` (enum `["player","npc"]`), `spriteRef` (string), `displayName` (string). All five keys `required`, `additionalProperties: false`.

- [ ] **Step 4: Implement `validateMap` and `validateEntityDef` in `packages/schema/src/validators.ts`**

```ts
export interface ValidationResult {
  valid: boolean;
  errors?: string[];
}

export function validateMap(json: unknown): ValidationResult;
export function validateEntityDef(json: unknown): ValidationResult;
```

Approach: single shared `Ajv` instance (`new Ajv({ allErrors: true })`), compile each schema once at module load, each exported function runs the compiled validator and maps `ajv.errors` to `string[]` via `errors.map(e => \`${e.instancePath} ${e.message}\`)` when invalid.

- [ ] **Step 5: Export from the package**

`packages/schema/src/index.ts` adds: `export { validateMap, validateEntityDef } from './validators'; export type { ValidationResult } from './validators';`

- [ ] **Step 6: Run tests to verify they pass**

Run: `pnpm --filter @freeprot/schema test`
Expected: PASS, all 4 new tests green.

Run: `pnpm --filter @freeprot/schema typecheck`
Expected: exits 0.

- [ ] **Step 7: Commit**

```bash
git add packages/schema
git commit -m "feat(schema): add map and entity-def JSON Schema validators"
```

---

## Task 3: `engine/world` — `World`, `Tile`, `TilesetRegistry`, `loadMap`

**Files:**
- Create: `packages/engine/src/world/types.ts`
- Create: `packages/engine/src/world/Tile.ts`
- Create: `packages/engine/src/world/TilesetRegistry.ts`
- Create: `packages/engine/src/world/World.ts`
- Create: `packages/engine/src/world/loadMap.ts`
- Create: `packages/engine/src/world/index.ts`
- Test: `packages/engine/tests/unit/world/loadMap.test.ts`

**Interfaces:**
- Consumes: `validateMap(json: unknown): ValidationResult` from `@freeprot/schema`.
- Produces (consumed by Task 4 and Task 6):
  - `interface GridPos { x: number; y: number }`
  - `class Tile { readonly tileId: number; readonly elevation: number; readonly collision: boolean; readonly isRamp: boolean }`
  - `class World { readonly id: string; readonly width: number; readonly height: number; inBounds(pos: GridPos): boolean; getTile(pos: GridPos): Tile }`
  - `function loadMap(json: unknown): World`
  - `class InvalidMapDataError extends Error { readonly details: string[] }`

- [ ] **Step 1: Write the failing tests**

```ts
// packages/engine/tests/unit/world/loadMap.test.ts
import { describe, it, expect } from 'vitest';
import { loadMap, InvalidMapDataError } from '../../../src/world';

const baseMap = {
  version: '0.1',
  id: 'town-square',
  size: { width: 2, height: 1 },
  layers: [
    { name: 'ground', type: 'tile', data: [[1, 1]] },
    { name: 'elevation', type: 'height', data: [[0, 1]] },
    { name: 'collision', type: 'mask', data: [[0, 1]] },
    { name: 'ramp', type: 'mask', data: [[0, 0]] }
  ],
  tilesetRefs: ['default-grass'],
  entityPlacements: [],
  eventRefs: []
};

describe('loadMap', () => {
  it('builds a World with the correct dimensions from valid JSON', () => {
    const world = loadMap(baseMap);
    expect(world.id).toBe('town-square');
    expect(world.width).toBe(2);
    expect(world.height).toBe(1);
  });

  it('exposes per-tile elevation and collision via getTile', () => {
    const world = loadMap(baseMap);
    expect(world.getTile({ x: 1, y: 0 }).elevation).toBe(1);
    expect(world.getTile({ x: 1, y: 0 }).collision).toBe(true);
    expect(world.getTile({ x: 0, y: 0 }).collision).toBe(false);
  });

  it('throws InvalidMapDataError on schema-invalid input', () => {
    const { version, ...broken } = baseMap;
    expect(() => loadMap(broken)).toThrow(InvalidMapDataError);
  });

  it('throws InvalidMapDataError when a layer data array does not match size', () => {
    const mismatched = {
      ...baseMap,
      layers: [...baseMap.layers.slice(0, 1), { name: 'elevation', type: 'height', data: [[0, 1, 2]] }, ...baseMap.layers.slice(2)]
    };
    expect(() => loadMap(mismatched)).toThrow(InvalidMapDataError);
  });
});
```

- [ ] **Step 2: Run tests to verify they fail**

Run: `pnpm --filter @freeprot/engine test`
Expected: FAIL with "Cannot find module '../../../src/world'".

- [ ] **Step 3: Implement `GridPos` and `Tile` in `packages/engine/src/world/types.ts` and `Tile.ts`**

`types.ts`: `export interface GridPos { x: number; y: number }`

`Tile.ts`: `Tile` constructor takes `(tileId: number, elevation: number, collision: boolean, isRamp: boolean)`, all four as `readonly` fields of the same name.

- [ ] **Step 4: Implement `TilesetRegistry` in `packages/engine/src/world/TilesetRegistry.ts`**

```ts
export class TilesetRegistry {
  constructor(tilesetRefs: string[]);
  has(name: string): boolean;
  list(): readonly string[];
}
```

Approach: store `tilesetRefs` in a `Set<string>`; `has` and `list` read from it. No file-loading in Fase 0 — this only tracks declared tileset names for later rendering use.

- [ ] **Step 5: Implement `World` in `packages/engine/src/world/World.ts`**

```ts
export interface MapLayer { name: string; type: 'tile' | 'height' | 'mask'; data: number[][] }
export interface MapData {
  version: string; id: string; size: { width: number; height: number };
  layers: MapLayer[]; tilesetRefs: string[];
  entityPlacements: { entityId: string; x: number; y: number }[]; eventRefs: string[];
}

export class World {
  readonly id: string;
  readonly width: number;
  readonly height: number;
  constructor(data: MapData);
  inBounds(pos: GridPos): boolean;
  getTile(pos: GridPos): Tile;
}
```

Approach: constructor stores `data`, finds `ground` layer for `tileId`, `elevation` layer for height, `collision` layer (name `"collision"`) for `collision: boolean` (`data[y][x] !== 0`), `ramp` layer (name `"ramp"`, optional — absent means no ramp tiles) for `isRamp: boolean`. `getTile` throws a plain `RangeError` if `!inBounds(pos)` — out-of-bounds tile lookup is a programmer error, not a data-validation error, so it does not need `InvalidMapDataError`.

- [ ] **Step 6: Implement `loadMap` and `InvalidMapDataError` in `packages/engine/src/world/loadMap.ts`**

```ts
export class InvalidMapDataError extends Error {
  constructor(public readonly details: string[]);
}

export function loadMap(json: unknown): World;
```

Approach: call `validateMap(json)` from `@freeprot/schema`; if `!result.valid`, throw `InvalidMapDataError(result.errors ?? [])`. Otherwise cast to `MapData` and additionally check every layer's `data.length === size.height` and every row's `length === size.width` (this dimension-consistency check is NOT expressible in the JSON Schema's structural validation, so it MUST run here before constructing `World`) — on mismatch, throw `InvalidMapDataError` with a message naming the offending layer. Otherwise `return new World(data)`.

- [ ] **Step 7: Export from `packages/engine/src/world/index.ts` and `packages/engine/src/index.ts`**

`world/index.ts` re-exports `GridPos`, `Tile`, `TilesetRegistry`, `World`, `MapLayer`, `MapData`, `loadMap`, `InvalidMapDataError`.
`src/index.ts` adds `export * from './world';`.

- [ ] **Step 8: Run tests to verify they pass**

Run: `pnpm --filter @freeprot/engine test`
Expected: PASS, all 4 new tests green (placeholder test from Task 1 still passes too).

Run: `pnpm --filter @freeprot/engine typecheck`
Expected: exits 0.

- [ ] **Step 9: Commit**

```bash
git add packages/engine/src/world packages/engine/tests/unit/world packages/engine/src/index.ts
git commit -m "feat(engine): add World, Tile, TilesetRegistry, loadMap"
```

---

## Task 4: `engine/world` — `canWalk`

**Files:**
- Create: `packages/engine/src/world/canWalk.ts`
- Modify: `packages/engine/src/world/index.ts`
- Test: `packages/engine/tests/unit/world/canWalk.test.ts`

**Interfaces:**
- Consumes: `World`, `GridPos`, `Tile` from `./World` and `./types` (same file, same package — relative import within `packages/engine/src/world/` is fine; only *cross-package* relative imports are forbidden).
- Produces (consumed by Task 6): `function canWalk(world: World, from: GridPos, to: GridPos): boolean`.

- [ ] **Step 1: Write the failing tests**

```ts
// packages/engine/tests/unit/world/canWalk.test.ts
import { describe, it, expect } from 'vitest';
import { loadMap, canWalk } from '../../../src/world';

// 3-wide, 1-tall strip. Elevation: 0, 1, 3. Ramp tagged only at x=1.
const strip = {
  version: '0.1', id: 'strip', size: { width: 3, height: 1 },
  layers: [
    { name: 'ground', type: 'tile', data: [[1, 1, 1]] },
    { name: 'elevation', type: 'height', data: [[0, 1, 3]] },
    { name: 'collision', type: 'mask', data: [[0, 0, 0]] },
    { name: 'ramp', type: 'mask', data: [[0, 1, 0]] }
  ],
  tilesetRefs: ['default-grass'], entityPlacements: [], eventRefs: []
};

describe('canWalk', () => {
  const world = loadMap(strip);

  it('allows movement across equal elevation', () => {
    expect(canWalk(world, { x: 0, y: 0 }, { x: 0, y: 0 })).toBe(true);
  });

  it('allows a 1-step elevation change onto a ramp tile', () => {
    expect(canWalk(world, { x: 0, y: 0 }, { x: 1, y: 0 })).toBe(true);
  });

  it('allows a 1-step elevation change off a ramp tile', () => {
    expect(canWalk(world, { x: 1, y: 0 }, { x: 0, y: 0 })).toBe(true);
  });

  it('blocks a 2-step elevation change even from a ramp tile', () => {
    expect(canWalk(world, { x: 1, y: 0 }, { x: 2, y: 0 })).toBe(false);
  });

  it('blocks movement onto a collision tile', () => {
    const blocked = { ...strip, layers: strip.layers.map(l => l.name === 'collision' ? { ...l, data: [[0, 1, 0]] } : l) };
    const w2 = loadMap(blocked);
    expect(canWalk(w2, { x: 0, y: 0 }, { x: 1, y: 0 })).toBe(false);
  });

  it('blocks movement to an out-of-bounds position', () => {
    expect(canWalk(world, { x: 0, y: 0 }, { x: -1, y: 0 })).toBe(false);
  });
});
```

- [ ] **Step 2: Run tests to verify they fail**

Run: `pnpm --filter @freeprot/engine test`
Expected: FAIL with "canWalk is not exported" (or module resolution error).

- [ ] **Step 3: Implement `canWalk` in `packages/engine/src/world/canWalk.ts`**

```ts
export function canWalk(world: World, from: GridPos, to: GridPos): boolean;
```

Approach, in order:
1. `if (!world.inBounds(to)) return false;`
2. `const toTile = world.getTile(to); if (toTile.collision) return false;`
3. `const fromTile = world.getTile(from); const delta = Math.abs(toTile.elevation - fromTile.elevation);`
4. `if (delta === 0) return true;`
5. `if (delta === 1) return fromTile.isRamp || toTile.isRamp;`
6. `return false;` (delta ≥ 2 is always blocked, ramp or not — this is the exact rule pinned in Review Focus item 2)

- [ ] **Step 4: Export from `packages/engine/src/world/index.ts`**

Add `export { canWalk } from './canWalk';`

- [ ] **Step 5: Run tests to verify they pass**

Run: `pnpm --filter @freeprot/engine test`
Expected: PASS, all 6 new tests green.

- [ ] **Step 6: Commit**

```bash
git add packages/engine/src/world/canWalk.ts packages/engine/src/world/index.ts packages/engine/tests/unit/world/canWalk.test.ts
git commit -m "feat(engine): add canWalk elevation/ramp/collision rule"
```

---

## Task 5: `engine/entity` — `Entity`, `Player`, `NPC`, `loadEntityDef`

**Files:**
- Create: `packages/engine/src/entity/types.ts`
- Create: `packages/engine/src/entity/Entity.ts`
- Create: `packages/engine/src/entity/Player.ts`
- Create: `packages/engine/src/entity/NPC.ts`
- Create: `packages/engine/src/entity/loadEntityDef.ts`
- Create: `packages/engine/src/entity/index.ts`
- Test: `packages/engine/tests/unit/entity/loadEntityDef.test.ts`

**Interfaces:**
- Consumes: `validateEntityDef(json: unknown): ValidationResult` from `@freeprot/schema`; `GridPos` from `../world`.
- Produces (consumed by Task 6):
  - `type Direction = 'north' | 'south' | 'east' | 'west'`
  - `type EntityKind = 'player' | 'npc'`
  - `interface EntityDefData { version: string; id: string; kind: EntityKind; spriteRef: string; displayName: string }`
  - `class Entity { readonly id: string; readonly spriteRef: string; readonly displayName: string; position: GridPos; facing: Direction; constructor(def: EntityDefData, position: GridPos) }`
  - `class Player extends Entity {}`, `class NPC extends Entity {}`
  - `function loadEntityDef(json: unknown): EntityDefData`
  - `class InvalidEntityDataError extends Error { readonly details: string[] }`

- [ ] **Step 1: Write the failing tests**

```ts
// packages/engine/tests/unit/entity/loadEntityDef.test.ts
import { describe, it, expect } from 'vitest';
import { loadEntityDef, InvalidEntityDataError } from '../../../src/entity';

const validNpc = { version: '0.1', id: 'npc-shopkeeper', kind: 'npc', spriteRef: 'placeholder-npc', displayName: 'Shopkeeper' };

describe('loadEntityDef', () => {
  it('parses a well-formed NPC definition', () => {
    const def = loadEntityDef(validNpc);
    expect(def.id).toBe('npc-shopkeeper');
    expect(def.kind).toBe('npc');
  });

  it('throws InvalidEntityDataError on an unknown kind', () => {
    expect(() => loadEntityDef({ ...validNpc, kind: 'monster' })).toThrow(InvalidEntityDataError);
  });

  it('throws InvalidEntityDataError when a required field is missing', () => {
    const { spriteRef, ...broken } = validNpc;
    expect(() => loadEntityDef(broken)).toThrow(InvalidEntityDataError);
  });
});
```

- [ ] **Step 2: Run tests to verify they fail**

Run: `pnpm --filter @freeprot/engine test`
Expected: FAIL with "Cannot find module '../../../src/entity'".

- [ ] **Step 3: Implement `types.ts`, `Entity.ts`, `Player.ts`, `NPC.ts`**

`types.ts`: `export type Direction = 'north' | 'south' | 'east' | 'west';`

`Entity.ts`:
```ts
export type EntityKind = 'player' | 'npc';
export interface EntityDefData { version: string; id: string; kind: EntityKind; spriteRef: string; displayName: string }

export class Entity {
  readonly id: string;
  readonly spriteRef: string;
  readonly displayName: string;
  position: GridPos;
  facing: Direction;
  constructor(def: EntityDefData, position: GridPos);
}
```
Constructor sets `id`/`spriteRef`/`displayName` from `def`, `position` from the argument, `facing` defaults to `'south'`.

`Player.ts`: `export class Player extends Entity {}` (no new members — marker subclass for Task 6's movement input source).
`NPC.ts`: `export class NPC extends Entity {}` (marker subclass for future AI/Blockly-driven movement).

- [ ] **Step 4: Implement `loadEntityDef` in `packages/engine/src/entity/loadEntityDef.ts`**

```ts
export class InvalidEntityDataError extends Error {
  constructor(public readonly details: string[]);
}
export function loadEntityDef(json: unknown): EntityDefData;
```

Approach: call `validateEntityDef(json)`; if `!result.valid`, throw `InvalidEntityDataError(result.errors ?? [])`; otherwise cast and return as `EntityDefData`.

- [ ] **Step 5: Export from `packages/engine/src/entity/index.ts` and `packages/engine/src/index.ts`**

`entity/index.ts` re-exports `Direction`, `EntityKind`, `EntityDefData`, `Entity`, `Player`, `NPC`, `loadEntityDef`, `InvalidEntityDataError`.
`src/index.ts` adds `export * from './entity';`.

- [ ] **Step 6: Run tests to verify they pass**

Run: `pnpm --filter @freeprot/engine test`
Expected: PASS, all 3 new tests green.

- [ ] **Step 7: Commit**

```bash
git add packages/engine/src/entity packages/engine/tests/unit/entity packages/engine/src/index.ts
git commit -m "feat(engine): add Entity, Player, NPC, loadEntityDef"
```

---

## Task 6: `engine/entity` — `moveEntity`

**Files:**
- Create: `packages/engine/src/entity/moveEntity.ts`
- Modify: `packages/engine/src/entity/types.ts`
- Modify: `packages/engine/src/entity/index.ts`
- Test: `packages/engine/tests/unit/entity/moveEntity.test.ts`

**Interfaces:**
- Consumes: `Entity`, `Direction` from `./Entity`/`./types`; `World`, `GridPos`, `canWalk` from `../world`.
- Produces: `interface MoveResult { moved: boolean; position: GridPos; facing: Direction }`, `function moveEntity(entity: Entity, direction: Direction, world: World): MoveResult`.

- [ ] **Step 1: Write the failing tests**

```ts
// packages/engine/tests/unit/entity/moveEntity.test.ts
import { describe, it, expect } from 'vitest';
import { loadMap } from '../../../src/world';
import { Player, moveEntity } from '../../../src/entity';

const flatStrip = {
  version: '0.1', id: 'flat', size: { width: 2, height: 1 },
  layers: [
    { name: 'ground', type: 'tile', data: [[1, 1]] },
    { name: 'elevation', type: 'height', data: [[0, 0]] },
    { name: 'collision', type: 'mask', data: [[0, 0]] }
  ],
  tilesetRefs: ['default-grass'], entityPlacements: [], eventRefs: []
};

describe('moveEntity', () => {
  it('moves east into a walkable tile and updates facing', () => {
    const world = loadMap(flatStrip);
    const player = new Player({ version: '0.1', id: 'player-1', kind: 'player', spriteRef: 'placeholder-player', displayName: 'Player' }, { x: 0, y: 0 });
    const result = moveEntity(player, 'east', world);
    expect(result.moved).toBe(true);
    expect(result.position).toEqual({ x: 1, y: 0 });
    expect(result.facing).toBe('east');
    expect(player.position).toEqual({ x: 1, y: 0 });
  });

  it('turns to face a direction without moving when blocked at the map edge', () => {
    const world = loadMap(flatStrip);
    const player = new Player({ version: '0.1', id: 'player-1', kind: 'player', spriteRef: 'placeholder-player', displayName: 'Player' }, { x: 0, y: 0 });
    const result = moveEntity(player, 'west', world);
    expect(result.moved).toBe(false);
    expect(result.position).toEqual({ x: 0, y: 0 });
    expect(result.facing).toBe('west');
    expect(player.position).toEqual({ x: 0, y: 0 });
  });
});
```

- [ ] **Step 2: Run tests to verify they fail**

Run: `pnpm --filter @freeprot/engine test`
Expected: FAIL with "moveEntity is not exported".

- [ ] **Step 3: Implement `moveEntity` in `packages/engine/src/entity/moveEntity.ts`**

```ts
export interface MoveResult { moved: boolean; position: GridPos; facing: Direction }
export function moveEntity(entity: Entity, direction: Direction, world: World): MoveResult;
```

Approach: `entity.facing = direction;` always, first. Compute `target: GridPos` from `entity.position` + the unit delta for `direction` (`north`: y-1, `south`: y+1, `east`: x+1, `west`: x-1). If `canWalk(world, entity.position, target)`, set `entity.position = target` and return `{ moved: true, position: target, facing: direction }`; otherwise return `{ moved: false, position: entity.position, facing: direction }` without mutating `entity.position`.

- [ ] **Step 4: Export from `packages/engine/src/entity/index.ts`**

Add `export { moveEntity } from './moveEntity'; export type { MoveResult } from './moveEntity';`

- [ ] **Step 5: Run tests to verify they pass**

Run: `pnpm --filter @freeprot/engine test`
Expected: PASS, all 2 new tests green. Full suite (`pnpm -r run test`) also green.

Run: `pnpm -r run typecheck`
Expected: exits 0 across the whole workspace.

- [ ] **Step 6: Commit**

```bash
git add packages/engine/src/entity/moveEntity.ts packages/engine/src/entity/types.ts packages/engine/src/entity/index.ts packages/engine/tests/unit/entity/moveEntity.test.ts
git commit -m "feat(engine): add moveEntity movement + facing"
```
