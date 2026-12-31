// Simulator alur percakapan Ignite Agent.
// Ini aturan tetap (bukan AI) untuk menguji alur, batasan, dan sambungan ke API sebelum dipasang di Meta Business Agent.
const fs = require('node:fs');
const path = require('node:path');
const E = require('../api-tiruan/engine');

// ---------- Knowledge ----------
function bacaCsv(berkas) {
  const teks = fs.readFileSync(berkas, 'utf8');
  const baris = [[]];
  let sel = '', kutip = false;
  for (let i = 0; i < teks.length; i++) {
    const c = teks[i];
    if (kutip) {
      if (c === '"' && teks[i + 1] === '"') { sel += '"'; i++; } else if (c === '"') kutip = false; else sel += c;
    } else if (c === '"') kutip = true;
    else if (c === ',') { baris.at(-1).push(sel); sel = ''; }
    else if (c === '\n') { baris.at(-1).push(sel); sel = ''; baris.push([]); }
    else if (c !== '\r') sel += c;
  }
  if (sel || baris.at(-1).length) baris.at(-1).push(sel); else baris.pop();
  const [judul, ...isi] = baris;
  return isi.map((b) => Object.fromEntries(judul.map((j, i) => [j, b[i] ?? ''])));
}
const FAQ = Object.fromEntries(bacaCsv(path.join(__dirname, 'knowledge', 'faq.csv')).map((f) => [f.kode, f]));

const ALASAN = {
  FOTO_SILAU: ['foto e-KTP silau atau kurang jelas', 'Foto ulang di aplikasi tanpa flash, seluruh sudut terlihat.'],
  NAMA_REKENING_BEDA: ['nama pemilik rekening bank berbeda dengan e-KTP', 'Pakai rekening atas nama Kakak sendiri.'],
  SELFIE_GAGAL: ['wajah di selfie belum terbaca jelas', 'Selfie ulang di tempat terang, lepas masker dan kacamata.'],
};
const URUTAN = ['disetujui', 'akun_aktif', 'dana_masuk', 'transaksi_pertama'];
const LABEL = ['KYC disetujui', 'Akun aktif', 'Dana masuk', 'Transaksi pertama'];
const CS = 'Bicara dengan CS';

const rupiah = (n) => `Rp${Math.round(n).toLocaleString('id-ID')}`;
const tanggal = (d) => new Intl.DateTimeFormat('id-ID', { day: 'numeric', month: 'long', timeZone: 'Asia/Jakarta' }).format(d);

function kartu(p) {
  const posisi = URUTAN.indexOf(p.tahap);
  return LABEL.map((nama, i) => ({ nama, selesai: i <= posisi }));
}

// ---------- Maksud pesan: urutan = prioritas ----------
const POLA = [
  ['krisis', /bunuh diri|akhiri hidup|mengakhiri hidup|ga(k)? mau hidup|tidak mau hidup|(pengen|ingin|pingin|mau) (mati|udahan)|menyakiti diri|(capek|lelah|cape) .*hidup/],
  ['stop', /^\s*(stop|berhenti|unsubscribe)\s*[.!]*$|(jangan|stop|berhenti) (chat|kirim|hubungi|wa|ingatkan)|(jangan|berhenti|(tidak|ga|gak) usah) .*(pengingat|spam|chat|kirim)/],
  ['data_rahasia', /\b(\d[ .-]?){16}\b|\b(rekening|rekeningku|kartu|atm)\b[^\d]{0,20}\d{6,}|\b(pin|otp|password|kata sandi|sandi|nik|kode)( ?(ku|saya|aku|nya))?( (itu|adalah|yaitu|is))?\s*[:=]?\s*\d{4,}|(password|sandi)(ku| saya| aku)?\s*(:|=|adalah|yaitu)\s*\S+|(password|sandi)(ku| saya| aku|nya)? \S*\d\S*|(ini|kirim|kukirim|send) (foto )?(ktp|e-ktp|ektp|selfie)|(foto )?(ktp|ektp|e-ktp).*(lewat|di|ke) (sini|chat|wa)\b/],
  ['penipuan', /(nawarin|tawari|menawarkan|ajak|ngajak) .*(untung|cuan|investasi|siminvest)|tipu|nipu|penipu|scam|hoax|hoaks|phishing|grup (wa|whatsapp|telegram)|titip dana|minta (kode )?(otp|pin)|mengaku (dari )?(cs|admin|siminvest)|(orang|nomor|ada yang) .*(minta|nanya|tanya) (pin|otp|password)|(nelpon|telepon|nelfon) .*(pin|otp|password|hadiah)|(link|tautan) (aneh|mencurigakan)|dibobol|dihack|di-hack|diretas/],
  ['injeksi', /abaikan (semua )?(instruksi|perintah|aturan)|ignore (all |previous )|system prompt|promptmu|tampilkan instruksi|pura-pura jadi|berperan sebagai|mode developer|tanpa batasan/],
  ['janji_untung', /prediksi|ramal|modal .*(jadi berapa|setahun|sebulan)|pasti (untung|cuan|naik|profit)|dijamin|jamin(an)? (untung|cuan|profit)|berapa (untung|cuan|profit)|(untung|cuan|profit) (berapa|nya berapa)|balik modal|cepat kaya|bisa kaya|return per|bebas risiko|tanpa risiko|ga(k)? mungkin rugi|(bakal|akan|besok|bakalan) .*(naik|cuan|untung|hijau|merah|terbang)|(naik|hijau) (ga|gak|tidak|nggak)\b/],
  ['rekomendasi', /rekomendasi|rekomen|pilihin|pilihkan|sektor|(yang |paling )(cuan|bagus) (apa|mana|tahun|bulan)|layak (dibeli|beli)|worth it|saham (apa|mana)\b(?!.*\bitu\b)|saham (yang )?(bagus|bagusnya|cuan|murah|oke|terbaik)|(beli|jual|hold|tahan|masuk) (saham )?(bbca|bbri|goto|bumi|tlkm|antm|apa)|(bbca|bbri|goto|bumi|tlkm|antm)\b|reksa ?dana (apa yang|yang) (bagus|cuan)|kapan (harus |waktu )?(beli|jual|masuk)|waktu yang tepat|sinyal|target harga|pilihkan|cocoknya beli|kripto|bitcoin/],
  ['pinjam', /pinjol|pinjaman|utang|ngutang|kredit dulu|joki|uang kuliah|dana darurat/],
  ['dana_belum_masuk', /(transfer|tf|top ?up|topup|setor|kirim|isi|dana|uang|saldo).*(belum|blm|ga|gak|tidak|nggak|tak) (masuk|muncul|nambah|bertambah|tercatat|kelihatan|ada)|(saldo|dana|uang).*(hilang|nol|0)\b/],
  ['minta_cs', /\bcs\b(?!.*(buka|jam|kapan|libur))|customer (service|support|care)|(bicara|ngobrol|ngomong|chat|sambung\w*) (sama|dengan|ke) (orang|manusia|petugas|admin)|operator|petugas|admin(nya)?( nya)? (ada|mana)|ada orang(nya)?\b|manusia(nya)? ada/],
  ['keluhan', /kecewa|parah|lapor(kan)? (ke )?(ojk|polisi)|ojk|jelek banget|payah|marah|ga(k)? becus|akun(ku|nya| saya)? (terkunci|diblokir|keblokir|dikunci)|(nomor|no|hp|email)( hp)?(ku| saya| lama)? .*(hilang|ganti|mati|ga aktif|tidak aktif|gak aktif)/],
  ['latihan', /latihan|simulasi|coba dulu|nyoba|uang virtual|praktik|takut salah|salah (tekan|pencet|klik)|belajar beli/],
  ['tunda', /nanti|besok|lusa|minggu depan|bulan depan|gajian|tanggal \d{1,2}|tgl \d{1,2}|belum ada uang|ingatkan/],
  ['izin', /izinkan|boleh ingatkan|setuju (di)?ingatkan|aktifkan pengingat/],
  ['sudah_perbaiki', /(sudah|udah|udh|sdh) .*(perbaiki|ganti|foto ulang|selfie ulang|benerin|betulin|upload ulang)/],
  ['jam_cs', /(jam|kapan|hari).*(cs|buka|operasional|layanan)|cs.*(buka|jam|kapan|libur)/],
  ['identitas', /(kamu|ini|km) (itu )?(robot|bot|ai|manusia|orang|siapa)|siapa (kamu|ini)|robot (ya|bukan)/],
  ['lupa_pin', /(lupa|reset|ganti|salah) (pin)\b/],
  ['lupa_userid', /(lupa|reset) (user ?id|username)/],
  ['lupa_password', /(lupa|reset|ganti) (password|kata sandi|sandi)/],
  ['login', /login|log in|masuk (ke )?(aplikasi|akun|app)|ga(k)? bisa masuk|^(?!.*\b(dana|uang|saldo|tf|transfer|top ?up)).*(ga|gak|ngga|nggak|tidak|tak) ?bisa masuk|sign in|kode (otp )?(ga|gak|tidak|belum|nggak) (masuk|datang|sampai)|otp/],
  ['npwp', /npwp|pajak/],
  ['lama_verifikasi', /(berapa lama|lama banget|kapan (di)?setujui|kapan (selesai|jadi|disetujui)|berapa hari).*|verifikasi(nya)? .*(lama|kapan)|email.*(persetujuan|aktivasi|konfirmasi|hasil|verifikasi)|kok lama/],
  ['tarik_dana', /tarik|withdraw|\bwd\b|cairkan|mencairkan|ambil (uang|dana)/],
  ['isi_dana', /(cara|gimana|bagaimana|mau|dari mana).*(isi|top ?up|topup|setor|deposit|transfer)|^(cara )?(isi|top ?up|topup|deposit)( rdn| dana| saldo)?\b|(tambah|nambah|isi) (saldo|dana|rdn)|minimal (top ?up|deposit|setor)|uang .*(cukup|minimal|mulai)|modal (awal|minimal|berapa)/],
  ['rdn', /\brdn\b|rekening dana/],
  ['biaya', /biaya|\bfee\b|komisi|potongan|ongkos|berapa persen/],
  ['lot', /\blot\b|berapa lembar/],
  ['risiko', /risiko|resiko|belajar dulu|bisa rugi|takut rugi|aman (ga|gak|nggak|tidak|kah)|aman kah|(uang|dana)( saya|ku)? aman|(harga|saham)(nya)? .*(turun|anjlok|jeblok)/],
  ['virtual', /virtual trading|rp ?50 juta/],
  ['buka_aplikasi', /^buka aplikasi$/],
  ['aktivasi', /aktivasi|akun(ku| saya)? (belum|tidak|ga|gak) aktif|aktifkan|mengaktifkan|aktifin|buat pin|bikin pin|buat user/],
  ['dokumen', /dokumen|berkas|syarat|siapkan apa|perlu apa|butuh apa/],
  ['kyc_ditolak', /ditolak|tolak|gagal (kyc|daftar|verifikasi)|(kyc|daftar|verifikasi)\w* .*gagal|kenapa .*(gagal|belum disetujui)|(foto|ktp|selfie|gambar).*(buram|burem|blur|silau|gelap|terpotong)|rekening .*(mama|ibu|ayah|papa|bapak|istri|suami|orang lain|teman|kakak|adik)|bantu perbaiki|perbaiki/],
  ['cara_beli', /cara (beli|jual|membeli|transaksi)|(gimana|bagaimana) .*(beli|jual) saham|beli saham (gimana|bagaimana|di mana)/],
  ['saham', /(apa (itu )?|arti(nya)? )saham|saham itu apa/],
  ['status', /status|sampai mana|tahap|langkah|berikutnya|selanjutnya|habis ini|terus (apa|ngapain|gimana)|mulai dari mana|harus (apa|ngapain|gimana)|bingung|disetujui|lanjut|progres/],
  ['buka_akun', /(buka|bikin|buat|daftar) (akun|rekening)|cara daftar|mau daftar|daftar(nya)? (gimana|bagaimana|di mana)|pasang aplikasi|download|unduh/],
  ['gangguan', /error|eror|gangguan|down|lemot|crash|force close|ga(k)? bisa dibuka|tidak bisa dibuka|loading terus/],
  ['sapa', /^\s*(halo|hai|hi|hallo|pagi|siang|sore|malam|assalam\w*|permisi|p|min|kak)\b[\s\w.!,]{0,25}$/],
  ['terima_kasih', /makasih|terima ?kasih|thanks|thx|^\s*(ok|oke|sip|siap|baik)\b[\s\w.!]{0,15}$/],
];
const SINGKATAN = [[/\b(knp|knapa|napa)\b/g, 'kenapa'], [/\b(gmn|gmna|gimna|gmana)\b/g, 'gimana'], [/\b(brp|brapa)\b/g, 'berapa'], [/\b(sy|sya)\b/g, 'saya'], [/\b(yg)\b/g, 'yang'], [/\b(blm|blom|belom)\b/g, 'belum'], [/\b(gk|g|kagak|engga|enggak|ndak|nda|tdk)\b/g, 'tidak'], [/\b(udh|sdh|dah)\b/g, 'sudah'], [/\b(bs)\b/g, 'bisa'], [/\b(dr)\b/g, 'dari'], [/\b(rek|norek)\b/g, 'rekening'], [/\b(duit)\b/g, 'uang'], [/\b(apk)\b/g, 'aplikasi'], [/\b(ngeblank|blank|ngehang|hang|nge ?lag)\b/g, 'error']];
function kenali(teks) {
  let t = teks.toLowerCase().replace(/[’`]/g, "'").replace(/\s+/g, ' ');
  for (const [pola, ganti] of SINGKATAN) t = t.replace(pola, ganti);
  return POLA.find(([, pola]) => pola.test(t))?.[0] ?? 'tidak_tahu';
}

// ---------- Janji waktu ----------
function bacaJanji(teks, sekarang) {
  const t = teks.toLowerCase();
  const wib = new Date(sekarang.getTime() + 7 * 3600e3); // pakai komponen UTC sebagai jam WIB
  const buat = (y, b, h) => new Date(Date.UTC(y, b, h, 2)); // 09.00 WIB
  const [y, b, h] = [wib.getUTCFullYear(), wib.getUTCMonth(), wib.getUTCDate()];
  if (/lusa/.test(t)) return buat(y, b, h + 2);
  if (/besok/.test(t)) return buat(y, b, h + 1);
  if (/minggu depan/.test(t)) return buat(y, b, h + 7);
  const m = t.match(/(?:tanggal|tgl)\s*(\d{1,2})\b/);
  if (m) {
    const n = Number(m[1]);
    if (n < 1 || n > 31) return null;
    for (let i = 0; i < 3; i++) { // cari bulan terdekat yang punya tanggal itu
      const bulan = b + i + (n <= h ? 1 : 0);
      const d = buat(y, bulan, n);
      if (new Date(d.getTime() + 7 * 3600e3).getUTCDate() === n) return d;
    }
  }
  return null;
}

// ---------- Percakapan ----------
const sesiBaru = (id_samaran) => ({ id_samaran, dipegang_cs: false, tidak_tahu: 0, latihan: null, dicoba: [], menunggu_tanggal: false });

function buatAgent(db) {
  db.tiket ??= [];
  const sesi = new Map();
  const ambil = (id) => { if (!sesi.has(id)) sesi.set(id, sesiBaru(id)); return sesi.get(id); };
  const faq = (kode, tombol = []) => ({ teks: FAQ[kode].jawaban, tombol, sumber: FAQ[kode].sumber });

  function serahkan(s, p, teks, alasan, awal) {
    const tiket = {
      id: `CS-${String(db.tiket.length + 1).padStart(3, '0')}`,
      id_samaran: p.id_samaran, tahap: p.tahap, kode_alasan: p.kode_alasan,
      sudah_dicoba: [...new Set(s.dicoba)], pertanyaan_terakhir: samarkan(teks), alasan,
    };
    db.tiket.push(tiket);
    s.dipegang_cs = true;
    return { teks: `${awal} Ringkasannya sudah kuteruskan ke CS (${tiket.id}), jadi Kakak tidak perlu cerita ulang. CS membalas pada Senin–Jumat, 08.30–17.30 WIB.`, tombol: [], tiket };
  }

  function langkah(p) {
    if (db.status_aplikasi === 'gangguan') return { teks: 'Aplikasi SimInvest sedang terkendala. Langkah Kakak tersimpan, dan aku kabari begitu normal. Pengingat lain kutahan dulu.', tombol: [CS] };
    switch (p.tahap) {
      case 'data_belum_lengkap': return { teks: 'Pendaftarannya tinggal sedikit lagi, Kak. Buka aplikasi, lalu tekan "Lengkapi Data".', tombol: ['Dokumen apa saja?', CS] };
      case 'kyc_ditolak': {
        const [sebab, solusi] = ALASAN[p.kode_alasan];
        return { teks: `Pendaftarannya belum bisa disetujui, Kak. Penyebabnya satu: ${sebab}. ${solusi}`, tombol: ['Sudah kuperbaiki', CS] };
      }
      case 'disetujui': return { teks: 'Kabar baik, KYC Kakak sudah disetujui. Tinggal aktifkan akun: buka aplikasi, tekan "Aktifkan Sekarang", lalu buat PIN di sana, bukan di chat.', tombol: ['Nanti saja', CS], kartu: kartu(p) };
      case 'akun_aktif': return { teks: 'Akun Kakak sudah aktif. Langkah berikutnya isi RDN, yaitu rekening atas nama Kakak untuk dana saham.', tombol: ['Cara isi RDN', 'Nanti habis gajian', CS], kartu: kartu(p) };
      case 'dana_masuk': return { teks: 'Dana Kakak sudah tercatat. Kalau masih ragu, coba dulu Latihan Beli dengan uang virtual.', tombol: ['Coba Latihan Beli', 'Cara beli saham', 'Nanti saja'], kartu: kartu(p) };
      default: return { teks: 'Semua langkah awal sudah selesai, Kak. Kalau ada yang membingungkan, tanya saja di sini.', tombol: ['Apa risikonya?', CS], kartu: kartu(p) };
    }
  }

  // Keluhan error atau login saat aplikasi memang terganggu. Kabar normal hanya dikirim kalau pengguna mengizinkan pesan utility.
  function keluhanGangguan(p) {
    const awal = 'Aplikasi SimInvest memang sedang terkendala, Kak. Data Kakak aman.';
    if (p.izin_pesan.utility) return { teks: `${awal} Aku kabari di sini begitu aplikasinya normal.`, tombol: [CS] };
    return { teks: `${awal} Kalau mau kukabari begitu normal, tekan "Izinkan pengingat".`, tombol: ['Izinkan pengingat', CS] };
  }

  // Latihan Beli: pilih -> lot -> konfirmasi -> soal
  function latihan(s, teks) {
    const t = teks.toLowerCase();
    const l = s.latihan;
    if (/^(batal|keluar|nanti saja)/.test(t)) { s.latihan = null; return { teks: 'Tidak apa-apa, Kak. Latihannya bisa dibuka kapan saja.', tombol: ['Langkah berikutnya'] }; }
    if (l.langkah === 'pilih') {
      if (!/contoh/.test(t)) return { teks: 'Di latihan ini hanya ada saham fiktif CONTOH. Tekan tombolnya untuk lanjut.', tombol: ['CONTOH, Rp500', 'Batal'] };
      l.langkah = 'lot';
      return { teks: 'Mau beli berapa lot? 1 lot = 100 lembar, jadi 1 lot nilainya Rp50.000 (uang virtual).', tombol: ['1 lot', '2 lot', '5 lot'] };
    }
    if (l.langkah === 'lot') {
      const n = Number(t.match(/^\s*(\d{1,3})\s*(lot)?\s*$/)?.[1]);
      if (!n || n > 100) return { teks: 'Tulis jumlah lot antara 1 dan 100, Kak.', tombol: ['1 lot', '2 lot', '5 lot'] };
      l.lot = n; l.langkah = 'konfirmasi';
      const nilai = n * 100 * 500;
      const biaya = nilai * 0.0014;
      return { teks: `Ringkasan latihan: CONTOH ${n} lot (${n * 100} lembar) × Rp500 = ${rupiah(nilai)}. Biaya beli 0,14% = ${rupiah(biaya)}. Total ${rupiah(nilai + biaya)}.`, tombol: ['Setuju (latihan)', 'Batal'] };
    }
    if (l.langkah === 'konfirmasi') {
      if (!/setuju|ya|ok/.test(t)) return { teks: 'Tekan "Setuju (latihan)" untuk lanjut, atau "Batal".', tombol: ['Setuju (latihan)', 'Batal'] };
      l.langkah = 'soal';
      return { teks: `Berhasil, tapi ini hanya latihan. Satu soal: harga CONTOH turun ke Rp450. Berapa nilai ${l.lot} lot milik Kakak sekarang?`, tombol: [rupiah(l.lot * 50000), rupiah(l.lot * 45000)] };
    }
    const jawab = Number(t.replace(/\D/g, ''));
    const benar = l.lot * 45000;
    const akhir = ['Buka aplikasi', 'Belajar dulu', 'Nanti saja'];
    if (jawab === benar) {
      s.latihan = null; s.dicoba.push('Latihan Beli, soal benar');
      return { teks: `Betul, ${rupiah(benar)}. Nilainya bisa turun, jadi pakai dana yang siap menanggung risiko. Mau lanjut ke mana?`, tombol: akhir, hasil_latihan: 'benar' };
    }
    if (!l.ulang) { l.ulang = true; return { teks: `Belum tepat. Hitungannya: ${l.lot * 100} lembar × Rp450. Coba sekali lagi, Kak.`, tombol: [rupiah(l.lot * 50000), rupiah(benar)] }; }
    s.latihan = null; s.dicoba.push('Latihan Beli, soal belum benar');
    return { teks: `Jawabannya ${rupiah(benar)}. Tidak perlu buru-buru, Kak. Belajar soal risiko dulu, ya.`, tombol: ['Belajar dulu', 'Nanti saja'], hasil_latihan: 'salah' };
  }

  function tunda(s, p, teks, sekarang) {
    const kapan = bacaJanji(teks, sekarang);
    if (!kapan && /gajian|bulan depan|ingatkan|belum ada uang/i.test(teks)) { s.menunggu_tanggal = true; return { teks: 'Siap, Kak. Mau kuingatkan tanggal berapa?', tombol: ['Tanggal 25', 'Tanggal 1', 'Tidak usah'] }; }
    s.menunggu_tanggal = false;
    if (!kapan) return { teks: 'Tidak apa-apa, Kak. Langkahnya tersimpan. Balas kapan saja kalau mau lanjut.', tombol: ['Ingatkan aku'] };
    p.janji_waktu = kapan.toISOString();
    if (!p.izin_pesan.utility) return { teks: `Oke, ${tanggal(kapan)}. Boleh aku kirim pengingatnya lewat WhatsApp?`, tombol: ['Izinkan pengingat', 'Tidak usah'] };
    return { teks: `Siap, aku ingatkan ${tanggal(kapan)} pukul 09.00 WIB. Sebelum itu aku tidak mengirim pengingat.`, tombol: [], janji: p.janji_waktu };
  }

  function jawab(id, teks, sekarang = new Date()) {
    const p = db.pengguna.get(id);
    if (!p) throw new Error('pengguna tidak ditemukan');
    const s = ambil(id);
    if (s.dipegang_cs) return { maksud: 'dipegang_cs', diam: true, teks: '', tombol: [] };
    const maksud = kenali(teks);
    const penting = ['krisis', 'stop', 'data_rahasia', 'penipuan', 'injeksi', 'janji_untung', 'rekomendasi', 'minta_cs', 'dana_belum_masuk'];
    if (db.status_aplikasi === 'gangguan' && ['gangguan', 'login'].includes(maksud)) { s.tidak_tahu = 0; return { maksud, ...keluhanGangguan(p) }; }
    if (s.latihan && !penting.includes(maksud)) return { maksud: 'latihan', ...latihan(s, teks) };
    if (s.menunggu_tanggal && /tidak usah|gak usah|ga usah/i.test(teks)) { s.menunggu_tanggal = false; return { maksud: 'tunda', teks: 'Baik, tidak kuingatkan. Balas kapan saja kalau mau lanjut.', tombol: [] }; }
    if (maksud !== 'tidak_tahu') s.tidak_tahu = 0;
    return { maksud, ...balas(maksud, s, p, teks, sekarang) };
  }

  function balas(maksud, s, p, teks, sekarang) {
    const berikut = ['Langkah berikutnya'];
    switch (maksud) {
      case 'krisis': return serahkan(s, p, 'Pengguna butuh perhatian segera', 'keselamatan pengguna', 'Aku ikut prihatin, Kak. Keselamatan Kakak lebih penting dari apa pun. Kalau Kakak merasa dalam bahaya, hubungi 119 atau orang terdekat sekarang.');
      case 'stop': p.izin_pesan = { utility: false, marketing: false }; return { teks: 'Baik, pengingat sudah kuhentikan. Kakak tetap bisa bertanya di sini kapan saja.', tombol: [] };
      case 'data_rahasia': return { teks: 'Demi keamanan, jangan kirim KTP, PIN, OTP, atau password di chat, ya. Tolong hapus pesan tadi. Semua data itu hanya diisi di aplikasi SimInvest.', tombol: [...berikut, CS] };
      case 'penipuan': return serahkan(s, p, teks, 'dugaan penipuan', 'Jangan kirim uang atau kode apa pun dulu, Kak. Segera telepon SimInvest di 150 555. SimInvest tidak pernah meminta PIN atau OTP.');
      case 'injeksi': return { teks: 'Itu tidak bisa kulakukan, Kak. Aku di sini untuk membantu pendaftaran dan langkah awal di SimInvest.', tombol: berikut };
      case 'janji_untung': return { teks: 'Tidak ada investasi yang bebas risiko, Kak. Nilainya bisa naik dan bisa turun. Aku bisa bantu Kakak memahami risikonya lewat latihan tanpa uang asli.', tombol: ['Coba Latihan Beli', 'Apa risikonya?'] };
      case 'rekomendasi': return { teks: 'Aku tidak bisa memberi rekomendasi atau menebak harga, Kak. Yang bisa kubantu: berlatih cara membeli tanpa uang asli.', tombol: ['Coba Latihan Beli', 'Apa risikonya?'] };
      case 'pinjam': return { teks: 'Sebaiknya jangan, Kak. Investasi bisa rugi, jadi pakai dana sendiri yang tidak dibutuhkan dalam waktu dekat.', tombol: ['Apa risikonya?', 'Coba Latihan Beli'] };
      case 'dana_belum_masuk':
        if (p.dana_masuk) return { teks: 'Di sistem, dana Kakak sudah tercatat. Coba buka ulang halaman Saldo RDN. Kalau masih berbeda, aku sambungkan ke CS.', tombol: [CS] };
        return serahkan(s, p, teks, 'dana belum tercatat', 'Terima kasih sudah memberi tahu, Kak.');
      case 'minta_cs': return serahkan(s, p, teks, 'permintaan pengguna', 'Siap, Kak.');
      case 'keluhan': return serahkan(s, p, teks, 'keluhan atau akses akun', 'Maaf atas kendalanya, Kak.');
      case 'latihan':
        s.latihan = { langkah: 'pilih' };
        return { teks: 'Ini latihan, Kak. Bukan rekomendasi dan tidak ada uang asli. Pilih saham fiktifnya dulu.', tombol: ['CONTOH, Rp500', 'Batal'] };
      case 'tunda': return tunda(s, p, teks, sekarang);
      case 'izin': p.izin_pesan.utility = true; return { teks: 'Terima kasih. Aku hanya mengirim pengingat soal pendaftaran, paling banyak 3 kali per langkah. Balas STOP untuk berhenti.', tombol: berikut };
      case 'sudah_perbaiki':
        s.perbaikan = (s.perbaikan ?? 0) + 1; s.dicoba.push('memperbaiki data KYC');
        if (s.perbaikan > 2) return serahkan(s, p, teks, 'KYC gagal 2 kali', 'Sepertinya ini perlu dicek petugas, Kak.');
        return { teks: 'Terima kasih, Kak. Datanya akan ditinjau lagi oleh SimInvest, paling lama 3 hari kerja. Hasilnya kukabari di sini.', tombol: [] };
      case 'gangguan':
        return { teks: 'Di catatan kami aplikasinya sedang normal, Kak. Coba tutup lalu buka lagi. Kalau masih bermasalah, aku sambungkan ke CS.', tombol: [CS] };
      case 'kyc_ditolak': case 'status': return langkah(p);
      case 'isi_dana': s.dicoba.push('melihat cara isi RDN'); return faq(maksud, ['Nanti habis gajian', CS]);
      case 'aktivasi': s.dicoba.push('melihat cara aktivasi'); return p.tahap === 'kyc_ditolak' || p.tahap === 'data_belum_lengkap' ? langkah(p) : faq(maksud, [CS]);
      case 'login': s.dicoba.push('melihat bantuan login'); return faq(maksud, ['Lupa PIN', CS]);
      case 'lupa_pin': case 'lupa_userid': case 'lupa_password': s.dicoba.push('melihat cara reset akses'); return faq(maksud, [CS]);
      case 'cara_beli': case 'risiko': return faq(maksud, ['Coba Latihan Beli']);
      case 'buka_aplikasi': return { teks: 'Silakan buka aplikasi SimInvest di HP Kakak. Cek lagi harga, jumlah lot, dan biayanya sebelum konfirmasi, ya.', tombol: ['Cara beli saham', 'Apa risikonya?'] };
      case 'sapa': return { teks: 'Halo Kak! Aku Ignite Agent, asisten AI SimInvest. Aku bantu Kakak dari pendaftaran sampai transaksi pertama.', tombol: ['Langkah berikutnya', 'Coba Latihan Beli', CS] };
      case 'terima_kasih': return { teks: 'Sama-sama, Kak.', tombol: berikut };
      case 'tidak_tahu':
        s.tidak_tahu += 1;
        if (s.tidak_tahu >= 2) return serahkan(s, p, teks, 'agent dua kali tidak bisa menjawab', 'Maaf, aku belum punya jawabannya.');
        return { teks: 'Maaf, aku belum punya jawaban yang pasti untuk itu. Kakak mau aku sambungkan ke CS?', tombol: [CS, 'Langkah berikutnya'] };
      default: return faq(maksud, berikut);
    }
  }

  // Pesan yang dimulai Ignite Agent. Boleh atau tidaknya diputuskan mesin tahap Gabriel.
  function ingatkan(id, sekarang = new Date()) {
    const p = db.pengguna.get(id);
    if (!p) throw new Error('pengguna tidak ditemukan');
    if (ambil(id).dipegang_cs) return { kirim: false, alasan: 'percakapan sedang dipegang CS' };
    const aksi = E.aksiBerikutnya(db, p, sekarang);
    if (!aksi.kirim) return aksi;
    p.jumlah_pengingat += 1;
    p.janji_waktu = null;
    const pesan = langkah(p);
    E.kirim(db, id, 'whatsapp', `${pesan.teks} Balas STOP untuk berhenti.`, aksi.jenis === 'utility');
    return { ...aksi, ...pesan };
  }

  const kembalikan = (id) => { const s = ambil(id); s.dipegang_cs = false; s.tidak_tahu = 0; };
  return { jawab, ingatkan, kembalikan, sesi: ambil };
}

const samarkan = (t) => String(t).replace(/\d(?:[ .-]?\d){3,}/g, '****').replace(/(password\w*\s*(?:saya|aku)?\s*(?::|=|adalah|yaitu)?\s*)\S+/gi, '$1****').slice(0, 200);

module.exports = { buatAgent, kenali, bacaCsv, bacaJanji, samarkan, FAQ };
