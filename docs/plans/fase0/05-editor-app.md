# Editor App — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Ship `apps/editor` — the React app where a user builds a map (tile paint + elevation/ramp), places entities, authors Blockly event logic, and exports a playable game bundle. This is the last Fase 0 plan; after it, every item in `intent.md`'s Fase 0 "Selesai kalau" checklist is satisfied.

**Architecture:** All editor state lives in Zustand stores, each one producing exactly the data shape Plan 1–3 already defined (`MapData`, `EntityDefData`'s placement shape, `EventSourceData`) — the stores are thin, testable state containers; canvas/DOM rendering and Blockly's own visual workspace are thin view layers on top that are verified manually, since simulating real canvas paint-clicks or Blockly drag-and-drop in Vitest has low payoff for Fase 0. Export wires the stores' current state through Plan 2's `exportGame` and Plan 4's `apps/runtime` build output into one downloadable zip.

**Tech Stack:** TypeScript 5.5+ (strict), React 18+, Zustand 4+, Tailwind CSS 3+, Vite 5+, Vitest 2+ (jsdom), React Testing Library.

**Spec:** `docs/specs/2026-11-13-fase-0-engine-design.md` — implements `apps/editor`. Depends on all four prior plans. Executors read all plans plus the spec plus `intent.md`'s Fase 0 success criteria.

## Global Constraints

- All Global Constraints from Plans 1–4 apply unchanged.
- Editor state MUST default to a Zustand store; introducing state outside `apps/editor/src/state/` requires asking first (spec: Boundaries ⚠️).
- Every store action that produces map/entity/event data MUST produce a value that passes the corresponding `@freeprot/schema` validator — stores are not allowed to drift from Plan 1–3's shapes.
- This plan's automated tests cover store logic. Canvas paint interactions and Blockly's drag-and-drop UI are **manually verified**, listed per task, not silently skipped.

## Review Focus

1. **Exporting without having saved/applied the latest in-editor edit.** The export action MUST read the live store state at the moment of export, not a stale snapshot taken earlier — the most common "my changes didn't export" bug class. → test in Task 5.
2. **Resizing a map after tiles have already been painted.** Layer arrays MUST stay dimensionally consistent with the new `size` — shrinking must not leave dangling out-of-range data, growing must fill new cells with a defined default (tile `0`, elevation `0`, no collision, no ramp), not `undefined`. → test in Task 2.
3. **Placing an entity on a tile that is later made a collision tile.** The placement store MUST allow this (collision is a runtime concern, not an editor-time one, per Plan 1's `canWalk`) — the editor must not silently block or drop the placement. → test in Task 3.
4. **Loading a Blockly workspace that references a block type `packages/blocks` no longer defines** (a future-compatibility scenario once blocks get renamed between versions). The workspace-loading hook MUST NOT throw and blank the whole editor — Blockly's own "missing block" placeholder rendering is acceptable; the editor around it must stay usable. → test in Task 4.
5. **Clicking "export" twice in quick succession.** MUST NOT produce two concurrent zip-generation runs that race on the same download trigger — the export action disables itself for the duration of one export. → test in Task 5.

---

## Task 1: `apps/editor` scaffold

**Files:**
- Create: `apps/editor/package.json`
- Create: `apps/editor/vite.config.ts`
- Create: `apps/editor/tailwind.config.js`
- Create: `apps/editor/index.html`
- Create: `apps/editor/src/main.tsx`
- Create: `apps/editor/src/App.tsx`
- Test: `apps/editor/tests/unit/App.test.tsx`

**Interfaces:**
- Produces: a bootable (empty-shell) React app at `pnpm --filter @freeprot/editor-app dev`.

- [ ] **Step 1: Write the failing test**

```tsx
// apps/editor/tests/unit/App.test.tsx
import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import { App } from '../../src/App';

describe('App shell', () => {
  it('renders the editor title', () => {
    render(<App />);
    expect(screen.getByText(/FreeProt Editor/i)).toBeInTheDocument();
  });
});
```

- [ ] **Step 2: Run the test to verify it fails**

Run: `pnpm --filter @freeprot/editor-app test`
Expected: FAIL — package and `App` do not exist yet.

- [ ] **Step 3: Scaffold the package**

`apps/editor/package.json`: name `@freeprot/editor-app`, `dependencies: { "@freeprot/engine": "workspace:*", "@freeprot/schema": "workspace:*", "@freeprot/blocks": "workspace:*", "react": "^18.3.0", "react-dom": "^18.3.0", "zustand": "^4.5.0", "jszip": "^3.10.1" }`, `devDependencies: { "vite": "^5.4.0", "@vitejs/plugin-react": "^4.3.0", "tailwindcss": "^3.4.0", "@testing-library/react": "^16.0.0", "jsdom": "^25.0.0", "typescript": "^5.5.0" }`.

`apps/editor/vite.config.ts`: Vite config with `@vitejs/plugin-react`, Vitest `test.environment: 'jsdom'`.

`apps/editor/src/App.tsx`: a functional component rendering a header `"FreeProt Editor"` and three empty placeholder panels (toolbar, canvas area, inspector) — no real editing capability yet, just layout.

`apps/editor/src/main.tsx`: mounts `<App />` into `#root` via `createRoot`.

- [ ] **Step 4: Run the test to verify it passes**

Run: `pnpm --filter @freeprot/editor-app test` — Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add apps/editor
git commit -m "chore(editor-app): scaffold React+Vite+Tailwind editor shell"
```

---

## Task 2: Map editor state — `useMapStore`

**Files:**
- Create: `apps/editor/src/state/useMapStore.ts`
- Test: `apps/editor/tests/unit/state/useMapStore.test.ts`

**Interfaces:**
- Consumes: `MapData`, `MapLayer` shape from `@freeprot/engine`'s `world` module (the exact interface Plan 1's Task 3 defined — this store MUST produce values matching it field-for-field).
- Produces (consumed by Task 5):
  - `interface MapStoreState { current: MapData; newMap(width: number, height: number): void; paintTile(layerName: string, x: number, y: number, value: number): void; resize(width: number, height: number): void; exportMapData(): MapData }`
  - `useMapStore` — a Zustand hook returning `MapStoreState`.

- [ ] **Step 1: Write the failing tests**

```ts
// apps/editor/tests/unit/state/useMapStore.test.ts
import { describe, it, expect, beforeEach } from 'vitest';
import { useMapStore } from '../../../src/state/useMapStore';
import { validateMap } from '@freeprot/schema';

describe('useMapStore', () => {
  beforeEach(() => useMapStore.getState().newMap(3, 2));

  it('creates layers filled with default values at the requested size', () => {
    const { current } = useMapStore.getState();
    expect(current.size).toEqual({ width: 3, height: 2 });
    const ground = current.layers.find(l => l.name === 'ground')!;
    expect(ground.data).toEqual([[0, 0, 0], [0, 0, 0]]);
  });

  it('paints a single tile without affecting others', () => {
    useMapStore.getState().paintTile('ground', 1, 0, 5);
    const ground = useMapStore.getState().current.layers.find(l => l.name === 'ground')!;
    expect(ground.data[0]).toEqual([0, 5, 0]);
  });

  it('exportMapData produces output that passes validateMap', () => {
    useMapStore.getState().paintTile('ground', 0, 0, 2);
    const data = useMapStore.getState().exportMapData();
    expect(validateMap(data).valid).toBe(true);
  });

  it('resizing larger fills new cells with layer-appropriate defaults, preserving existing data', () => {
    useMapStore.getState().paintTile('ground', 0, 0, 9);
    useMapStore.getState().resize(4, 2);
    const ground = useMapStore.getState().current.layers.find(l => l.name === 'ground')!;
    expect(ground.data[0]).toEqual([9, 0, 0, 0]);
    expect(ground.data).toHaveLength(2);
    expect(ground.data[0]).toHaveLength(4);
  });

  it('resizing smaller truncates without leaving dangling out-of-range cells', () => {
    useMapStore.getState().resize(2, 1);
    const { current } = useMapStore.getState();
    expect(current.size).toEqual({ width: 2, height: 1 });
    current.layers.forEach(layer => {
      expect(layer.data).toHaveLength(1);
      expect(layer.data[0]).toHaveLength(2);
    });
  });
});
```

- [ ] **Step 2: Run tests to verify they fail**

Run: `pnpm --filter @freeprot/editor-app test`
Expected: FAIL — `useMapStore` does not exist yet.

- [ ] **Step 3: Implement `useMapStore.ts`**

```ts
export interface MapStoreState {
  current: MapData;
  newMap(width: number, height: number): void;
  paintTile(layerName: string, x: number, y: number, value: number): void;
  resize(width: number, height: number): void;
  exportMapData(): MapData;
}
export const useMapStore: UseBoundStore<StoreApi<MapStoreState>>;
```

Approach: four fixed layers (`ground`/`elevation`/`collision`/`ramp`, each `type` per Plan 1's `MapLayer` union — `collision`/`ramp` use `type: 'mask'`), each a `number[][]` of the current size, default value `0` for every layer (Plan 1's rule already treats `0` as "no collision"/"not a ramp"/elevation `0`). `newMap(w, h)` rebuilds all four layers filled with `0`. `paintTile(layerName, x, y, value)` finds the named layer and sets `data[y][x] = value` immutably (Zustand `set` with a shallow-cloned layers array). `resize(w, h)` rebuilds each layer by copying `Math.min(oldDim, newDim)` cells from the old data into a fresh `0`-filled array of the new size — this single rule produces both the "grow" and "shrink" behavior the tests check, with no separate grow/shrink branches. `exportMapData()` returns `{ version: '0.1', id: current.id, size: current.size, layers: current.layers, tilesetRefs: current.tilesetRefs, entityPlacements: current.entityPlacements, eventRefs: current.eventRefs }` — exactly Plan 1's `MapData` shape, `entityPlacements`/`eventRefs` populated by Task 3/later, empty arrays until then.

- [ ] **Step 4: Run tests to verify they pass**

Run: `pnpm --filter @freeprot/editor-app test` — Expected: PASS, all 5 new tests green.

- [ ] **Step 5: Commit**

```bash
git add apps/editor/src/state/useMapStore.ts apps/editor/tests/unit/state/useMapStore.test.ts
git commit -m "feat(editor-app): add useMapStore with size-consistent resize"
```

---

## Task 3: Entity placement state — `useEntityPlacementStore`

**Files:**
- Create: `apps/editor/src/state/useEntityPlacementStore.ts`
- Test: `apps/editor/tests/unit/state/useEntityPlacementStore.test.ts`

**Interfaces:**
- Consumes: `MapData['entityPlacements']` element shape (`{ entityId: string; x: number; y: number }`) from `@freeprot/engine`'s `world` module.
- Produces (consumed by Task 5):
  - `interface EntityPlacementState { placements: { entityId: string; x: number; y: number }[]; placeEntity(entityId: string, x: number, y: number): void; removeEntityAt(x: number, y: number): void; listPlacements(): { entityId: string; x: number; y: number }[] }`
  - `useEntityPlacementStore` — a Zustand hook.

- [ ] **Step 1: Write the failing tests**

```ts
// apps/editor/tests/unit/state/useEntityPlacementStore.test.ts
import { describe, it, expect, beforeEach } from 'vitest';
import { useEntityPlacementStore } from '../../../src/state/useEntityPlacementStore';

describe('useEntityPlacementStore', () => {
  beforeEach(() => useEntityPlacementStore.setState({ placements: [] }));

  it('adds a placement and lists it back', () => {
    useEntityPlacementStore.getState().placeEntity('npc-shopkeeper', 5, 10);
    expect(useEntityPlacementStore.getState().listPlacements()).toEqual([{ entityId: 'npc-shopkeeper', x: 5, y: 10 }]);
  });

  it('allows placing an entity at a tile regardless of that tile\'s future collision state — placement does not consult the map at all', () => {
    useEntityPlacementStore.getState().placeEntity('npc-shopkeeper', 0, 0);
    expect(useEntityPlacementStore.getState().listPlacements()).toHaveLength(1);
  });

  it('removes whichever entity occupies a given tile', () => {
    useEntityPlacementStore.getState().placeEntity('npc-a', 1, 1);
    useEntityPlacementStore.getState().placeEntity('npc-b', 2, 2);
    useEntityPlacementStore.getState().removeEntityAt(1, 1);
    expect(useEntityPlacementStore.getState().listPlacements()).toEqual([{ entityId: 'npc-b', x: 2, y: 2 }]);
  });

  it('replaces an existing placement when a new entity is placed on the same tile', () => {
    useEntityPlacementStore.getState().placeEntity('npc-a', 1, 1);
    useEntityPlacementStore.getState().placeEntity('npc-b', 1, 1);
    expect(useEntityPlacementStore.getState().listPlacements()).toEqual([{ entityId: 'npc-b', x: 1, y: 1 }]);
  });
});
```

- [ ] **Step 2: Run tests to verify they fail**

Run: `pnpm --filter @freeprot/editor-app test`
Expected: FAIL — `useEntityPlacementStore` does not exist yet.

- [ ] **Step 3: Implement `useEntityPlacementStore.ts`**

Approach: `placements: []` initial state. `placeEntity(entityId, x, y)` filters out any existing placement at `(x, y)` then appends `{ entityId, x, y }` — this single rule is what makes "replaces an existing placement" pass without a separate branch. `removeEntityAt(x, y)` filters out any placement matching `(x, y)`. `listPlacements()` returns `get().placements` as-is. No validation against collision/elevation layers anywhere in this store — that is the deliberate design this task's Review Focus item pins.

- [ ] **Step 4: Run tests to verify they pass**

Run: `pnpm --filter @freeprot/editor-app test` — Expected: PASS, all 4 new tests green.

- [ ] **Step 5: Commit**

```bash
git add apps/editor/src/state/useEntityPlacementStore.ts apps/editor/tests/unit/state/useEntityPlacementStore.test.ts
git commit -m "feat(editor-app): add useEntityPlacementStore"
```

---

## Task 4: Blockly workspace wrapper

**Files:**
- Modify: `apps/editor/package.json` (add `blockly` dependency)
- Create: `apps/editor/src/state/useBlocklyWorkspace.ts`
- Create: `apps/editor/src/components/BlocklyEditor.tsx`
- Test: `apps/editor/tests/unit/state/useBlocklyWorkspace.test.ts`

**Interfaces:**
- Consumes: `registerFreeprotBlocks` from `@freeprot/blocks`.
- Produces (consumed by Task 5):
  - `function useBlocklyWorkspace(): { getWorkspaceJson(): object; loadWorkspaceJson(json: object): void }` — a React hook wrapping a Blockly `Workspace` instance held in a `ref`, exposing serialization in Plan 3's `blocklyJson` shape.
  - `BlocklyEditor` — a React component that renders the visual Blockly workspace into the DOM (no exported logic beyond mounting; verified manually, see Step 5).

- [ ] **Step 1: Write the failing test**

```ts
// apps/editor/tests/unit/state/useBlocklyWorkspace.test.ts
import { describe, it, expect } from 'vitest';
import { renderHook, act } from '@testing-library/react';
import * as Blockly from 'blockly';
import { useBlocklyWorkspace } from '../../../src/state/useBlocklyWorkspace';

describe('useBlocklyWorkspace', () => {
  it('round-trips a headless workspace through getWorkspaceJson/loadWorkspaceJson', () => {
    const { result } = renderHook(() => useBlocklyWorkspace());
    act(() => {
      result.current.loadWorkspaceJson({ blocks: { languageVersion: 0, blocks: [{ type: 'freeprot_show_dialog', id: 'b1', fields: { TEXT: 'hi' } }] } });
    });
    const exported = result.current.getWorkspaceJson() as { blocks: { blocks: Array<{ type: string }> } };
    expect(exported.blocks.blocks[0].type).toBe('freeprot_show_dialog');
  });

  it('does not throw when loading a workspace referencing an unknown block type', () => {
    const { result } = renderHook(() => useBlocklyWorkspace());
    expect(() => act(() => {
      result.current.loadWorkspaceJson({ blocks: { languageVersion: 0, blocks: [{ type: 'freeprot_does_not_exist', id: 'b1' }] } });
    })).not.toThrow();
  });
});
```

- [ ] **Step 2: Run the test to verify it fails**

Run: `pnpm --filter @freeprot/editor-app test`
Expected: FAIL — `useBlocklyWorkspace` does not exist yet.

- [ ] **Step 3: Add the `blockly` dependency**

Add `"blockly": "^11.1.0"` to `apps/editor/package.json` `dependencies`.

- [ ] **Step 4: Implement `useBlocklyWorkspace.ts`**

Approach: `registerFreeprotBlocks()` once at module load (idempotent, per Plan 3 Task 1). The hook creates a headless `Blockly.Workspace()` via `useRef`, created once on mount. `getWorkspaceJson()` returns `Blockly.serialization.workspaces.save(workspaceRef.current)`. `loadWorkspaceJson(json)` calls `Blockly.serialization.workspaces.load(json, workspaceRef.current)` — Blockly's own loader already renders an "unknown block" placeholder for an unrecognized `type` rather than throwing, which is what the second test confirms rather than re-implements.

- [ ] **Step 5: Implement `BlocklyEditor.tsx`**

Approach: a component that, on mount, creates a **visual** (non-headless) `Blockly.inject(divRef.current, { toolbox: ... })` workspace in a `useEffect`, disposing it on unmount. The toolbox lists the four custom blocks from Task 1 of Plan 3 plus Blockly's built-in `controls_if`, `controls_repeat_ext`, `logic_compare`, `variables_set`/`variables_get` categories. This component has no automated test (DOM injection + drag/drop is not meaningfully assertable in jsdom); verify manually:

- [ ] Open the editor, drag a `freeprot_show_dialog` block into the workspace, type text into its field, confirm the workspace doesn't error in the browser console.
- [ ] Drag a `controls_if` block around a `freeprot_set_stat` block, confirm they snap together visually.

- [ ] **Step 6: Run the automated test to verify it passes**

Run: `pnpm --filter @freeprot/editor-app test` — Expected: PASS, both new tests green.

- [ ] **Step 7: Commit**

```bash
git add apps/editor/package.json apps/editor/src/state/useBlocklyWorkspace.ts apps/editor/src/components/BlocklyEditor.tsx apps/editor/tests/unit/state/useBlocklyWorkspace.test.ts
git commit -m "feat(editor-app): add Blockly workspace wrapper, tolerant of unknown block types"
```

---

## Task 5: Project export

**Files:**
- Create: `apps/editor/src/state/useProjectStore.ts`
- Create: `apps/editor/src/export/exportProject.ts`
- Test: `apps/editor/tests/unit/export/exportProject.test.ts`

**Interfaces:**
- Consumes: `exportGame`, `ProjectBundle` from `@freeprot/engine`'s `save` module; `useMapStore`, `useEntityPlacementStore` from Task 2/3.
- Produces: `function exportProject(): Promise<Blob>` — reads the live state of every relevant store at call time and delegates to `exportGame`. `interface ProjectExportState { isExporting: boolean }` plus a `useProjectStore` hook exposing it, so the UI can disable the export button mid-export.

- [ ] **Step 1: Write the failing tests**

```ts
// apps/editor/tests/unit/export/exportProject.test.ts
import { describe, it, expect, vi } from 'vitest';
import JSZip from 'jszip';
import { useMapStore } from '../../../src/state/useMapStore';
import { useProjectStore } from '../../../src/state/useProjectStore';
import { exportProject } from '../../../src/export/exportProject';

describe('exportProject', () => {
  it('reflects a store edit made after the store was first read, not a stale snapshot', async () => {
    useMapStore.getState().newMap(2, 1);
    useMapStore.getState().paintTile('ground', 0, 0, 1);
    const firstRead = useMapStore.getState().exportMapData(); // simulate something having cached an earlier read
    useMapStore.getState().paintTile('ground', 1, 0, 9); // edit happens AFTER firstRead was taken
    void firstRead;

    const blob = await exportProject();
    const zip = await JSZip.loadAsync(blob);
    const mapFile = await zip.file(/maps\/.*\.map\.json$/)![0].async('string');
    const mapJson = JSON.parse(mapFile);
    const ground = mapJson.layers.find((l: { name: string }) => l.name === 'ground');
    expect(ground.data[0]).toEqual([1, 9]); // the later edit is present
  });

  it('sets isExporting true for the duration of the export and false after', async () => {
    useMapStore.getState().newMap(1, 1);
    const promise = exportProject();
    expect(useProjectStore.getState().isExporting).toBe(true);
    await promise;
    expect(useProjectStore.getState().isExporting).toBe(false);
  });

  it('rejects a concurrent export attempt while one is already running', async () => {
    useMapStore.getState().newMap(1, 1);
    const first = exportProject();
    await expect(exportProject()).rejects.toThrow(/already in progress/i);
    await first;
  });
});
```

- [ ] **Step 2: Run tests to verify they fail**

Run: `pnpm --filter @freeprot/editor-app test`
Expected: FAIL — `useProjectStore`/`exportProject` do not exist yet.

- [ ] **Step 3: Implement `useProjectStore.ts`**

Approach: minimal store, `{ isExporting: boolean; setExporting(value: boolean): void }`.

- [ ] **Step 4: Implement `exportProject.ts`**

```ts
export function exportProject(): Promise<Blob>;
```

Approach: if `useProjectStore.getState().isExporting` is already `true`, return `Promise.reject(new Error('Export already in progress'))` immediately — this single guard is what satisfies the concurrency test. Otherwise call `useProjectStore.getState().setExporting(true)`, read `useMapStore.getState().exportMapData()` **at this point, not earlier** (there is only one call site, so "reads live state" is a property of when this function runs relative to the caller's edits, not an extra mechanism), assemble a `ProjectBundle` (`maps: [mapData]`, `events: []`, `entities: useEntityPlacementStore.getState().listPlacements()`-derived entity defs placeholder for Fase 0 — actual per-entity-def storage is a Fase 1 concern once the asset editor exists; for Fase 0, `entities: []` is valid per Plan 2's "empty project" Review Focus item — `statDefs: { version: '0.1', defs: [] }`), call `await exportGame(bundle)`, then `setExporting(false)` in a `finally` block so a thrown error still clears the flag, and return the blob.

- [ ] **Step 5: Run tests to verify they pass**

Run: `pnpm --filter @freeprot/editor-app test` — Expected: PASS, all 3 new tests green.
Run: `pnpm -r run test` — Expected: every package across all five Fase 0 plans passes.
Run: `pnpm -r run typecheck` — Expected: exits 0 across the whole workspace.

- [ ] **Step 6: Manual verification (closes out Fase 0's smoke test from `intent.md`)**

- [ ] In the running editor (`pnpm --filter @freeprot/editor-app dev`), build one map, place two entities, author one dialog event with one Blockly block, click Export, confirm a `.zip` downloads.
- [ ] Extract the zip, confirm `maps/*.map.json` and `stats.json` are present and open as valid JSON.
- [ ] Time the whole exercise once with a user already familiar with the editor — target **under 30 minutes**, per `intent.md`'s Fase 0 smoke test.

- [ ] **Step 7: Commit**

```bash
git add apps/editor/src/state/useProjectStore.ts apps/editor/src/export/exportProject.ts apps/editor/tests/unit/export/exportProject.test.ts
git commit -m "feat(editor-app): add project export with live-state read and concurrency guard"
```
