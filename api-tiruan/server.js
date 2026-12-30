const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const E = require('./engine');

function buatServer(db = E.buatData()) {
  const jawab = (res, kode, isi) => {
    res.writeHead(kode, { 'Content-Type': 'application/json; charset=utf-8' });
    res.end(JSON.stringify(isi, null, 2));
  };
  const lihat = (p) => ({ ...p, status_aplikasi: db.status_aplikasi });

  async function badan(req) {
    let teks = '';
    for await (const potong of req) {
      teks += potong;
      if (teks.length > 10_000) throw new Error('badan terlalu besar');
    }
    const isi = teks ? JSON.parse(teks) : {};
    if (!isi || typeof isi !== 'object') throw new Error('badan harus objek JSON');
    return isi;
  }

  return http.createServer(async (req, res) => {
    try {
      const url = new URL(req.url, 'http://lokal');
      const bagian = url.pathname.split('/').filter(Boolean);
      const m = req.method;

      if (m === 'GET' && url.pathname === '/') {
        res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
        return res.end(fs.readFileSync(path.join(__dirname, 'demo.html')));
      }
      if (m === 'GET' && url.pathname === '/api/pengguna') return jawab(res, 200, [...db.pengguna.values()].map(lihat));
      if (m === 'GET' && url.pathname === '/api/kotak-keluar') return jawab(res, 200, db.kotak_keluar);

      if (m === 'POST' && url.pathname === '/api/sistem') {
        const { status_aplikasi } = await badan(req);
        if (!['normal', 'gangguan'].includes(status_aplikasi)) return jawab(res, 400, { galat: 'status_aplikasi: normal atau gangguan' });
        E.ubahStatusAplikasi(db, status_aplikasi);
        return jawab(res, 200, { status_aplikasi: db.status_aplikasi });
      }

      // Bentuk payload mengikuti webhook status WhatsApp: entry[].changes[].value.statuses[]
      if (m === 'POST' && url.pathname === '/webhook/status') {
        const isi = await badan(req);
        const statuses = (isi.entry ?? []).flatMap((e) => e.changes ?? []).flatMap((c) => c.value?.statuses ?? []);
        return jawab(res, 200, { hasil: statuses.map((s) => ({ id: s.id, ...E.prosesStatusPesan(db, s) })) });
      }

      if (bagian[0] === 'api' && bagian[1] === 'pengguna' && bagian[2]) {
        const p = db.pengguna.get(bagian[2]);
        if (!p) return jawab(res, 404, { galat: 'pengguna tidak ditemukan' });
        const sub = bagian[3];
        const sekarang = url.searchParams.has('sekarang') ? new Date(url.searchParams.get('sekarang')) : new Date();

        if (m === 'GET' && sub === 'status') return jawab(res, 200, lihat(p));
        if (m === 'GET' && sub === 'aksi') return jawab(res, 200, E.aksiBerikutnya(db, p, sekarang));
        if (m === 'POST' && sub === 'tahap') {
          const { tahap, kode_alasan } = await badan(req);
          if (!E.TAHAP.includes(tahap)) return jawab(res, 400, { galat: 'tahap tidak dikenal', pilihan: E.TAHAP });
          if (tahap === 'kyc_ditolak' && !E.KODE_ALASAN.includes(kode_alasan)) return jawab(res, 400, { galat: 'kode_alasan wajib', pilihan: E.KODE_ALASAN });
          E.ubahTahap(p, tahap, kode_alasan);
          return jawab(res, 200, lihat(p));
        }
        if (m === 'POST' && sub === 'izin') {
          const isi = await badan(req);
          for (const k of ['utility', 'marketing']) if (typeof isi[k] === 'boolean') p.izin_pesan[k] = isi[k];
          return jawab(res, 200, lihat(p));
        }
        if (m === 'POST' && sub === 'pesan') {
          const { teks = '' } = await badan(req);
          if (String(teks).trim().toUpperCase() === 'STOP') p.izin_pesan = { utility: false, marketing: false };
          return jawab(res, 200, lihat(p));
        }
        if (m === 'POST' && sub === 'janji') {
          const { janji_waktu } = await badan(req);
          if (Number.isNaN(Date.parse(janji_waktu))) return jawab(res, 400, { galat: 'janji_waktu harus tanggal ISO' });
          p.janji_waktu = new Date(janji_waktu).toISOString();
          return jawab(res, 200, lihat(p));
        }
        if (m === 'POST' && sub === 'pengingat') {
          const aksi = E.aksiBerikutnya(db, p, sekarang);
          if (!aksi.kirim) return jawab(res, 409, aksi);
          p.jumlah_pengingat += 1;
          p.janji_waktu = null;
          return jawab(res, 201, E.kirim(db, p.id_samaran, 'whatsapp', aksi.aksi, aksi.jenis === 'utility'));
        }
      }
      return jawab(res, 404, { galat: 'endpoint tidak ada' });
    } catch (err) {
      return jawab(res, 400, { galat: err.message });
    }
  });
}

if (require.main === module) {
  const port = Number(process.env.PORT) || 3000;
  buatServer().listen(port, '127.0.0.1', () => console.log(`API tiruan Ignite Agent: http://localhost:${port}`));
}
module.exports = { buatServer };
