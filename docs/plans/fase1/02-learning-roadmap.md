# Learning Roadmap — Fase 1

> Panduan belajar step-by-step buat Davis sendiri, bukan plan eksekusi otomatis buat agent. Tujuannya dua: (1) bikin game-nya jalan, (2) otak nggak tumpul lagi soal coding. Tiap milestone dirancang supaya yang sebelumnya berdiri dulu sebelum lanjut — jangan loncat.

## Cara pakai dokumen ini

- Tiap milestone punya estimasi waktu kasar (asumsi kerja santai, bukan ngebut) dan "target skill" — itu yang penting dicapai, bukan sekadar nyelesein checklist.
- Kalau stuck di satu milestone lebih dari 2x estimasi waktunya, berhenti dan minta bantuan (ke Claude Code, OpenCode, atau forum) — jangan maksa sendirian sampai frustasi.
- Commit kecil tiap selesai satu langkah yang jalan. Jangan numpuk perubahan yang belum diverifikasi.

## Milestone 0 — Siapin environment (± ½ hari)

1. Install Node.js LTS 20+ dari nodejs.org.
2. Install pnpm: `npm install -g pnpm`.
3. Install VS Code + extension: **Biome** (official), **Error Lens**, **GitLens**.
4. Install **Tiled Map Editor** (mapeditor.org, gratis) — dipakai nanti di Milestone 6.
5. `pnpm create vite@latest freeprot --template vanilla-ts`.
6. `cd freeprot && pnpm install && pnpm dev` — pastikan browser kebuka dan halaman default Vite muncul.

**Target skill**: paham terminal dasar, ngerti isi `package.json`, bisa start/stop dev server tanpa panik.

## Milestone 1 — Hello Phaser (± 1 hari)

1. `pnpm add phaser` (cek versi stable terbaru di phaser.io/docs — di titik riset ini Phaser 4 baru rilis April 2026, jadi cek apakah sudah jadi default `latest` atau masih perlu tag spesifik).
2. Buang boilerplate Vite, sisain `index.html` + `main.ts`.
3. Buat `src/scenes/BootScene.ts` — satu `Phaser.Scene` yang render kotak warna di tengah layar.
4. Di `main.ts`, buat `Phaser.Game` yang load `BootScene`.

**Target skill**: paham lifecycle Phaser (`preload` → `create` → `update`), paham ES module import/export.

**Wajib dibaca penuh**: dokumentasi resmi "Getting Started with Phaser 4" di phaser.io/docs. Ini satu-satunya dokumen yang worth dibaca dari awal sampai akhir sebelum lanjut — sisanya cukup referensi pas butuh.

## Milestone 2 — Kamar pertama + input (± 2 hari)

1. Tambah `BedroomScene extends Phaser.Scene`.
2. Hard-code tilemap sederhana dulu (10×8 tile, 32px/tile = canvas 320×256) dengan tile berwarna — belum pakai Tiled, itu belakangan.
3. Spawn kotak biru di tengah sebagai placeholder player.
4. Tambah arrow-key handler: kotak gerak per-tile (grid-based, bukan smooth pixel-by-pixel dulu).
5. Collision sederhana: kotak nggak bisa masuk tile bertipe "wall".

**Target skill**: input handling dasar, grid math (`tileX = Math.floor(x / tileSize)`), collision check sederhana.

## Milestone 3 — Interaksi furniture (± 2 hari)

1. Tambah objek "bed" di koordinat tertentu dalam `BedroomScene`.
2. Kalau player di tile sebelah bed dan tekan Space → tampilkan dialog sederhana "Sleep? [Y/N]".
3. Kalau Y → pass waktu 8 jam → fade-out/fade-in sebagai transisi visual.
4. Bikin sistem waktu global sederhana: variable `hour`/`day`, fungsi helper buat advance waktu.

**Target skill**: pattern trigger interaksi ("player dekat objek + tekan tombol"), dialog UI paling dasar, mikir soal state yang hidup di luar satu scene (ini yang nanti resmi dipindah ke Zustand di Milestone 4).

## Milestone 4 — State management + save (± 3 hari)

1. `pnpm add zustand idb-keyval`.
2. Buat `src/state/playerStore.ts` — Zustand store berisi `hour`, `day`, `stress`, `control`, `fatigue`, `money` (atau stat starter lain yang relevan).
3. Semua perubahan stat (tidur, interaksi, dsb.) jalan lewat action di store ini — bukan variable lokal di scene.
4. Buat `src/state/saveSystem.ts` — serialize isi store jadi JSON, simpan ke IndexedDB. Load balik saat game boot.
5. Tombol save/load sederhana (satu slot dulu, nggak perlu multi-slot).

**Target skill**: pemisahan state dari rendering (pattern paling penting di seluruh roadmap ini — begitu ini "klik", sisanya jauh lebih gampang), async I/O, serialisasi JSON.

## Milestone 5 — Lokasi kedua + scene transition (± 2 hari)

1. Buat `MainHallScene` (desain ulang adult-reframe — lihat `03-dol-starting-locations.md` bagian Main Hall).
2. Di `BedroomScene`, tile "pintu" yang kalau diinteraksi → transisi scene ke `MainHallScene`.
3. Simpan posisi player + stat saat transisi scene, load balik begitu scene baru siap.

**Target skill**: pattern scene manager, menjaga state tetap konsisten lintas scene (ini kenapa Milestone 4 harus kelar duluan).

## Milestone 6 — Integrasi Tiled (± 2 hari)

1. Di Tiled Map Editor: bikin map pertama (bedroom) sebagai file `.tmj`.
2. Export JSON, load di Phaser lewat `this.load.tilemapTiledJSON(...)`.
3. Ganti bedroom hard-coded dari Milestone 2 dengan map hasil Tiled. Hasil visual boleh sama, tapi sekarang map bisa diedit tanpa recompile kode.

**Target skill**: asset pipeline eksternal, data-driven level design — ini kunci biar scale ke ratusan lokasi nggak jadi beban bikin manual satu-satu di kode.

## Milestone 7+ — Expand (nggak berurutan ketat)

Di titik ini sudah ada fondasi engine dasar yang jalan. Urutan selanjutnya fleksibel, sesuaikan sama bagian DoL mana yang mau di-clone duluan:

- **NPC system** — entity class + AI sederhana (patroli, bisa diinteraksi).
- **Dialog tree** — struktur percakapan branching berbasis JSON/data, bukan hard-code string di kode.
- **Stat-driven UI** — HUD yang reflect isi Zustand store secara real-time.
- **Encounter system** — trigger random berbasis tile-move atau waktu.
- **Layered body sprite** — paling berat secara teknis; sengaja ditunda sampai gameplay dasar (movement, interaction, save/load, 1 lokasi penuh) sudah solid. Ini juga irisan dengan scope Fase 2 (tooling), jadi nggak perlu buru-buru.

**Aturan umum sepanjang Milestone 7+**: satu fitur baru = satu commit kecil + satu verifikasi manual ("aku coba, hasilnya begini"). Hindari numpuk banyak perubahan yang belum pernah dites jalan.

## Not included

- Detail mekanik gameplay spesifik (stat formula, event trigger per-lokasi) — itu di `03-dol-starting-locations.md` buat referensi arsitektur, dan spec teknis per-fitur kalau nanti dibutuhin.
- Keputusan tech stack dan alasannya — `01-tech-stack-decision.md`.

## References

- `01-tech-stack-decision.md` — kenapa Phaser 4 + Zustand + Vite + IndexedDB
- `03-dol-starting-locations.md` — referensi arsitektur 3 lokasi awal yang jadi target clone Milestone 2–6
- [Phaser 4 official docs](https://phaser.io/docs) — rujukan API sepanjang roadmap
- [Tiled Map Editor](https://www.mapeditor.org/) — tool buat Milestone 6
