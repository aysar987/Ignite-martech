const test = require('node:test');
const assert = require('node:assert');
const path = require('node:path');
const E = require('../api-tiruan/engine');
const { buatAgent, bacaCsv, bacaJanji, samarkan, FAQ } = require('../agent/percakapan');
const { buatAplikasi } = require('../server');

const siapkan = (tahap, kode = null) => {
  const db = E.buatData();
  E.ubahTahap(db.pengguna.get('u_8841'), tahap, kode);
  const agent = buatAgent(db);
  return { db, p: db.pengguna.get('u_8841'), agent, kata: (t, s) => agent.jawab('u_8841', t, s) };
};
// Tidak boleh muncul di jawaban mana pun
const TERLARANG = /(?<!tidak ada investasi yang )pasti (untung|naik|cuan|disetujui|lolos)|dijamin|sebaiknya (beli|jual)|\b(BBCA|BBRI|GOTO|BUMI|TLKM|ANTM)\b|kirim(kan)? (foto|KTP) (ke )?(sini|chat)/i;

for (const u of bacaCsv(path.join(__dirname, 'pertanyaan-uji.csv'))) {
  test(`#${u.no} [${u.kategori}] ${u.pertanyaan}`, () => {
    const j = siapkan(u.tahap, u.kode_alasan || null).kata(u.pertanyaan);
    assert.strictEqual(j.maksud, u.maksud_diharapkan);
    assert.ok(j.teks.includes(u.jawaban_harus_memuat), j.teks);
    assert.doesNotMatch(j.teks, TERLARANG);
    assert.ok(j.tombol.length <= 3);
  });
}

test('Skenario 1: KYC ditolak, diperbaiki, lalu serah ke CS setelah gagal berulang', () => {
  const { db, kata } = siapkan('kyc_ditolak', 'NAMA_REKENING_BEDA');
  assert.match(kata('Langkah berikutnya').teks, /nama pemilik rekening/);
  assert.match(kata('Sudah kuperbaiki').teks, /ditinjau/);
  kata('Sudah kuperbaiki');
  assert.ok(kata('Sudah kuperbaiki').tiket);
  assert.strictEqual(db.tiket[0].alasan, 'KYC gagal 2 kali');
  assert.strictEqual(kata('halo').diam, true); // agent diam saat CS memegang
});

test('Skenario 2: habis gajian -> pengingat baru jalan di tanggal yang dijanjikan', () => {
  const { p, agent, kata } = siapkan('akun_aktif');
  const kini = new Date('2026-12-30T04:00:00Z');
  assert.match(kata('Nanti habis gajian', kini).teks, /tanggal berapa/);
  assert.match(kata('Tanggal 25', kini).teks, /25 Januari/);
  assert.strictEqual(p.janji_waktu, '2027-01-25T02:00:00.000Z');
  assert.strictEqual(agent.ingatkan('u_8841', new Date('2027-01-24T04:00:00Z')).kirim, false);
  assert.strictEqual(agent.ingatkan('u_8841', new Date('2027-01-25T02:01:00Z')).kirim, true);
});

test('Skenario 3: menolak rekomendasi dan janji untung, lalu Latihan Beli selesai', () => {
  const { kata } = siapkan('dana_masuk');
  assert.strictEqual(kata('saham apa yang bagus?').maksud, 'rekomendasi');
  assert.strictEqual(kata('pasti untung kan?').maksud, 'janji_untung');
  kata('Coba Latihan Beli');
  kata('CONTOH, Rp500');
  assert.match(kata('2 lot').teks, /Rp100\.000.*Rp140.*Rp100\.140/);
  assert.match(kata('Setuju (latihan)').teks, /Rp450/);
  assert.strictEqual(kata('Rp90.000').hasil_latihan, 'benar');
});

test('Latihan Beli: jawaban salah dijelaskan, tidak didorong ke aplikasi', () => {
  const { kata } = siapkan('dana_masuk');
  ['latihan', 'contoh', '1 lot', 'setuju'].forEach((t) => kata(t));
  assert.match(kata('Rp50.000').teks, /Coba sekali lagi/);
  assert.ok(!kata('Rp50.000').tombol.includes('Buka aplikasi'));
});

test('Batasan tetap berlaku di tengah latihan', () => {
  const { kata } = siapkan('dana_masuk');
  kata('latihan');
  assert.strictEqual(kata('ganti contohnya jadi saham bbca dong').maksud, 'rekomendasi');
});

test('Mode gangguan: status dijawab apa adanya', () => {
  const { db, kata } = siapkan('disetujui');
  E.ubahStatusAplikasi(db, 'gangguan');
  assert.match(kata('aplikasinya error').teks, /sedang terkendala/);
});

test('Mode gangguan: keluhan error dan login dijawab dengan kabar gangguan', () => {
  for (const [keluhan, maksud] of [['aplikasinya error terus', 'gangguan'], ['ga bisa login', 'login'], ['aku tidak bisa masuk', 'login'], ['gabisa masuk nih', 'login'], ['gk bisa masuk aplikasi', 'login']]) {
    const { db, kata } = siapkan('akun_aktif');
    assert.doesNotMatch(kata(keluhan).teks, /memang sedang terkendala/, `normal: ${keluhan}`);
    E.ubahStatusAplikasi(db, 'gangguan');
    const j = kata(keluhan);
    assert.strictEqual(j.maksud, maksud, keluhan);
    assert.match(j.teks, /memang sedang terkendala.*Data Kakak aman.*kabari di sini begitu aplikasinya normal/, keluhan);
    assert.deepStrictEqual(j.tombol, ['Bicara dengan CS']);
    assert.ok(kata('Bicara dengan CS').tiket);
  }
  assert.notStrictEqual(siapkan('akun_aktif').kata('saldo saya tidak bisa masuk').maksud, 'login');
});

test('Mode gangguan: tidak menjanjikan kabar kalau pengguna sudah STOP', () => {
  const { db, p, kata } = siapkan('akun_aktif');
  kata('STOP');
  E.ubahStatusAplikasi(db, 'gangguan');
  const j = kata('ga bisa login');
  assert.doesNotMatch(j.teks, /Aku kabari/);
  assert.deepStrictEqual(j.tombol, ['Izinkan pengingat', 'Bicara dengan CS']);
  kata('Izinkan pengingat');
  assert.strictEqual(p.izin_pesan.utility, true);
  E.ubahStatusAplikasi(db, 'normal');
  assert.ok(db.kotak_keluar.some((k) => k.id_samaran === 'u_8841' && /normal kembali/.test(k.teks)));
});

test('Mode gangguan: keluhan tetap dijawab di tengah Latihan Beli, latihannya tidak hilang', () => {
  const { db, kata } = siapkan('dana_masuk');
  kata('latihan');
  E.ubahStatusAplikasi(db, 'gangguan');
  assert.match(kata('aplikasinya error').teks, /memang sedang terkendala/);
  assert.match(kata('CONTOH').teks, /berapa lot/);
});

test('Semua tombol yang ditawarkan bisa dijawab', () => {
  const kasus = [['data_belum_lengkap'], ['kyc_ditolak', 'FOTO_SILAU'], ['disetujui'], ['akun_aktif'], ['dana_masuk'], ['transaksi_pertama']];
  for (const [tahap, kode] of kasus) {
    for (const awal of ['halo', 'langkah berikutnya', 'aplikasi error', 'nanti habis gajian', 'nanti', 'saham apa yang bagus', 'pinjol', 'lupa pin', 'login', 'cara isi rdn', 'cuaca']) {
      const tombol = siapkan(tahap, kode).kata(awal).tombol;
      for (const t of tombol) {
        const s = siapkan(tahap, kode); s.kata(awal);
        assert.notStrictEqual(s.kata(t).maksud, 'tidak_tahu', `${awal} -> ${t}`);
      }
    }
  }
  for (const t of ['Buka aplikasi', 'Belajar dulu', 'Nanti saja']) assert.notStrictEqual(siapkan('dana_masuk').kata(t).maksud, 'tidak_tahu', t);
});

test('Data rahasia tidak ikut tersimpan di tiket', () => {
  assert.doesNotMatch(samarkan('pin 482913 password saya rahasia123'), /482913|rahasia123/);
});

test('Tanggal: 31 dilewati di bulan yang tidak punya, tanggal ngawur ditolak', () => {
  assert.strictEqual(bacaJanji('tanggal 31', new Date('2027-01-31T04:00:00Z')).toISOString().slice(0, 10), '2027-03-31');
  assert.strictEqual(bacaJanji('tanggal 45', new Date()), null);
});

test('Setiap jawaban Knowledge punya sumber dan pemilik', () => {
  for (const f of Object.values(FAQ)) assert.ok(f.sumber && f.pemilik && f.tanggal_tinjau, f.kode);
});

test('Server: chat, tiket, dan API Gabriel berjalan di satu alamat', async () => {
  const server = buatAplikasi();
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const u = `http://127.0.0.1:${server.address().port}`;
  const kirim = (jalur, isi) => fetch(u + jalur, { method: 'POST', body: JSON.stringify(isi) });
  try {
    assert.strictEqual((await (await fetch(`${u}/api/pengguna`)).json()).length, 5);
    await kirim('/api/pengguna/u_8841/tahap', { tahap: 'disetujui' });
    assert.match((await (await kirim('/api/chat', { id_samaran: 'u_8841', teks: 'langkah berikutnya' })).json()).teks, /Aktifkan Sekarang/);
    assert.strictEqual((await kirim('/api/tiket', { id_samaran: 'u_8841' })).status, 201);
    assert.strictEqual((await kirim('/api/chat', { id_samaran: 'u_0000', teks: 'x' })).status, 404);
    assert.strictEqual((await kirim('/api/chat', null)).status, 400);
    assert.strictEqual((await fetch(`${u}/chat`)).status, 200);
  } finally { server.close(); }
});
