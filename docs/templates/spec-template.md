# Spec Template

> Copy-paste starter buat doc executable (spec, intent, playbook, rules) di proyek ini. Prinsip & rationale lengkap di [`docs/meta/writing-executable-docs.md`](../meta/writing-executable-docs.md) — baca itu dulu kalau belum familiar sebelum isi template ini.

## Cara pakai

1. Copy block markdown di bawah ini ke file baru (`docs/specs/YYYY-MM-DD-<topic>.md`).
2. Isi tiap `<placeholder>`. Hapus section yang genuinely nggak relevan — tapi `Contract` dan `Verify` MUST selalu ada di spec teknis.
3. Jalanin [checklist validasi 10-poin](../meta/writing-executable-docs.md#validasi-dokumen-checklist) sebelum commit.
4. File MUST <200 baris. Lebih → pecah per topik, cross-link.

## Template

```markdown
# <Judul>

> <TL;DR 1 kalimat. Siapapun yang baca ini pertama kali harus tahu doc ini buat apa.>

## Overview
<2–4 kalimat. Bahasa santai boleh. Konteks: ini apa, siapa pembacanya, kapan dipakai.>

## Why
<1 paragraf. Masalah yang doc ini pecahin. Tanpa ini, orang ngerjain hal bodoh apa.>

## Contract
<Rule formal. Pakai MUST/SHOULD/MAY/NEVER. Tiap line konkret & verifiable.>

- MUST ...
- MUST NOT ...
- SHOULD ...
- MAY ...

## Verify
<Cara ngetes contract-nya terpenuhi. Satu checklist, satu command, atau GIVEN–WHEN–THEN.>

- [ ] GIVEN X, WHEN Y, THEN Z
- [ ] `command --flag` exit 0
- [ ] File di `src/path/to/file.ts` berisi `expectedToken`

## Boundaries
<Three-tier dengan emoji anchor.>

### ✅ Always
- <action tanpa approval>

### ⚠️ Ask first
- <action yang butuh review>

### 🚫 Never
- <prohibition absolute>

## Not included
<Scope negatif. Apa yang di luar dokumen ini. Link ke dokumen lain kalau ada.>

## References
<Link ke related doc, source, atau upstream.>
```

## Not included

- Prinsip & rationale per-section → [`docs/meta/writing-executable-docs.md`](../meta/writing-executable-docs.md).
- Contoh terisi penuh → lihat [`docs/specs/2026-11-13-fase-0-engine-design.md`](../specs/2026-11-13-fase-0-engine-design.md) sebagai referensi langsung.

## References

- [`docs/meta/writing-executable-docs.md`](../meta/writing-executable-docs.md) — formula lengkap + anti-pola + checklist validasi
- [`docs/specs/2026-11-13-fase-0-engine-design.md`](../specs/2026-11-13-fase-0-engine-design.md) — contoh spec teknis yang pakai template ini
