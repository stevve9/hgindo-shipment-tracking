# Dokumen UAT & Panduan Demo — HGINDO Shipment Tracking System

Dokumen ini disusun untuk pengujian fungsional (*User Acceptance Testing* / UAT) seluruh **14 Use Case (UC-01 s.d. UC-14)** serta panduan alur demo presentasi ke dosen BINUS University dan pihak PT HGINDO.

- **URL Live**: https://hgindo-shipment-tracking.vercel.app
- **Repository GitHub**: https://github.com/stevve9/hgindo-shipment-tracking
- **Akun Demo Bawaan (Mode Demo Lokal)**: `bagas@hgindo.co.id` / `hgindo123` *(atau daftar akun baru lewat tab **Daftar / Sign Up** — otomatis terhubung ke tabel `HGIndoAgent` melalui `emailHGIndo`)*

---

## 1. Verifikasi Kepatuhan Struktur Data (ERD) & Aturan Baku

| Aspek | Ketentuan Project Brief | Status Implementasi |
|---|---|---|
| 9 Tabel ERD | `OverseasAgent`, `HGIndoAgent`, `Customer`, `Shipment`, `ShippingDocument`, `EmailTemplate`, `EmailLog`, `TrackingStatusLog`, `AIPrediction` | Sesuai 100% (`supabase/migrations/001_initial_schema.sql`) |
| Akun Login di Luar ERD | Ditangani Supabase Auth; dicocokkan ke `HGIndoAgent` via `emailHGIndo` | Sesuai (`src/lib/auth.ts`) |
| Format ID Otomatis | `OA-001`, `HGA-001`, `CUST-001`, `SHP-2026-0001`, `DOC-0001`, `TPL-001`, `EML-0001`, `LOG-0001`, `PRD-0001` | Sesuai (`src/lib/id-generator.ts`) |
| Urutan Status Valid | `Received` → `Departure` → `Transit` → `Landing` (tidak boleh melompat; `Landing` final) | Divalidasi di klien & server (`UC-08`) |
| Placeholder Baku Email | `{{nama_customer}}`, `{{nomor_booking}}`, `{{rute}}`, `{{eta}}`, `{{nomor_awb_bl}}`, `{{lokasi}}` | Divalidasi di klien & server (`UC-02`) |
| Ambang Risiko AI (0–100) | `Low` (< 40), `Medium` (40–69,99), `High` (≥ 70) | Sesuai (`src/lib/constants.ts`) |
| Tautan Tracking Publik | Token bertanda tangan HMAC-SHA256 dari `idShipment` (tanpa kolom ERD baru) | Sesuai (`src/lib/tracking-token.ts`) |

---

## 2. Matriks Pengujian Fungsional / UAT (UC-01 s.d. UC-14)

### Autentikasi & Navigasi
| Kode | Skenario Uji | Langkah Pengujian | Hasil Diharapkan | Status UAT |
|---|---|---|---|---|
| AUTH-01 | Proteksi rute internal | Buka `/beranda` tanpa login | Otomatis dialihkan ke `/login?redirect=/beranda` | [ ] Lulus |
| AUTH-02 | Sign In Agen HGINDO | Masuk dengan email & sandi valid | Masuk ke `/beranda`, nama agen tampil di sidebar | [ ] Lulus |
| AUTH-03 | Sign Up Agen Baru | Daftar di tab **Daftar (Sign Up)** | Akun dibuat & baris baru `HGA-00X` otomatis muncul di **Data Agen HGINDO** | [ ] Lulus |

### Use Case Operasional (UC-01 s.d. UC-14)
| UC | Nama Use Case | Skenario Normal (Sukses) | Skenario Kondisi Gagal (Validasi) | Hasil Diharapkan | Status UAT |
|---|---|---|---|---|---|
| **UC-01** | Manage Customer & Agent Contact Data | Buka `/master/customer`, `/master/agen-hgindo`, `/master/agen-luar-negeri` → Tambah, Ubah, Hapus data baru | Kosongkan nama/email atau masukkan email invalid; coba hapus `CUST-001` yang punya shipment | CRUD berhasil dengan ID otomatis (`CUST-00X`, `HGA-00X`, `OA-00X`); error tampil bila wajib kosong/email invalid; hapus diblokir bila terkait shipment | [ ] Lulus |
| **UC-02** | Manage Email Templates | Buka `/email/template` → pilih `TPL-003 (Departure)` → ubah teks & klik **Simpan template** | Ketik placeholder ilegal `{{tidak_valid}}` pada subjek/isi | Simpan sukses untuk placeholder baku; pesan error *"Placeholder tidak dikenal"* tampil dan menolak simpan | [ ] Lulus |
| **UC-03** | Create Shipment Booking | Buka `/booking/baru` → pilih Customer, pilih `SEA`/`AIR`, isi Carrier & rute → klik **Simpan booking** | Biarkan `Carrier` atau `Port of discharge` kosong lalu klik **Simpan booking** | Nomor `SHP-2026-000X` terbentuk otomatis dengan status `Booking Dibuat`; bila tidak lengkap tampil peringatan *"Data rute/moda belum lengkap"* | [ ] Lulus |
| **UC-04** | Upload Shipping Documents | Buka Detail Booking → unggah file `.pdf` atau `.jpg` (≤ 10 MB) + isi nomor AWB/BL → klik **Unggah** | Coba unggah file `.txt`/`.docx` atau berkas > 10 MB | Dokumen masuk tabel + bisa diunduh & nomor AWB/BL tertaut ke shipment; format/ukuran salah ditolak dengan pesan error | [ ] Lulus |
| **UC-05** | Assign Overseas Agent to Shipment | Di Detail Booking panel kanan → pilih mitra (mis. `OA-002 · Marcus Tan`) → klik **Tugaskan** | Pilih opsi kosong `— Pilih agen luar negeri —` lalu klik **Tugaskan** | Penugasan `idAgent` tersimpan dan nama mitra tampil; bila kosong tampil error *"Agen mitra belum dipilih"* | [ ] Lulus |
| **UC-06** | Analyze AI ETA & Delay Risk | Buka `/analisis-ai/predictive` → pilih shipment → tinjau 4 metrik → klik **Hitung ulang** | Klik **Simulasi AI gangguan** | Prediksi ETA, delay, skor (0–100), kategori, dan sisa free time diperbarui; saat gangguan tampil alert kuning dengan estimasi jadwal standar | [ ] Lulus |
| **UC-07** | Send Booking Confirmation | Buka Detail Booking berstatus `Booking Dibuat` → periksa pratinjau email → klik **Kirim email konfirmasi** | Uji ke alamat email invalid / gagal kirim | Status berubah ke `Booking Terkonfirmasi` & log `Terkirim` tercatat di `EmailLog`; bila gagal tercatat `Gagal Kirim` | [ ] Lulus |
| **UC-08** | Update Shipment Status | Buka `/status/update` → pilih shipment `Received` → pilih tahap sah `Departure`, isi lokasi & waktu → klik **Simpan status** | Coba melompat dari `Received` langsung ke `Landing`, atau pilih shipment yang sudah `Landing` | Riwayat tercatat di `TrackingStatusLog`, `statusTerakhir` berubah, AI dihitung ulang, tautan ke Pre-Alert muncul; lompat status/Landing ditolak | [ ] Lulus |
| **UC-09** | Send Pre-Alert Email | Buka `/status/pre-alert` → pilih shipment & tahap (`Departure`/`Transit`/`Landing`) → cek pratinjau → klik **Kirim pre-alert** | Uji kirim ke alamat email berakhiran `.invalid` atau format salah | Email terkirim (Resend/simulasi) dengan tautan tracking HMAC & tercatat di `EmailLog`; gagal kirim tercatat sebagai `Gagal Kirim` | [ ] Lulus |
| **UC-10** | Track Email Delivery Logs | Buka `/email/logs` → filter `Gagal Kirim` → centang baris → klik **Kirim ulang terpilih** atau **Resend** | Klik kirim ulang tanpa memilih baris apa pun | Status baris yang berhasil dikirim ulang berubah ke `Terkirim` dan waktu kirim diperbarui | [ ] Lulus |
| **UC-11** | Track Shipment via Public Web Portal | Buka tautan tracking bertanda tangan dari Pre-Alert (tanpa login / jendela Incognito) atau cari `HLCUJKT261104412` | Buka `/track/tautan-tidak-valid` atau cari nomor acak `999-SALAH` | Linimasa status, stepper 4 tahap, posisi terkini, ETA, dan tombol **Unduh** dokumen tampil tanpa login; tautan invalid menampilkan halaman error + pencarian ulang | [ ] Lulus |
| **UC-12** | Monitor High-Risk Storage Alerts | Buka `/analisis-ai/high-risk` → cek filter default `≤ 2 hari` → pilih shipment kritis → klik **Kirim peringatan ke pelanggan** | Isi batas hari negatif `-1` pada kolom filter | Daftar shipment kritis (`0 hari`, `1 hari`) tampil dan peringatan tercatat di `EmailLog`; input negatif memunculkan pesan *"Filter tidak valid"* | [ ] Lulus |
| **UC-13** | Generate Shipment Report | Buka `/laporan/pengiriman` → pilih periode `2026-11-01` s.d. `2026-12-31` & moda → klik **Tampilkan**, lalu **Ekspor PDF** & **Ekspor Excel** | Isi `Periode awal` lebih besar dari `Periode akhir` | Tabel tersaring akurat; file `.pdf` (berkop resmi PT HGINDO) dan `.xlsx` terunduh valid; periode terbalik ditolak dengan pesan error | [ ] Lulus |
| **UC-14** | Generate Demurrage Risk Report | Buka `/laporan/demurrage-risk` → pilih periode & kategori risiko → klik **Tampilkan**, lalu **Ekspor PDF** & **Ekspor Excel** | Isi `Periode awal` lebih besar dari `Periode akhir` | Laporan gabungan `Shipment` + `AIPrediction` tampil & file `.pdf`/`.xlsx` terunduh valid; periode terbalik ditolak | [ ] Lulus |

---

## 3. Skenario Alur Presentasi & Demo (5–7 Menit)

Urutan demo yang paling lancar dan menceritakan masalah → solusi PT HGINDO secara utuh:

1. **Pembukaan di Landing Page (`/`) — 30 detik**
   - Perlihatkan tampilan bersih PT HGINDO dengan 2 jalur langsung: **Customer** (langsung ketik nomor BL `HLCUJKT261104412` di kotak lacak) dan **Agen HGINDO** (`Masuk Agen`).
2. **Portal Tracking Publik Tanpa Login (`/track`) — 45 detik**
   - Tunjukkan stepper 4 tahap, posisi terkini, ETA, linimasa status terbaru di atas, dan tombol **Unduh** dokumen.
   - Uji singkat tautan salah (`/track/tautan-tidak-valid`) untuk membuktikan penanganan error UC-11.
3. **Login & Beranda (`/login` → `/beranda`) — 45 detik**
   - Login sebagai Agen HGINDO (`Bagas Pratama`).
   - Tunjukkan 4 metrik klik-cepat, tabel *Perlu tindakan hari ini* (kargo kritis ≤ 2 hari), dan *Aktivitas terakhir*.
4. **Alur Booking End-to-End (`/booking/baru` → `/booking/[id]`) — 90 detik**
   - Buat 1 booking baru (`SEA` atau `AIR`) → tunjukkan panel *Pemeriksaan* real-time dan nomor booking otomatis `SHP-2026-0007`.
   - Di *Detail Booking*: unggah 1 file PDF dokumen + nomor BL/AWB (UC-04), tugaskan agen luar negeri (UC-05), lalu klik **Kirim email konfirmasi** (UC-07 → status berubah ke `Booking Terkonfirmasi`).
5. **Update Status & Pre-Alert (`/status/update` → `/status/pre-alert` → `/email/logs`) — 90 detik**
   - Update status shipment ke `Received` (tunjukkan validasi tidak bisa lompat langsung ke `Landing` — UC-08).
   - Klik tautan **Kirim pre-alert ke customer** → tunjukkan pratinjau email otomatis + tombol **Buka portal** dari tautan HMAC (UC-09).
   - Buka **Email Delivery Logs** → tunjukkan fitur **Resend** untuk email gagal (UC-10).
6. **Analisis AI & Laporan (`/analisis-ai/predictive` → `/analisis-ai/high-risk` → `/laporan/pengiriman` & `/laporan/demurrage-risk`) — 90 detik**
   - Tunjukkan **AI Predictive Analysis** + klik **Simulasi AI gangguan** (fallback jadwal standar — UC-06) lalu **Hitung ulang**.
   - Tunjukkan **Monitor High-Risk Alerts** (filter `≤ 2 hari` — UC-12).
   - Unduh 1 file **Ekspor PDF** (tunjukkan kop resmi PT HGINDO) dan **Ekspor Excel** (UC-13 & UC-14).

---

## 4. Checklist Persiapan H-1 Demo

- [ ] **Supabase aktif**: buka dashboard Supabase H-1 demo agar project paket gratis tidak berstatus *paused*.
- [ ] **Badge Sidebar**: pastikan pojok kiri bawah sidebar bertuliskan **`Supabase Live`** (bukan `Mode Demo Lokal`).
- [ ] **Resend siap** *(jika pakai email sungguhan)*: pastikan `RESEND_API_KEY` dan `RESEND_FROM_EMAIL` aktif, dan uji kirim 1 email ke alamat pribadi.
- [ ] **Domain tautan tracking**: pastikan pratinjau di `/status/pre-alert` menampilkan `https://hgindo-shipment-tracking.vercel.app/track/...` (bukan `localhost`).
- [ ] **Siapkan 1 file PDF & 1 file TXT kecil** di desktop untuk demo sukses & gagal unggah dokumen (UC-04).
