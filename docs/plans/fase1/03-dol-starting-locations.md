# Analisis Arsitektur: 3 Lokasi Awal DoL

> Referensi arsitektur buat clone-and-upgrade Fase 1. Scope-nya mekanik — nama objek, trigger, efek stat, navigasi. **Nggak ada prose/narasi/dialog yang dikutip** dari sumber, sesuai `AGENTS.md` rule soal `docs/project-reference/degrees-of-lewdity/`. Line reference dikasih kalau mau baca source aslinya langsung.

Semua passage ada di `docs/project-reference/degrees-of-lewdity/game/overworld-town/loc-home/`.

## Kenapa 3 lokasi ini

Bedroom adalah starting location resmi di DoL (`StoryInit` → `Bedroom`). Main Hall dan Garden adalah dua exit langsung dari Bedroom — jadi ini "first playable loop" minimal yang mesti berdiri duluan sebelum nambah lokasi lain. Implementasi Milestone 2-6 di `02-learning-roadmap.md` target-nya ya 3 lokasi ini.

---

## Lokasi 1 — Bedroom (starting location)

**File**: `main.twee:1` (passage `:: Bedroom`)
**State saat masuk**: `$outside = 0`, `$location = "home"`, `$bus = "home"`.

### Furniture

| Nama internal | Default | Customizable | Interaksi |
|---|---|---|---|
| `wallpaper` | plain/bleak wall | ya (17 preset) | Flavor text + beberapa trait trigger (contoh: trait tertentu → thought khusus) |
| `desk` + `chair` | ada default | ya | Study (`$study = 1`) → naikin skill subject tertentu based on `$phase`; juga nampilin opsi "desk options" |
| `bed` | ada default | ya (tier "comfy") | **Sleep** → pass waktu panjang + stat regen + kemungkinan random event. **Masturbate** (kalau bed tier comfy) → stress turun, arousal naik |
| `wardrobe` | ada default | ya | Buka → passage ganti baju, nggak makan waktu |
| `mirror` | ada default | tidak | Buka → cek tampilan karakter; ada beberapa rare event kondisional (jam tertentu + state tertentu) |
| `windowsill` | optional | ya | Flavor only |
| `poster` | optional | ya (4 preset + custom) | Flavor only |
| `decoration` | optional | ya | Flavor only |
| `owlplushie` | optional | — | Rangkaian event "camera" tersembunyi — mekanik stalker/surveillance |

### Event hook otomatis saat masuk Bedroom

- NPC teman serumah kondisional leave event (kalau state tertentu + bukan malam).
- Reset binding/restraint kalau ada flag aktif.
- Study scene kalau `$study = 1`.
- **Stress overflow** (`$stress >= $stressmax`) → forced passout event + time skip.
- Event musiman (Christmas, dll.) kalau tanggal cocok.
- Note/pesan kondisional dari NPC tertentu kalau beberapa relationship stat di atas threshold.
- Rare RNG event di kondisi waktu tertentu (blood moon dsb.).

### Navigasi (digerbang oleh level exposure `$exposedRaw`)

**State normal**: akses ke Bathroom, Kitchen (1 menit), kamar NPC teman, Main Hall (1 menit), dan "sneak out" lewat Garden Fence.

**State exposed** (nggak pakai baju/pakaian tertentu): akses navigasi dibatasi berdasarkan skill `exhibitionism` + waktu hari. Mekanik umum: skill cukup → link tetap muncul dengan efek stat tertentu; skill kurang → pesan blokir + balik ke wardrobe.

### Catatan reframe (AGENTS.md rule #1 — no age-coding)

Karakter utama di source DoL berstatus pelajar sekolah menengah. Buat clone adult-only:

- **"School" → "university/vocational training".** Jadwal weekday siang tetap dipakai sebagai constraint ekonomi (jam kerja terbatas karena kuliah), cuma framing institusinya diganti.
- **Mekanik owl plushie/stalker camera** bisa di-adopt apa adanya — ini trope stalker dewasa-ke-dewasa, nggak age-coded secara inheren.
- **Guardian/landlord figure** ("Bailey" di source) → reframe jadi landlord/debt collector. Mekanik rent mingguan identik, cuma framing hubungannya diganti dari "orphanage keeper-orphan" ke "landlord-tenant".

---

## Lokasi 2 — Main Hall (→ reframe: Apartment Lobby / Shared House Common Area)

**File**: `main.twee:2365` (passage `:: Orphanage`)
**State saat masuk**: `$outside = 0`, `$location = "home"`.

### Fitur statis

Deskriptif, bukan interaktif langsung: flavor text berbasis waktu hari (orang beraktivitas siang, sepi malam, dst.), poster dinding yang muncul kondisional lewat quest tertentu, dekorasi musiman.

### Event hook (hub lokasi — paling banyak event, dievaluasi berurutan tiap kunjungan)

Main Hall adalah **hub**, jadi daftar kondisi event-nya panjang dan dievaluasi top-down (mirip pattern multi-page event di RPG Maker — kondisi pertama yang match, itu yang jalan):

1. Cek tagihan/rent jatuh tempo → dialog/konfrontasi paksa.
2. Cek rent overdue parah → event konfiskasi barang.
3. Cutscene reuni kalau player sempat "hilang" (absen lama).
4. Event ketemu NPC tak sengaja (probabilistic, dibatasi 1x per hari), kondisinya: state pakaian tertentu.
5. Info drop dari NPC lain soal kondisi NPC tertentu yang sedang nggak terlihat.
6. Notifikasi/plot terkait "player dianggap hilang" kalau lama nggak pulang.
7. Event kick-off hubungan dengan NPC tertentu (relationship arc pertama), dibatasi jam tertentu dan bukan jam kuliah/sekolah.
8. Subplot penyelundupan/pelanggaran aturan oleh NPC lain.
9. Event musiman (Christmas/Halloween/Valentine).
10. Event lintas-lokasi (NPC nawarin pindah tempat tinggal, dst.).
11. **Random daily event pool** — kalau nggak ada kondisi spesial lain yang match, jalanin satu event random dari pool harian (dibatasi 1x per hari, jam tertentu).

### Navigasi dari Main Hall

- Garden (1 menit)
- "Bailey's Office" / kantor landlord (1 menit) — tempat pembayaran rent + titik konfrontasi
- Kitchen (1 menit)
- Loft/ruang lain kondisional (1 menit, tergantung quest state)
- Balik ke Bedroom (via widget navigasi)

### Catatan reframe

- NPC-NPC lain di hub ini → reframe jadi "tetangga/teman serumah" (bukan "anak panti").
- Landlord figure dengan mekanik rent mingguan ketat → clone apa adanya, cuma framing-nya adult-to-adult (landlord-tenant, bukan guardian-ward).
- Sistem stat relationship (trauma/love/dominance per-NPC) di balik event-event ini adalah desain yang bagus dan layak diclone langsung — ini bukan konten yang perlu direframe, cuma karakter-karakternya yang perlu dipastikan unambiguously adult.

---

## Lokasi 3 — Garden (→ reframe: Back Courtyard / Apartment Garden Plot)

**File**: `garden.twee:1` (passage `:: Garden`)
**State saat masuk**: `$outside = 1`, `$location = "home"`.

### Fitur (dengan sub-state dinamis)

| Nama | Trigger kondisi | Mekanik |
|---|---|---|
| **Flower bed** (default) / **Greenhouse** (upgrade) | upgrade tercapai lewat quest tertentu | Sistem **plot**: tiap plot punya `stage` (0-6), `water` (ya/tidak), `plant` (jenis). Butuh disiram + waktu berlalu → tumbuh jadi crop. Crop bisa dijual (economy loop). |
| **Pond/mata air** | progress konstruksi quest tertentu | Konstruksi multi-tahap dengan timer. Kalau selesai → area tanah lembab, cocok buat crop tertentu. |
| **Pagar/semak pembatas** | selalu ada | Rute "sneak out" ke luar — bisa diakses lewat skill gate tertentu. |
| **Sumur** | kondisional (quest tertentu) | Turun → akses ke jaringan lokasi lain (sub-quest terpisah). |

### Event hook (RNG harian/mingguan)

- Event bonding dengan NPC tertentu (dibatasi mingguan, kondisi: cuaca + lokasi NPC + relationship stat threshold) — pilihan respon player jadi cabang outcome berbeda.
- NPC bantuin nyiram tanaman (one-time, kondisi relationship tertentu).
- Event "pencurian crop" oleh NPC lain (dibatasi mingguan, kondisi stat sosial tertentu rendah) — player bisa pilih respon (maafkan/lapor/konfrontasi).
- Aksi "berjemur" (selalu tersedia siang + cuaca cerah) — stress turun, ada efek sampingan kosmetik (tanning).
- Sub-passage manajemen plot (tanam/panen) — nggak makan waktu game.

### Navigasi dari Garden

- Sub-lokasi flower bed/greenhouse (plot management).
- **Climb fence → area luar** (exit pertama ke "dunia luar" dari rumah). **Catatan penting**: di source, exit pertama ini memicu scripted encounter tutorial yang isinya adalah percobaan pelecehan seksual — dipakai buat ngenalin mekanik combat/struggle DoL ke player baru.
- Balik ke Main Hall (1 menit).
- Turun sumur (kondisional, quest tertentu).

### Catatan reframe (AGENTS.md rule #2 — no explicit prose by agent)

**Fence → area luar tutorial encounter** ini yang paling perlu didesain ulang, bukan sekadar di-reframe kata-katanya. Source-nya pakai scripted assault sebagai cara ngenalin sistem encounter/stat ke player. Buat clone:

- **Struktur mekaniknya boleh dipertahankan** — scripted first-encounter yang ngenalin encounter system + stat UI pas player pertama kali keluar rumah.
- **Skenarionya harus didesain ulang oleh Davis** — opsi non-sexual: percobaan jambret, debat jalanan, atau momen netral lain yang tetap ngenalin mekanik choice/stat-check tanpa sexual content. Kalau nanti Davis sendiri mau nulis skenario yang lebih eksplisit/kontroversial di titik manapun di game, itu domain Davis sendiri (rule #2 — `AGENTS.md`), bukan sesuatu yang di-generate otomatis sebagai default.
- Farming/plot system di garden sendiri — aman, nggak ada konten yang perlu direframe, bisa langsung diadopsi strukturnya.

---

## Diagram navigasi

```
┌───────────────────────────────────────────────────┐
│                     BEDROOM                        │
│  bed · wardrobe · desk · mirror · owlplush         │
│  → Sleep · Study · Masturbate · Ganti baju         │
└──┬──────────────────┬────────────────────┬─────────┘
   │ 1 menit           │ 1 menit            │ sneak out
   ▼                   ▼                    ▼
┌─────────┐    ┌──────────────┐      ┌─────────────────┐
│BATHROOM │    │  MAIN HALL   │      │  GARDEN FENCE   │
│ Mandi · │    │ (hub, 11     │      │ → area luar     │
│ Sikat   │    │  kondisi     │      │ (world entry,   │
└─────────┘    │  event)      │      │  butuh redesign)│
               └──┬───────────┘      └─────────────────┘
                  │ 1 menit
      ┌───────────┼───────────┬───────────┐
      ▼           ▼           ▼           ▼
   KITCHEN   KANTOR LANDLORD GARDEN      LOFT
               (bayar rent) plot,pond  (subplot lain)
                              │
                              └── Fence → area luar
```

## Ringkasan prioritas reframe

| Elemen source | Reframe adult-baseline |
|---|---|
| Panti asuhan + penghuninya | Apartemen/rumah kos bersama + tetangga/teman serumah |
| Figur guardian yang menagih uang | Landlord + debt collector (mekanik rent mingguan identik) |
| NPC teman dekat dengan sistem stat relationship | Teman serumah/rekan kuliah dewasa — sistem stat (trauma/love/dominance) diclone langsung |
| Jadwal sekolah sebagai constraint waktu | Jadwal kuliah/vokasi (window jam kerja yang sama) |
| Tutorial encounter di fence/area luar | Desain ulang skenario non-sexual oleh Davis, struktur mekanik boleh dipertahankan |
| Mekanik stalker/camera tersembunyi | Aman diadopsi apa adanya — trope adult-to-adult |
| Sistem farming/plot di garden | Aman diadopsi apa adanya — murni mekanik ekonomi |

Semua sistem stat inti (`stress`, `control`, `trauma`, `love`, `dominance`, `exhibitionism`, `hope`, timer rent, plot farming, relationship, economy loop) adalah desain mekanik yang bagus dan jadi target clone langsung. Yang perlu hati-hati cuma framing karakter (harus unambiguously adult) dan prose/skenario eksplisit (harus ditulis Davis sendiri, bukan di-generate).

## Not included

- Lokasi di luar Bedroom/Main Hall/Garden — belum dianalisis, menyusul kalau 3 lokasi ini sudah jadi target implementasi konkret.
- Prose/dialog aktual — itu domain Davis (`AGENTS.md` rule #2), dokumen ini cuma peta mekanik.
- Detail implementasi teknis (nama class, struktur file Phaser) — itu nongol natural pas ngerjain `02-learning-roadmap.md`, bukan hasil reverse-engineering source.

## References

- `01-tech-stack-decision.md` — stack yang dipakai buat implementasi
- `02-learning-roadmap.md` — roadmap belajar yang target-nya 3 lokasi ini
- `AGENTS.md` — rule content boundary (no age-coding, no explicit prose by agent, read-only reference folder)
- `docs/project-reference/degrees-of-lewdity/game/overworld-town/loc-home/` — source asli (read-only, study-only)
