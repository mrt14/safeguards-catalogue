# International Safeguards Catalogue

Katalog safeguards internasional (IFC PS 2012, World Bank ESF 2018, ADB ESF 2024, ADB SPS 2009, AIIB ESF 2024, Equator Principles EP4 2020, JICA Guidelines 2022, EBRD ESP 2024) dengan applicability untuk proyek ESDD tipikal, struktur ESIA, dan studi teknis (lingkungan, biodiversitas, sosial). Dipakai juga untuk menyusun lingkup proposal.

Situs statis, tanpa build step: HTML + JS membaca YAML dari `data/` langsung di browser.

## Tab

| Tab | Isi |
|---|---|
| Catalogue | Framework → standar → kategori → requirement. Filter per sektor, tipe proyek, tingkat applicability, framework, tema, status, kata kunci. Tautan langsung: `#catalogue/PT-HYDRO`. |
| Crosswalk | Tema harmonisasi × framework, sistem kategorisasi, lensa lintas-isu, backlog lembaga. |
| Exclusions | Yang tidak dibiayai tiap lender: daftar larangan IFC, ADB, dan AIIB, aturan World Bank, serta kebijakan batu bara, minyak, gas, dan nuklir, dengan sumber dan halaman. Filter tipe proyek, juga tampil di Scoping. Tautan langsung: `#exclusions/PT-OILGAS`. |
| EHS Guidelines | WBG General EHS Guidelines (2007): tabel nilai batas dan praktik baik dengan halaman PDF, tertaut dua arah ke requirement lender. Acuan teknis, bukan framework. Ditambah seluruh 62 panduan sektor WBG dengan filter tipe proyek. Tautan langsung: `#ehs/EHS-GEN-1.7`, `#ehs/EHS-MINE`, `#ehs/PT-NICKEL`. |
| Sector standards | Standar internasional untuk satu sektor, bukan framework lender. Isi: GISTM 2020 (tailing, 77 requirement), Hydropower Sustainability Standard 1.2 (PLTA, 83 butir), IRMA 1.0 (tambang, 26 bab, 148 kriteria yang merangkum 428 requirement, 40 di antaranya kritis) dan ICMM Mining Principles (aturan anggota ICMM, 40 performance expectation dan 66 komitmen position statement), dengan halaman PDF, tertaut dua arah ke requirement lender. Muncul juga di ESDD dan Scoping untuk tipe proyek terkait. Tautan langsung: `#sector/GISTM`, `#sector/GISTM-P5`, `#sector/HSS-4`, `#sector/IRMA-C4.1`, `#sector/ICMM-P6`, `#sector/PT-HYDRO`. |
| ESDD | Matriks applicability project type × tema (C/L/S/N), risiko kunci, red flag, metode ESDD, format ESAP. |
| ESIA | Struktur bab ESIA ↔ tema ↔ studi, sub-plan ESMP, aturan disclosure. |
| Technical studies | Library studi ENV/BIO/SOC dengan trigger, lingkup, durasi, kendala musim. |
| Scoping / Proposal | Pilih lender + project type + jenis penugasan → standar, studi, sub-plan, daftar permintaan dokumen, timeline indikatif, ekspor markdown. |

## Menjalankan lokal

```bash
python3 -m http.server 8000
# buka http://localhost:8000
```
Membuka `index.html` langsung (file://) tidak jalan karena browser memblokir fetch.

## Deploy ke GitHub Pages

1. Push repo ini ke GitHub (branch `main`).
2. Settings → Pages → Source: *Deploy from a branch* → `main` / `(root)`.
3. File `.nojekyll` sudah ada supaya Jekyll tidak memproses repo.

## Mengedit konten

Lihat [`docs/DATA_MODEL.md`](docs/DATA_MODEL.md). Ringkasnya: edit YAML di `data/`, jalankan `python3 scripts/validate.py`, buka PR. GitHub Action yang sama berjalan otomatis di setiap PR.

## Pengguna dan batas pemakaian

- Pengguna: pribadi dan tim internal satu perusahaan. Tujuan belajar, non-komersial.
- Tujuan katalog: menghimpun standar internasional (lender) yang relevan untuk tiap tipe proyek per sektor.
- Applicability, daftar studi, dan durasi di tab Scoping adalah default indikatif katalog, bukan ketentuan lender.

## Governance

| Apa | Cara cek | Pemicu |
|---|---|---|
| Status edisi standar (berlaku / legacy / direvisi) | Halaman resmi tiap lender (tautan di `frameworks.yml`) | Berkala, dan setiap ada pengumuman lender |
| Akurasi isi requirement | Bandingkan parafrase dan nomor paragraf dengan PDF standar → ubah ke `source-checked` | Saat item ditambah atau diubah, dan saat edisi standar berganti |

## Hubungan dengan katalog regulasi nasional

Katalog ini hanya memuat standar lender dan bersifat netral negara. Regulasi nasional Indonesia dikelola di repo terpisah. **Kontraknya: kedua repo memakai kode yang sama**, yaitu tema `T01`–`T11`, lensa `X01`–`X07`, dan bab ESIA `ESIA-00`–`ESIA-15`. Jangan ganti nama atau nomor kode tanpa mengubah kedua repo. Tautan ke katalog nasional diisi di `data/frameworks.yml` → `links.national_catalogue.url`.

## Aturan konten

- **Parafrase, jangan salin teks standar.** Tautkan ke sumber resmi. Repo publik.
- Item mulai sebagai `draft`. Ubah ke `source-checked` setelah dicocokkan dengan dokumen sumber.
- Pertanyaan ESDD, daftar bukti, dan tautan studi adalah panduan katalog, bukan teks lender.
- Nilai batas di `data/ehs.yml` dan `data/ehs-sectors.yml` harus sama persis dengan PDF resmi dan disertai halamannya. Baku mutu nasional tidak dimuat di sini.
- Level applicability adalah **default untuk scoping**, bukan penentuan. Konteks lokasi menentukan.
- ADB: SPS 2009 tetap berlaku untuk proyek dengan concept note disetujui sebelum 1 Jan 2026; ESF untuk sesudahnya.
- IFC PS 2012 sedang direview; edisi baru ditambahkan sebagai framework baru, bukan menimpa.
