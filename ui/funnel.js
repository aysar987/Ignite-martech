// Hitungan funnel yang dipakai bersama oleh chat.html dan dashboard.html. Butuh DATA dari data_simulasi.js.
const TAHAP = ['kyc_ditolak', 'disetujui', 'akun_aktif', 'dana_masuk', 'transaksi_pertama'];

// Jumlah orang yang mencapai tiap tahap, dari selesai KYC sampai transaksi pertama
const capaian = (kelompok) => {
  const posisi = DATA.filter((b) => b[1] === kelompok).map((b) => TAHAP.indexOf(b[2]));
  return TAHAP.map((_, i) => posisi.filter((p) => p >= i).length);
};

// Pengguna demo dari API menimpa baris dengan ID yang sama. Yang belum selesai mengisi KYC belum dihitung.
function gabung(pengguna) {
  for (const p of pengguna) {
    const i = DATA.findIndex((b) => b[0] === p.id_samaran);
    if (i >= 0) DATA.splice(i, 1);
    if (TAHAP.includes(p.tahap)) DATA.push([p.id_samaran, 'Ignite Agent', p.tahap, p.kode_alasan || '']);
  }
}
