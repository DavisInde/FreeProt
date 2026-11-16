# FreeProt — Intent

> Produk "kenapa" & "untuk siapa". Durable. Agent rules di [`AGENTS.md`](./AGENTS.md); design teknis per-fase di `docs/specs/`.

## Overview

**FreeProt** adalah 2D RPG yang **meniru kedalaman mekanik DoL (Degrees of Lewdity) dan meng-upgrade** — visual, UX, kualitas kode — ditulis **langsung dari nol, tanpa engine/builder generik**. Ada 3 fase: Fase 1 bikin game-nya langsung, Fase 2 bikin tooling authoring buat percepat produksi aset, Fase 3 extend ke mobile + AI generation.

## Why

Tool yang udah ada punya trade-off bikin frustrasi:

| Tool | Masalah |
|---|---|
| RPG Maker (MV/MZ) | Event matang, tapi UX form-based; extend butuh plugin JS/Ruby terpisah. |
| Smile Game Builder | Visual + 3D-ready, tapi mekanik stuck di template JRPG klasik. |
| Godot / Unity | Full power, tapi overhead belajar engine umum buat sesuatu yang scope-nya udah jelas sempit. |
| DoL (Twine/SugarCube) | Mekanik sangat dalem, tapi 100% teks, zero visual. |

Dulu rencananya bikin builder generik dulu (Fase 0) baru game di atasnya — ternyata itu risiko klasik "energi habis di tooling, game nggak kesentuh" (lihat Anti-goals). Keputusan sekarang: **skip builder/engine generik sepenuhnya**, tulis game-nya langsung sebagai kode — kontrol penuh, nggak kejebak di abstraksi yang belum tentu kepake. Tooling authoring (Fase 2) menyusul buat percepat kerja berulang (aset, bukan gameplay logic), bukan prasyarat.

## Pengguna

- **Primary — Davis** (human developer). Default desain ke "gampang di-maintain & di-extend sendiri" — bukan "gampang dipake orang lain", karena ini bukan produk builder buat didistribusikan.
- **Primary — AI coding agent** (Claude Code, OpenCode, atau sejenis). Davis pakai kombinasi tool ini; kode dan data game MUST tetap plain text/file biasa (bukan format proprietary) biar agent manapun bisa baca & edit tanpa tool khusus.
- Nggak ada target pengguna sekunder (hobby/indie dev lain) — ini proyek personal, bukan produk yang didistribusikan ke orang lain.

## Fase

### Fase 1 — Clone & upgrade DoL (from scratch, no engine)

Tulis game 2D yang **meniru kedalaman mekanik DoL dan meng-upgrade** (visual, UX, kualitas kode) — langsung sebagai kode, tanpa builder/engine generik di bawahnya. Bukan port, bukan 1:1, bukan "lite". Mekanik, kontroversi, dan nuansa konten MAY se-dalam/se-liar DoL. Aset boleh placeholder/manual dulu; tooling Fase 2 percepat produksi aset belakangan, bukan prasyarat buat mulai.

**Fase 1 complete ketika setiap item berikut PASS:**

- [ ] ≥1 kota dengan ≥5 lokasi terjelajahi via arrow-key.
- [ ] ≥3 NPC named dengan sistem relationship (stat yang berubah based on interaksi).
- [ ] ≥1 ekonomi loop (dapet uang → beli item/service → naikin skill → income naik).
- [ ] ≥1 encounter system (random atau scripted) dengan combat atau skill check.
- [ ] Save/load progress game jalan; save state = file JSON/YAML (bukan proprietary binary), biar AI agent bisa ikut baca/modif tanpa tool khusus.
- [ ] Playthrough demo bisa diselesaikan dalam 1–2 jam.

### Fase 2 — Authoring tools

Tools buat **bikin, import, generate** aset visual (sprite karakter, furniture, tile terrain) dan percepat kerja berulang di Fase 1. Scope-nya "bantu Davis sendiri kerja lebih cepat", bukan produk builder buat orang lain. OpenCode (atau AI coding agent lain) MAY ikut campur generate/manipulate aset di fase ini.

**Fase 2 complete ketika setiap item berikut PASS:**

- [ ] Import sprite image · tile texture · tileset dari file lokal atau URL.
- [ ] Manual sprite editor: bikin sprite dari nol dengan template animasi standar (idle, walk, run, interact, ...), frame-by-frame editing.
- [ ] Manual tile editor: bikin terrain texture dari nol (air, lava, rumput, path, batu, dll.) dengan support animated tile + auto-tile (edge yang respons tetangga).
- [ ] AI-assisted generation: dari prompt teks atau image referensi → sprite/tile/animation frames. Import aset partial → AI (atau manual) lengkapin jadi set animasi/tileset lengkap.
- [ ] Character body customization: slider (tinggi, build, muscle, body-part size) langsung reflect di sprite. Baseline MUST adult; MUST NOT age-progression.
- [ ] Dynamic body change: stat in-game (muscle dari training, weight, pregnancy state) → sprite auto-update pake morph/layer system.
- [ ] Clothing layer system: outfit di atas base body, state exposure/damage (robek, basah, dll.) direflect visual.
- [ ] Aset yang dihasilkan tooling Fase 2 langsung kepake di kode game Fase 1 (format file biasa — PNG/sprite-sheet/JSON — bukan proprietary lock-in), tanpa konversi manual ribet.

### Fase 3 — Mobile + AI content generation

Extend game ke mobile + perdalam integrasi AI. Scope detail direview setelah Fase 1 (game inti) selesai — nggak nunggu Fase 2 kelar, karena Fase 2 cuma akselerator produksi aset, bukan blocker.

**Working scope (masih kasar):**

- Mobile-native UX: touch control, responsive layout, offline-first, playable di HP.
- AI content generation: narrative, dialog, quest, deskripsi lokasi. MUST writer-assist mode, MUST NOT auto-generate penuh tanpa review.

## Mekanik gameplay in-scope

Mekanik yang MAY diimplementasi di Fase 1 (bisa mulai pake aset placeholder/manual, nggak nunggu Fase 2):

- **Clothing exposure / damage** sebagai stat sosial (penalty rep di kota, bonus di konteks lain). Makin smooth kalau ada layered clothing tool dari Fase 2, tapi Fase 1 bisa mulai dengan aset manual.
- **Adult body customization**: slider character creator + sprite reflection. Morph-capable sprite dari Fase 2 mempercepat, bukan prasyarat.
- **Dynamic body change** via training/stat/event (muscle, weight, pregnancy). Adult baseline, MUST NOT age-progression.
- **Relationship / corruption** sebagai stat abstract.
- **Economy** yang mencakup variasi job, termasuk "adult jobs" sebagai mekanik ekonomi dengan narasi fade-to-black/implikasi. Prose eksplisit MUST ditulis oleh Davis sendiri (lihat [`AGENTS.md`](./AGENTS.md) rule #2).

Semua mekanik di atas MUST comply dengan [`AGENTS.md`](./AGENTS.md) rule #1 (no age-coding) + #2 (no explicit prose authored by the agent).

## Non-goals (product-level)

- Multiplayer / networking.
- Engine/builder generik buat orang lain pakai — ini bukan Unity/Godot/RPG-Maker competitor, dan bukan produk yang didistribusikan.
- Marketplace / cloud asset sharing.

## Anti-goals

Kalau ini kejadian = proyek gagal walaupun teknisnya "jalan":

- Energi habis bikin tooling Fase 2 duluan sebelum Fase 1 (game inti) punya konten yang jalan end-to-end — kebalikan dari risiko lama (dulu takut kejebak di engine Fase 0; sekarang risikonya kejebak di tooling aset).
- Sprite/tile editor Fase 2 too complex — user harus belajar 3D modeling atau animasi profesional buat bikin karakter standar.
- Data game (save file, stat def, dsb.) jadi proprietary binary / format ketat — AI agent susah bantu baca/modif.

## Boundaries

Ringkasan untuk cross-reference. Rule detailed + enforcement di [`AGENTS.md`](./AGENTS.md).

### ✅ Always
- Build adult-baseline character systems, relationship/corruption stats, exposure/pregnancy mechanics — semua aman.
- Pisahkan "kode game" (Fase 1) dari "tooling authoring" (Fase 2) sebagai dua concern terpisah, tapi nggak saling blocking satu sama lain.

### ⚠️ Ask first
- Introduce named character — konfirmasi adult framing ke Davis.
- Design mekanik yang bergantung ke body state dinamis — pastikan baseline adult dulu.

### 🚫 Never
- Build age-progression mekanik (child → adult).
- Author explicit sexual prose (agent's output).
- Edit `docs/project-reference/degrees-of-lewdity/`.

## Not included

Doc ini nggak cover:

- Rules per-session / enforcement → [`AGENTS.md`](./AGENTS.md).
- Design teknis per-fase (arsitektur modul, data model, tech stack version) → `docs/specs/YYYY-MM-DD-<topic>.md`.
- Doc-writing formula → [`docs/meta/writing-executable-docs.md`](./docs/meta/writing-executable-docs.md).

## References

- [`AGENTS.md`](./AGENTS.md) — agent rules + content boundary enforcement
- [`docs/meta/writing-executable-docs.md`](./docs/meta/writing-executable-docs.md) — doc-writing formula (pattern dokumen ini)
- `docs/project-reference/degrees-of-lewdity/` — study-only reference (gitignored, read-only enforced via `.claude/settings.json`)
