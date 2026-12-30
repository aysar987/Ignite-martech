const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const E = require('../api-tiruan/engine');
const { buatAplikasi } = require('../server');

const skrip = fs.readFileSync(path.join(__dirname, '../data-dashboard/data_simulasi.js'), 'utf8');
const DATA = new Function(`${skrip}; return DATA;`)();

test('Data dashboard: pengguna demo dan API punya tahap awal yang sama', () => {
  for (const p of E.buatData().pengguna.values()) {
    assert.deepStrictEqual(DATA.filter((b) => b[0] === p.id_samaran), [[p.id_samaran, 'Ignite Agent', p.tahap, p.kode_alasan ?? '']]);
  }
  assert.strictEqual(new Set(DATA.map((b) => b[0])).size, 3000);
  assert.ok(DATA.every((b) => E.TAHAP.includes(b[2])));
});

test('Dashboard dan datanya disajikan server', async (t) => {
  const server = buatAplikasi().listen(0, '127.0.0.1');
  t.after(() => server.close());
  await new Promise((r) => server.once('listening', r));
  const alamat = `http://127.0.0.1:${server.address().port}`;
  const halaman = await fetch(`${alamat}/dashboard`);
  assert.strictEqual(halaman.status, 200);
  assert.match(await halaman.text(), /DATA SIMULASI/);
  assert.strictEqual(await (await fetch(`${alamat}/data_simulasi.js`)).text(), skrip);
});

test('Semua gaya dan skrip yang dirujuk halaman bisa diambil', async (t) => {
  const server = buatAplikasi().listen(0, '127.0.0.1');
  t.after(() => server.close());
  await new Promise((r) => server.once('listening', r));
  const alamat = `http://127.0.0.1:${server.address().port}`;
  for (const jalur of ['/', '/chat', '/dashboard']) {
    const isi = await (await fetch(alamat + jalur)).text();
    const rujukan = [...isi.matchAll(/(?:<link[^>]+href|<script src|<a href)="([^"]+)"/g)].map((m) => m[1]);
    assert.ok(rujukan.length >= 5, jalur);
    for (const r of rujukan) assert.strictEqual((await fetch(new URL(r, alamat + jalur))).status, 200, `${jalur} -> ${r}`);
  }
});
