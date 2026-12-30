# Connectors: hubungan agent dengan API tiruan

| Tool di MBA | Metode dan alamat | Dipanggil saat | Dibuat oleh |
|---|---|---|---|
| `cek_status` | GET `/api/pengguna/{id_samaran}/status` | Sebelum menjawab soal tahap, penolakan, aktivasi, dana | API Gabriel |
| `langkah_berikutnya` | GET `/api/pengguna/{id_samaran}/aksi` | Sebelum mengirim pengingat | API Gabriel |
| `simpan_janji` | POST `/api/pengguna/{id_samaran}/janji` | Pengguna menunda ke tanggal tertentu | API Gabriel |
| `ubah_izin` | POST `/api/pengguna/{id_samaran}/izin` | Pengguna mencentang izin pengingat | API Gabriel |
| `berhenti` | POST `/api/pengguna/{id_samaran}/pesan` | Pengguna membalas STOP | API Gabriel |
| `buat_tiket` | POST `/api/tiket` | Percakapan diserahkan ke CS | `server.js` di folder utama |

`id_samaran` tidak pernah ditanyakan ke pengguna. Di pilot, nilainya dipetakan dari identitas WhatsApp pengguna di sisi server.

## Sebelum disambungkan ke MBA sungguhan
API sekarang hanya berjalan di laptop (`127.0.0.1`) dan belum memakai kunci. Untuk hari hackathon:
1. Pasang API di alamat HTTPS yang bisa diakses Meta.
2. Tambahkan pemeriksaan API key.
3. Batasi agent hanya untuk nomor penguji.
