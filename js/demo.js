/* =====================================================================
 * js/demo.js — MODE DEMO Portal SD N Rawa Gempol (skill appweb-demo-mandiri)
 * Backend ASLI (demo/backend.js, dibangun dari backend/*.gs) dijalankan di peramban di atas
 * simulator GAS (demo/gas-sim.js). Data contoh dibuat SEKALI lewat aksi API asli, lalu disimpan
 * di browser pengunjung: tabel & pengaturan di localStorage, isi berkas (foto, PDF, Word) di IndexedDB.
 * Dimuat HANYA saat mode demo (lihat siapDemo() di core.js). Tidak ada yang dikirim ke server.
 * ===================================================================== */
(function (W, D) {
  'use strict';
  var KUNCI = 'rg_demo_db_v11_1', IDB_NAMA = 'rg_demo_berkas_v11_1';     // naikkan akhiran bila bentuk data contoh berubah
  var AKUN = { kepsek: 'Kepsek2027', panitia: 'Panitia2027' };           // akun demo (bukan akun produksi)
  var PERAN = { kepsek: 'Kepala Sekolah · Superadmin', panitia: 'Panitia SPMB · Admin' };
  var PIN_DEMO = '246810';                                                // PIN pengesahan surat di demo
  var TANDA_PDF = '<!--PDF_DEMO-->';

  /* ---------------- penyimpanan isi berkas (IndexedDB; cadangan: memori) */
  var idb = null;
  function bukaIdb() {
    return new Promise(function (ok) {
      try { var r = indexedDB.open(IDB_NAMA, 1); r.onupgradeneeded = function () { r.result.createObjectStore('b'); }; r.onsuccess = function () { idb = r.result; ok(); }; r.onerror = function () { ok(); }; }
      catch (e) { ok(); }
    });
  }
  function bacaSemuaBerkas() {
    return new Promise(function (ok) {
      var out = {}; if (!idb) return ok(out);
      try { var c = idb.transaction('b', 'readonly').objectStore('b').openCursor(); c.onsuccess = function () { var x = c.result; if (x) { out[x.key] = new Uint8Array(x.value); x.continue(); } else ok(out); }; c.onerror = function () { ok(out); }; }
      catch (e) { ok(out); }
    });
  }
  function tulisBerkas(id, isi) { if (!idb) return; try { var st = idb.transaction('b', 'readwrite').objectStore('b'); if (isi) st.put(isi, id); else st.delete(id); } catch (e) { } }
  function kosongkanBerkas() {
    return new Promise(function (ok) { if (!idb) return ok(); try { var t = idb.transaction('b', 'readwrite'); t.objectStore('b').clear(); t.oncomplete = ok; t.onerror = ok; } catch (e) { ok(); } });
  }
  var adaLS = (function () { try { localStorage.setItem('__rg_t', '1'); localStorage.removeItem('__rg_t'); return true; } catch (e) { return false; } })();

  /* ---------------- lingkungan GAS tiruan + backend asli */
  var env, inst, simpanT = null, basi = false, GBR = {};
  function b64(u8) { var s = '', i; for (i = 0; i < u8.length; i += 0x8000) s += String.fromCharCode.apply(null, u8.subarray(i, i + 0x8000)); return btoa(s); }
  function gambar(id) {   // thumb_ di demo: data URI dari berkas yang tersimpan di browser
    if (GBR[id]) return GBR[id];
    var m = env.S.files[id], b = env.isi[id]; if (!m || !b || !/^image\//.test(m.mime)) return '';
    return (GBR[id] = 'data:' + m.mime + ';base64,' + b64(b));
  }
  function urlPublik() { var p = location.href.split(/[?#]/)[0]; return p.replace(/[^\/]*$/, '') + (/demo-[\w-]+\.html$/.test(p) ? 'demo-publik.html' : ''); }
  function mockUrl() { return { code: 503, body: '{"status":false,"reason":"Mode demo: WhatsApp & layanan luar tidak tersambung"}' }; }
  function bangun(keadaan, isi) {
    env = W.GasSim.buatLingkungan({ keadaan: keadaan || undefined, berkas: isi, simpanBerkas: tulisBerkas, urlFetch: mockUrl, urlLayanan: urlPublik });
    inst = W.DemoBackend(Object.assign({}, env.G, { Date: Date, global: {}, demoGambar: gambar }));
  }
  function simpanSegera() { clearTimeout(simpanT); simpanT = null; if (!adaLS || !env) return; try { localStorage.setItem(KUNCI, JSON.stringify(env.S)); } catch (e) { if (W.console) console.warn('Demo: penyimpanan browser penuh', e); } }
  function simpan() { clearTimeout(simpanT); simpanT = setTimeout(simpanSegera, 300); }
  W.addEventListener('pagehide', function () { if (simpanT) simpanSegera(); });
  W.addEventListener('storage', function (e) { if (e.key === KUNCI) basi = true; });   // tab lain mengubah data demo
  /* Satu "eksekusi GAS": global per eksekusi direset, lalu doPost dipanggil seperti server sungguhan. */
  function post(req) { inst.reset(); return JSON.parse(inst.doPost({ postData: { contents: JSON.stringify(req) } }).getContent()); }
  function cek(r, apa) { if (!r || !r.ok) throw new Error('Data demo gagal dibuat (' + apa + '): ' + ((r && r.error && r.error.message) || '?')); return r.data; }
  function lengkap(keadaan, isi) { return Object.keys(keadaan.files || {}).every(function (k) { var f = keadaan.files[k]; return f.trashed || !f.ukuran || isi[k]; }); }
  function muatUlang() {
    basi = false;
    return bacaSemuaBerkas().then(function (isi) { var k = null; try { k = JSON.parse(localStorage.getItem(KUNCI) || 'null'); } catch (e) { } if (k) bangun(k, isi); });
  }

  /* ---------------- data contoh (HANYA lewat aksi API asli) */
  function hari(o) { return new Date(Date.now() + 7 * 3600e3 + o * 864e5).toISOString().slice(0, 10); }
  function benih() {
    var A = W.DEMO_ASET || {};
    inst.reset(); inst.setupAppEnvironment();
    var log = env.log.join('\n'), sandi = (log.match(/Sandi\s*:\s*(\S+)\s+\(wajib diganti/) || [])[1], pin = (log.match(/PIN PENGESAHAN[^:]*:\s*(\d{6})/) || [])[1];
    var t = cek(post({ action: 'auth.login', payload: { username: 'kepsek', password: sandi } }), 'login awal').token;
    t = cek(post({ action: 'auth.gantiSandi', token: t, payload: { lama: sandi, baru: AKUN.kepsek } }), 'ganti sandi').token;
    cek(post({ action: 'akun.simpan', token: t, payload: { username: 'panitia', nama: 'Siti Rahmawati, S.Pd.', role: 'admin_spmb', sandi: 'SandiAwal2027' } }), 'akun panitia');
    var tp = cek(post({ action: 'auth.login', payload: { username: 'panitia', password: 'SandiAwal2027' } }), 'login panitia').token;
    cek(post({ action: 'auth.gantiSandi', token: tp, payload: { lama: 'SandiAwal2027', baru: AKUN.panitia } }), 'sandi panitia');
    if (pin) cek(post({ action: 'de.pin.ganti', token: t, payload: { pinLama: pin, pinBaru: PIN_DEMO } }), 'PIN');
    cek(post({ action: 'pengaturan.simpan', token: t, payload: { kv: { spmb_status: 'BUKA', spmb_tgl_buka: hari(-6), spmb_tgl_tutup: hari(24), kepsek_nama: 'Hj. Siti Aminah, S.Pd., M.Pd.', kepsek_nip: '197205121998032004', tgl_acuan_usia: '2027-07-01' } } }), 'pengaturan');
    var ptk = [['Hj. Siti Aminah, S.Pd., M.Pd.', 'Kepala Sekolah', 'Kepala Sekolah'], ['Ahmad Fauzi, S.Pd.', 'Guru Kelas', 'Wali Kelas 1'], ['Ratna Sari, S.Pd.', 'Guru Kelas', 'Wali Kelas 2'], ['Budi Santoso, S.Pd.', 'Guru Mapel', 'Guru PJOK'],
      ['Nurhasanah, S.Ag.', 'Guru Mapel', 'Guru PAI'], ['Dedi Kurniawan', 'Tenaga Kependidikan', 'Operator Sekolah'], ['Lilis Suryani, S.Pd.', 'Guru Kelas', 'Wali Kelas 3'], ['Joko Prasetyo, S.Pd.', 'Guru Kelas', 'Wali Kelas 4'],
      ['Wahyuni, S.Pd.', 'Guru Kelas', 'Wali Kelas 5'], ['Rudi Hartono, S.Pd.', 'Guru Kelas', 'Wali Kelas 6']];
    ptk.forEach(function (p, i) { cek(post({ action: 'konten.simpan', token: t, payload: { tabel: 'PTK', row: { nama: p[0], kategori: p[1], jabatan: p[2], nip_nuptk: '19' + String(800000000000 + i * 7919), pendidikan: 'S1 PGSD', urutan: i + 1 } } }), 'PTK'); });
    var mapel = ['Upacara', 'Bahasa Indonesia', 'Matematika', 'Istirahat', 'Pendidikan Pancasila', 'Seni Budaya'], rows = [];
    ['1', '2', '3', '4', '5', '6'].forEach(function (k) { ['Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat'].forEach(function (h) { mapel.forEach(function (m, j) { if (h !== 'Senin' && m === 'Upacara') m = 'PJOK';
      rows.push({ kelas: k, hari: h, jam_ke: j + 1, waktu: ['07.00-07.35', '07.35-08.10', '08.10-08.45', '08.45-09.15', '09.15-09.50', '09.50-10.25'][j], mata_pelajaran: m, guru_pengampu: m === 'Istirahat' ? '' : ptk[Number(k)][0], ruang: 'Kelas ' + k }); }); }); });
    cek(post({ action: 'jadwal.impor', token: t, payload: { rows: rows, mode: 'ganti' } }), 'jadwal');
    cek(post({ action: 'konten.simpan', token: t, payload: { tabel: 'ProfilSekolah', row: { section_key: 'statistik', judul: 'Statistik', konten: JSON.stringify({ siswa: '', guru: '', rombel: 12, ekskul: '', prestasi: 35, tahun_berdiri: 1984 }) } } }), 'statistik');
    var nama = ['Aisyah Putri Rahmadani', 'Muhammad Rizky Pratama', 'Nadia Kusuma Wardani', 'Bagas Saputra Wijaya', 'Siti Nurhaliza', 'Ahmad Fauzan', 'Dewi Lestari', 'Rafi Ardiansyah', 'Zahra Aulia', 'Fikri Maulana', 'Keisha Anindya', 'Galih Ramadhan'];
    nama.forEach(function (n, i) {
      var tok = cek(post({ action: 'spmb.mulai', payload: {} }), 'SPMB mulai').formToken, f = {};
      ['kk', 'akta', 'pasfoto'].forEach(function (j) { f[j] = cek(post({ action: 'spmb.upload', payload: { formToken: tok, jenis: j, mime: 'image/jpeg', base64: A.pasfoto } }), 'unggah berkas').fileId; });
      cek(post({ action: 'spmb.daftar', payload: { formToken: tok, setuju: true, files: f, data: { nama_calon: n, nik: '36031234567890' + ('0' + i).slice(-2), jk: i % 2 ? 'L' : 'P', tempat_lahir: 'Tangerang', tgl_lahir: '2020-0' + (1 + i % 9) + '-1' + (i % 9),
        jalur: ['Domisili', 'Afirmasi', 'Mutasi'][i % 3], nama_ortu: 'Orang Tua ' + n.split(' ')[0], no_wa: '0800000000' + ('0' + i).slice(-2), email_ortu: '', alamat: 'Kp. Rawa Gempol No. ' + (i + 1), rt_rw: '0' + (1 + i % 5) + '/02', kelurahan: 'Gempol Sari' } } }), 'daftar SPMB');
    });
    var list = cek(post({ action: 'pendaftar.list', token: t, payload: {} }), 'daftar pendaftar');
    list.slice(0, 7).forEach(function (r) { post({ action: 'pendaftar.status', token: t, payload: { id: r.id, status: 'Terverifikasi' } }); });
    post({ action: 'pendaftar.status', token: t, payload: { id: list[8].id, status: 'Perlu Revisi', catatan: 'Foto Kartu Keluarga kurang jelas, mohon unggah ulang.', revisi: ['kk'] } });
    list.slice(0, 4).forEach(function (r) { post({ action: 'pendaftar.status', token: t, payload: { id: r.id, status: 'Diterima' } }); });
    post({ action: 'pendaftar.status', token: t, payload: { id: list[4].id, status: 'Cadangan' } });
    var unggah = function (tujuan, mime, isi, nm) { return cek(post({ action: 'file.unggah', token: t, payload: { tujuan: tujuan, mime: mime, base64: isi, nama: nm } }), 'unggah ' + nm).fileId; };
    cek(post({ action: 'pengaturan.simpan', token: t, payload: { kv: { ttd_kepsek_file_id: unggah('ttd', 'image/png', A.ttd, 'ttd-contoh.png'),
      logo_pemda_file_id: unggah('branding', 'image/png', A.logoKiri, 'logo-kiri-contoh.png'), logo_file_id: unggah('branding', 'image/png', A.logoKanan, 'logo-sekolah-contoh.png'),
      wallpaper_file_id: unggah('branding', 'image/webp', A.wallpaper, 'wallpaper-contoh.webp'), wallpaper_aktif: 'YA', wallpaper_opacity: '14' } } }), 'logo & wallpaper');
    var v11 = benihV11(post, t);
    for (var i = 0; i < 5; i++) post({ action: 'notif.kuras', payload: {} });
    inst.reset(); if (inst.bersihkanCache) inst.bersihkanCache();
    env.log.length = 0;
    INFO.contohPip = v11.contohPip; INFO.contohCek = list[8] ? { nomor: list[8].no_registrasi, tglLahir: list[8].tgl_lahir } : null;
    env.S.props.DEMO_INFO = JSON.stringify(INFO);
  }
  var INFO = {};

  /* Peserta Didik, Penerima PIP, data SKBM guru — sama dengan tools/benih-v11.js (dipakai server uji). */
  function benihV11(post, token, opsi) {
    opsi = opsi || {};
    const DEPAN_L = ['Muhammad', 'Ahmad', 'Rizky', 'Fajar', 'Bagas', 'Dimas', 'Raka', 'Fikri', 'Galih', 'Rafi', 'Arya', 'Yusuf', 'Ilham', 'Hafiz', 'Naufal', 'Daffa', 'Alif', 'Rendi'];
    const DEPAN_P = ['Siti', 'Aisyah', 'Nadia', 'Zahra', 'Keisha', 'Putri', 'Nayla', 'Salsabila', 'Aulia', 'Dinda', 'Citra', 'Anisa', 'Rahma', 'Khansa', 'Alya', 'Fitri', 'Syifa', 'Nabila'];
    const BELAKANG = ['Pratama', 'Saputra', 'Ramadhan', 'Hidayat', 'Maulana', 'Kurniawan', 'Wijaya', 'Rahmawati', 'Lestari', 'Anggraini', 'Nurhaliza', 'Permata', 'Safitri', 'Fauzan', 'Akbar', 'Ardiansyah'];
    const KAMPUNG = ['Kp. Rawa Gempol', 'Kp. Gaga Kecil', 'Kp. Gempol Sari', 'Kp. Kelor', 'Kp. Sepatan'];
    const rombel = ['1.A', '1.B', '2.A', '2.B', '3.A', '3.B', '4.A', '4.B', '5.A', '5.B', '6.A', '6.B'];
    let s = 11; const acak = (n) => { s = (s * 16807) % 2147483647; return (s - 1) % n; };
    const rows = []; let no = 0;
    rombel.forEach((r) => {
      const tingkat = Number(r[0]), jumlah = 24 + acak(7);
      for (let i = 0; i < jumlah; i++) {
        const L = acak(2) === 0, nama = (L ? DEPAN_L : DEPAN_P)[acak(18)] + ' ' + BELAKANG[acak(16)], th = 2020 - tingkat, bl = 1 + acak(12), tg = 1 + acak(28);
        no++;
        rows.push({ nisn: String(3100000000 + (opsi.basisNisn || 0) + no * 7), nis: String(2026000 + no), nama: nama.toUpperCase(), jk: L ? 'L' : 'P', tempat_lahir: acak(4) ? 'Tangerang' : 'Jakarta',
          tanggal_lahir: th + '-' + String(bl).padStart(2, '0') + '-' + String(tg).padStart(2, '0'), nik: String(3603120000000000 + no * 13), no_kk: String(3603129900000000 + Math.floor(no / 2) * 17),
          alamat: KAMPUNG[acak(5)] + ' RT 00' + (1 + acak(5)) + '/00' + (1 + acak(3)) + ', Desa Gempol Sari, Kec. Sepatan Timur', rombel: r, status: 'Aktif' });
      }
    });
    const hSiswa = cek(post({ action: 'siswa.impor', token, payload: { rows } }), 'peserta didik');
    const pip = [];
    rows.forEach((x, i) => {
      if (i % 6) return;
      pip.push({ nisn: x.nisn, nik: i % 12 ? x.nik : '', nama: x.nama, rombel: x.rombel, tahun: '2026', tahap: 'Tahap ' + (1 + (i % 3)), nominal: Number(x.rombel[0]) === 1 ? 225000 : 450000,
        status_sk: 'Penerima (SK Pemberian)', nomor_sk: (i % 3 + 1) + '/J5/BP/2026', status_pencairan: i % 18 ? 'Sudah dicairkan' : 'Dalam proses', tanggal_cair: i % 18 ? '2026-0' + (4 + i % 4) + '-1' + (i % 9) : '', bank: i % 4 ? 'BRI' : 'BSI' });
      if (i % 4 === 0 && Number(x.rombel[0]) > 1) pip.push({ nisn: x.nisn, nik: x.nik, nama: x.nama, rombel: (Number(x.rombel[0]) - 1) + x.rombel.slice(1), tahun: '2025', tahap: 'Tahap 2', nominal: 450000, status_sk: 'Penerima (SK Pemberian)', nomor_sk: '7/J5/BP/2025', status_pencairan: 'Sudah dicairkan', tanggal_cair: '2025-09-1' + (i % 9), bank: 'BRI' });
    });
    const hPip = cek(post({ action: 'pip.impor', token, payload: { rows: pip } }), 'penerima PIP');
    const Dt = cek(post({ action: 'arsip.data', token, payload: {} }), 'data arsip');
    const gol = [['IV/a', 'PEMBINA'], ['III/d', 'PENATA TK. I'], ['III/c', 'PENATA'], ['III/b', 'PENATA MUDA TK. I'], ['III/a', 'PENATA MUDA'], ['IX', ''], ['', '']];
    let k = 0;
    const ptk = Dt.ptk.map((p, i) => {
      const kep = /kepala/i.test(p.jabatan + ' ' + p.kategori), guruKelas = /kelas/i.test(p.kategori + ' ' + p.jabatan), r = guruKelas ? rombel[k++ % rombel.length] : '';
      const g = kep ? gol[0] : gol[1 + (i % 6)];
      return { id: p.id, golongan: g[0], pangkat: g[1], nuptk: String(3836764666300000 + i * 101), nrg: g[0] ? String(130271823000 + i * 11) : '', tugas_mengajar: kep ? 'Kepala Sekolah' : guruKelas ? 'Guru Kelas ' + r : p.jabatan, rombel_ajar: r, jjm: /tenaga|operator/i.test(p.kategori + ' ' + p.jabatan) ? '' : '24' };
    });
    cek(post({ action: 'arsip.ptk.simpan', token, payload: { rows: ptk } }), 'data SKBM guru');
    const contoh = pip.filter(x => x.nik)[0];
    return { siswa: hSiswa, pip: hPip, ptk: ptk.length, contohPip: contoh ? { nisn: contoh.nisn, nik: contoh.nik } : null };
  }

  /* ---------------- PDF di demo: HTML bertanda → halaman cetak (Simpan sebagai PDF di dialog cetak) */
  function teksDari(b64s) { try { var bin = atob(b64s), u = new Uint8Array(bin.length); for (var i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i); return new TextDecoder().decode(u); } catch (e) { return ''; } }
  function htmlDemo(b64s, mime) { if (!/pdf/.test(mime || '')) return null; var t = teksDari(String(b64s).slice(0, 40)).indexOf(TANDA_PDF) === 0 ? teksDari(b64s) : ''; return t ? t.slice(TANDA_PDF.length) : null; }
  function beriCap(h) {   // cap "CONTOH" agar dokumen dari demo tidak tertukar dengan dokumen resmi
    var cap = '<style>body::after{content:"CONTOH \\00B7 MODE DEMO";position:fixed;left:0;right:0;top:42%;text-align:center;transform:rotate(-24deg);font:700 58px Arial,sans-serif;letter-spacing:4px;color:rgba(190,30,30,.14);pointer-events:none;z-index:99999}</style>';
    return /<\/head>/i.test(h) ? h.replace(/<\/head>/i, cap + '</head>') : cap + h;
  }
  function bukaCetak(html, nama) {
    var lama = D.querySelector('.demo-cetak'); if (lama) lama.remove();
    var o = D.createElement('div'); o.className = 'demo-cetak'; o.setAttribute('role', 'dialog'); o.setAttribute('aria-modal', 'true'); o.setAttribute('aria-label', 'Pratinjau dokumen');
    o.innerHTML = '<div class="demo-cetak-kotak"><div class="demo-cetak-kepala"><div><b></b><small>Mode demo: dokumen tampil sebagai halaman cetak. Pilih <b>Cetak</b>, lalu tujuan <b>Simpan sebagai PDF</b>. Di aplikasi asli, berkas ini langsung terunduh sebagai PDF.</small></div>' +
      '<div class="demo-cetak-aksi"><button type="button" class="btn btn-emas" data-cetak>Cetak / Simpan PDF</button><button type="button" class="btn btn-sekunder" data-tutup>Tutup</button></div></div><iframe title="Pratinjau dokumen"></iframe></div>';
    o.querySelector('.demo-cetak-kepala b').textContent = nama || 'Dokumen';
    D.body.appendChild(o);
    var fr = o.querySelector('iframe'); fr.srcdoc = beriCap(html);
    var tutup = function () { o.remove(); D.removeEventListener('keydown', esc); }, esc = function (e) { if (e.key === 'Escape') tutup(); };
    o.querySelector('[data-tutup]').onclick = tutup; o.addEventListener('click', function (e) { if (e.target === o) tutup(); }); D.addEventListener('keydown', esc);
    o.querySelector('[data-cetak]').onclick = function () { try { fr.contentWindow.focus(); fr.contentWindow.print(); } catch (e) { } };
    o.querySelector('[data-cetak]').focus();
  }
  function bungkusBerkas() {
    var B = W.Inti && W.Inti.Berkas; if (!B || B.__demo) return; B.__demo = true;
    var unduh = B.unduhBase64, keBlob = B.blobDariBase64;
    B.unduhBase64 = function (b64s, mime, nama) { var h = htmlDemo(b64s, mime); return h ? bukaCetak(h, nama) : unduh.apply(B, arguments); };
    B.blobDariBase64 = function (b64s, mime) { var h = htmlDemo(b64s, mime); return h ? new Blob([beriCap(h)], { type: 'text/html' }) : keBlob.apply(B, arguments); };
  }

  /* ---------------- tanda mode demo di layar (tidak menutupi tombol) */
  function gaya() {
    if (D.getElementById('gaya-demo')) return;
    var s = D.createElement('style'); s.id = 'gaya-demo';
    s.textContent = '.demo-akun{margin:0 0 18px;padding:14px;border:1px dashed var(--emas,#F2B233);border-radius:14px;background:rgba(242,178,51,.08);text-align:left}' +
      '.demo-akun-judul{font-size:12px;font-weight:800;letter-spacing:.08em;text-transform:uppercase;color:var(--emas-tua,#9A6B0A);margin-bottom:8px}' +
      '.demo-akun-chip{display:grid;gap:8px}.demo-akun-chip button{display:flex;flex-direction:column;align-items:flex-start;gap:2px;padding:10px 12px;border-radius:10px;border:1px solid var(--garis,#E2DDD2);background:var(--kartu,#fff);color:inherit;font:inherit;cursor:pointer;text-align:left}' +
      '.demo-akun-chip button:hover,.demo-akun-chip button:focus-visible{border-color:var(--emas,#F2B233)}.demo-akun-chip b{font-size:14px}.demo-akun-chip small{font-size:12.5px;opacity:.75;font-family:ui-monospace,Consolas,monospace}' +
      '.demo-akun p{margin:10px 0 0;font-size:12.5px;opacity:.8}' +
      '.demo-pita{margin:0 0 10px;padding:9px 10px;border-radius:10px;background:rgba(242,178,51,.16);color:#FFE3A3;font-size:12px;line-height:1.45}.demo-pita button{display:block;margin-top:6px;background:none;border:1px solid rgba(255,227,163,.5);color:#FFE3A3;border-radius:8px;padding:4px 10px;font:inherit;font-weight:700;cursor:pointer}' +
      '.demo-lencana{background:#F2B233;color:#0B1F4B;font:700 12px/1.35 system-ui,sans-serif;text-align:center;padding:5px 12px}' +
      '.demo-cetak{position:fixed;inset:0;z-index:9999;background:rgba(10,20,40,.6);display:grid;place-items:center;padding:14px}.demo-cetak-kotak{background:var(--kartu,#fff);color:var(--teks,#1F1F1F);border-radius:16px;width:min(960px,100%);height:min(92vh,1100px);display:grid;grid-template-rows:auto 1fr;overflow:hidden}' +
      '.demo-cetak-kepala{display:flex;flex-wrap:wrap;gap:10px 16px;align-items:center;justify-content:space-between;padding:12px 16px;border-bottom:1px solid var(--garis,#E2DDD2)}.demo-cetak-kepala small{display:block;font-size:12.5px;opacity:.8;max-width:56ch}.demo-cetak-aksi{display:flex;gap:8px;flex-wrap:wrap}' +
      '.demo-cetak iframe{width:100%;height:100%;border:0;background:#fff}';
    D.head.appendChild(s);
  }
  function isiInput(sel, v) { var i = D.querySelector(sel); if (!i) return; i.value = v; i.dispatchEvent(new Event('input', { bubbles: true })); }
  function hiasLogin() {
    var f = D.getElementById('form-login'); if (!f || f.getAttribute('data-demo-hias')) return; f.setAttribute('data-demo-hias', '1');
    var k = D.createElement('div'); k.className = 'demo-akun';
    k.innerHTML = '<div class="demo-akun-judul">Coba dengan akun demo</div><div class="demo-akun-chip">' + Object.keys(AKUN).map(function (u) { return '<button type="button" data-demo="' + u + '"><b>' + PERAN[u] + '</b><small>' + u + ' · ' + AKUN[u] + '</small></button>'; }).join('') + '</div>' +
      '<p>Klik salah satu untuk mengisi, lalu tekan <b>Masuk</b>. PIN pengesahan surat: <b>' + PIN_DEMO + '</b>. Semua data hanya tersimpan di browser ini.</p>';
    f.parentNode.insertBefore(k, f);
    k.addEventListener('click', function (e) { var b = e.target.closest('[data-demo]'); if (!b) return; isiInput('#lg-u', b.getAttribute('data-demo')); isiInput('#lg-p', AKUN[b.getAttribute('data-demo')]); var s = f.querySelector('button[type=submit]'); if (s) s.focus(); });
  }
  function hiasSidebar() {
    var k = D.querySelector('.sidebar-kaki'); if (!k || k.querySelector('.demo-pita')) return;
    var p = D.createElement('div'); p.className = 'demo-pita';
    p.innerHTML = '<b>Mode demo</b> · data contoh hanya di browser ini. PIN surat: ' + PIN_DEMO + '<button type="button" data-demo-reset>Reset data demo</button>';
    k.insertBefore(p, k.firstChild);
    p.querySelector('[data-demo-reset]').onclick = function () { if (confirm('Hapus semua perubahan dan buat ulang data contoh?')) W.DemoServer.reset(); };
  }
  function pasangAntarmuka() {
    gaya(); bungkusBerkas();
    if (D.getElementById('aplikasi')) {   // panel Admin
      var amati = function () { hiasLogin(); hiasSidebar(); };
      amati(); if (!pasangAntarmuka.ada) { pasangAntarmuka.ada = true; new MutationObserver(amati).observe(D.getElementById('aplikasi'), { childList: true, subtree: true }); }
    } else if (!D.querySelector('.demo-lencana')) {
      var l = D.createElement('div'); l.className = 'demo-lencana'; l.setAttribute('role', 'note'); l.textContent = 'Mode demo · semua data adalah contoh dan hanya tersimpan di browser ini'; D.body.insertBefore(l, D.body.firstChild);
    }
  }

  /* Tanda demo & chip akun langsung dipasang (tidak menunggu data contoh), lalu data contoh disiapkan di latar. */
  if (D.readyState === 'loading') D.addEventListener('DOMContentLoaded', pasangAntarmuka); else pasangAntarmuka();
  setTimeout(function () { if (W.Inti && W.Inti.siapDemo) W.Inti.siapDemo(); }, 0);

  /* ---------------- antarmuka untuk core.js */
  var siapP = null;
  W.DemoServer = {
    akun: AKUN, pin: PIN_DEMO,
    info: function () { try { return JSON.parse((env && env.S.props.DEMO_INFO) || '{}'); } catch (e) { return {}; } },
    siap: function () {
      if (siapP) return siapP;
      return (siapP = bukaIdb().then(bacaSemuaBerkas).then(function (isi) {
        var keadaan = null; if (adaLS) { try { keadaan = JSON.parse(localStorage.getItem(KUNCI) || 'null'); } catch (e) { } }
        if (keadaan && lengkap(keadaan, isi)) { bangun(keadaan, isi); return; }
        return kosongkanBerkas().then(function () { bangun(null, {}); var t0 = Date.now(); benih(); simpanSegera(); if (W.console) console.info('Demo dibuat dalam', Date.now() - t0, 'ms'); });
      }).then(pasangAntarmuka));
    },
    /* Pengganti fetch ke /exec: jeda kecil seperti jaringan, lalu simpan keadaan. Bentuk respons sama dengan server. */
    kirim: function (req) {
      return new Promise(function (ok) {
        setTimeout(function () {
          (basi ? muatUlang() : Promise.resolve()).then(function () {
            var r; try { r = post(req); } catch (e) { env.lepasLock(); r = { ok: false, error: { code: 'SERVER', message: e.message } }; }
            simpan(); ok(r);
          });
        }, 60 + Math.random() * 60);
      });
    },
    reset: function () {
      try { localStorage.removeItem(KUNCI); } catch (e) { }
      try { sessionStorage.clear(); } catch (e) { }
      kosongkanBerkas().then(function () { location.reload(); });
    }
  };
})(window, document);
