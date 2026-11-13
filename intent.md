# FreeProt — Intent

> Produk "kenapa" & "untuk siapa". Durable. Agent rules di [`AGENTS.md`](./AGENTS.md); design teknis per-fase di `docs/specs/`.

## Overview

**FreeProt** adalah RPG game builder web-based — pipeline lengkap dari aset sampai game yang bisa diplay, dengan block-scripting ala Blockly buat behavior logic. Target pengguna: human dev + AI agent. Ada 4 fase: Fase 0–1 bikin tool, Fase 2 bikin game pake tool itu, Fase 3 extend ke mobile + AI generation.

## Why

Tool yang udah ada punya trade-off bikin frustrasi:

| Tool | Masalah |
|---|---|
| RPG Maker (MV/MZ) | Event matang, tapi UX form-based; extend butuh plugin JS/Ruby terpisah. |
| Smile Game Builder | Visual + 3D-ready, tapi mekanik stuck di template JRPG klasik. |
| Godot / Unity | Full power, tapi nulis kode dari nol — bukan builder. |
| DoL (Twine/SugarCube) | Mekanik sangat dalem, tapi 100% teks, zero visual. |

Gap yang dituju: **game builder visual + block scripting + sprite pipeline terintegrasi**, cukup ekspresif buat gameplay sedalem DoL, dengan rendering 2D (3D menyusul), machine-readable artifact biar AI agent bisa ikut construct. Scope spesifik: RPG dengan stat/relationship/exploration yang dalem. Bukan Unity competitor.

## Pengguna

- **Primary — Davis** (human developer). Default desain ke "gampang dipake sendiri di Fase 2".
- **Primary — AI coding agent** (Claude Code, Gemini CLI, atau sejenis). Builder MUST expose setiap artefak (sprite, map, block script, stat def) sebagai data terstruktur machine-readable (JSON/YAML atau sejenis), bukan proprietary binary.
- **Secondary (nanti)** — hobby/indie dev JRPG. Bukan prioritas sampai Fase 2 selesai.

## Fase

### Fase 0 — Engine core

Editor map + runtime game. Placeholder sprite dulu (kotak warna, default tile) sambil nunggu Fase 1.

**Fase 0 complete ketika setiap item berikut PASS:**

- [ ] Editor jalan di Chrome stable terbaru + Firefox stable terbaru.
- [ ] Map 2D ber-tile dengan ketinggian; bidang miring/tangga MUST satu-satunya cara ubah elevation walkability.
- [ ] Placeholder karakter + NPC bisa ditaruh di map via editor UI.
- [ ] Behavior karakter/NPC diatur via Blockly workspace. Block library MUST support low-level primitive + custom block (reusable function).
- [ ] Game karya user di-export sebagai folder/zip yang bisa diplay di browser dengan movement arrow-key (↑↓←→).
- [ ] Save/load progress game jalan; save state = file JSON/YAML.
- [ ] Semua artefak builder (map, block script, stat def) tersimpan sebagai data terstruktur machine-readable — MUST bisa dibaca & dimodif oleh AI agent tanpa tool khusus.
- [ ] **Smoke test:** satu demo (1 map · 2 placeholder NPC · 1 dialog · 1 trigger event) dibangun dari nol dalam <30 menit oleh user yang udah familiar editor.

### Fase 1 — Asset editor + generator

Tool buat **bikin, import, generate** semua aset visual: sprite karakter, furniture, tile terrain. Terintegrasi dengan Fase 0.

**Fase 1 complete ketika setiap item berikut PASS:**

- [ ] Import sprite image · 3D model · furniture · tile texture · tileset dari file lokal atau URL.
- [ ] Manual sprite editor: bikin sprite dari nol dengan template animasi standar (idle, walk, run, interact, ...), frame-by-frame editing.
- [ ] Manual tile editor: bikin terrain texture dari nol (air, lava, rumput, path, batu, dll.) dengan support animated tile + auto-tile (edge yang respons tetangga).
- [ ] AI-assisted generation: dari prompt teks atau image referensi → sprite/tile/animation frames. Import aset partial → AI (atau manual) lengkapin jadi set animasi/tileset lengkap.
- [ ] Character body customization: slider (tinggi, build, muscle, body-part size) langsung reflect di sprite. Baseline MUST adult; MUST NOT age-progression.
- [ ] Dynamic body change: stat in-game (muscle dari training, weight, pregnancy state) → sprite auto-update pake morph/layer system.
- [ ] Clothing layer system: outfit di atas base body, state exposure/damage (robek, basah, dll.) direflect visual.
- [ ] Semua aset Fase 1 drop-in pake di Fase 0 engine tanpa konversi manual (import = done).

### Fase 2 — Game "clone-and-upgrade"

Pake engine Fase 0 + sprite pipeline Fase 1 buat bangun satu 2D JRPG yang **meniru kedalaman mekanik DoL dan meng-upgrade** (visual, UX, engine extensibility). Bukan port, bukan 1:1, bukan "lite". Mekanik, kontroversi, dan nuansa konten MAY se-dalam/se-liar DoL.

**Fase 2 complete ketika setiap item berikut PASS:**

- [ ] ≥1 kota dengan ≥5 lokasi terjelajahi via arrow-key.
- [ ] ≥3 NPC named dengan sistem relationship (stat yang berubah based on interaksi).
- [ ] ≥1 ekonomi loop (dapet uang → beli item/service → naikin skill → income naik).
- [ ] ≥1 encounter system (random atau scripted) dengan combat atau skill check.
- [ ] Playthrough demo bisa diselesaikan dalam 1–2 jam.

### Fase 3 — Mobile + AI content generation

Extend tool dan game ke mobile + perdalam integrasi AI. Scope detail direview setelah Fase 2.

**Working scope (masih kasar):**

- Mobile-native UX: touch control, responsive layout, offline-first, playable di HP.
- AI content generation: narrative, dialog, quest, deskripsi lokasi. MUST writer-assist mode, MUST NOT auto-generate penuh tanpa review.
- AI block scripting assistance: natural language → draft block sequence yang user tweak.

## Mekanik gameplay in-scope

Mekanik yang MAY diimplementasi di Fase 2, dan jadi persyaratan teknis di Fase 1:

- **Clothing exposure / damage** sebagai stat sosial (penalty rep di kota, bonus di konteks lain). → butuh layered clothing system di Fase 1.
- **Adult body customization**: slider character creator + sprite reflection. → butuh morph-capable sprite di Fase 1.
- **Dynamic body change** via training/stat/event (muscle, weight, pregnancy). Adult baseline, MUST NOT age-progression. → butuh dynamic sprite update di Fase 1.
- **Relationship / corruption** sebagai stat abstract.
- **Economy** yang mencakup variasi job, termasuk "adult jobs" sebagai mekanik ekonomi dengan narasi fade-to-black/implikasi. Prose eksplisit MUST ditulis oleh Davis sendiri (lihat [`AGENTS.md`](./AGENTS.md) rule #2).

Semua mekanik di atas MUST comply dengan [`AGENTS.md`](./AGENTS.md) rule #1 (no age-coding) + #2 (no explicit prose authored by the agent).

## Non-goals (product-level)

- Multiplayer / networking.
- Engine umum (Unity/Godot competitor).
- Marketplace / cloud asset sharing (bisa direview di Fase 3).

## Anti-goals

Kalau ini kejadian = proyek gagal walaupun teknisnya "jalan":

- Engine Fase 0 cuma mampu bikin game Pokemon generik; macet pas user mau mekanik lebih dalem (arsitektur stat/event nggak scale).
- Blockly workspace overwhelming — butuh 50+ block buat 1 NPC sederhana (level abstraksi block salah).
- Sprite editor Fase 1 too complex — user harus belajar 3D modeling atau animasi profesional buat bikin karakter standar.
- Representasi artefak jadi proprietary binary / ketat — AI agent susah bantu construct.
- Energi habis di Fase 0–1 sampai Fase 2 nggak kesentuh.

## Boundaries

Ringkasan untuk cross-reference. Rule detailed + enforcement di [`AGENTS.md`](./AGENTS.md).

### ✅ Always
- Build adult-baseline character systems, relationship/corruption stats, exposure/pregnancy mechanics — semua aman.
- Pisahkan "builder platform" (netral) dari "game content" (Davis's authorship).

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
