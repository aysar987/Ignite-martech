# Ignite Agent: prototipe

Pendamping WhatsApp untuk SimInvest, Martech Hackathon 2026 (1ENGAGE x Meta).
**Seluruh data simulasi.** Tidak ada pesan yang benar-benar dikirim.

## Menjalankan
Butuh Node.js 20 ke atas. Tidak ada paket yang perlu dipasang.

    npm start     # chat: http://localhost:3000/chat   dashboard: http://localhost:3000/dashboard   API: http://localhost:3000/
    npm test      # semua uji

## Isi
| Folder atau berkas | Isi | Penanggung jawab |
|---|---|---|
| `api-tiruan/` | API tiruan, mesin tahap, mode gangguan, cadangan SMS | Gabriel (Informatika 2) |
| `agent/instruksi.md` | Instruksi utama agent | Aysar (Informatika 1) |
| `agent/skills/` | 5 Skills, termasuk aturan serah ke CS | Aysar |
| `agent/knowledge/faq.csv` | Basis pengetahuan dengan sumber dan tanggal tinjau | Aysar |
| `agent/connectors.md` | Tool agent dan alamat API-nya | Aysar dan Gabriel |
| `agent/percakapan.js` | Simulator alur percakapan | Aysar |
| `uji/pertanyaan-uji.csv` | 125 pertanyaan uji | Aysar |
| `data-dashboard/` | Data simulasi 3 kelompok x 1.000 orang dan dashboard funnel | Informatika 3 |
| `uji-latihan-beli/` | Panduan, lembar catatan, dan rekap uji prototipe Latihan Beli | Informatika 3 |
| `ui/` | Gaya, huruf Figtree (lisensi di `OFL.txt`), dan hitungan funnel yang dipakai bersama | Informatika 3 |
| `server.js`, `chat.html` | Menyatukan API, simulator, dan dashboard dalam satu alamat | Aysar |

## Urutan demo (Tabel 14 proposal)
Tombol **Skenario demo** di `/chat` memilih pengguna dan mengembalikannya ke titik awal.

1. **KYC dipulihkan:** tulis "kenapa ditolak?", tekan "Sudah kuperbaiki", lalu tahap "KYC disetujui".
2. **Jembatan Aktivasi:** tulis "nanti habis gajian", pilih tanggal, tekan "Kirim pengingat" (ditahan). Tekan "Lompat ke" tanggal itu, lalu kirim lagi.
3. **Latihan Beli:** tanya "saham apa yang bagus?" dan "pasti untung, kan?" (ditolak), lalu "Coba Latihan Beli".

Funnel di samping chat langsung ikut berubah. `/dashboard` menampilkan rinciannya dan mengikuti dalam sekitar 2 detik.

Jalankan ulang server sebelum tampil di depan juri: hitungan "Sudah kuperbaiki" tersimpan selama server hidup, dan yang ketiga diteruskan ke CS.

## Batas yang perlu diketahui
- Angka dashboard adalah data simulasi dari asumsi tim (lihat `data-dashboard/buat_data.py`), bukan hasil pilot. Setelah skrip itu diubah, jalankan `python data-dashboard/buat_data.py`.
- Simulator memakai aturan kata kunci, **bukan AI**. Fungsinya menguji alur, batasan, dan sambungan API.
- 125 pertanyaan uji lulus karena aturannya disusun bersama pertanyaan itu. Pada 20 kalimat baru yang belum pernah dilihat, simulator hanya mengenali 6. Kalimat yang tidak dikenali ditawari CS. Jadi hasil uji ini **bukan** ukuran akurasi agent.
- Di Meta Business Agent, 125 pertanyaan ini harus dijalankan ulang dan jawabannya dinilai manusia.
- Di `faq.csv`, `status_sumber` = `arsip` berarti jawabannya berasal dari pusat bantuan lama yang kini dialihkan ke siminvest.id/help. Minta SimInvest mengonfirmasinya sebelum pilot.
- API belum memakai kunci dan hanya berjalan di laptop. Lihat `agent/connectors.md`.
