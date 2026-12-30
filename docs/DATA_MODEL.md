# Data model

Semua konten ada di `data/*.yml`. UI hanya membaca. Kunci desainnya: **tema harmonisasi (T01–T11) adalah tulang punggung**. Requirement, bab ESIA, studi teknis, dan applicability project type semuanya merujuk ke tema, bukan langsung ke standar lender tertentu. Crosswalk di `themes.yml` yang menerjemahkan tema ke standar tiap lender.

```
frameworks.yml ──< standards/<framework>.yml ──< categories ──< requirements
      │                                                            │
      └──────────────── themes.yml (crosswalk) ────────────────────┤ theme
                              │                                    ├ studies ──> studies.yml
project-types.yml ── applicability per tema (C/L/S/N)              ├ esia_sections ──> esia.yml
      └ studies.core / studies.conditional ──> studies.yml         └ cross_cutting ──> themes.yml
esdd.yml ── document_requests per tema
```

## Entitas

| File | Entitas | Field kunci |
|---|---|---|
| `frameworks.yml` | Framework per **edisi** | `id`, `institution`, `edition`, `effective`, `status` (in-force / legacy), `categorization`, `standards_file` |
| `standards/*.yml` | Standard → Category → Requirement | Requirement: `id`, `ref`, `title`, `summary`, `evidence[]`, `esdd_question`, `studies[]`, `esia_sections[]`, `cross_cutting[]`, `theme_override`, `status`, `reviewed_by` |
| `themes.yml` | Tema + crosswalk + lensa lintas-isu | `map: {framework_id: [standard_id]}`, `partial` |
| `project-types.yml` | Tipe proyek tipikal ESDD | `applicability {T01..T11: C/L/S/N}`, `typical_category`, `key_risks`, `red_flags`, `studies.core/conditional` |
| `studies.yml` | Studi teknis | `domain`, `themes`, `when`, `scope`, `duration_weeks [min,max]`, `season_constraint`, `depends_on`, `esia_sections` |
| `esia.yml` | Bab ESIA, sub-plan ESMP, aturan disclosure | `chapters[].themes`, `disclosure[].days {kategori: hari atau [min, max]}` dan `timeline_note` (hari sebelum Board; dipakai timeline Scoping, kosongkan bila belum terverifikasi) |
| `esdd-questions.yml` | Pertanyaan ESDD inti dan opsional per jenis proyek (IFC PS) | `req`, `checks`, `when`, `core_for`, `only`, `not_for`, `screen`; teks pertanyaan dan bukti tetap diambil dari `standards/ifc-ps-2012.yml` |
| `guide.yml` | Isi tab Guide, dua bahasa | `en`, `id` dengan susunan yang sama (dicek validator) |
| `esdd.yml` | Metode ESDD | `stages`, `rating_scale`, `esap_fields`, `esap_tracker` (tabel pelacak ESAP pada pemantauan independen), `report_outline`, `document_requests{tema: [...]}`, `design_inputs` (ESIA), `review_inputs` (ESDD, gap, audit), `monitoring_inputs` (pemantauan independen untuk lender; `phase` = construction atau operation); arti kunci butir ada di komentar berkas |

## EHS Guidelines (`ehs.yml`, `ehs-sectors.yml`)

Lapisan acuan teknis, **bukan framework**: tidak masuk crosswalk, jumlah requirement, atau filter framework.

- `documents[]` → `chapters[]` → `sections[]`. ID section: `EHS-GEN-1.7` (nomor mengikuti dokumen resmi).
- `summary` dan `points[] {t, p}` diparafrase; `p` = halaman PDF resmi.
- `tables[]`: `columns`, `rows` (semua nilai ditulis sebagai teks berkutip), `unit`, `page`, `note`. Tabel tanpa `page` wajib `status: draft`.
- `requirements[]` = requirement lender yang memakai section itu; tampil dua arah. Requirement baru dengan lensa `X04` harus ditautkan di sini (validator memberi peringatan).
- `ehs-sectors.yml` memuat panduan sektor. Bentuk section sama, tetapi langsung di `documents[].sections[]` (tanpa `chapters`), ditambah `project_types[]`, `group`, dan `scope`. ID: `EHS-MINE-1.1a`; huruf = pemecahan buatan katalog ini, bukan nomor resmi.
- `project_type_notes` menjelaskan tipe proyek tanpa panduan final sendiri. Setiap `PT-*` wajib punya panduan atau catatan (dicek validator).
- `choose_by_product` = tipe proyek yang memilih panduan menurut produk atau kegiatan (`PT-MFG`, `PT-MFG-NEW`, `PT-OILGAS`), bukan menerapkan semuanya sekaligus.
- `other_guidelines` = daftar tautan ke panduan resmi yang tidak dirangkum. Saat ini kosong (`[]`) karena semuanya sudah dirangkum; isi lagi bila WBG menerbitkan panduan baru.
- `general_requirements` = requirement tentang EHS Guidelines secara umum (level mana yang berlaku).

## Sector standards (`sector-standards.yml`)

Standar internasional untuk satu sektor atau jenis fasilitas (mis. GISTM). Bukan framework lender, jadi tidak masuk `frameworks.yml`, Crosswalk, Exclusions, atau hitungan requirement.

- `documents[]`: `id`, `short`, `name`, `edition`, `status`, `publisher`, `url` (PDF resmi), `project_types[]`, `applies_when`, `scope`, `use[]`, `status_note`, `sections[]`.
- `sections[]`: `id` (`GISTM-P5`), `code`, `title`, `group`, `summary`, `themes[]`, `studies[]`, `esia_sections[]`, `requirements[]` (ID requirement lender yang terkait), `tables[]` (`url` opsional bila sumbernya dokumen lain), `items[]`.
- `items[]`: `id` (`GISTM-5.3`, nomor resmi; `HSS-4.7`, nomor buatan katalog karena HSS hanya menomori topik; `IRMA-2.6.2`, nomor resmi kriteria yang merangkum requirement 2.6.2.1 dan seterusnya; bab memakai `IRMA-C2.6`; `ICMM-6.3`, nomor resmi performance expectation, `ICMM-0.x` buatan katalog), `page`, `title`, `summary`, `evidence[]`, `esdd_question`, `status`.
- Menambah standar baru: tambah satu entri di `documents[]`. Halaman, ESDD, dan Scoping membacanya otomatis.

## Larangan pendanaan (`exclusions.yml`)

- `sources[]`: dokumen resmi. `kind: list` = daftar larangan, `policy` = kebijakan atau ketentuan hukum. `pdf: true` berarti setiap aturan wajib punya halaman `p`.
- `topics[]`: satu kegiatan (`EXC-*`), dengan `rules{framework: [{s, t, src, p}]}`. Setiap framework wajib terisi.
- `s`: `excluded`, `restricted` (dengan syarat), `intermediaries` (hanya bank dan dana yang dibiayai lender), `policy-loans` (hanya pinjaman kebijakan World Bank), `not-listed` (tidak ada di daftar; bukan berarti boleh).
- `project_types`: tipe proyek yang perlu mengecek topik ini lebih dulu, atau `all`. Pilihan katalog ini, bukan aturan lender.
- Perbarui `last_checked` setiap kali sumber dicek ulang.

## Konvensi ID

- Framework: `<lembaga>-<instrumen>-<tahun>` → `ifc-ps-2012`, `adb-esf-2024`
- Standard: `<LEMBAGA>-<KODE>` → `IFC-PS6`, `WB-ESS10`, `SPS-SR2`
- Category: `<standard>-<SINGKATAN>` → `IFC-PS6-HAB`
- Requirement: `<category>-<nn>` → `IFC-PS6-HAB-02`
- Filter sektor di tab Catalogue memakai `applicability` per tema. Requirement yang hanya berlaku untuk FI atau corporate finance diberi `theme_override: T11` agar tidak muncul di sektor lain.
- Studi: `ENV-*`, `BIO-*`, `SOC-*`; Bab ESIA: `ESIA-nn`; Project type: `PT-*`

## Menambah lembaga baru (mis. KfW, IsDB)

1. Tambah entri di `frameworks.yml` (pindahkan dari `planned`).
2. Buat `data/standards/<id>.yml` dengan `framework: <id>`.
3. Isi kolom `<id>` di setiap tema pada `themes.yml` (`map`, dan `partial` bila perlu).
4. Tambah `typical_category.<id>` di project type yang relevan.
5. Tambah aturan `<id>` di setiap topik `exclusions.yml` beserta sumbernya (atau catatan di `no_list` bila lembaga itu tidak punya daftar larangan), dan aturan disclosure di `esia.yml`.
6. Tautkan requirement berlensa `X04` di `ehs.yml`.
7. Bila lembaga itu memakai standar lembaga lain, isi `applies_also` dan `applies_also_note` di `frameworks.yml`, lalu petakan temanya ke standar tersebut (contoh: EP4 ke IFC PS).
8. `python3 scripts/validate.py` harus lolos.

Applicability, studi, ESIA, dan scoping otomatis ikut bekerja karena semuanya lewat tema.

## Edisi baru standar (mis. IFC PS revisi ~2028)

Jangan timpa file lama. Tambah framework `ifc-ps-20xx` baru, set yang lama ke `status: legacy` dengan `status_note` kapan masih berlaku. Proyek terikat ke edisi saat appraisal.

## Status konten

- `draft` = parafrase belum dicek ke dokumen sumber.
- `source-checked` = `summary` dan `ref` sudah dicocokkan dengan dokumen resmi. Tidak mencakup `esdd_question`, `evidence`, dan `studies`, yang merupakan panduan katalog.
- `reviewed` = opsional, bila ada praktisi yang mengesahkan isinya; isi `reviewed_by: "Inisial, YYYY-MM-DD"`.
- `ref` diisi nama heading standar; tambahkan nomor paragraf hanya setelah dicek di PDF.

## Kontrak dengan katalog regulasi nasional

Kode berikut adalah **antarmuka publik** yang juga dipakai repo regulasi nasional. Kode boleh ditambah, tetapi tidak boleh diganti nama, dihapus, atau digeser maknanya tanpa perubahan bersamaan di kedua repo:

- Tema `T01`–`T11` (`themes.yml`)
- Lensa lintas-isu `X01`–`X07`
- Bab ESIA `ESIA-00`–`ESIA-15` (`esia.yml`)
- Project type `PT-*` (`project-types.yml`)
