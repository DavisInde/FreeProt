# Writing Executable Docs

> Formula buat markdown yang **enak diskim manusia males**, tapi **padat & nggak ambigu** buat AI coding agent — termasuk model kelas kecil (Claude Haiku, Gemini Flash) di task kompleks.

## Kenapa ini ada

Dokumen proyek sering jatuh di dua kutub: terlalu naratif (skimmer skip, model harus nebak) atau terlalu formal (manusia ogah baca, model baik-baik aja). Yang kita mau: **satu dokumen, dua layer** — visual scannable di luar, contract eksplisit di dalam. Tujuannya: kalau diserahin ke model kelas kecil (Haiku, Flash, dst.) buat eksekusi, bugs mendekati nol **walaupun** task kompleks.

## Prinsip (urutan prioritas)

1. **MUST** pisahkan "deskriptif" dari "contract". Bahasa santai boleh di Overview/Why; **MUST** formal di Contract/Verify/Boundaries.
2. **MUST** pakai contract keyword eksplisit — **MUST / MUST NOT / SHOULD / MAY / NEVER / ALWAYS**. Hindari "ideally", "try to", "preferably", "when possible".
3. **MUST** concrete: file path lengkap, command dengan flag, angka spesifik, versi eksplisit. "Yang relevan" / "beberapa" / "quick" dilarang di Contract.
4. **MUST** testable: verify section pake GIVEN–WHEN–THEN atau checklist pass/fail.
5. **SHOULD** <200 baris per file. Lebih → pecah per topik dengan cross-link.
6. **SHOULD** satu example asli > tiga paragraf jelasin pola.
7. **MAY** pakai XML tag nested kalau section kritis dan rentan di-misclassify oleh model kecil (contoh: `<boundaries>…</boundaries>`).

## Template skeleton

Tiap doc executable (spec, intent, playbook, rules) pakai pola section ini. Urutan matter — context dulu, baru rule, baru verification.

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

## Penjelasan tiap section

### Overview + Why
Bahasa santai boleh. Ini bagian yang skimmer baca dan model pakai buat framing. Target: 2–4 kalimat per section. Kalau lebih dari 6 baris, probably berisi info yang harusnya pindah ke Contract.

### Contract
Setiap statement harus:
- Pakai keyword MUST/SHOULD/MAY/NEVER
- Konkret (file path, command, angka, versi)
- Testable (bisa jadi assertion)

Anti-pola:
- "MUST pastikan UI responsif" → **No** (ambigu: apa "responsif"?)
- "MUST render frame <16ms di 60fps target, diukur via Chrome DevTools Performance panel" → **Yes**

### Verify
Section ini yang bikin model kelas kecil stabil di kompleksitas tinggi. Model nggak harus bener-bener "ngerti", cukup eksekusi checklist. Format:
- Checklist pass/fail
- `GIVEN state, WHEN action, THEN expected`
- Command dengan expected exit code / output

Contract tanpa Verify = aspirational. Verify tanpa Contract = test tanpa spec.

### Boundaries (3-tier)
Visual anchor (emoji) → skimmer fast scan. Semantic marker → model classify clearly.

✅ **Always** = default action, no ask
⚠️ **Ask first** = high-impact, review-required
🚫 **Never** = absolute prohibition (reinforce di hook/deny rule juga — doc alone can be bypassed)

### Not included
Scope negatif eksplisit sering lebih berguna dari scope positif. Addressable di model: kalau user minta X dan Not-included nyebut X, model langsung tau boundary.

## Anti-pola yang sering kejadian

- **"Weasel words"**: "ideally", "try to", "generally", "mostly". Hapus atau ganti dengan SHOULD + kondisi eksplisit.
- **Markdown cosmetik**: emoji berlebih di semua line (selain 3-tier boundary). Mengurangi signal-to-noise.
- **Section wall-of-text**: >30 baris tanpa sub-heading. Pecah atau pindah ke file terpisah.
- **Contract naratif**: "Kita nulis test pake Vitest" (deskriptif, nggak ada keyword) vs "Setiap module baru di `src/` MUST punya file `*.test.ts` di `tests/unit/` yang pass `pnpm vitest run`" (contract, testable).
- **Nested XML di dokumen yang nggak butuh**: XML nesting jadi noise kalau semua section sama kritisnya. Reserve buat section kritis yang rentan dicampur (contoh: ambigu antara "example" vs "instruction").
- **Redundansi lintas file**: rule yang sama di CLAUDE.md, intent.md, dan spec.md. Pilih satu sumber, link dari file lain. Redundansi = multiple sources of truth = drift.

## Validasi dokumen (checklist)

Pakai ini buat ngetes apakah satu doc udah "executable-grade":

- [ ] Ada TL;DR 1 kalimat setelah title
- [ ] Overview + Why ≤ 10 baris total
- [ ] Semua statement di Contract punya keyword MUST/SHOULD/MAY/NEVER
- [ ] Semua statement di Contract punya ≥1 concrete value (path, command, angka, versi)
- [ ] Verify section ada dan tiap item testable (bukan subjektif)
- [ ] Boundaries ada, 3-tier, emoji anchor
- [ ] Not included section ada (walaupun cuma 2–3 baris)
- [ ] File <200 baris total
- [ ] Nggak ada weasel word ("ideally", "try to", "preferably", "mostly", "generally")
- [ ] Cross-link ke doc lain (nggak duplikasi aturan)

Kalau 7+ dari 10 pass, doc siap diserahin ke model kelas kecil. <7 → revisi.

## Not included

- Prompt engineering buat chat-level (bukan doc-level). Buat itu, lihat Anthropic prompt engineering docs.
- Spec-driven workflow (brainstorm → spec → implement → review). Itu di spec-driven dev literature + playbook per-vendor (Claude Code, Gemini CLI, dsb.).
- Format YAML/JSON machine-readable artefak proyek. Itu di spec teknis per-fase.

## References

- [How to write a good spec for AI agents — Addy Osmani](https://addyosmani.com/blog/good-spec/)
- [Use XML tags to structure your prompts — Claude Docs](https://docs.claude.com/en/docs/build-with-claude/prompt-engineering/use-xml-tags)
- [Claude Code best practices — Anthropic](https://code.claude.com/docs/en/best-practices)
- [AGENTS.md convention](https://agents.md)
- [Effective context engineering for AI agents — Anthropic](https://www.anthropic.com/engineering/effective-context-engineering-for-ai-agents)
- [RFC 2119 — Key words for use in RFCs](https://www.rfc-editor.org/rfc/rfc2119)
