# Tech Stack Decision — Fase 1

> Kenapa Phaser 4, bukan PixiJS/Excalibur/Kaplay. Ditulis biar keputusan ini nggak perlu didebat ulang tiap kali mulai coding.

## Konteks

Fase 1 = clone-and-upgrade DoL, dikode langsung dari nol, tanpa engine/builder generik di bawahnya (lihat `intent.md`). Davis solo dev, mau belajar coding lagi, target jangka panjang (proyek skalanya besar — puluhan lokasi, puluhan NPC, sistem stat/relationship dalam). Keputusan stack di sini jadi fondasi — ganti stack di tengah jalan mahal, jadi worth diputuskan pelan-pelan sekali di awal.

## Opsi yang dipertimbangkan

Riset (lewat agent fork + WebSearch, November 2026) membandingkan 5 kandidat: Phaser 4, Phaser 3, PixiJS 8, Excalibur.js, Kaplay. Kaplay di-drop duluan — benchmark render-nya nggak scale ke "ratusan lokasi, puluhan NPC" yang jadi target Fase 1. Tersisa 3 kandidat serius.

### 1. Phaser 4 — framework lengkap *(dipilih)*

Rilis April 2026. TypeScript port dari Phaser 3 dengan API yang nyaris identik tapi full type-safe. Satu paket berisi scene manager, physics (Arcade + Matter), tilemap loader (Tiled native), input handling (keyboard/gamepad/pointer), tweening, audio, particle system.

- **Pro**: semua yang dibutuhin RPG tile-based udah ada, satu API style konsisten, dokumentasi paling lengkap di antara semua framework HTML5.
- **Con**: bundle gede (345 KB gzip untuk full build), API surface besar jadi ada learning curve.
- **Community**: paling aktif, vendor backing resmi (Phaser Studio), paling banyak dipakai di 500+ proyek game browser yang jadi basis benchmark 2026.

### 2. Excalibur.js — TypeScript-first, actor/scene model

Dibangun dari nol pakai TypeScript (bukan port dari JS lama kayak Phaser). Pattern-nya mirip Unity/Godot — actor-based, class-based, builtin physics + collision groups + dev tool.

- **Pro**: kode lebih "modern TypeScript", clean class hierarchy, cocok kalau pengen struktur ketat dari hari pertama.
- **Con**: komunitas jauh lebih kecil, tutorial dan contoh kasus sedikit — kalau stuck, lebih susah cari referensi.
- **Community**: aktif tapi niche.

### 3. PixiJS v8 — pure renderer

Bukan framework game — murni rendering engine (WebGL2 + experimental WebGPU). Nggak ada scene manager, input handler, tilemap, physics, atau audio bawaan; semua itu harus ditambah sendiri lewat library terpisah (`pixi-tilemap`, `matter-js`, `howler.js`, dst.) atau dibikin sendiri dari nol.

- **Pro**: 3x lebih kecil bundle-nya (~150 KB gzip core), ~2x lebih cepat buat raw sprite throughput (bullet-hell, particle rain skala puluhan ribu sprite).
- **Con**: semua infrastruktur game harus dirakit sendiri — risiko "energi habis bikin tooling, game nggak kesentuh" (anti-goal yang udah pernah kejadian di rencana Fase 0 lama).
- **Community**: sangat aktif, dipakai banyak studio browser game profesional yang butuh kontrol render penuh.

## Keputusan: Phaser 4

**Alasan utama**: proyek ini RPG tile-based dengan ratusan lokasi dan puluhan NPC — bottleneck-nya bukan di raw rendering performance, tapi di *waktu buat nulis konten game*. Phaser 4 udah nyediain scene manager, tilemap loader, dan input handling dari kotak; PixiJS makin kita pakai, makin kita harus rakit infrastruktur sendiri sebelum bisa mulai nulis satu baris pun gameplay logic DoL.

**Runner-up resmi: Excalibur.js.** Kalau ternyata di tengah jalan Davis lebih suka gaya TypeScript yang lebih strict/class-based dan nggak keberatan dokumentasi yang lebih tipis, Excalibur adalah pivot yang masuk akal — bukan pivot yang mahal, karena keduanya sama-sama "belum ada kode gameplay" di titik pivot.

### Kenapa bukan PixiJS — detail trade-off

Ini pertanyaan yang sempat didiskusikan terpisah ("lebih ringan mana?"), jawabannya nuanced:

| Metric | Phaser 4 (full) | PixiJS 8 (core only) |
|---|---|---|
| Bundle gzip | 345 KB | ~150 KB |
| Raw sprite throughput | baseline | ~2x lebih cepat |
| 50k sprite, mixed scene | 20.0 ms (menang) | 23.0 ms |
| 50k sprite, particles | 19.9 ms (menang) | 21.4 ms |
| Scene manager / input / tilemap / physics / audio | built-in | harus tambah 5+ library terpisah |

PixiJS menang telak di bundle size dan di skenario "ribuan sprite polos bergerak" (bullet-hell, particle shooter). Tapi begitu kita tambahin library eksternal buat nyamain fitur Phaser (tilemap, physics, audio, tweening), bundle PixiJS kita bakal naik ke kisaran yang sama juga — cuma sekarang API-nya kepotong-potong jadi 5+ gaya berbeda yang masing-masing butuh di-maintain dan di-upgrade terpisah.

DoL-clone kita: RPG tile-based, paling banter 50-100 entity on-screen bareng, bukan bullet-hell. Nggak ada satupun kondisi di mana keunggulan PixiJS (bundle kecil ekstrem, throughput sprite ekstrem) jadi relevan buat kita.

**Sinyal kapan harus reconsider pivot ke PixiJS** (dicatat biar kalau kejadian, keputusan ini gampang direvisit):
- Ada scene dengan 10.000+ entity/particle bersamaan (unlikely buat RPG, tapi dicatat buat jaga-jaga).
- Load time di koneksi lambat jadi masalah nyata buat use case kita (kita nggak ship ke publik luas, jadi probabilitasnya rendah).

## Supporting stack

| Layer | Pilihan | Kenapa |
|---|---|---|
| Game framework | **Phaser 4** | Lihat di atas. |
| Build tool | **Vite 5** | Zero-config, HMR cepat, satu ekosistem sama Vitest. |
| Test runner | **Vitest 2** | Native Vite integration. |
| State management | **Zustand** | Ringan, TypeScript-first, nggak terikat React — semua stat/save-state game lewat sini, dipisah dari rendering. |
| Save/load format | **JSON via `idb-keyval` (IndexedDB)** | localStorage quota kecil + synchronous (bisa bikin main thread lag kalau save besar); IndexedDB async dan nggak ada limit praktis segitu. |
| Tilemap authoring | **Tiled Map Editor** (gratis, desktop) | Standar industri; Phaser 4 punya loader native buat format `.tmj`/`.tmx`. |
| Sprite atlas | **Free Texture Packer** (gratis, desktop) | Buat nge-pack sprite sheet + layered body parts nanti di Fase 2. |
| Linter/formatter | **Biome** | Satu binary, TypeScript-aware, jauh lebih cepat dari kombinasi ESLint+Prettier. |

## Not included

- Keputusan arsitektur modul internal (struktur folder `src/`, pattern scene transition, dsb.) — itu detail implementasi yang nongol natural di `02-learning-roadmap.md` dan spec teknis per-milestone.
- Keputusan soal body/sprite layering system — itu scope Fase 2 (authoring tools), bukan Fase 1.

## References

- [Phaser vs PixiJS (2026): Game Framework vs Renderer — generalistprogrammer.com](https://generalistprogrammer.com/comparisons/phaser-vs-pixijs)
- [Phaser vs Pixi.js: Renderer vs Game Framework Comparison (2025) — generalistprogrammer.com](https://generalistprogrammer.com/tutorials/phaser-vs-pixijs-renderer-comparison)
- [PixiJS vs Phaser: 2D Web Game Engines Compared — abratabia.com](https://www.abratabia.com/pixijs/pixijs-vs-phaser.php)
- [Phaser.js: How We Build 2D Games with JavaScript (2026) — seeles.ai](https://www.seeles.ai/resources/blogs/phaser-js-game-development-2026)
- [WebGL Libraries for 2D games: Comparison of Pixi and Phaser — fgfactory.com](https://fgfactory.com/webgl-libraries-for-2d-games)
- [Phaser 3 vs Phaser 4: What Changed — Phaser.io](https://phaser.io/news/2026/05/phaser-3-vs-phaser-4)
- [JS Game Rendering Benchmark (Phaser/Pixi/Excalibur/Kaplay/…) — GitHub](https://github.com/Shirajuki/js-game-rendering-benchmark)
