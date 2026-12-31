// Menyatukan API tiruan (Gabriel), simulator percakapan, dan dashboard funnel.
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const E = require('./api-tiruan/engine');
const { buatServer } = require('./api-tiruan/server');
const { buatAgent } = require('./agent/percakapan');

const BERKAS = {
  '/dashboard': ['data-dashboard/dashboard.html', 'text/html'],
  '/data_simulasi.js': ['data-dashboard/data_simulasi.js', 'text/javascript'],
  '/ui/gaya.css': ['ui/gaya.css', 'text/css'],
  '/ui/font.css': ['ui/font.css', 'text/css'],
  '/ui/funnel.js': ['ui/funnel.js', 'text/javascript'],
  '/ui/aset/ignite-logo.png': ['ui/aset/ignite-logo.png', 'image/png'],
  '/ui/aset/ignite-maskot.png': ['ui/aset/ignite-maskot.png', 'image/png'],
};

function buatAplikasi() {
  const db = E.buatData();
  // Tambahan contoh supaya semua tahap bisa dicoba
  db.pengguna.set('u_3301', { ...structuredClone(db.pengguna.get('u_1027')), id_samaran: 'u_3301', tahap: 'data_belum_lengkap' });
  const agent = buatAgent(db);
  const api = buatServer(db);

  return http.createServer(async (req, res) => {
    const jawab = (kode, isi) => { res.writeHead(kode, { 'Content-Type': 'application/json; charset=utf-8' }); res.end(JSON.stringify(isi, null, 2)); };
    const { pathname } = new URL(req.url, 'http://lokal');
    if (req.method === 'GET' && pathname === '/chat') {
      res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
      return res.end(fs.readFileSync(path.join(__dirname, 'chat.html')));
    }
    if (req.method === 'GET' && Object.hasOwn(BERKAS, pathname)) {
      const [berkas, tipe] = BERKAS[pathname];
      res.writeHead(200, { 'Content-Type': tipe.startsWith('text/') ? `${tipe}; charset=utf-8` : tipe });
      return res.end(fs.readFileSync(path.join(__dirname, berkas)));
    }
    if (req.method === 'GET' && pathname === '/api/tiket') return jawab(200, db.tiket);
    if (req.method !== 'POST' || !['/api/chat', '/api/chat/ingatkan', '/api/chat/kembalikan', '/api/tiket'].includes(pathname)) return api.emit('request', req, res);
    try {
      let teks = '';
      for await (const potong of req) { teks += potong; if (teks.length > 10_000) throw new Error('badan terlalu besar'); }
      const isi = JSON.parse(teks || '{}');
      const sekarang = isi.sekarang ? new Date(isi.sekarang) : new Date();
      if (Number.isNaN(sekarang.getTime())) throw new Error('sekarang harus tanggal ISO');
      if (!db.pengguna.has(isi.id_samaran)) return jawab(404, { galat: 'pengguna tidak ditemukan' });
      if (pathname === '/api/chat') return jawab(200, agent.jawab(isi.id_samaran, String(isi.teks ?? ''), sekarang));
      if (pathname === '/api/chat/ingatkan') return jawab(200, agent.ingatkan(isi.id_samaran, sekarang));
      if (pathname === '/api/tiket') { agent.jawab(isi.id_samaran, 'bicara dengan CS', sekarang); return jawab(201, db.tiket.at(-1)); }
      agent.kembalikan(isi.id_samaran);
      return jawab(200, { dipegang_cs: false });
    } catch (err) { return jawab(400, { galat: err.message }); }
  });
}

if (require.main === module) {
  const port = Number(process.env.PORT) || 3000;
  buatAplikasi().listen(port, '127.0.0.1', () => console.log(`Chat: http://localhost:${port}/chat\nDashboard: http://localhost:${port}/dashboard\nAPI : http://localhost:${port}/`));
}
module.exports = { buatAplikasi };
