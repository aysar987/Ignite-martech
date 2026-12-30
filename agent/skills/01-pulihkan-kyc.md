# Skill: Pulihkan KYC

**Dipakai saat:** `tahap` = `data_belum_lengkap` atau `kyc_ditolak`.

**Langkah**
1. Panggil `cek_status`.
2. Sebut satu penyebab dan satu perbaikan sesuai tabel.
3. Beri tombol: **Buka kolomnya**, **Bicara dengan CS**.
4. Kalau pengguna bilang sudah memperbaiki, jelaskan bahwa data akan ditinjau lagi. Jangan bilang pasti lolos.
5. Kalau sudah gagal 2 kali, pindah ke skill `04-serah-ke-cs`.

| `kode_alasan` | Penyebab | Perbaikan |
|---|---|---|
| `FOTO_SILAU` | Foto e-KTP silau atau kurang jelas | Foto ulang tanpa flash, seluruh sudut terlihat |
| `NAMA_REKENING_BEDA` | Nama pemilik rekening bank berbeda dengan e-KTP | Pakai rekening atas nama sendiri |
| `SELFIE_GAGAL` | Wajah belum terbaca jelas | Selfie ulang di tempat terang, lepas masker dan kacamata |

**Contoh**
> Halo Kak, pendaftarannya belum bisa disetujui. Penyebabnya satu: nama pemilik rekening berbeda dengan e-KTP. Pakai rekening atas nama Kakak sendiri, ya.

Foto selalu diambil di aplikasi, tidak pernah dikirim lewat chat.
