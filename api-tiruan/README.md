# API tiruan Ignite Agent

Butuh Node.js 18 ke atas. Tidak ada paket yang perlu dipasang.

    node server.js     # buka http://localhost:3000
    node --test        # uji

Semua data simulasi dan hilang saat server dimatikan. WhatsApp dan SMS hanya dicatat di kotak keluar.

| Metode | Alamat | Isi |
|---|---|---|
| GET | /api/pengguna | daftar pengguna contoh |
| GET | /api/pengguna/:id/status | tahap, kode alasan, dana masuk, izin pesan |
| GET | /api/pengguna/:id/aksi | keputusan mesin tahap |
| POST | /api/pengguna/:id/tahap | {"tahap":"disetujui"} |
| POST | /api/pengguna/:id/izin | {"marketing":true} |
| POST | /api/pengguna/:id/janji | {"janji_waktu":"2027-01-25T09:00:00+08:00"} |
| POST | /api/pengguna/:id/pesan | {"teks":"STOP"} |
| POST | /api/pengguna/:id/pengingat | catat satu pengingat |
| POST | /api/sistem | {"status_aplikasi":"gangguan"} |
| POST | /webhook/status | payload status WhatsApp; "failed" memicu SMS |
| GET | /api/kotak-keluar | pesan yang "terkirim" |
