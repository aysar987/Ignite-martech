// Mesin tahap Ignite Agent (API tiruan). Semua data di sini data simulasi.
const JAM = 3600 * 1000;
const MAKS_PENGINGAT = 3;

const TAHAP = ['data_belum_lengkap', 'kyc_ditolak', 'disetujui', 'akun_aktif', 'dana_masuk', 'transaksi_pertama'];
const KODE_ALASAN = ['FOTO_SILAU', 'NAMA_REKENING_BEDA', 'SELFIE_GAGAL'];

// Sesuai Tabel 5 proposal: tahap -> aksi, jenis pesan, jeda sebelum dikirim
const ATURAN = {
  data_belum_lengkap: { aksi: 'Sebutkan langkah yang tersisa', jenis: 'utility', jeda: 24 * JAM },
  kyc_ditolak: { aksi: 'Satu penyebab, satu perbaikan', jenis: 'utility', jeda: 0 },
  disetujui: { aksi: 'Kartu kemajuan dan tombol aktivasi', jenis: 'utility', jeda: 0 },
  akun_aktif: { aksi: 'Panduan isi RDN', jenis: 'utility', jeda: 24 * JAM },
  dana_masuk: { aksi: 'Tawarkan Latihan Beli', jenis: 'marketing', jeda: 72 * JAM },
  transaksi_pertama: null, // selesai, tidak ada pengingat
};

function buatData() {
  const sekarang = new Date().toISOString();
  const pengguna = (id, tahap, kode = null) => ({
    id_samaran: id,
    tahap,
    kode_alasan: kode,
    dana_masuk: tahap === 'dana_masuk' || tahap === 'transaksi_pertama',
    waktu_tahap: sekarang,
    izin_pesan: { utility: true, marketing: false },
    janji_waktu: null,
    jumlah_pengingat: 0,
  });
  return {
    status_aplikasi: 'normal',
    pengguna: new Map(
      [
        pengguna('u_8841', 'kyc_ditolak', 'NAMA_REKENING_BEDA'),
        pengguna('u_1027', 'disetujui'),
        pengguna('u_5530', 'akun_aktif'),
        pengguna('u_7712', 'dana_masuk'),
      ].map((p) => [p.id_samaran, p]),
    ),
    pesan: new Map(), // id pesan WhatsApp -> { id_samaran, teks, penting, sms_terkirim }
    kotak_keluar: [], // simulasi: tidak ada pesan yang benar-benar dikirim
    urutan: 0,
  };
}

function kirim(db, id_samaran, kanal, teks, penting = false) {
  const id = `msg_${++db.urutan}`;
  if (kanal === 'whatsapp') db.pesan.set(id, { id_samaran, teks, penting, sms_terkirim: false });
  const baris = { id, kanal, id_samaran, teks, waktu: new Date().toISOString() };
  db.kotak_keluar.push(baris);
  return baris;
}

function aksiBerikutnya(db, p, sekarang = new Date()) {
  const tidak = (alasan) => ({ kirim: false, alasan });
  if (db.status_aplikasi === 'gangguan') return tidak('mode gangguan: semua pengingat ditahan');
  const aturan = ATURAN[p.tahap];
  if (!aturan) return tidak('sudah transaksi pertama');
  if (!p.izin_pesan[aturan.jenis]) return tidak(`belum ada izin pesan ${aturan.jenis}`);
  if (p.jumlah_pengingat >= MAKS_PENGINGAT) return tidak('batas 3 pengingat per tahap tercapai');
  const paling_cepat = p.janji_waktu
    ? new Date(p.janji_waktu)
    : new Date(new Date(p.waktu_tahap).getTime() + aturan.jeda);
  if (sekarang < paling_cepat) return { kirim: false, alasan: 'belum waktunya', paling_cepat: paling_cepat.toISOString() };
  return { kirim: true, aksi: aturan.aksi, jenis: aturan.jenis };
}

function ubahTahap(p, tahap, kode_alasan = null) {
  p.tahap = tahap;
  p.kode_alasan = tahap === 'kyc_ditolak' ? kode_alasan : null;
  p.dana_masuk = tahap === 'dana_masuk' || tahap === 'transaksi_pertama';
  p.waktu_tahap = new Date().toISOString();
  p.janji_waktu = null;
  p.jumlah_pengingat = 0;
}

function ubahStatusAplikasi(db, status) {
  if (db.status_aplikasi === status) return;
  db.status_aplikasi = status;
  const teks = status === 'gangguan'
    ? 'Aplikasi SimInvest sedang terkendala. Pengingat kami tahan dulu.'
    : 'Aplikasi SimInvest sudah normal kembali.';
  for (const p of db.pengguna.values()) {
    if (p.izin_pesan.utility) kirim(db, p.id_samaran, 'whatsapp', teks, true);
  }
}

// Status webhook Meta "failed" untuk pesan penting -> SMS satu kali
function prosesStatusPesan(db, { id, status }) {
  const pesan = db.pesan.get(id);
  if (!pesan) return { sms: false, alasan: 'pesan tidak dikenal' };
  if (status !== 'failed') return { sms: false, alasan: `status ${status}` };
  if (!pesan.penting) return { sms: false, alasan: 'bukan pesan penting' };
  if (pesan.sms_terkirim) return { sms: false, alasan: 'SMS sudah pernah dikirim' };
  pesan.sms_terkirim = true;
  kirim(db, pesan.id_samaran, 'sms', pesan.teks);
  return { sms: true };
}

module.exports = { TAHAP, KODE_ALASAN, buatData, kirim, aksiBerikutnya, ubahTahap, ubahStatusAplikasi, prosesStatusPesan };
