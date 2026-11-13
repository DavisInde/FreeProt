# Fase 0 — Engine Core Design

> Design teknis buat Fase 0 FreeProt: editor map + runtime game browser dengan Blockly scripting. Terbaca langsung oleh AI agent buat scaffolding & implementation.

## Overview

Fase 0 bangun **inti engine + editor dasar**: user bisa bikin map 2D ber-tile dengan elevation, naruh placeholder karakter + NPC, atur behavior via Blockly, export game yang playable di browser dengan save/load. Aset visual masih placeholder (kotak warna, default tile) — asset editor beneran di Fase 1.

Doc ini dibaca pas mau scaffolding proyek atau implement modul. Audience: AI coding agent + Davis. Sumber otoritatif buat arsitektur, data model, dan verify step Fase 0.

## Why

Keputusan arsitektur yang dibuat di Fase 0 menentukan **apakah Fase 2 bisa capai kedalaman mekanik DoL-level** ([anti-goal #1 di `intent.md`](../../intent.md)). Kalau stat system cuma int/bool kayak RPG Maker klasik, nggak scale ke DoL. Kalau event system nggak support parallel/background, pregnancy-style state machine mustahil. Kalau artefak proprietary binary, AI agent nggak bisa bantu construct. Fase 0 MUST desain antisipatif, bukan "cukup buat Pokemon generik".

## Tech stack

Pilihan final (semua MUST version latest stable per 2026-11-13):

| Area | Pilihan | Alasan singkat |
|---|---|---|
| Language | TypeScript 5.5+, strict mode | Type safety ekstra penting karena artefak JSON banyak. |
| 2D runtime | Phaser 3 (v3.80+) | Mature 2D engine, tile-based first-class, scene/input/physics built-in. |
| Visual scripting | Blockly 11+ | Standard library, compile ke JS, extensible block definition. |
| Editor UI framework | React 18+ | Ekosistem UI matang buat tool kompleks (DnD, panel, modal). |
| Styling | Tailwind CSS 3+ | Pairs with React, konsisten. |
| Editor state | Zustand | Minimal boilerplate, TypeScript-friendly. |
| Build tool | Vite 5+ | Fast dev server, standard. |
| Test runner | Vitest | Vite-native, Jest-compatible API. |
| Package manager | pnpm 9+ | Fast, workspace-ready kalau nanti split jadi monorepo. |
| Data serialization | JSON + JSON Schema (ajv) | Machine-readable, validatable. |
| Save container | JSZip (single .zip file) | Bundle JSON + aset base64 jadi satu artefak portable. |

3D migration path (Fase 0.5+): Phaser 3 scene dibungkus dalam renderer abstraksi `Renderer2D` interface. Nanti `Renderer3D` pakai Three.js implementasi interface yang sama.

## Project structure

```
freeprot/
├── apps/
│   ├── editor/              # React editor app (dev tool)
│   │   ├── src/
│   │   │   ├── editors/     # map/, event/, entity/, project/
│   │   │   ├── panels/      # tile palette, layer, inspector
│   │   │   ├── state/       # Zustand stores
│   │   │   └── main.tsx
│   │   └── vite.config.ts
│   └── runtime/             # Game runtime (user's exported game runs here)
│       ├── src/
│       │   └── main.ts
│       └── vite.config.ts
├── packages/
│   ├── engine/              # Core engine (shared by editor + runtime)
│   │   ├── src/
│   │   │   ├── world/       # Map, Tile, TilesetRegistry, Elevation
│   │   │   ├── entity/      # Entity, Player, NPC, Movement, Collision
│   │   │   ├── event/       # EventSource, EventPage, Trigger, BlocklyRuntime
│   │   │   ├── stat/        # StatRegistry, VariableStore
│   │   │   ├── runtime/     # GameLoop, InputManager, Renderer2D
│   │   │   └── save/        # SaveSerializer, SaveStore
│   │   └── package.json
│   ├── blocks/              # Blockly block definitions + JS generators
│   │   └── src/
│   └── schema/              # JSON Schema definitions + validators
│       └── src/
├── pnpm-workspace.yaml
├── package.json
└── tsconfig.base.json
```

Monorepo via pnpm workspaces. `packages/engine/` dipakai editor (buat preview) + runtime (buat play).

## Modules

Setiap sub-module MUST punya `index.ts` yang expose public API eksplisit. Internal file MUST NOT di-import langsung dari luar package.

### `engine/world`
Map grid data + tileset lookup + elevation. **Public API:** `class World`, `class Tile`, `class TilesetRegistry`, `fn loadMap(json): World`, `fn canWalk(world, from, to): boolean`.

Elevation: tiap tile punya height integer. Perubahan elevation antar tile tetangga MUST ≤1 kalau via ramp/stair (tagged tile), MUST = 0 kalau tile biasa. Bukit = elevation gradient yang butuh ramp.

### `engine/entity`
Karakter, NPC, player. **Public API:** `class Entity`, `class Player extends Entity`, `class NPC extends Entity`, `fn moveEntity(entity, direction, world): MoveResult`.

Movement MUST check `world.canWalk` sebelum pindah. Placeholder sprite: `Entity` punya `spriteRef: string` yang di Fase 0 render sebagai kotak warna.

### `engine/event`
Trigger + multi-page event + Blockly execution. **Public API:** `class EventSource`, `class EventPage`, `type Trigger`, `class BlocklyRuntime`, `fn evaluatePageConditions(event, gameState): activePageIndex`.

**Trigger types** (MUST support di Fase 0): `onInteract` (player pencet action key di depan entity), `onStep` (player masuk tile), `onMapEnter` (map loaded), `onTimer` (interval), `parallel` (loop bg selama kondisi true).

**Multi-page:** satu event punya N pages dengan conditions (`stat==X`, `var>Y`, `item has Z`). Runtime evaluate kondisi top-down, pakai page pertama yang match. Null kalau nggak ada match (event nggak dieksekusi).

**Blockly runtime:** block user compile jadi JS string lewat `Blockly.JavaScript.workspaceToCode`. Runtime eval dalam sandbox `Function()` dengan context object yang expose engine API (move, setStat, showDialog, dll.). MUST NOT eval langsung di global scope.

### `engine/stat`
Stat system yang **bukan cuma int/bool**. **Public API:** `class StatRegistry`, `class VariableStore`, `type StatDef`, `type StatValue`.

Stat types yang MUST didukung: `number`, `boolean`, `string`, `object` (nested JSON), `array`. Object/array jadi kritis buat state machine kompleks (pregnancy, relationship history, dll.).

Scope: `global` (per-save), `local` (per-event, mirip RPG Maker self-switch), `persistent` (lintas save, mirip NG+).

### `engine/runtime`
Game loop + input + render. **Public API:** `class GameLoop`, `class InputManager`, `interface Renderer2D`, `class PhaserRenderer2D implements Renderer2D`.

InputManager MUST support keyboard (arrow keys + WASD + Space/Enter buat action). Touch control di Fase 3.

Renderer abstraksi: `Renderer2D` interface = `drawTile`, `drawEntity`, `drawText`, `fadeIn/Out`. Phaser implementation di `PhaserRenderer2D`. Memungkinkan swap ke Three.js di Fase 0.5 tanpa touch game logic.

### `engine/save`
Serialization + persistence. **Public API:** `class SaveSerializer`, `class SaveStore`, `fn exportGame(project): Blob` (zip).

Save state format = JSON. SaveStore MUST support `localStorage` (slot-based) + manual file import/export. Export game = bundle zip berisi semua map.json, event.json, stat-def.json, asset placeholder.

## Data model

Semua artefak MUST valid JSON terhadap schema di `packages/schema/`.

**Map (`<map-id>.map.json`):**
```json
{
  "version": "0.1",
  "id": "town-square",
  "size": { "width": 30, "height": 20 },
  "layers": [
    { "name": "ground", "type": "tile", "data": [[12, 12, 13, ...]] },
    { "name": "elevation", "type": "height", "data": [[0, 0, 1, 1, ...]] },
    { "name": "collision", "type": "mask", "data": [[0, 0, 1, ...]] }
  ],
  "tilesetRefs": ["default-grass", "default-stone"],
  "entityPlacements": [
    { "entityId": "npc-shopkeeper", "x": 5, "y": 10 }
  ],
  "eventRefs": ["event-npc-shopkeeper-interact"]
}
```

**Event (`<event-id>.event.json`):**
```json
{
  "version": "0.1",
  "id": "event-npc-shopkeeper-interact",
  "trigger": { "type": "onInteract", "entityId": "npc-shopkeeper" },
  "pages": [
    {
      "id": "page-first-meet",
      "conditions": [{ "stat": "metShopkeeper", "op": "eq", "value": false }],
      "blocklyXml": "<xml xmlns='https://developers.google.com/blockly/xml'>...</xml>",
      "compiledJs": "ctx.showDialog('Hi, selamat datang!'); ctx.setStat('metShopkeeper', true);"
    }
  ]
}
```

**Save (`save-slot-<n>.json`):**
```json
{
  "version": "0.1",
  "savedAt": "2026-11-13T07:30:00.000Z",
  "currentMap": "town-square",
  "player": { "x": 5, "y": 10, "facing": "south" },
  "stats": { "metShopkeeper": true, "gold": 100 },
  "variables": { "questLog": [...] },
  "eventStates": { "event-npc-shopkeeper-interact": { "activePage": "page-first-meet" } }
}
```

**Stat def (`stats.json`):**
```json
{
  "version": "0.1",
  "defs": [
    { "name": "gold", "type": "number", "scope": "global", "default": 0 },
    { "name": "metShopkeeper", "type": "boolean", "scope": "global", "default": false },
    { "name": "questLog", "type": "array", "scope": "global", "default": [] }
  ]
}
```

## Contract

- Semua modul di `packages/engine/` MUST punya `index.ts` yang eksplisit export public API. Internal MUST NOT di-import cross-package.
- Semua artefak user (map, event, stat-def) MUST valid terhadap JSON Schema di `packages/schema/`.
- Artefak MUST plain JSON (no base64/binary selain asset); SaveSerializer MAY wrap jadi .zip.
- Blockly-compiled JS MUST dijalankan via `new Function(ctxArgs, body)`, MUST NOT via `eval()` global.
- `Renderer2D` interface MUST stable di Fase 0; `PhaserRenderer2D` MAY punya detail implementasi Phaser, tapi public API MUST interface-only.
- TypeScript strict mode MUST enabled (`"strict": true`, `"noUncheckedIndexedAccess": true`).
- Setiap file di `packages/engine/src/*` MUST punya test di `tests/unit/` (co-located directory structure).
- Commit yang modif `packages/engine/` MUST pass `pnpm vitest run` + `pnpm tsc --noEmit` sebelum merge.

## Verify

Fase 0 complete ketika semua ini PASS:

- [ ] `pnpm install && pnpm --filter editor dev` buka editor di browser.
- [ ] User bisa bikin map baru di editor, paint tile, naik-turunin elevation lewat tool.
- [ ] User bisa drag placeholder entity ke map dan save map ke JSON.
- [ ] User bisa buka Blockly workspace buat entity, susun block, save event ke JSON.
- [ ] `pnpm --filter editor export` menghasilkan zip game yang portable.
- [ ] Zip game di-extract + `pnpm --filter runtime preview <path>` boot game di browser.
- [ ] Movement arrow-key jalan, collision check jalan, elevation walk-rule jalan (cuma via ramp/stair).
- [ ] Trigger `onInteract` jalan — player pencet Space di depan NPC → dialog muncul.
- [ ] Save/load slot bisa diisi via menu game, state terjaga setelah reload.
- [ ] `pnpm vitest run` pass di `packages/engine/`.
- [ ] `pnpm tsc --noEmit` pass di seluruh workspace.
- [ ] Smoke test target intent.md ter-capai: demo (1 map + 2 NPC + 1 dialog + 1 trigger event) dibangun <30 menit oleh user familiar.

## Boundaries

### ✅ Always
- Expose data layer-first: schema → runtime interface → implementation.
- Co-locate test file (`*.test.ts`) dengan source file.
- Pakai discriminated union untuk event trigger / page condition (ketimbang string typing).

### ⚠️ Ask first
- Nambah dependency di luar tech stack table.
- Break public interface di `packages/engine/` setelah ada caller di editor/runtime.
- Introduce state di luar `state/` (Zustand stores) di editor.

### 🚫 Never
- Import antar package via relative path lintas workspace (MUST pakai package name).
- `eval()` string user tanpa `Function` sandbox.
- Simpan Blockly state sebagai base64 blob yang nggak bisa di-diff git.

## Open questions

Keputusan yang belum final — harus dijawab pas implement module terkait.

1. **Block granularity** — low-level primitive confirmed, tapi berapa block "high-level convenience" boleh ada (contoh: `moveNpcToPoint` single-block vs 5-block sequence)? Keputusan: start low-level, add convenience hanya kalau pola muncul 3x di Fase 2.
2. **Tile size** — 32×32 atau 16×16 default? Keputusan: default 32×32, tapi project-configurable di `project.json`.
3. **Collision resolution** — tile-based (per-grid-cell) atau sub-tile (pixel-ish)? Keputusan: tile-based di Fase 0 (simpler), sub-tile di Fase 2 kalau game perlu.
4. **Pathfinding** — A* built-in atau tinggal manual? Keputusan: A* utility di `world/`, tapi default NPC movement tetap manual block-scripted.
5. **Blockly serialization** — XML (default lama) atau JSON (default baru v10+)? Keputusan: JSON (support v11 standar, lebih gampang di-diff).

## Not included

- Asset editor / sprite editor / tile texture generator → Fase 1 spec.
- Mobile UX / responsive layout → Fase 3 spec.
- AI content generation integration → Fase 3 spec.
- 3D renderer implementation → Fase 0.5 sub-spec setelah 2D solid.
- Marketplace / multiplayer → luar roadmap.

## References

- [`intent.md`](../../intent.md) — product vision + success criteria sumber
- [`AGENTS.md`](../../AGENTS.md) — agent rules + content boundary
- [`docs/meta/writing-executable-docs.md`](../meta/writing-executable-docs.md) — doc-writing formula (pattern dokumen ini)
- [Phaser 3 docs](https://phaser.io/phaser3)
- [Blockly developer guide](https://developers.google.com/blockly)
- [JSON Schema spec](https://json-schema.org/)
