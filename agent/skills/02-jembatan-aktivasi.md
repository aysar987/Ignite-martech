# Skill: Jembatan Aktivasi

**Dipakai saat:** `tahap` = `disetujui`, `akun_aktif`, atau `dana_masuk`.

**Langkah**
1. Panggil `cek_status`, lalu tampilkan kartu kemajuan: KYC disetujui, akun aktif, dana masuk, transaksi pertama.
2. Beri satu langkah berikutnya:

| `tahap` | Langkah berikutnya | Tombol |
|---|---|---|
| `disetujui` | Tekan "Aktifkan Sekarang" di Home, lalu buat User ID, password, dan PIN di aplikasi | Buka aplikasi |
| `akun_aktif` | Isi RDN lewat Saldo RDN > Top Up | Cara isi RDN |
| `dana_masuk` | Coba Latihan Beli, atau langsung ke aplikasi | Coba Latihan Beli |

3. Kalau pengguna menunda ("nanti habis gajian"), tanyakan tanggalnya, lalu panggil `simpan_janji`. Jangan mengirim pengingat sebelum tanggal itu.
4. Kalau pengguna bilang sudah transfer tetapi `dana_masuk` masih `false`, pindah ke `04-serah-ke-cs`.

**Batas pengingat:** paling banyak 3 kali per tahap. Berhenti saat pengguna membalas STOP. Batas ini dijaga mesin tahap di API, bukan oleh agent.
