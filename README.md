# HGINDO Shipment Tracking System

Aplikasi web pelacakan kargo **AIR & SEA (EXPORT & IMPORT)** untuk studi kasus **PT HGINDO** (*Minor Project in Information Systems — BINUS University*).

## Fitur Utama (Sesuai Sitemap & 14 Use Case)
- **Landing Page & Autentikasi Agen HGINDO**: Sign In & Sign Up yang otomatis tertaut ke tabel `HGIndoAgent` melalui `emailHGIndo` tanpa menambah kolom ERD.
- **Data Master (UC-01)**: Pengelolaan data Customer, Agen HGINDO, dan Agen Luar Negeri.
- **Booking & Dokumen (UC-03, UC-04, UC-05, UC-07)**: Pembuatan booking otomatis (`SHP-2026-0001`), unggah dokumen PDF/JPG (AWB, BL, Commercial Invoice, Packing List), penugasan agen luar negeri, dan konfirmasi booking via email.
- **Update Status & Email Pre-Alert (UC-02, UC-08, UC-09, UC-10)**: Pembaruan tahapan berurutan (`Received` → `Departure` → `Transit` → `Landing`), pengelolaan template dengan validasi placeholder, pengiriman Pre-Alert, dan audit log email beserta fitur Resend.
- **Portal Tracking Publik (UC-11)**: Akses tanpa login untuk Customer menggunakan tautan bertanda tangan HMAC-SHA256 atau pencarian nomor AWB/BL.
- **Analisis AI & Monitoring High-Risk (UC-06, UC-12)**: Prediksi ETA, perkiraan keterlambatan, skor risiko 0–100 (`Low`, `Medium`, `High`), dan pemantauan sisa *free time* ≤ 2 hari.
- **Laporan (UC-13, UC-14)**: Laporan Pengiriman dan Laporan Demurrage Risk dengan ekspor PDF / Excel.

---

## Cara Menjalankan Secara Lokal

### 1. Prasyarat
- **Node.js 20 LTS** atau lebih baru (`node -v`)
- **npm** (`npm -v`)

### 2. Instalasi Dependensi
```bash
npm install
```

### 3. Konfigurasi Environment
Salin `.env.example` menjadi `.env.local`:
```bash
cp .env.example .env.local
```

Terdapat dua mode operasi:
1. **Mode Demo Lokal (tanpa konfigurasi tambahan)**: Biarkan variabel `NEXT_PUBLIC_SUPABASE_*` kosong. Aplikasi otomatis membuat penyimpanan lokal di `.data/demo-db.json` berisi seed data lengkap 9 tabel ERD.
   - Akun login demo bawaan: `bagas@hgindo.co.id` / `hgindo123` (atau daftar akun baru lewat tab **Daftar / Sign Up**).
2. **Mode Supabase Live (untuk produksi / demo cloud)**:
   - Buat project baru di [Supabase](https://supabase.com).
   - Buka **SQL Editor**, lalu jalankan isi file `supabase/migrations/001_initial_schema.sql` diikuti `supabase/seed.sql`.
   - Salin `Project URL`, `anon public key`, dan `service_role key` ke `.env.local`.
   - (Opsional) Isi `RESEND_API_KEY` dan `RESEND_FROM_EMAIL` dari [Resend](https://resend.com) untuk mengirim email sungguhan. Jika kosong, email disimulasikan dan tetap dicatat di `EmailLog`.

### 4. Jalankan Server Pengembangan
```bash
npm run dev
```
Buka browser ke [http://localhost:3000](http://localhost:3000).

---

## Panduan Deploy ke Vercel
1. Unggah repository ini ke GitHub.
2. Buka [Vercel](https://vercel.com) → **Add New Project** → pilih repository GitHub Anda.
3. Pada bagian **Environment Variables**, masukkan seluruh variabel dari `.env.example`:
   - `NEXT_PUBLIC_SUPABASE_URL`
   - `NEXT_PUBLIC_SUPABASE_ANON_KEY`
   - `SUPABASE_SERVICE_ROLE_KEY`
   - `RESEND_API_KEY` (opsional)
   - `RESEND_FROM_EMAIL` (opsional)
   - `TRACKING_TOKEN_SECRET` (wajib gunakan string acak minimal 32 karakter)
   - `NEXT_PUBLIC_APP_URL` (contoh: `https://hgindo-tracking.vercel.app`)
4. Klik **Deploy**.
5. *Catatan penting*: Project Supabase paket gratis akan jeda (*pause*) setelah ~1 minggu tidak ada aktivitas — pastikan mengaktifkannya kembali dari dashboard Supabase sebelum sesi demo.

---

## Pengujian UAT & Panduan Demo
Lihat checklist lengkap pengujian fungsional seluruh 14 Use Case (jalur sukses & kondisi gagal) serta skenario presentasi 5–7 menit pada dokumen [`docs/UAT_DAN_PANDUAN_DEMO.md`](docs/UAT_DAN_PANDUAN_DEMO.md).
