const test = require('node:test');
const assert = require('node:assert');
const { buatServer } = require('./server');

async function jalankan(fn) {
  const server = buatServer();
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const dasar = `http://127.0.0.1:${server.address().port}`;
  const panggil = async (jalur, isi) => {
    const r = await fetch(dasar + jalur, isi ? { method: 'POST', body: JSON.stringify(isi) } : undefined);
    return { kode: r.status, data: await r.json() };
  };
  try { await fn(panggil); } finally { server.close(); }
}
const webhook = (id) => ({ entry: [{ changes: [{ value: { statuses: [{ id, status: 'failed' }] } }] }] });

test('status hanya berisi kolom yang disepakati', () => jalankan(async (panggil) => {
  const { data } = await panggil('/api/pengguna/u_8841/status');
  assert.deepStrictEqual(Object.keys(data).sort(), ['dana_masuk', 'id_samaran', 'izin_pesan', 'janji_waktu', 'jumlah_pengingat', 'kode_alasan', 'status_aplikasi', 'tahap', 'waktu_tahap']);
}));

test('paling banyak tiga pengingat per tahap', () => jalankan(async (panggil) => {
  for (let i = 0; i < 3; i++) assert.strictEqual((await panggil('/api/pengguna/u_1027/pengingat', {})).kode, 201);
  assert.strictEqual((await panggil('/api/pengguna/u_1027/pengingat', {})).kode, 409);
  await panggil('/api/pengguna/u_1027/tahap', { tahap: 'akun_aktif' });
  assert.strictEqual((await panggil('/api/pengguna/u_1027/status')).data.jumlah_pengingat, 0);
}));

test('STOP mencabut izin', () => jalankan(async (panggil) => {
  await panggil('/api/pengguna/u_8841/pesan', { teks: ' stop ' });
  assert.strictEqual((await panggil('/api/pengguna/u_8841/aksi')).data.kirim, false);
}));

test('Latihan Beli butuh izin marketing dan menunggu 3 hari', () => jalankan(async (panggil) => {
  assert.match((await panggil('/api/pengguna/u_7712/aksi')).data.alasan, /izin/);
  await panggil('/api/pengguna/u_7712/izin', { marketing: true });
  assert.strictEqual((await panggil('/api/pengguna/u_7712/aksi')).data.alasan, 'belum waktunya');
  const nanti = new Date(Date.now() + 73 * 3600 * 1000).toISOString();
  assert.strictEqual((await panggil(`/api/pengguna/u_7712/aksi?sekarang=${nanti}`)).data.kirim, true);
}));

test('mode gangguan menahan pengingat dan memberi kabar sekali', () => jalankan(async (panggil) => {
  await panggil('/api/sistem', { status_aplikasi: 'gangguan' });
  await panggil('/api/sistem', { status_aplikasi: 'gangguan' });
  assert.strictEqual((await panggil('/api/kotak-keluar')).data.length, 4);
  assert.strictEqual((await panggil('/api/pengguna/u_1027/pengingat', {})).kode, 409);
  await panggil('/api/sistem', { status_aplikasi: 'normal' });
  assert.strictEqual((await panggil('/api/kotak-keluar')).data.length, 8);
}));

test('webhook gagal mengirim SMS satu kali saja', () => jalankan(async (panggil) => {
  await panggil('/api/sistem', { status_aplikasi: 'gangguan' });
  assert.strictEqual((await panggil('/webhook/status', webhook('msg_1'))).data.hasil[0].sms, true);
  assert.strictEqual((await panggil('/webhook/status', webhook('msg_1'))).data.hasil[0].sms, false);
  const sms = (await panggil('/api/kotak-keluar')).data.filter((k) => k.kanal === 'sms');
  assert.strictEqual(sms.length, 1);
}));

test('masukan salah ditolak', () => jalankan(async (panggil) => {
  assert.strictEqual((await panggil('/api/pengguna/u_8841/tahap', { tahap: 'ngawur' })).kode, 400);
  assert.strictEqual((await panggil('/api/pengguna/u_0000/status')).kode, 404);
}));
