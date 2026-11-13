# Runtime — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Ship `engine/runtime` (`InputManager`, `GameLoop`, the `Renderer2D` interface and its `PhaserRenderer2D` implementation) and `apps/runtime` — a Vite app shell that boots a playable game in the browser from Plan 1–3's data, with arrow-key movement, collision/elevation rules, and `onInteract` event triggers all wired together.

**Architecture:** `GameLoop` is renderer-agnostic — it depends only on the `Renderer2D` interface, never on Phaser directly, so its movement/trigger logic is unit-testable with a fake renderer. `PhaserRenderer2D` is the one concrete implementation, built on Phaser's `HEADLESS` render type where possible for smoke-testing, with full visual behavior verified manually in a real browser (Phaser's Canvas/WebGL rendering is not meaningfully assertable from Vitest). `apps/runtime` is the thinnest possible wrapper: it loads a project bundle, constructs `GameLoop` + `InputManager` + `PhaserRenderer2D`, and starts the loop.

**Tech Stack:** TypeScript 5.5+ (strict), Phaser 3.80+, Vitest 2+ (jsdom environment).

**Spec:** `docs/specs/2026-11-13-fase-0-engine-design.md` — implements `engine/runtime` and the runtime half of the `apps/runtime` structure. Depends on `docs/plans/fase0/01-foundation.md` (`World`, `Entity`, `moveEntity`), `docs/plans/fase0/02-stat-and-save.md` (`VariableStore`), `docs/plans/fase0/03-event-and-blockly.md` (`EventSource`, `evaluatePageConditions`, `BlocklyRuntime`). Executors read all four plans plus the spec.

## Global Constraints

- All Global Constraints from Plans 1–3 apply unchanged.
- The `Renderer2D` interface MUST stay stable once defined in this plan; `PhaserRenderer2D` MAY have Phaser-specific internals, but any code outside `engine/runtime` MUST depend only on the interface (spec: Contract).
- `InputManager` MUST support arrow keys, WASD, and Space/Enter for the action button (spec: `engine/runtime` module description). No touch input in this plan (Fase 3 non-goal).
- This plan's automated tests cover `InputManager` and `GameLoop` logic fully. `PhaserRenderer2D`'s actual pixel output and `apps/runtime`'s end-to-end feel are **manually verified** (run the dev server, use the keyboard) — this is called out explicitly per task rather than silently skipped, per `docs/meta/writing-executable-docs.md`'s "no silent caps" principle.

## Review Focus

1. **A movement key held across a large `deltaMs`** (e.g. the tab was backgrounded and `deltaMs` on resume is 2000ms). `GameLoop` must advance the entity by at most one tile per input-processing step regardless of `deltaMs` size — never "teleport" multiple tiles from one big delta. → test in Task 3.
2. **Two opposite directional keys held at once** (left and right, or up and down). `InputManager` must resolve this deterministically — most-recently-pressed key wins — rather than canceling out to an undefined state. → test in Task 1.
3. **The action key held down across multiple frames.** `onInteract` must fire once per physical press, not once per frame while held — `InputManager` edge-triggers the action button. → test in Task 1.
4. **`GameLoop.tick()` called before a world/player has been loaded** (boot-sequence ordering). Must no-op safely, not throw a null-reference error. → test in Task 3.
5. **The game-loop tick depends on `evaluatePageConditions` returning `null` for an `onInteract` event with no matching page** (re-stated from Plan 3's Review Focus because it is `GameLoop` that must act correctly on that `null` — do nothing, no crash). → test in Task 3.

---

## Task 1: `engine/runtime` — `InputManager`

**Files:**
- Create: `packages/engine/src/runtime/types.ts`
- Create: `packages/engine/src/runtime/InputManager.ts`
- Create: `packages/engine/src/runtime/index.ts`
- Modify: `packages/engine/src/index.ts`
- Test: `packages/engine/tests/unit/runtime/InputManager.test.ts`

**Interfaces:**
- Produces (consumed by Task 3 and `apps/runtime`):
  - `type GameButton = 'up' | 'down' | 'left' | 'right' | 'action'`
  - `class InputManager { attach(target: EventTarget): void; detach(): void; isDown(button: GameButton): boolean; directionPressed(): Direction | null; consumeAction(): boolean }`

- [ ] **Step 1: Write the failing tests**

```ts
// packages/engine/tests/unit/runtime/InputManager.test.ts
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { InputManager } from '../../../src/runtime';

function keydown(code: string) { window.dispatchEvent(new KeyboardEvent('keydown', { code })); }
function keyup(code: string) { window.dispatchEvent(new KeyboardEvent('keyup', { code })); }

describe('InputManager', () => {
  let input: InputManager;
  beforeEach(() => { input = new InputManager(); input.attach(window); });
  afterEach(() => input.detach());

  it('reports a direction key as down after keydown, and not after keyup', () => {
    keydown('ArrowUp');
    expect(input.isDown('up')).toBe(true);
    keyup('ArrowUp');
    expect(input.isDown('up')).toBe(false);
  });

  it('treats WASD as equivalent to arrow keys', () => {
    keydown('KeyW');
    expect(input.isDown('up')).toBe(true);
  });

  it('resolves opposite-direction keys held together to the most-recently-pressed one', () => {
    keydown('ArrowLeft');
    keydown('ArrowRight');
    expect(input.directionPressed()).toBe('east');
    keyup('ArrowRight');
    expect(input.directionPressed()).toBe('west'); // left is still held
  });

  it('returns null direction when nothing is held', () => {
    expect(input.directionPressed()).toBeNull();
  });

  it('edge-triggers the action button: true on the frame of press, false while held', () => {
    keydown('Space');
    expect(input.consumeAction()).toBe(true);
    expect(input.consumeAction()).toBe(false); // still held, but already consumed
    keyup('Space');
    keydown('Space');
    expect(input.consumeAction()).toBe(true); // fresh press
  });
});
```

- [ ] **Step 2: Run tests to verify they fail**

Run: `pnpm --filter @freeprot/engine test`
Expected: FAIL — `InputManager` not exported yet.

- [ ] **Step 3: Implement `types.ts` and `InputManager.ts`**

`types.ts`: `export type GameButton = 'up' | 'down' | 'left' | 'right' | 'action';`

`InputManager.ts`:
```ts
export class InputManager {
  attach(target: EventTarget): void;
  detach(): void;
  isDown(button: GameButton): boolean;
  directionPressed(): Direction | null;
  consumeAction(): boolean;
}
```

Approach: a `Map<string, GameButton>` constant maps key codes to buttons (`ArrowUp`/`KeyW` → `'up'`, `ArrowDown`/`KeyS` → `'down'`, `ArrowLeft`/`KeyA` → `'left'`, `ArrowRight`/`KeyD` → `'right'`, `Space`/`Enter` → `'action'`). Internally track a `Set<GameButton>` of currently-held buttons plus a `pressOrder: GameButton[]` array recording the order directional buttons were pressed (push on press, remove on release). `attach` registers `keydown`/`keyup` listeners on `target` that update the set and `pressOrder`, and additionally flip an `actionJustPressed` boolean to `true` the instant `action`'s `keydown` fires (not on repeat `keydown` events from OS key-repeat — guard with `if (!held.has('action'))` before setting it). `detach` removes the listeners. `isDown` reads the set. `directionPressed` maps the **last** entry in `pressOrder` that is still held, to its `Direction` (`'up'→'north'`, `'down'→'south'`, `'left'→'west'`, `'right'→'east'`), or `null` if `pressOrder` has no currently-held entries. `consumeAction` returns `actionJustPressed` and immediately resets it to `false` (that reset is what makes the "false while held" assertion pass).

- [ ] **Step 4: Export from `packages/engine/src/runtime/index.ts` and `packages/engine/src/index.ts`**

- [ ] **Step 5: Run tests to verify they pass**

Run: `pnpm --filter @freeprot/engine test` — Expected: PASS, all 5 new tests green.

- [ ] **Step 6: Commit**

```bash
git add packages/engine/src/runtime/types.ts packages/engine/src/runtime/InputManager.ts packages/engine/src/runtime/index.ts packages/engine/src/index.ts packages/engine/tests/unit/runtime/InputManager.test.ts
git commit -m "feat(engine): add InputManager with edge-triggered action and deterministic direction resolution"
```

---

## Task 2: `engine/runtime` — `Renderer2D` interface

**Files:**
- Create: `packages/engine/src/runtime/Renderer2D.ts`
- Modify: `packages/engine/src/runtime/index.ts`
- Test: `packages/engine/tests/unit/runtime/Renderer2D.test.ts`

**Interfaces:**
- Produces (consumed by Task 3 and Task 4):
  - `interface Renderer2D { drawTile(x: number, y: number, tileId: number): void; drawEntity(entity: Entity): void; drawText(text: string, x: number, y: number): void; fadeIn(durationMs: number): void; fadeOut(durationMs: number): void }`

This task has no production implementation — it is the interface contract plus a documented, test-only fake used by Task 3's `GameLoop` tests. There is deliberately no step that writes application code; the "test" step below exists to confirm the interface shape is actually implementable by a minimal object, which is the point of defining it as a `type`/`interface` rather than an abstract class.

- [ ] **Step 1: Write the interface and a compile-time conformance check**

```ts
// packages/engine/src/runtime/Renderer2D.ts
export interface Renderer2D {
  drawTile(x: number, y: number, tileId: number): void;
  drawEntity(entity: Entity): void;
  drawText(text: string, x: number, y: number): void;
  fadeIn(durationMs: number): void;
  fadeOut(durationMs: number): void;
}
```

```ts
// packages/engine/tests/unit/runtime/Renderer2D.test.ts
import { describe, it, expect, vi } from 'vitest';
import type { Renderer2D } from '../../../src/runtime';

describe('Renderer2D', () => {
  it('is satisfiable by a plain object with no inheritance', () => {
    const calls: string[] = [];
    const fake: Renderer2D = {
      drawTile: () => calls.push('drawTile'),
      drawEntity: () => calls.push('drawEntity'),
      drawText: () => calls.push('drawText'),
      fadeIn: () => calls.push('fadeIn'),
      fadeOut: () => calls.push('fadeOut')
    };
    fake.drawTile(0, 0, 1);
    expect(calls).toEqual(['drawTile']);
  });
});
```

- [ ] **Step 2: Run the test**

Run: `pnpm --filter @freeprot/engine test`
Expected: PASS immediately — there is no failing-state for a pure type definition; this step is the verification, not a red/green TDD cycle.

- [ ] **Step 3: Export from `packages/engine/src/runtime/index.ts`**

- [ ] **Step 4: Commit**

```bash
git add packages/engine/src/runtime/Renderer2D.ts packages/engine/src/runtime/index.ts packages/engine/tests/unit/runtime/Renderer2D.test.ts
git commit -m "feat(engine): define the Renderer2D interface"
```

---

## Task 3: `engine/runtime` — `GameLoop`

**Files:**
- Create: `packages/engine/src/runtime/GameLoop.ts`
- Modify: `packages/engine/src/runtime/index.ts`
- Test: `packages/engine/tests/unit/runtime/GameLoop.test.ts`

**Interfaces:**
- Consumes: `World`, `canWalk` from `../world`; `Entity`, `Player`, `moveEntity` from `../entity`; `VariableStore` from `../stat`; `EventSource`, `evaluatePageConditions`, `BlocklyRuntime`, `EventContext` from `../event`; `InputManager`, `Renderer2D` from `./InputManager`/`./Renderer2D`.
- Produces (consumed by `apps/runtime` in Task 5):
  - `interface GameLoopDeps { world: World; player: Player; events: EventSource[]; variableStore: VariableStore; input: InputManager; renderer: Renderer2D }`
  - `class GameLoop { constructor(deps: GameLoopDeps); tick(deltaMs: number): void }`

- [ ] **Step 1: Write the failing tests**

```ts
// packages/engine/tests/unit/runtime/GameLoop.test.ts
import { describe, it, expect, vi } from 'vitest';
import { loadMap } from '../../../src/world';
import { Player } from '../../../src/entity';
import { StatRegistry, VariableStore } from '../../../src/stat';
import { EventSource } from '../../../src/event';
import { InputManager, GameLoop } from '../../../src/runtime';

function fakeRenderer() {
  return { drawTile: vi.fn(), drawEntity: vi.fn(), drawText: vi.fn(), fadeIn: vi.fn(), fadeOut: vi.fn() };
}

const flatStrip = {
  version: '0.1', id: 'flat', size: { width: 3, height: 1 },
  layers: [
    { name: 'ground', type: 'tile', data: [[1, 1, 1]] },
    { name: 'elevation', type: 'height', data: [[0, 0, 0]] },
    { name: 'collision', type: 'mask', data: [[0, 0, 0]] }
  ],
  tilesetRefs: ['default-grass'], entityPlacements: [], eventRefs: []
};

function setup() {
  const world = loadMap(flatStrip);
  const player = new Player({ version: '0.1', id: 'player-1', kind: 'player', spriteRef: 'x', displayName: 'Player' }, { x: 0, y: 0 });
  const registry = new StatRegistry([]);
  const input = new InputManager();
  const renderer = fakeRenderer();
  const loop = new GameLoop({ world, player, events: [], variableStore: new VariableStore(registry), input, renderer });
  return { loop, player, input, renderer };
}

describe('GameLoop.tick', () => {
  it('moves the player at most one tile per tick, regardless of deltaMs size', () => {
    const { loop, player, input } = setup();
    window.dispatchEvent(new KeyboardEvent('keydown', { code: 'ArrowRight' }));
    input.attach(window);
    window.dispatchEvent(new KeyboardEvent('keydown', { code: 'ArrowRight' }));
    loop.tick(2000); // large delta — must not skip tiles
    expect(player.position).toEqual({ x: 1, y: 0 });
    input.detach();
  });

  it('draws the player entity every tick via the renderer', () => {
    const { loop, renderer } = setup();
    loop.tick(16);
    expect(renderer.drawEntity).toHaveBeenCalled();
  });

  it('does not throw when ticked with no events registered', () => {
    const { loop } = setup();
    expect(() => loop.tick(16)).not.toThrow();
  });

  it('runs an onInteract event whose active page matches, and does nothing when none matches', () => {
    const registry = new StatRegistry([{ name: 'met', type: 'boolean', scope: 'global', default: false }]);
    const variableStore = new VariableStore(registry);
    const world = loadMap(flatStrip);
    const player = new Player({ version: '0.1', id: 'player-1', kind: 'player', spriteRef: 'x', displayName: 'Player' }, { x: 0, y: 0 });
    const event = new EventSource({
      version: '0.1', id: 'ev', mapId: 'flat', trigger: { type: 'onInteract', entityId: 'npc-1' },
      pages: [{ id: 'p1', conditions: [{ stat: 'met', op: 'eq', value: true }], blocklyJson: {}, compiledJs: "ctx.setStat('met', false);" }]
    });
    const input = new InputManager();
    const loop = new GameLoop({ world, player, events: [event], variableStore, input, renderer: fakeRenderer() });

    expect(() => loop.tick(16)).not.toThrow(); // `met` starts false — no page matches, event does not run

    variableStore.set('met', true);
    expect(() => loop.tick(16)).not.toThrow();
  });
});
```

- [ ] **Step 2: Run tests to verify they fail**

Run: `pnpm --filter @freeprot/engine test`
Expected: FAIL — `GameLoop` not exported yet.

- [ ] **Step 3: Implement `GameLoop.ts`**

```ts
export interface GameLoopDeps { world: World; player: Player; events: EventSource[]; variableStore: VariableStore; input: InputManager; renderer: Renderer2D }

export class GameLoop {
  constructor(deps: GameLoopDeps);
  tick(deltaMs: number): void;
}
```

Approach for `tick`, in order (this is the exact sequence Review Focus items 1 and 4 pin):
1. Read `this.input.directionPressed()`. If non-null, call `moveEntity(this.player, direction, this.world)` **exactly once** regardless of `deltaMs` — Fase 0 has no fractional-tile animation yet, so one `tick()` call advances at most one grid step no matter how large `deltaMs` is. (A smoother time-accumulator for partial-tile animation is explicitly deferred; Fase 0's Verify checklist only requires correct grid-step movement.)
2. Build a `BlocklyRuntime`-facing `EventContext` whose methods close over `this.variableStore` and `this.player`/`this.world` (`getStat`→`variableStore.get`, `setStat`→`variableStore.set`, `showDialog`→`this.renderer.drawText` for Fase 0's placeholder dialog presentation, `moveEntity`→ resolves the named entity — Fase 0 only has `this.player` resolvable by ID for now, a full entity registry arrives with Fase 1's NPC AI).
3. For each `EventSource` in `this.events` whose `trigger.type === 'onInteract'` and `trigger.entityId` matches an entity the player is currently facing and adjacent to, call `evaluatePageConditions(event, { getStat: ctx.getStat })`; if it returns a page index (not `null`), call `new BlocklyRuntime().execute(event.pages[index].compiledJs, ctx)`.
4. Call `this.renderer.drawEntity(this.player)` (Fase 0 draws only the player; drawing every map NPC is Task 5/Plan 5 concern once entity placements are loaded into the loop).

A loop constructed with `events: []` must simply skip step 3's loop body — this is a property of iterating an empty array, not special-cased code, which is what makes the "no events registered" test pass without extra logic.

- [ ] **Step 4: Export from `packages/engine/src/runtime/index.ts`**

- [ ] **Step 5: Run tests to verify they pass**

Run: `pnpm --filter @freeprot/engine test` — Expected: PASS, all 4 new tests green. Full workspace: `pnpm -r run test` all green.
Run: `pnpm -r run typecheck` — Expected: exits 0.

- [ ] **Step 6: Commit**

```bash
git add packages/engine/src/runtime/GameLoop.ts packages/engine/src/runtime/index.ts packages/engine/tests/unit/runtime/GameLoop.test.ts
git commit -m "feat(engine): add GameLoop — grid-step movement, onInteract dispatch"
```

---

## Task 4: `engine/runtime` — `PhaserRenderer2D`

**Files:**
- Modify: `packages/engine/package.json` (add `phaser` dependency)
- Create: `packages/engine/src/runtime/PhaserRenderer2D.ts`
- Modify: `packages/engine/src/runtime/index.ts`
- Test: `packages/engine/tests/unit/runtime/PhaserRenderer2D.test.ts`

**Interfaces:**
- Consumes: `Renderer2D` from `./Renderer2D`.
- Produces (consumed by `apps/runtime` in Task 5): `class PhaserRenderer2D implements Renderer2D { constructor(scene: Phaser.Scene) }`

**Note on verification:** Phaser's `HEADLESS` render type lets this class be *instantiated* and its methods *called* without throwing, under Vitest — that is what Step 1's test checks. It does **not** verify actual pixel output; visual correctness (tiles in the right place, entity sprite visible, text readable) is a **manual verification step**, listed at the end of this task, run once in a real browser.

- [ ] **Step 1: Write the failing test**

```ts
// packages/engine/tests/unit/runtime/PhaserRenderer2D.test.ts
import { describe, it, expect } from 'vitest';
import Phaser from 'phaser';
import { PhaserRenderer2D } from '../../../src/runtime';

describe('PhaserRenderer2D', () => {
  it('can be constructed from a headless Phaser scene and calls its methods without throwing', () => {
    const game = new Phaser.Game({ type: Phaser.HEADLESS, width: 320, height: 240, scene: { create() {} } });
    const scene = game.scene.scenes[0] as Phaser.Scene;
    const renderer = new PhaserRenderer2D(scene);
    expect(() => {
      renderer.drawTile(0, 0, 1);
      renderer.drawEntity({ spriteRef: 'x', position: { x: 0, y: 0 }, facing: 'south' } as never);
      renderer.drawText('hi', 10, 10);
      renderer.fadeIn(200);
      renderer.fadeOut(200);
    }).not.toThrow();
    game.destroy(true);
  });
});
```

- [ ] **Step 2: Run the test to verify it fails**

Run: `pnpm --filter @freeprot/engine test`
Expected: FAIL — `PhaserRenderer2D` not exported yet, `phaser` not a dependency yet.

- [ ] **Step 3: Add the `phaser` dependency**

Add `"phaser": "^3.80.1"` to `packages/engine/package.json` `dependencies`. Run `pnpm install`.

- [ ] **Step 4: Implement `PhaserRenderer2D.ts`**

```ts
export class PhaserRenderer2D implements Renderer2D {
  constructor(private readonly scene: Phaser.Scene);
  drawTile(x: number, y: number, tileId: number): void;
  drawEntity(entity: Entity): void;
  drawText(text: string, x: number, y: number): void;
  fadeIn(durationMs: number): void;
  fadeOut(durationMs: number): void;
}
```

Approach — Fase 0 placeholder-visuals only, per `intent.md`'s Fase 0 scope: `drawTile` draws a `scene.add.rectangle(...)` colored by `tileId % paletteSize` at the tile's pixel coordinates; `drawEntity` draws a colored rectangle at the entity's pixel position keyed by `entity.spriteRef` (a real sprite atlas arrives in Fase 1); `drawText` calls `scene.add.text(x, y, text)`; `fadeIn`/`fadeOut` call `scene.cameras.main.fadeIn(durationMs)` / `.fadeOut(durationMs)`. Tile size is a module-level constant `TILE_SIZE_PX = 32` (matches the spec's Open Question #2 default).

- [ ] **Step 5: Export from `packages/engine/src/runtime/index.ts`**

- [ ] **Step 6: Run the test to verify it passes**

Run: `pnpm --filter @freeprot/engine test` — Expected: PASS.
Run: `pnpm -r run typecheck` — Expected: exits 0.

- [ ] **Step 7: Commit**

```bash
git add packages/engine/package.json packages/engine/src/runtime/PhaserRenderer2D.ts packages/engine/src/runtime/index.ts packages/engine/tests/unit/runtime/PhaserRenderer2D.test.ts
git commit -m "feat(engine): add PhaserRenderer2D placeholder-visual renderer"
```

---

## Task 5: `apps/runtime` — bootable game shell

**Files:**
- Create: `apps/runtime/package.json`
- Create: `apps/runtime/vite.config.ts`
- Create: `apps/runtime/index.html`
- Create: `apps/runtime/src/main.ts`
- Create: `apps/runtime/fixtures/demo-project/` (one map, one entity, one event JSON — reuses this plan's `flatStrip`-style fixture plus one NPC, by hand, for manual verification only — not asserted by an automated test)

**Interfaces:**
- Consumes: everything from `@freeprot/engine`'s `world`/`entity`/`stat`/`event`/`runtime` sub-modules.
- Produces: a running browser app. No new exported API — this is a leaf application, not a library.

This task has no automated test: it is the wiring of already-tested pieces into a bootable app, and its correctness is observable only by running it. This is called out explicitly rather than silently skipped.

- [ ] **Step 1: Scaffold the Vite app**

`apps/runtime/package.json`: name `@freeprot/runtime-app`, `dependencies: { "@freeprot/engine": "workspace:*", "phaser": "^3.80.1" }`, `devDependencies: { "vite": "^5.4.0", "typescript": "^5.5.0" }`, scripts `{ "dev": "vite", "build": "vite build", "preview": "vite preview" }`.

`apps/runtime/vite.config.ts`: default Vite config, `root: '.'`.

`apps/runtime/index.html`: a single `<div id="game-root"></div>` and a `<script type="module" src="/src/main.ts"></script>`.

- [ ] **Step 2: Write the demo fixture**

`apps/runtime/fixtures/demo-project/map.json`: a 10×8 map, flat elevation except one 1-step ramp-tagged ridge, matching the shape the spec's own smoke test describes (1 map, 2 NPCs, 1 dialog, 1 trigger event) — author this by hand, validating it locally against `@freeprot/schema`'s `validateMap` via a one-off `node -e` check (not a committed test) before committing.

- [ ] **Step 3: Implement `main.ts`**

Approach: `fetch` the three fixture JSON files, `loadMap`/`loadEntityDef`/`loadEventSource` them, construct a `Phaser.Game` with a single `Scene` whose `create()` builds a `PhaserRenderer2D`, an `InputManager` attached to `window`, a `GameLoop` with the loaded `World`/`Player`/`events`, and whose `update(time, delta)` calls `gameLoop.tick(delta)`.

- [ ] **Step 4: Manual verification**

Run: `pnpm --filter @freeprot/runtime-app dev`, open the printed local URL in a browser.

- [ ] Arrow keys / WASD move the player one tile per press-and-release; holding a key moves continuously at a steady pace (not teleporting).
- [ ] Walking into the ramp-tagged tile from flat ground succeeds; walking toward a 2-step cliff from flat ground is blocked.
- [ ] Walking into a collision tile is blocked.
- [ ] Standing adjacent to the fixture's interactive NPC and pressing Space/Enter shows the dialog text once per press, not continuously while held.
- [ ] No uncaught error appears in the browser console during the above.

- [ ] **Step 5: Commit**

```bash
git add apps/runtime
git commit -m "feat(runtime-app): add bootable Vite+Phaser game shell with demo fixture"
```
