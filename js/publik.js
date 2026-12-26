/* ==========================================================================
   publik.js — halaman depan, formulir SPMB 3 langkah, cek status,
   unggah ulang, pengumuman hasil seleksi, verifikasi dokumen ber-QR.
   Beranda tampil seketika dari cache lokal, lalu disegarkan di latar.
   ========================================================================== */
(function (W, D) {
  'use strict';
  var I = W.Inti, $ = I.$, $$ = I.$$, esc = I.esc, ik = I.ik, UI = I.UI, API = I.API;
  var KC = 'beranda_v1', B = null, timerMundur = null, F = null;
  var IKON_UNGGUL = { buku: 'buku', guru: 'guru', bola: 'piala', perisai: 'perisai', layar: 'layar' };

  function muatSkrip(src) { return new Promise(function (ok, gagal) { var s = D.createElement('script'); s.src = src; s.onload = ok; s.onerror = function () { gagal(new Error('Gagal memuat ' + src)); }; D.head.appendChild(s); }); }
  function pastikanQR() { return W.qrcode ? Promise.resolve() : muatSkrip('./js/qr.js?v=1.1.0'); }
  function isi(k, html) { $$('[data-isi="' + k + '"]').forEach(function (el) { el.innerHTML = html; }); }
  function teksIsi(k, t) { $$('[data-isi="' + k + '"]').forEach(function (el) { el.textContent = t; }); }
  function inisial(n) { return String(n || '?').replace(/[^A-Za-z\s]/g, '').trim().split(/\s+/).slice(0, 2).map(function (s) { return s[0]; }).join('').toUpperCase() || '?'; }
  function gambar(url, alt, ikon) { return url ? '<img src="' + esc(url) + '" alt="' + esc(alt) + '" loading="lazy" decoding="async" referrerpolicy="no-referrer" onerror="this.remove()">' : ik(ikon || 'gambar'); }

  /* ============================ INISIALISASI ============================ */
  function mulai() {
    I.pasangSprite(); I.Tema.pasang(); I.PWA.pasang(); navigasi();
    API.hangatkan('publik');
    try { var c = JSON.parse(localStorage.getItem(KC) || 'null'); if (c && c.d) render(c.d); } catch (e) { }
    muatBeranda();
    D.addEventListener('click', onKlik);
    var v = I.urlParam('verifikasi'), cek = I.urlParam('cek');
    if (v) bukaVerifikasi(v); else if (cek) bukaCek(cek); else if (location.hash === '#daftar') bukaDaftar(); else if (location.hash === '#cek') bukaCek();
    W.addEventListener('hashchange', function () { if (location.hash === '#daftar') bukaDaftar(); else if (location.hash === '#cek') bukaCek(); });
    I.amati('.muncul', function (el) { el.classList.add('terlihat'); });
    teksIsi('tahun', new Date().getFullYear());
  }
  function muatBeranda(paksa) {
    return API.panggil('pub.beranda', paksa ? { _fresh: true } : {}, { diam: !!B }).then(function (d) {
      var h = I.hashData(d);
      if (!B || B.__h !== h) { d.__h = h; render(d); try { localStorage.setItem(KC, JSON.stringify({ t: Date.now(), d: d })); } catch (e) { } }
    }).catch(function (e) {
      if (!B) { isi('penanda-spmb', '<span class="titik"></span><span>Status SPMB belum dapat dimuat</span>'); $('#grid-ptk').innerHTML = '<div class="kosong">' + ik('awas') + esc(e.message) + '<br><button class="btn btn-garis btn-kecil" style="margin-top:10px" data-aksi="muat-ulang">Coba lagi</button></div>'; }
    });
  }

  /* ============================ NAVIGASI ============================ */
  function navigasi() {
    var hdr = $('#header'), laci = $('#laci-nav'), tMenu = $('[data-aksi="menu"]');
    W.addEventListener('scroll', function () { hdr.classList.toggle('bergulir', W.scrollY > 8); }, { passive: true });
    function tutupLaci() { laci.classList.remove('buka'); laci.setAttribute('aria-hidden', 'true'); tMenu.setAttribute('aria-expanded', 'false'); D.body.classList.remove('terkunci'); }
    laci.addEventListener('click', function (e) { if (e.target === laci || e.target.closest('a,button')) tutupLaci(); });
    W.__tutupLaci = tutupLaci;
    if ('IntersectionObserver' in W) {
      var io = new IntersectionObserver(function (en) { en.forEach(function (e) { if (e.isIntersecting) { $$('.nav a').forEach(function (a) { a.classList.toggle('aktif', a.getAttribute('href') === '#' + e.target.id); }); } }); }, { rootMargin: '-45% 0px -50% 0px' });
      ['beranda', 'profil', 'guru', 'jadwal', 'ekskul', 'spmb', 'pengumuman', 'kontak'].forEach(function (id) { var el = D.getElementById(id); if (el) io.observe(el); });
    }
  }
  function onKlik(e) {
    var a = e.target.closest('[data-aksi]'); if (!a) return;
    var k = a.dataset.aksi;
    if (['daftar', 'cek', 'tema', 'menu', 'syarat', 'cetak-jadwal', 'muat-ulang'].indexOf(k) > -1 || a.tagName === 'BUTTON') e.preventDefault();
    if (k === 'daftar') bukaDaftar(); else if (k === 'cek') bukaCek(); else if (k === 'tema') I.Tema.ganti();
    else if (k === 'menu') { var l = $('#laci-nav'); l.classList.add('buka'); l.setAttribute('aria-hidden', 'false'); a.setAttribute('aria-expanded', 'true'); D.body.classList.add('terkunci'); }
    else if (k === 'syarat') bukaSyarat(); else if (k === 'cetak-jadwal') cetakJadwal(); else if (k === 'muat-ulang') muatBeranda(true);
    else if (k === 'ptk') bukaPTK(a.dataset.id); else if (k === 'ekskul') bukaEkskul(a.dataset.id); else if (k === 'pengumuman') bukaPengumuman(a.dataset.id);
    else if (k === 'verif') bukaVerifikasi(a.dataset.kode); else if (k === 'pdf-hasil') unduhHasil(a);
  }

  /* ============================ RENDER BERANDA ============================ */
  function render(d) {
    B = d; var s = d.sekolah || {}, p = d.profil || {}, sp = d.spmb || {};
    teksIsi('nama-sekolah', s.nama || 'SD N Rawa Gempol');
    if (s.logo) isi('logo', '<img src="' + esc(s.logo) + '" alt="Logo ' + esc(s.nama) + '" referrerpolicy="no-referrer">');
    teksIsi('alamat', s.alamat || ''); teksIsi('alamat-ringkas', ''); isi('alamat-ringkas', ik('lokasi') + ' ' + esc(String(s.alamat || '').split(',').slice(0, 3).join(',')));
    if (s.telepon) { teksIsi('telepon', s.telepon); $$('[data-isi="telepon-wadah"]').forEach(function (e) { e.hidden = false; }); }
    $$('[data-isi="email-link"]').forEach(function (a) { a.textContent = s.email; a.href = 'mailto:' + s.email; });
    teksIsi('akreditasi', 'Terakreditasi ' + (s.akreditasi || '-')); teksIsi('npsn', 'NPSN ' + (s.npsn || '-')); teksIsi('npsn-polos', s.npsn || '-'); teksIsi('akr-polos', s.akreditasi || '-');
    // hero
    teksIsi('label-hero', 'Penerimaan Murid Baru ' + (sp.tahunAjaran || ''));
    isi('judul-hero', esc(p.hero.judul1) + (p.hero.judul2 ? ' <em>' + esc(p.hero.judul2) + '</em>' : ''));
    teksIsi('sub-hero', p.hero.sub || '');
    if (s.hero) isi('foto-hero', gambar(s.hero, 'Siswa ' + s.nama, 'topi'));
    var tutup = !sp.buka;
    $$('[data-isi="penanda-spmb"]').forEach(function (el) { el.classList.toggle('tutup', tutup); el.innerHTML = '<span class="titik"></span><span>' + (sp.buka ? 'SPMB Dibuka · ditutup ' + I.tgl(sp.tglTutup) : spmbAkanBuka(sp) ? 'SPMB dibuka ' + I.tgl(sp.tglBuka) : 'SPMB sedang ditutup') + '</span>'; });
    D.body.classList.toggle('spmb-buka', !!sp.buka);
    // keunggulan
    $('#unggul').innerHTML = (p.keunggulan || []).map(function (u) { return '<div class="unggul"><span class="ikon-bulat">' + ik(IKON_UNGGUL[u.ikon] || 'bintang') + '</span><span><b>' + esc(u.judul) + '</b><small>' + esc(u.teks) + '</small></span></div>'; }).join('');
    // tentang
    isi('judul-sejarah', esc(p.sejarah.judul || 'Tentang Sekolah').replace(/,\s*(.+)$/, ', <em>$1</em>'));
    teksIsi('sejarah', p.sejarah.teks || '');
    if (s.gedung) isi('foto-gedung', gambar(s.gedung, 'Gedung ' + s.nama, 'rumah'));
    var st = p.statistik || {};
    $('#stat-mini').innerHTML = [['rombel', 'Rombongan Belajar', 'grid'], ['ekskul', 'Ekstrakurikuler', 'piala'], ['guru', 'Guru & Tendik', 'users']].map(function (x) {
      return '<div class="kartu stat-kartu"><span class="ikon-bulat">' + ik(x[2]) + '</span><span><b>' + esc(st[x[0]] || (x[0] === 'guru' ? (d.ptk || []).length : '—')) + '</b><small>' + x[1] + '</small></span></div>';
    }).join('');
    $('#sambutan').innerHTML = (p.sambutan.foto ? '<img src="' + esc(p.sambutan.foto) + '" alt="Kepala Sekolah" loading="lazy" referrerpolicy="no-referrer">' : '<div class="avatar">' + ik('user') + '</div>') +
      '<div><q>' + esc(p.sambutan.teks) + '</q><p style="margin-top:10px"><b>' + esc(d.kepsek.nama) + '</b><br><small class="teks-2">Kepala ' + esc(s.nama) + '</small></p></div>';
    isi('visi', '“' + esc(p.visi) + '”');
    $('#misi').innerHTML = (p.misi || []).map(function (m) { return '<li>' + esc(m) + '</li>'; }).join('');
    $('#tujuan').innerHTML = (p.tujuan || []).map(function (m) { return '<li>' + esc(m) + '</li>'; }).join('');
    renderPTK(); renderJadwal(); renderEkskul(); renderStatistik(st); renderSPMB(sp, s); renderPengumuman(); renderHasil(); renderFooter(d);
    if (W.BerandaV11) W.BerandaV11(d);   // v1.1: panggung 3D, peserta didik, cek PIP, wallpaper (publik-tambahan.js)
    if (location.hash === '#hasil' && d.hasil && !W.__gulirHasil) { W.__gulirHasil = 1; setTimeout(function () { var h = $('#hasil'); $$('.muncul', h).forEach(function (e) { e.classList.add('terlihat'); }); h.scrollIntoView({ block: 'start' }); }, 60); }
  }
  function spmbAkanBuka(sp) { return sp.status === 'BUKA' && sp.tglBuka && I.hariIni() < sp.tglBuka; }

  /* ---------- PTK ---------- */
  var ptkKat = 'Semua', ptkCari = '';
  function renderPTK() {
    var kat = ['Semua', 'Guru Kelas', 'Guru Mapel', 'Tenaga Kependidikan'];
    (B.ptk || []).forEach(function (p) { if (p.kategori && kat.indexOf(p.kategori) < 0) kat.push(p.kategori); });
    $('#saring-ptk').innerHTML = kat.map(function (k) { return '<button class="chip' + (k === ptkKat ? ' aktif' : '') + '" role="tab" aria-selected="' + (k === ptkKat) + '" data-kat="' + esc(k) + '">' + esc(k) + '</button>'; }).join('') +
      '<label class="kotak-cari field"><span class="sr">Cari nama</span>' + ik('cari') + '<input type="search" placeholder="Cari nama guru…" value="' + esc(ptkCari) + '" id="cari-ptk"></label>';
    $$('#saring-ptk [data-kat]').forEach(function (b) { b.onclick = function () { ptkKat = b.dataset.kat; renderPTK(); }; });
    var inp = $('#cari-ptk'); inp.oninput = I.debounce(function () { ptkCari = inp.value; gambarPTK(); }, 150);
    gambarPTK();
  }
  function gambarPTK() {
    var q = ptkCari.toLowerCase(), list = (B.ptk || []).filter(function (p) { return (ptkKat === 'Semua' || p.kategori === ptkKat) && (!q || String(p.nama).toLowerCase().indexOf(q) > -1); });
    $('#grid-ptk').innerHTML = list.length ? list.map(function (p) {
      return '<button class="kartu kartu-ptk" data-aksi="ptk" data-id="' + esc(p.id) + '"><div class="foto">' + (p.foto ? '<img src="' + esc(p.foto) + '" alt="' + esc(p.nama) + '" loading="lazy" referrerpolicy="no-referrer" onerror="this.replaceWith(document.createTextNode(\'' + inisial(p.nama) + '\'))">' : inisial(p.nama)) + '</div>' +
        '<div class="isi"><b>' + esc(p.nama) + '</b><small>' + esc(p.kategori || '') + '</small><div class="jabatan">' + esc(p.jabatan || '') + '</div></div></button>';
    }).join('') : '<div class="kosong" style="grid-column:1/-1">' + ik('users') + (B.ptk && B.ptk.length ? 'Tidak ada yang cocok dengan pencarian.' : 'Data guru & tendik segera hadir.') + '</div>';
  }
  function bukaPTK(id) {
    var p = (B.ptk || []).filter(function (x) { return x.id === id; })[0]; if (!p) return;
    UI.modal({ judul: p.nama, sub: p.kategori, lebar: 460, isi: '<div style="display:flex;gap:16px;align-items:flex-start;flex-wrap:wrap">' +
      '<div class="kartu-ptk" style="width:140px;border-radius:12px;overflow:hidden;flex:none"><div class="foto">' + (p.foto ? '<img src="' + esc(p.foto) + '" alt="" referrerpolicy="no-referrer">' : inisial(p.nama)) + '</div></div>' +
      '<dl class="dl-rapi" style="flex:1;min-width:200px;margin:0"><dt>Jabatan</dt><dd>' + esc(p.jabatan || '-') + '</dd><dt>Kategori</dt><dd>' + esc(p.kategori || '-') + '</dd>' + (p.pendidikan ? '<dt>Pendidikan</dt><dd>' + esc(p.pendidikan) + '</dd>' : '') + (p.nip ? '<dt>NIP/NUPTK</dt><dd>' + esc(p.nip) + '</dd>' : '') + '</dl></div>' });
  }

  /* ---------- Jadwal ---------- */
  var jKelas = null, jHari = null;
  function renderJadwal() {
    var rows = B.jadwal || [], kelas = [];
    rows.forEach(function (r) { if (kelas.indexOf(r[0]) < 0) kelas.push(r[0]); });
    if (!kelas.length) { $('#tab-kelas').innerHTML = ''; $('#saring-hari').innerHTML = ''; $('#isi-jadwal').innerHTML = '<div class="kartu kosong">' + ik('kalender') + 'Jadwal pelajaran semester ini segera diunggah.</div>'; return; }
    if (kelas.indexOf(jKelas) < 0) jKelas = kelas[0];
    $('#tab-kelas').innerHTML = kelas.map(function (k) { return '<button class="tab' + (k === jKelas ? ' aktif' : '') + '" role="tab" aria-selected="' + (k === jKelas) + '" data-k="' + esc(k) + '">' + (/^\d/.test(k) ? 'Kelas ' : '') + esc(k) + '</button>'; }).join('');
    $$('#tab-kelas [data-k]').forEach(function (b) { b.onclick = function () { jKelas = b.dataset.k; renderJadwal(); }; });
    var hari = ['Semua']; rows.forEach(function (r) { if (r[0] === jKelas && hari.indexOf(r[1]) < 0) hari.push(r[1]); });
    if (jHari === null) { var hIni = I.HARI[new Date(Date.now() + 7 * 3600e3).getUTCDay()]; jHari = hari.indexOf(hIni) > -1 ? hIni : 'Semua'; }
    if (hari.indexOf(jHari) < 0) jHari = 'Semua';
    $('#saring-hari').innerHTML = hari.map(function (h) { return '<button class="chip' + (h === jHari ? ' aktif' : '') + '" data-h="' + esc(h) + '">' + esc(h) + '</button>'; }).join('');
    $$('#saring-hari [data-h]').forEach(function (b) { b.onclick = function () { jHari = b.dataset.h; renderJadwal(); }; });
    var r = rows.filter(function (x) { return x[0] === jKelas && (jHari === 'Semua' || x[1] === jHari); });
    var ist = function (x) { return /istirahat/i.test(x[4]); };
    $('#isi-jadwal').innerHTML = '<div class="jadwal-hp">' + r.map(function (x) { return '<div class="kartu"' + (ist(x) ? ' style="background:var(--emas-muda)"' : '') + '><span class="jam">' + (jHari === 'Semua' ? esc(x[1]) + '<br>' : '') + esc(x[3] || 'Jam ' + x[2]) + '</span><span><b>' + esc(x[4]) + '</b><br><small class="teks-2">' + esc(x[5] || '') + (x[6] ? ' · ' + esc(x[6]) : '') + '</small></span></div>'; }).join('') + '</div>' +
      '<div class="jadwal-desktop tabel-wadah"><table class="tabel"><thead><tr>' + (jHari === 'Semua' ? '<th>Hari</th>' : '') + '<th>Jam ke</th><th>Waktu</th><th>Mata Pelajaran</th><th>Guru Pengampu</th><th>Ruang</th></tr></thead><tbody>' +
      r.map(function (x) { return '<tr' + (ist(x) ? ' class="istirahat"' : '') + '>' + (jHari === 'Semua' ? '<td>' + esc(x[1]) + '</td>' : '') + '<td>' + esc(ist(x) ? '—' : x[2]) + '</td><td>' + esc(x[3]) + '</td><td><b>' + esc(x[4]) + '</b></td><td>' + esc(x[5] || '') + '</td><td>' + esc(x[6] || '') + '</td></tr>'; }).join('') + '</tbody></table></div>';
  }
  function cetakJadwal() {
    if (!B || !jKelas) return UI.toast('Jadwal belum tersedia.', 'info');
    var r = (B.jadwal || []).filter(function (x) { return x[0] === jKelas; });
    cetak('<div class="a4">' + kopHtml(kopDari(B)) + '<h2>JADWAL PELAJARAN KELAS ' + esc(jKelas) + '</h2><p style="text-align:center">Tahun Ajaran ' + esc(B.spmb.tahunAjaran || '') + '</p><table><thead><tr><th style="width:auto">Hari</th><th style="width:auto">Jam</th><th style="width:auto">Waktu</th><th style="width:auto">Mata Pelajaran</th><th style="width:auto">Guru</th></tr></thead><tbody>' +
      r.map(function (x) { return '<tr><td>' + esc(x[1]) + '</td><td>' + esc(x[2]) + '</td><td>' + esc(x[3]) + '</td><td>' + esc(x[4]) + '</td><td>' + esc(x[5] || '') + '</td></tr>'; }).join('') + '</tbody></table></div>', 'Jadwal Kelas ' + jKelas);
  }

  /* ---------- Ekskul ---------- */
  function renderEkskul() {
    var e = B.ekskul || [];
    $('#grid-ekskul').innerHTML = e.length ? e.map(function (x) {
      return '<button class="kartu kartu-ekskul" data-aksi="ekskul" data-id="' + esc(x.id) + '" style="text-align:left;padding:0"><div class="foto">' + gambar(x.foto[0], x.nama, 'piala') + '</div><div class="isi"><span class="lencana lencana-kuning">' + esc(x.kategori || 'Ekskul') + '</span><h3>' + esc(x.nama) + '</h3>' +
        (x.deskripsi ? '<p class="teks-2 kecil" style="margin:0 0 8px">' + esc(x.deskripsi.slice(0, 90)) + '</p>' : '') + '<div class="jadwal">' + ik('jam') + esc(x.jadwal || 'Jadwal menyusul') + '</div></div></button>';
    }).join('') : '<div class="kosong">' + ik('piala') + 'Data ekstrakurikuler segera hadir.</div>';
  }
  function bukaEkskul(id) {
    var x = (B.ekskul || []).filter(function (e) { return e.id === id; })[0]; if (!x) return;
    UI.modal({ judul: x.nama, sub: x.kategori, lebar: 720, isi: (x.foto.length ? '<div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(180px,1fr));gap:10px;margin-bottom:14px">' + x.foto.map(function (f) { return '<img src="' + esc(f) + '" alt="Dokumentasi ' + esc(x.nama) + '" style="border-radius:10px;aspect-ratio:4/3;object-fit:cover;width:100%" loading="lazy" referrerpolicy="no-referrer">'; }).join('') + '</div>' : '') +
      (x.deskripsi ? '<p>' + esc(x.deskripsi) + '</p>' : '') + '<dl class="dl-rapi"><dt>Jadwal latihan</dt><dd>' + esc(x.jadwal || '-') + '</dd><dt>Lokasi</dt><dd>' + esc(x.lokasi || '-') + '</dd><dt>Pembina</dt><dd>' + esc(x.pembina || '-') + '</dd>' + (x.prestasi ? '<dt>Prestasi</dt><dd>' + esc(x.prestasi) + '</dd>' : '') + '</dl>' });
  }

  /* ---------- Statistik, SPMB, Pengumuman, Footer ---------- */
  function renderStatistik(st) {
    var it = [['siswa', 'Siswa', 'users'], ['guru', 'Guru & Tendik', 'guru'], ['rombel', 'Rombel', 'grid'], ['ekskul', 'Ekstrakurikuler', 'piala'], ['prestasi', 'Prestasi', 'bintang']];
    $('#isi-statistik').innerHTML = it.map(function (x) { var v = st[x[0]]; return '<div class="stat-besar"><b data-angka="' + esc(v || 0) + '" data-akhiran="' + (x[0] === 'siswa' || x[0] === 'prestasi' ? '+' : '') + '">' + (v ? '0' : '—') + '</b><span>' + x[1] + '</span></div>'; }).join('');
    I.amati('.stat-besar b[data-angka]', function (el) { if (Number(el.dataset.angka)) I.animasiAngka(el); });
  }
  function renderSPMB(sp, s) {
    teksIsi('label-spmb', 'SPMB ' + String(sp.tahunAjaran || '').slice(0, 4));
    if (s.spmbFoto) isi('foto-spmb', gambar(s.spmbFoto, 'Kegiatan belajar', 'buku'));
    var akan = spmbAkanBuka(sp);
    isi('status-spmb', sp.buka ? '<span class="lencana lencana-hijau" style="font-size:13px">' + ik('centangBulat') + ' Pendaftaran Dibuka · ' + I.tglPendek(sp.tglBuka) + ' – ' + I.tglPendek(sp.tglTutup) + '</span>'
      : '<span class="lencana lencana-merah" style="font-size:13px">' + ik('jam') + (akan ? ' Pendaftaran dibuka ' + I.tgl(sp.tglBuka) : ' Pendaftaran sedang ditutup') + '</span>' + (!akan ? '<p class="teks-2" style="margin-top:10px">Informasi periode berikutnya akan diumumkan di halaman ini. Pantau bagian Pengumuman.</p>' : ''));
    var ul = function (a) { return '<ul>' + a.map(function (x) { return '<li>' + x + '</li>'; }).join('') + '</ul>'; };
    $('#info-spmb').innerHTML = '<div class="kartu"><h4>' + ik('daftar') + 'Jalur Pendaftaran</h4>' + ul((sp.jalur || []).map(function (j) { return '<b>' + esc(j.nama) + '</b>' + (j.ket ? ' — ' + esc(j.ket) : ''); })) + '</div>' +
      '<div class="kartu"><h4>' + ik('berkas') + 'Persyaratan Berkas</h4>' + ul((sp.syarat || []).map(esc)) + '</div>' +
      '<div class="kartu"><h4>' + ik('kalender') + 'Jadwal</h4>' + ul((sp.jadwal || []).map(function (j) { return esc(j.kegiatan) + ': <b>' + esc(j.tanggal) + '</b>'; })) + '</div>';
    clearInterval(timerMundur);
    var target = sp.buka ? sp.tglTutup + 'T23:59:59+07:00' : akan ? sp.tglBuka + 'T00:00:00+07:00' : null, hm = $('#hitung-mundur');
    if (!target) { hm.hidden = true; return; }
    hm.hidden = false;
    var selisihServer = B.waktuServer ? (new Date(B.waktuServer).getTime() - Date.now()) : 0;
    var tik = function () {
      var sisa = Math.max(0, new Date(target).getTime() - (Date.now() + Math.min(Math.abs(selisihServer), 6e5) * Math.sign(selisihServer)));
      var h = Math.floor(sisa / 864e5), j = Math.floor(sisa % 864e5 / 36e5), m = Math.floor(sisa % 36e5 / 6e4), d = Math.floor(sisa % 6e4 / 1e3);
      hm.innerHTML = '<div><b>' + h + '</b><small>Hari</small></div><div><b>' + ('0' + j).slice(-2) + '</b><small>Jam</small></div><div><b>' + ('0' + m).slice(-2) + '</b><small>Menit</small></div><div><b>' + ('0' + d).slice(-2) + '</b><small>Detik</small></div>';
      hm.setAttribute('aria-label', (sp.buka ? 'Pendaftaran ditutup dalam ' : 'Pendaftaran dibuka dalam ') + h + ' hari ' + j + ' jam');
    };
    tik(); timerMundur = setInterval(tik, 1000);
  }
  function renderPengumuman() {
    var p = (B.pengumuman || []).slice(), h = B.hasil;
    var kartu = p.map(function (x) { return '<button class="kartu kartu-pengumuman" data-aksi="pengumuman" data-id="' + esc(x.id) + '" style="text-align:left"><span class="lencana lencana-kuning">' + esc(x.kategori || 'Umum') + '</span><h3>' + esc(x.judul) + '</h3><p>' + esc(x.isi) + '</p><span class="tanggal">' + ik('kalender') + I.tgl(x.tanggal) + '</span></button>'; });
    if (h) kartu.unshift('<a class="kartu kartu-pengumuman sorot" href="#hasil"><span class="lencana" style="background:var(--emas);color:var(--navy)">Penting</span><h3>Hasil Seleksi SPMB ' + esc(h.tahunAjaran) + ' telah diumumkan</h3><p>Lihat daftar calon peserta didik yang Diterima dan Cadangan, serta ketentuan daftar ulang.</p><span class="btn btn-emas btn-kecil" style="align-self:flex-start;margin-top:6px">Lihat hasil ' + ik('panah') + '</span></a>');
    $('#grid-pengumuman').innerHTML = kartu.length ? kartu.join('') : '<div class="kosong" style="grid-column:1/-1">' + ik('toa') + 'Belum ada pengumuman.</div>';
  }
  function bukaPengumuman(id) {
    var x = (B.pengumuman || []).filter(function (e) { return e.id === id; })[0]; if (!x) return;
    UI.modal({ judul: x.judul, sub: x.kategori + ' · ' + I.tgl(x.tanggal), lebar: 620, isi: '<div style="white-space:pre-line">' + esc(x.isi) + '</div>' + (x.lampiran ? '<a class="btn btn-garis btn-kecil" style="margin-top:14px" href="' + esc(x.lampiran) + '" target="_blank" rel="noopener">' + ik('berkas') + 'Buka lampiran</a>' : '') });
  }
  function renderFooter(d) {
    var s = d.sekolah || {};
    $('#portal-resmi').innerHTML = (d.portal || []).map(function (p) { return '<li><a href="' + esc(p.url) + '"' + (p.baru ? ' target="_blank" rel="noopener noreferrer"' : '') + '>' + ik('luar') + esc(p.nama) + '</a></li>'; }).join('');
    var so = s.sosmed || {}, ik2 = { instagram: 'ig', facebook: 'fb', youtube: 'yt' };
    $('#sosmed').innerHTML = Object.keys(ik2).filter(function (k) { return so[k]; }).map(function (k) { return '<a href="' + esc(so[k]) + '" target="_blank" rel="noopener" aria-label="' + k + '">' + ik(ik2[k]) + '</a>'; }).join('');
    $('#kontak-list').innerHTML = '<li style="display:flex;gap:8px">' + ik('lokasi') + '<span>' + esc(s.alamat) + '</span></li>' + (s.telepon ? '<li style="display:flex;gap:8px">' + ik('telp') + '<a href="tel:' + esc(s.telepon) + '">' + esc(s.telepon) + '</a></li>' : '') +
      '<li style="display:flex;gap:8px">' + ik('surel') + '<a href="mailto:' + esc(s.email) + '">' + esc(s.email) + '</a></li>' + (s.wa ? '<li style="display:flex;gap:8px">' + ik('wa') + '<a href="https://wa.me/' + esc(String(s.wa).replace(/\D/g, '').replace(/^0/, '62')) + '" target="_blank" rel="noopener">Panitia SPMB</a></li>' : '');
  }

  /* ---------- Hasil seleksi ---------- */
  var hJalur = null, hCari = '';
  function renderHasil() {
    var h = B.hasil, sec = $('#hasil');
    if (!h) { sec.hidden = true; return; }
    sec.hidden = false;
    var jalur = (h.jalur || []).filter(function (j) { return (h.daftar || []).some(function (x) { return x.jalur === j; }); });
    if (jalur.indexOf(hJalur) < 0) hJalur = jalur[0];
    $('#isi-hasil').innerHTML = '<div class="hasil-kepala"><div><span class="lencana" style="background:rgba(255,255,255,.12);color:#fff">' + ik('toa') + ' Pengumuman Resmi</span><h2 style="margin-top:10px">' + esc(h.judul) + '</h2><p style="color:#C8D2E8;margin:6px 0 0">No. ' + esc(h.nomor) + ' · ' + I.tgl(h.tanggal) + '</p></div>' +
      (h.adaPdf ? '<button class="btn btn-emas" data-aksi="pdf-hasil">' + ik('unduh') + 'Unduh PDF Resmi</button>' : '') + '</div>' +
      '<div class="ringkas-jalur">' + jalur.map(function (j) { var r = h.ringkasan[j] || {}; return '<span><b>' + esc(j) + ':</b> ' + (r.diterima || 0) + ' Diterima, ' + (r.cadangan || 0) + ' Cadangan</span>'; }).join('') + '</div>' +
      '<div class="grid-hasil"><div class="kartu" style="overflow:hidden"><div style="display:flex;gap:10px;flex-wrap:wrap;justify-content:space-between;padding:14px;border-bottom:1px solid var(--garis)"><div class="tab-kelas" id="tab-hasil">' +
      jalur.map(function (j) { return '<button class="tab' + (j === hJalur ? ' aktif' : '') + '" data-j="' + esc(j) + '">' + esc(j) + '</button>'; }).join('') + '</div>' +
      '<label class="kotak-cari field" style="margin:0"><span class="sr">Cari nomor registrasi</span>' + ik('cari') + '<input type="search" id="cari-hasil" placeholder="Cari nomor registrasi…" value="' + esc(hCari) + '"></label></div><div id="tabel-hasil" style="overflow-x:auto"></div></div>' +
      '<div style="display:grid;gap:16px;align-content:start"><div class="kartu" style="padding:20px"><h3 class="judul-serif" style="font-size:20px;display:flex;gap:8px;align-items:center">' + ik('info') + 'Ketentuan Daftar Ulang</h3><ol class="daftar-nomor">' + (h.ketentuan || []).map(function (k) { return '<li>' + esc(k) + '</li>'; }).join('') + '</ol></div>' +
      '<div class="kartu" style="padding:20px"><div style="display:flex;justify-content:space-between;gap:8px;align-items:center"><b>Verifikasi Dokumen (QR)</b>' + UI.lencana('SAH') + '</div><dl class="dl-rapi"><dt>Nomor</dt><dd>' + esc(h.nomor) + '</dd><dt>Tanggal disahkan</dt><dd>' + I.tgl(h.tanggal) + '</dd><dt>Disahkan oleh</dt><dd>' + esc(h.disahkanOleh) + '</dd></dl>' +
      '<button class="btn btn-garis btn-kecil btn-blok" style="margin-top:14px" data-aksi="verif" data-kode="' + esc(h.kode) + '">' + ik('qr') + 'Periksa keaslian dokumen</button></div></div></div>';
    $$('#tab-hasil [data-j]').forEach(function (b) { b.onclick = function () { hJalur = b.dataset.j; renderHasil(); }; });
    var inp = $('#cari-hasil'); inp.oninput = I.debounce(function () { hCari = inp.value.trim().toUpperCase(); tabelHasil(); }, 150);
    tabelHasil();
  }
  function tabelHasil() {
    var h = B.hasil, rows = (h.daftar || []).filter(function (x) { return x.jalur === hJalur; });
    if (hCari) rows = (h.daftar || []).filter(function (x) { return String(x.no).toUpperCase().indexOf(hCari) > -1; });
    $('#tabel-hasil').innerHTML = rows.length ? '<table class="tabel"><thead><tr><th>No.</th><th>Nomor Registrasi</th><th>Nama</th>' + (hCari ? '<th>Jalur</th>' : '') + '<th style="text-align:right">Hasil</th></tr></thead><tbody>' + rows.map(function (x, i) {
      return '<tr' + (hCari ? ' style="background:var(--emas-muda)"' : '') + '><td>' + (i + 1) + '</td><td><b>' + esc(x.no) + '</b></td><td>' + esc(x.nama) + '</td>' + (hCari ? '<td>' + esc(x.jalur) + '</td>' : '') + '<td style="text-align:right">' + UI.lencana(x.hasil) + '</td></tr>';
    }).join('') + '</tbody></table>' : '<div class="kosong">' + ik('cari') + 'Nomor tidak ditemukan di daftar Diterima/Cadangan.<br><small>Hasil lengkap dapat dilihat melalui <a href="#cek" data-aksi="cek" class="teks-emas tebal">Cek Status</a>.</small></div>';
  }
  function unduhHasil(btn) {
    UI.sibuk(btn, true, 'Menyiapkan PDF…');
    API.panggil('pub.hasilPdf', {}, {}).then(function (f) { I.Berkas.unduhBase64(f.base64, f.mime, f.nama); }).catch(UI.galat).finally(function () { UI.sibuk(btn, false); });
  }

  /* ============================ KOP & CETAK ============================ */
  function kopDari(b) { var s = b.sekolah || {}; return b.kop || { b1: 'PEMERINTAH KABUPATEN TANGERANG', b2: 'DINAS PENDIDIKAN', b3: 'SEKOLAH DASAR NEGERI RAWA GEMPOL', alamat: s.alamat, logo: s.logo }; }
  function kopHtml(k) {
    return '<div class="kop">' + (k.logoPemda ? '<img src="' + esc(k.logoPemda) + '" alt="" referrerpolicy="no-referrer">' : '<span></span>') + '<div><div class="b1">' + esc(k.b1) + '</div><div class="b2">' + esc(k.b2) + '</div><div class="b3">' + esc(k.b3) + '</div><div class="al">' + esc(k.alamat) + '</div></div>' +
      (k.logo ? '<img src="' + esc(k.logo) + '" alt="" referrerpolicy="no-referrer">' : '<span></span>') + '</div><div class="garis-ganda"></div><div class="garis-ganda"></div>';
  }
  function cetak(html, judul) {
    var area = $('#area-cetak'); area.innerHTML = html; var jl = D.title; D.title = judul || jl;
    var imgs = $$('img', area).filter(function (i) { return !i.complete; });
    Promise.all(imgs.map(function (i) { return new Promise(function (ok) { i.onload = i.onerror = ok; setTimeout(ok, 2500); }); })).then(function () { W.print(); setTimeout(function () { D.title = jl; }, 800); });
  }
  function htmlBukti(b, qrUrl) {
    var baris = [['Nama Lengkap', '<b>' + esc(b.nama) + '</b>'], ['NIK', esc(b.nik)], ['Tempat, Tanggal Lahir', esc(b.ttl)], ['Jenis Kelamin', esc(b.jk)], ['Asal TK/RA', esc(b.asalTk || '-')], ['Jalur Pendaftaran', '<b>' + esc(b.jalur) + '</b>'], ['Nama Orang Tua/Wali', esc(b.ortu)], ['Alamat', esc(b.alamat)], ['Tanggal Daftar', esc(b.tglDaftar)]];
    return '<div class="a4">' + kopHtml(b.kop || {}) + '<h2>BUKTI PENDAFTARAN SPMB</h2><p style="text-align:center;margin:0">Tahun Ajaran ' + esc(b.tahunAjaran) + '</p><div class="nomor-reg">Nomor Registrasi: <b>' + esc(b.no) + '</b></div>' +
      '<h3 style="color:#0B1F4B;font-size:15px;margin:14px 0 4px">Data Calon Murid</h3><table>' + baris.map(function (x) { return '<tr><th>' + x[0] + '</th><td>' + x[1] + '</td></tr>'; }).join('') + '</table>' +
      '<h3 style="color:#0B1F4B;font-size:15px;margin:14px 0 4px">Kelengkapan Berkas</h3><table>' + [['kk', 'Kartu Keluarga (KK)'], ['akta', 'Akta Kelahiran'], ['pasfoto', 'Pasfoto']].map(function (x) { return '<tr><td>' + x[1] + '</td><td style="width:140px;text-align:center">' + (b.berkas && b.berkas[x[0]] ? '✔ Terunggah' : '—') + '</td></tr>'; }).join('') + '</table>' +
      '<table class="tanpa-garis"><tr><td><b>Dicetak pada: ' + I.tgl(I.hariIni()) + '</b><br><small>Simpan bukti ini untuk keperluan verifikasi dan daftar ulang.</small></td><td style="width:140px;text-align:center">' + (qrUrl ? '<img src="' + qrUrl + '" alt="QR cek status" style="width:110px;height:110px;margin:0 auto"><small>Pindai untuk cek status</small>' : '') + '</td></tr></table></div>';
  }
  function cetakBukti(b) {
    pastikanQR().then(function () { cetak(htmlBukti(b, b.urlCek ? I.qrDataUrl(b.urlCek, 220) : ''), 'Bukti Pendaftaran ' + b.no); }).catch(function () { cetak(htmlBukti(b, ''), 'Bukti ' + b.no); });
  }
  W.__cetakBukti = cetakBukti;

  /* ============================ FORMULIR SPMB ============================ */
  var KD = 'draf_spmb';
  function bukaDaftar() {
    if (W.__tutupLaci) W.__tutupLaci();
    if (location.hash === '#daftar') history.replaceState(null, '', location.pathname + location.search);
    var sp = (B && B.spmb) || {};
    if (B && !sp.buka) return bukaTutup(sp);
    var m = UI.modal({ judul: 'Formulir Pendaftaran SPMB', sub: ((B && B.sekolah.nama) || 'SD N Rawa Gempol') + ' · Tahun Ajaran ' + (sp.tahunAjaran || ''), lebar: 880, wajib: true, isi: '<div class="kerangka" style="height:340px"></div>' });
    API.panggil('spmb.mulai', {}, { diam: true }).then(function (info) {
      if (!info.buka) { m.tutup(); return bukaTutup(sp); }
      var draf = {}; try { draf = JSON.parse(sessionStorage.getItem(KD) || '{}'); } catch (e) { }
      F = { m: m, langkah: 1, token: info.formToken, info: info, data: draf.data || { jk: 'L' }, files: {} };
      gambarFormulir();
    }).catch(function (e) { m.tutup(); UI.galat(e); });
  }
  function bukaTutup(sp) {
    var akan = spmbAkanBuka(sp);
    UI.modal({ judul: akan ? 'SPMB Belum Dibuka' : 'SPMB Sedang Ditutup', lebar: 460, isi: '<div class="verif-sah tidak"><div class="ikon-besar">' + ik('jam') + '</div><p>' + (akan ? 'Pendaftaran dibuka mulai <b>' + I.tgl(sp.tglBuka) + '</b>.' : 'Periode pendaftaran sedang ditutup. Informasi periode berikutnya akan diumumkan di portal ini.') + '</p></div>', tombol: [{ label: 'Lihat Persyaratan', kelas: 'btn-garis', aksi: function (el, t) { t(); bukaSyarat(); } }, { label: 'Tutup', kelas: 'btn-primer', aksi: function (el, t) { t(); } }] });
  }
  function simpanDraf() { try { sessionStorage.setItem(KD, JSON.stringify({ data: F.data })); } catch (e) { } }
  function bacaLangkah() { var el = F.m.el; I.Form.baca(el); $$('[name]', el).forEach(function (i) { if (i.type === 'radio') { if (i.checked) F.data[i.name] = i.value; } else if (i.type !== 'checkbox' && i.type !== 'file') F.data[i.name] = i.value.trim(); }); simpanDraf(); }
  function hitungUsia(tgl, acuan) {
    var a = String(tgl).split('-').map(Number), b = String(acuan || '').split('-').map(Number); if (a.length < 3 || b.length < 3 || !a[0] || !b[0]) return null;
    var th = b[0] - a[0], bl = b[1] - a[1]; if (b[2] - a[2] < 0) bl--; if (bl < 0) { th--; bl += 12; } return { th: th, bl: bl };
  }
  function infoUsia() {
    var el = $('#info-usia', F.m.el); if (!el) return;
    var u = hitungUsia(F.data.tgl_lahir, F.info.tglAcuanUsia);
    if (!u || u.th < 0) { el.innerHTML = ''; return; }
    var kurang = u.th < F.info.usiaMin;
    el.className = 'info-usia' + (kurang ? ' peringatan' : '');
    el.innerHTML = ik(kurang ? 'awas' : 'info') + 'Usia per ' + I.tgl(F.info.tglAcuanUsia) + ': ' + u.th + ' tahun ' + u.bl + ' bulan' + (kurang ? ' — di bawah batas ' + F.info.usiaMin + ' tahun' : '');
  }
  var KET_JALUR = {};
  function gambarFormulir() {
    var d = F.data, L = F.langkah, el = F.m.el;
    ((B && B.spmb.jalur) || []).forEach(function (j) { KET_JALUR[j.nama] = j.ket; });
    var langkah = ['Data Calon Murid', 'Orang Tua & Alamat', 'Unggah Berkas'].map(function (t, i) { return '<div class="' + (i + 1 === L ? 'aktif' : i + 1 < L ? 'selesai' : '') + '"><span class="nomor">' + (i + 1 < L ? '✓' : i + 1) + '</span><span class="label">' + t + '</span><div class="bar"></div></div>'; }).join('');
    var f = '';
    if (L === 1) {
      f = '<div class="form-grid"><div class="field penuh"><label for="fnama">Nama Lengkap <span class="wajib">*</span></label><input id="fnama" name="nama_calon" maxlength="120" autocomplete="name" placeholder="Sesuai akta kelahiran" value="' + esc(d.nama_calon || '') + '"><small class="pesan-galat"></small></div>' +
        '<div class="field"><label for="fnik" style="display:flex;justify-content:space-between">NIK <span class="wajib">*</span><small class="teks-2" id="hit-nik" style="margin-left:auto">' + String(d.nik || '').length + '/16</small></label><input id="fnik" name="nik" inputmode="numeric" maxlength="16" placeholder="16 digit Nomor Induk Kependudukan" value="' + esc(d.nik || '') + '"><small class="pesan-galat"></small></div>' +
        '<div class="field"><label>Jenis Kelamin <span class="wajib">*</span></label><div class="pilih-jk" role="radiogroup"><label><input type="radio" name="jk" value="L"' + (d.jk !== 'P' ? ' checked' : '') + '><span>Laki-laki</span></label><label><input type="radio" name="jk" value="P"' + (d.jk === 'P' ? ' checked' : '') + '><span>Perempuan</span></label></div><small class="pesan-galat"></small></div>' +
        '<div class="field"><label for="ftl">Tempat Lahir <span class="wajib">*</span></label><input id="ftl" name="tempat_lahir" maxlength="60" placeholder="Contoh: Tangerang" value="' + esc(d.tempat_lahir || '') + '"><small class="pesan-galat"></small></div>' +
        '<div class="field"><label for="ftgl">Tanggal Lahir <span class="wajib">*</span></label><input id="ftgl" name="tgl_lahir" type="date" max="' + I.hariIni() + '" value="' + esc(d.tgl_lahir || '') + '"><div id="info-usia"></div><small class="pesan-galat"></small></div>' +
        '<div class="field penuh"><label for="ftk">Asal TK/RA <small class="teks-2">(opsional)</small></label><input id="ftk" name="asal_tk" maxlength="100" placeholder="Contoh: TK Islam Al-Hikmah" value="' + esc(d.asal_tk || '') + '"></div>' +
        '<div class="field penuh"><label>Jalur Pendaftaran <span class="wajib">*</span></label><div class="pilih-jalur" role="radiogroup">' + F.info.jalur.map(function (j) { return '<label><input type="radio" name="jalur" value="' + esc(j) + '"' + (d.jalur === j ? ' checked' : '') + '><b>' + esc(j) + '</b><small>' + esc(KET_JALUR[j] || '') + '</small></label>'; }).join('') + '</div><small class="pesan-galat"></small></div></div>';
    } else if (L === 2) {
      f = '<div class="form-grid"><div class="field penuh"><label for="fortu">Nama Orang Tua/Wali <span class="wajib">*</span></label><input id="fortu" name="nama_ortu" maxlength="120" autocomplete="name" value="' + esc(d.nama_ortu || '') + '"><small class="pesan-galat"></small></div>' +
        '<div class="field"><label for="fwa">Nomor WhatsApp <span class="wajib">*</span></label><input id="fwa" name="no_wa" type="tel" inputmode="tel" maxlength="16" autocomplete="tel" placeholder="08xxxxxxxxxx" value="' + esc(d.no_wa || '') + '"><small class="bantuan">Diawali 08 atau 62, 10–14 digit.</small><small class="pesan-galat"></small></div>' +
        '<div class="field"><label for="fem">Email <small class="teks-2">(opsional)</small></label><input id="fem" name="email_ortu" type="email" autocomplete="email" maxlength="120" placeholder="nama@email.com" value="' + esc(d.email_ortu || '') + '"><small class="bantuan">Bukti pendaftaran dikirim ke email ini bila diisi.</small><small class="pesan-galat"></small></div>' +
        '<div class="field penuh"><label for="falamat">Alamat <span class="wajib">*</span></label><textarea id="falamat" name="alamat" maxlength="250" rows="2" autocomplete="street-address" placeholder="Nama jalan / kampung, nomor rumah">' + esc(d.alamat || '') + '</textarea><small class="pesan-galat"></small></div>' +
        '<div class="field"><label for="frt">RT/RW <span class="wajib">*</span></label><input id="frt" name="rt_rw" maxlength="10" placeholder="02/03" value="' + esc(d.rt_rw || '') + '"><small class="pesan-galat"></small></div>' +
        '<div class="field"><label for="fkel">Desa/Kelurahan <span class="wajib">*</span></label><input id="fkel" name="kelurahan" maxlength="60" placeholder="Gempol Sari" value="' + esc(d.kelurahan || '') + '"><small class="pesan-galat"></small></div></div>';
    } else {
      f = '<p class="teks-2" style="margin-top:0">Format JPG, PNG, atau PDF. Foto otomatis dikompres (maks. 500 KB); PDF maksimal 2 MB. Berkas langsung terunggah begitu dipilih.</p><div style="display:grid;gap:12px">' +
        [['kk', 'Kartu Keluarga (KK)', 'card'], ['akta', 'Akta Kelahiran', 'berkas'], ['pasfoto', 'Pasfoto berwarna 3×4', 'user']].map(function (x) { return kotakUnggah(x[0], x[1], x[2]); }).join('') + '</div>' +
        '<div style="display:grid;gap:10px;margin-top:18px;padding:14px;border-radius:12px;background:var(--krem)"><label class="cek"><input type="checkbox" name="setuju_benar"' + (d.setuju_benar ? ' checked' : '') + '><span>Saya menyatakan data yang diisi <b>benar</b> dan sesuai dokumen asli.</span></label>' +
        '<label class="cek"><input type="checkbox" name="setuju_data"' + (d.setuju_data ? ' checked' : '') + '><span>Saya <b>menyetujui</b> pemrosesan data pribadi (termasuk NIK, KK, dan akta) oleh ' + esc((B && B.sekolah.nama) || 'sekolah') + ' untuk keperluan SPMB.</span></label><small class="pesan-galat" id="galat-setuju" style="color:var(--merah)"></small></div>';
    }
    var isiEl = $('.modal-isi', el);
    isiEl.innerHTML = '<div class="langkah">' + langkah + '</div><h3 class="judul-serif" style="font-size:22px;margin-bottom:4px">' + ['Data Calon Murid', 'Orang Tua & Alamat', 'Unggah Berkas'][L - 1] + '</h3><p class="teks-2 kecil" style="margin-bottom:16px">' + (L === 1 ? 'Wajib diisi sesuai Akta Kelahiran / KK.' : L === 2 ? 'Nomor WhatsApp dipakai panitia untuk informasi pendaftaran.' : 'Pastikan foto berkas terbaca jelas.') + '</p>' + f;
    var kaki = $('.modal-kaki', el);
    if (!kaki) { kaki = D.createElement('div'); kaki.className = 'modal-kaki'; $('.modal', el).appendChild(kaki); }
    kaki.style.justifyContent = 'space-between';
    kaki.innerHTML = '<button class="btn btn-hantu" data-f="' + (L === 1 ? 'batal' : 'kembali') + '">' + (L === 1 ? 'Batal' : ik('kembali') + 'Kembali') + '</button>' + (L < 3 ? '<button class="btn btn-emas" data-f="lanjut">Lanjut ' + ik('panah') + '</button>' : '<button class="btn btn-emas" data-f="kirim">' + ik('kirim') + 'Kirim Pendaftaran</button>');
    kaki.onclick = function (e) {
      var b = e.target.closest('[data-f]'); if (!b) return;
      if (b.dataset.f === 'batal') return UI.konfirmasi({ judul: 'Tutup formulir?', pesan: 'Isian yang sudah diketik tetap tersimpan di perangkat ini selama tab terbuka.', ya: 'Tutup' }).then(function (y) { if (y) F.m.tutup(); });
      if (b.dataset.f !== 'batal') bacaLangkah();
      if (b.dataset.f === 'kembali') { F.langkah--; gambarFormulir(); }
      else if (b.dataset.f === 'lanjut') { var g = validasi(F.langkah); if (Object.keys(g).length) return I.Form.galat(el, g); F.langkah++; gambarFormulir(); $('.modal-isi', el).scrollTop = 0; }
      else if (b.dataset.f === 'kirim') kirim(b);
    };
    if (L === 1) {
      var nik = $('[name="nik"]', el); nik.oninput = function () { nik.value = nik.value.replace(/\D/g, '').slice(0, 16); $('#hit-nik', el).textContent = nik.value.length + '/16'; };
      var tg = $('[name="tgl_lahir"]', el); tg.onchange = function () { F.data.tgl_lahir = tg.value; infoUsia(); }; infoUsia();
    }
    if (L === 3) { pasangUnggah(el); $$('[name^="setuju_"]', el).forEach(function (c) { c.onchange = function () { F.data[c.name] = c.checked; simpanDraf(); }; }); }
    var pertama = $('.modal-isi input:not([type=radio]):not([type=checkbox]):not([type=file])', el); if (pertama && L < 3) setTimeout(function () { pertama.focus({ preventScroll: true }); }, 60);
  }
  function validasi(L) {
    var d = F.data, g = {};
    if (L === 1) {
      if (!d.nama_calon) g.nama_calon = 'Nama lengkap wajib diisi.';
      if (!/^\d{16}$/.test(d.nik || '')) g.nik = 'NIK harus 16 digit angka.';
      if (!d.tempat_lahir) g.tempat_lahir = 'Tempat lahir wajib diisi.';
      if (!d.tgl_lahir) g.tgl_lahir = 'Tanggal lahir wajib diisi.';
      if (!d.jalur) g.jalur = 'Pilih salah satu jalur pendaftaran.';
    } else if (L === 2) {
      if (!d.nama_ortu) g.nama_ortu = 'Nama orang tua/wali wajib diisi.';
      var wa = String(d.no_wa || '').replace(/\D/g, '');
      if (!/^(08|62)\d{8,12}$/.test(wa)) g.no_wa = 'Nomor diawali 08 atau 62, 10–14 digit.';
      if (d.email_ortu && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(d.email_ortu)) g.email_ortu = 'Format email tidak valid.';
      if (!d.alamat) g.alamat = 'Alamat wajib diisi.'; if (!d.rt_rw) g.rt_rw = 'RT/RW wajib diisi.'; if (!d.kelurahan) g.kelurahan = 'Desa/kelurahan wajib diisi.';
    }
    return g;
  }
  function kotakUnggah(j, label, ikon) {
    var f = F.files[j];
    return '<label class="unggah' + (f && f.id ? ' terunggah' : '') + '" data-j="' + j + '"><input type="file" accept="image/jpeg,image/png,application/pdf" data-j="' + j + '" aria-label="Unggah ' + esc(label) + '">' +
      '<span class="pratinjau">' + (f && f.pratinjau ? '<img src="' + f.pratinjau + '" alt="">' : ik(f && f.pdf ? 'berkas' : ikon)) + '</span>' +
      '<span style="min-width:0"><b>' + esc(label) + ' <span class="wajib" style="color:var(--merah)">*</span></b><small class="info-unggah">' + (f && f.id ? esc(f.nama) + ' · ' + I.Berkas.ukuranTeks(f.ukuran) : 'Ketuk untuk memilih atau seret berkas ke sini') + '</small></span>' +
      '<span class="status-unggah">' + (f && f.id ? '<span class="lencana lencana-hijau">' + ik('centang') + ' Terunggah</span>' : '<span class="lencana lencana-abu">Belum</span>') + '</span></label>';
  }
  function pasangUnggah(el, opsi) {
    opsi = opsi || {};
    $$('.unggah', el).forEach(function (box) {
      ['dragenter', 'dragover'].forEach(function (ev) { box.addEventListener(ev, function (e) { e.preventDefault(); box.classList.add('seret'); }); });
      ['dragleave', 'drop'].forEach(function (ev) { box.addEventListener(ev, function () { box.classList.remove('seret'); }); });
      box.addEventListener('drop', function (e) { e.preventDefault(); if (e.dataTransfer.files[0]) prosesBerkas(box, e.dataTransfer.files[0], opsi); });
      $('input', box).onchange = function () { if (this.files[0]) prosesBerkas(box, this.files[0], opsi); this.value = ''; };
    });
  }
  function prosesBerkas(box, file, opsi) {
    var j = box.dataset.j, simpan = opsi.simpan || F.files, token = opsi.token || F.token, st = $('.status-unggah', box), inf = $('.info-unggah', box), pv = $('.pratinjau', box);
    var pdf = file.type === 'application/pdf';
    if (!pdf && !/^image\/(jpeg|png|jpg|heic|heif|webp)$/.test(file.type)) { UI.toast('Format harus JPG, PNG, atau PDF.', 'galat'); return; }
    if (pdf && file.size > 2 * 1024 * 1024) { UI.toast('PDF maksimal 2 MB. Kompres PDF terlebih dahulu.', 'galat'); return; }
    box.classList.remove('terunggah', 'salah'); st.innerHTML = '<span class="lencana lencana-biru"><span class="pemutar" style="width:12px;height:12px"></span> Memproses</span>';
    var siap = pdf ? Promise.resolve({ blob: file, mime: 'application/pdf', ukuran: file.size }) : I.Berkas.kompres(file, 1600, 500 * 1024);
    var entri = { proses: true }; simpan[j] = entri;
    siap.then(function (h) {
      if (!pdf) { var u = URL.createObjectURL(h.blob); pv.innerHTML = '<img src="' + u + '" alt="Pratinjau">'; entri.pratinjau = u; } else pv.innerHTML = ik('berkas');
      inf.textContent = (file.name || j) + ' · ' + I.Berkas.ukuranTeks(h.ukuran) + ' · mengunggah…';
      return I.Berkas.keBase64(h.blob).then(function (b64) {
        st.innerHTML = '<span class="lencana lencana-biru"><span class="pemutar" style="width:12px;height:12px"></span> Mengunggah</span>';
        return API.panggil('spmb.upload', { formToken: token, jenis: j, mime: h.mime, base64: b64, nama: file.name }, { diam: true, tanpaEpoch: true }).then(function (r) {
          entri.id = r.fileId; entri.nama = file.name || j; entri.ukuran = h.ukuran; entri.pdf = pdf; entri.proses = false;
          box.classList.add('terunggah'); inf.textContent = entri.nama + ' · ' + I.Berkas.ukuranTeks(h.ukuran); st.innerHTML = '<span class="lencana lencana-hijau">' + ik('centang') + ' Terunggah</span>';
        });
      });
    }).catch(function (e) { entri.proses = false; delete simpan[j]; box.classList.add('salah'); st.innerHTML = '<span class="lencana lencana-merah">Gagal</span>'; inf.textContent = e.message + ' Ketuk untuk mencoba lagi.'; });
  }
  function kirim(btn) {
    var el = F.m.el, g = {};
    if (Object.keys(F.files).some(function (k) { return F.files[k].proses; })) return UI.toast('Tunggu hingga semua berkas selesai terunggah.', 'info');
    ['kk', 'akta', 'pasfoto'].forEach(function (j) { if (!F.files[j] || !F.files[j].id) { var b = $('.unggah[data-j="' + j + '"]', el); b.classList.add('salah'); g[j] = 1; } });
    if (Object.keys(g).length) return UI.toast('Lengkapi ketiga berkas terlebih dahulu.', 'galat');
    if (!F.data.setuju_benar || !F.data.setuju_data) { $('#galat-setuju', el).textContent = 'Centang kedua pernyataan untuk melanjutkan.'; return; }
    UI.sibuk(btn, true, 'Mengirim…');
    var data = {}; ['nama_calon', 'nik', 'jk', 'tempat_lahir', 'tgl_lahir', 'asal_tk', 'jalur', 'nama_ortu', 'no_wa', 'email_ortu', 'alamat', 'rt_rw', 'kelurahan'].forEach(function (k) { data[k] = F.data[k] || ''; });
    API.panggil('spmb.daftar', { formToken: F.token, data: data, files: { kk: F.files.kk.id, akta: F.files.akta.id, pasfoto: F.files.pasfoto.id }, setuju: true }, { tanpaEpoch: true }).then(function (r) {
      try { sessionStorage.removeItem(KD); } catch (e) { }
      F.m.tutup(); F = null; sukses(r);
    }).catch(function (e) {
      UI.sibuk(btn, false);
      if (e.fields) {
        var L1 = ['nama_calon', 'nik', 'jk', 'tempat_lahir', 'tgl_lahir', 'jalur'], L2 = ['nama_ortu', 'no_wa', 'email_ortu', 'alamat', 'rt_rw', 'kelurahan'];
        var ks = Object.keys(e.fields), ke = ks.some(function (k) { return L1.indexOf(k) > -1; }) ? 1 : ks.some(function (k) { return L2.indexOf(k) > -1; }) ? 2 : 3;
        if (ke !== F.langkah) { F.langkah = ke; gambarFormulir(); }
        I.Form.galat(F.m.el, e.fields); UI.toast(e.message, 'galat');
      } else UI.toast(e.code === 'SERVER_BUSY' ? 'Server sedang sibuk. Silakan coba lagi — isian Anda tidak hilang.' : e.message, 'galat');
    });
  }
  function sukses(r) {
    var b = r.bukti;
    UI.modal({ judul: 'Pendaftaran Berhasil', sub: 'SPMB ' + b.tahunAjaran, lebar: 520, wajib: true,
      isi: '<div class="verif-sah"><div class="ikon-besar">' + ik('centangBulat') + '</div><p>Pendaftaran atas nama <b>' + esc(b.nama) + '</b> telah kami terima.</p></div><div class="teks-2 tengah kecil">Nomor Registrasi</div><div class="nomor-besar" id="nomor-reg">' + esc(r.no_registrasi) + '</div>' +
        '<div class="kotak-catatan" style="display:flex;gap:10px">' + ik('info') + '<span><b>Simpan nomor ini.</b> Nomor registrasi dan tanggal lahir calon murid diperlukan untuk Cek Status dan unggah ulang berkas.</span></div>' +
        (r.peringatanUsia ? '<div class="kotak-catatan revisi" style="display:flex;gap:10px">' + ik('awas') + '<span>' + esc(r.peringatanUsia) + ' Panitia akan memverifikasi sesuai juknis.</span></div>' : ''),
      tombol: [{ label: 'Salin Nomor', kelas: 'btn-garis', ikon: 'salin', aksi: function () { (navigator.clipboard ? navigator.clipboard.writeText(r.no_registrasi) : Promise.reject()).then(function () { UI.toast('Nomor registrasi disalin.'); }, function () { UI.toast('Salin manual: ' + r.no_registrasi, 'info'); }); } },
        { label: 'Cetak / Simpan PDF', kelas: 'btn-primer', ikon: 'cetak', aksi: function () { cetakBukti(b); } },
        { label: 'Selesai', kelas: 'btn-emas', aksi: function (el, t) { t(); } }] });
  }

  /* ============================ CEK STATUS ============================ */
  function bukaCek(noAwal) {
    if (W.__tutupLaci) W.__tutupLaci();
    if (location.hash === '#cek') history.replaceState(null, '', location.pathname + location.search);
    var m = UI.modal({ judul: 'Cek Status Pendaftaran', lebar: 720, isi: '<p class="teks-2" style="margin-top:0">Masukkan nomor registrasi dan tanggal lahir calon murid.</p><form id="form-cek" class="form-grid" novalidate>' +
      '<div class="field"><label for="cek-no">Nomor Registrasi</label><input id="cek-no" name="no" placeholder="SPMB-2027-001" autocapitalize="characters" value="' + esc(noAwal || '') + '" required></div>' +
      '<div class="field"><label for="cek-tgl">Tanggal Lahir Calon Murid</label><input id="cek-tgl" name="tgl_lahir" type="date" max="' + I.hariIni() + '" required></div>' +
      '<div class="penuh"><button class="btn btn-primer btn-blok" type="submit">' + ik('cari') + 'Cek Status</button><div id="cek-galat" class="pesan-galat" role="alert" style="color:var(--merah);margin-top:8px;font-weight:600"></div></div></form><div id="hasil-cek"></div>' });
    var form = $('#form-cek', m.el);
    if (noAwal) setTimeout(function () { $('#cek-tgl', m.el).focus(); }, 80);
    form.onsubmit = function (e) {
      e.preventDefault();
      var v = I.Form.baca(form), btn = $('button[type=submit]', form), gal = $('#cek-galat', m.el); gal.textContent = '';
      v.no = String(v.no || '').trim().toUpperCase();
      if (!v.no || !v.tgl_lahir) { gal.textContent = 'Isi nomor registrasi dan tanggal lahir.'; return; }
      UI.sibuk(btn, true, 'Memeriksa…');
      API.panggil('spmb.cek', v, {}).then(function (r) { tampilCek(m, r, v); }).catch(function (e) { gal.textContent = e.message; $('#hasil-cek', m.el).innerHTML = ''; }).finally(function () { UI.sibuk(btn, false); });
    };
  }
  var JUDUL_STATUS = { 'Menunggu': 'Pendaftaran terkirim — menunggu verifikasi', 'Perlu Revisi': 'Perbaikan berkas diperlukan', 'Terverifikasi': 'Berkas terverifikasi', 'Diterima': 'Hasil seleksi: Diterima', 'Cadangan': 'Hasil seleksi: Cadangan', 'Tidak Diterima': 'Hasil seleksi: Tidak Diterima' };
  function tampilCek(m, r, kred) {
    var akhir = ['Diterima', 'Cadangan', 'Tidak Diterima'].indexOf(r.status) > -1;
    var lini = (r.riwayat || []).map(function (x) { return '<li><span class="titik">' + ik(x.s === 'Perlu Revisi' ? 'awas' : 'centang') + '</span><div><b>' + esc(JUDUL_STATUS[x.s] || x.s) + '</b><small>' + I.tgl(x.t, true) + (x.c && x.s !== 'Perlu Revisi' ? ' · ' + esc(x.c) : '') + '</small></div></li>'; }).join('');
    if (!akhir) lini += '<li><span class="titik tunggu">' + ik('jam') + '</span><div><b>Hasil seleksi</b><small>Menunggu pengumuman resmi penetapan peserta didik baru.</small></div></li>';
    var html = '<div class="kartu" style="padding:18px;margin-top:18px"><div style="display:flex;justify-content:space-between;gap:12px;flex-wrap:wrap;align-items:flex-start"><div><div class="label-emas">Hasil Pencarian</div><h3 class="judul-serif" style="font-size:24px">' + esc(r.nama) + '</h3>' +
      '<div class="teks-2 kecil" style="display:flex;gap:14px;flex-wrap:wrap;margin-top:4px"><span>' + ik('card') + ' ' + esc(r.no) + '</span><span>' + ik('lokasi') + ' Jalur: <b>' + esc(r.jalur) + '</b></span></div></div>' + UI.lencana(r.status) + '</div>' +
      '<h4 style="margin:18px 0 4px">Linimasa Pendaftaran</h4><ul class="linimasa">' + lini + '</ul>' +
      (r.catatan && r.status !== 'Perlu Revisi' ? '<div class="kotak-catatan"><b>Catatan Panitia</b><br>' + esc(r.catatan) + '</div>' : '') +
      (akhir && r.status === 'Diterima' ? '<div class="kotak-catatan" style="border-color:rgba(31,157,85,.4)"><b>Selamat!</b> Silakan ikuti ketentuan daftar ulang pada bagian Pengumuman Hasil Seleksi.</div>' : '') + '</div>';
    if (r.status === 'Perlu Revisi') {
      var rev = { files: {} };
      html += '<div class="kartu" style="padding:18px;margin-top:14px;border-color:rgba(232,89,12,.4)" id="panel-revisi"><div style="display:flex;gap:10px;align-items:center"><span class="ikon-bulat" style="border-color:var(--oranye);color:var(--oranye);width:42px;height:42px">' + ik('awas') + '</span><div><span class="lencana lencana-oranye">Perlu Revisi</span><h4 style="margin-top:4px">Perbaikan Berkas Diperlukan</h4></div></div>' +
        '<div class="kotak-catatan revisi">“' + esc(r.catatan || 'Mohon unggah ulang berkas yang diminta.') + '”</div><div style="display:grid;gap:10px;margin-top:12px">' +
        r.revisi.map(function (j) { var lab = { kk: 'Kartu Keluarga (KK)', akta: 'Akta Kelahiran', pasfoto: 'Pasfoto' }[j]; return '<label class="unggah" data-j="' + j + '"><input type="file" accept="image/jpeg,image/png,application/pdf"><span class="pratinjau">' + ik('unggah') + '</span><span><b>' + lab + '</b><small class="info-unggah">Pilih atau seret berkas pengganti</small></span><span class="status-unggah"><span class="lencana lencana-abu">Belum</span></span></label>'; }).join('') +
        '</div><button class="btn btn-emas btn-blok" style="margin-top:14px" id="kirim-revisi">' + ik('kirim') + 'Kirim Ulang Berkas</button></div>';
      $('#hasil-cek', m.el).innerHTML = html + tombolBukti();
      pasangUnggah($('#panel-revisi', m.el), { simpan: rev.files, token: r.tokenRevisi });
      $('#kirim-revisi', m.el).onclick = function () {
        var b = this, ids = {};
        if (Object.keys(rev.files).some(function (k) { return rev.files[k].proses; })) return UI.toast('Tunggu unggahan selesai.', 'info');
        Object.keys(rev.files).forEach(function (k) { if (rev.files[k].id) ids[k] = rev.files[k].id; });
        if (!Object.keys(ids).length) return UI.toast('Pilih minimal satu berkas pengganti.', 'galat');
        UI.sibuk(b, true, 'Mengirim…');
        API.panggil('spmb.unggahUlang', { no: kred.no, tgl_lahir: kred.tgl_lahir, tokenRevisi: r.tokenRevisi, files: ids }, { tanpaEpoch: true }).then(function (x) {
          UI.toast(x.pesan); return API.panggil('spmb.cek', kred, { diam: true }).then(function (r2) { tampilCek(m, r2, kred); });
        }).catch(function (e) { UI.sibuk(b, false); UI.galat(e); });
      };
    } else $('#hasil-cek', m.el).innerHTML = html + tombolBukti();
    var bb = $('#cetak-ulang', m.el); if (bb) bb.onclick = function () { cetakBukti(r.bukti); };
    $('#hasil-cek', m.el).scrollIntoView({ behavior: 'smooth', block: 'start' });
  }
  function tombolBukti() { return '<button class="btn btn-garis btn-blok" style="margin-top:12px" id="cetak-ulang">' + ik('cetak') + 'Cetak Ulang Bukti Pendaftaran</button>'; }

  /* ============================ SYARAT & VERIFIKASI ============================ */
  function bukaSyarat() {
    var sp = (B && B.spmb) || { jalur: [], syarat: [], jadwal: [] };
    UI.modal({ judul: 'Persyaratan SPMB', sub: 'Tahun Ajaran ' + (sp.tahunAjaran || ''), lebar: 620, isi: '<h4>Persyaratan Berkas</h4><ol class="daftar-nomor">' + sp.syarat.map(function (s) { return '<li>' + esc(s) + '</li>'; }).join('') + '</ol>' +
      '<h4 style="margin-top:14px">Jalur Pendaftaran</h4><ul>' + sp.jalur.map(function (j) { return '<li><b>' + esc(j.nama) + '</b> — ' + esc(j.ket) + '</li>'; }).join('') + '</ul>' +
      '<h4 style="margin-top:14px">Jadwal</h4><ul>' + sp.jadwal.map(function (j) { return '<li>' + esc(j.kegiatan) + ': <b>' + esc(j.tanggal) + '</b></li>'; }).join('') + '</ul>' + (sp.usiaMin ? '<p class="teks-2 kecil">Usia minimal ' + esc(sp.usiaMin) + ' tahun per ' + I.tgl(sp.tglAcuanUsia) + ' (sesuai juknis).</p>' : ''),
      tombol: sp.buka ? [{ label: 'Daftar Sekarang', kelas: 'btn-emas', aksi: function (el, t) { t(); bukaDaftar(); } }] : [] });
  }
  function bukaVerifikasi(kode) {
    var m = UI.modal({ judul: 'Verifikasi Dokumen', lebar: 480, isi: '<div class="kerangka" style="height:220px"></div>' });
    API.panggil('dok.verifikasi', { kode: kode }, {}).then(function (v) {
      $('.modal-isi', m.el).innerHTML = '<div class="verif-sah' + (v.valid ? '' : ' tidak') + '"><div class="ikon-besar">' + ik(v.valid ? 'centangBulat' : 'awas') + '</div><h3 class="judul-serif" style="font-size:24px">' + (v.valid ? 'Dokumen sah' : v.status === 'DITARIK' ? 'Dokumen telah ditarik' : 'Dokumen tidak ditemukan') + '</h3>' +
        '<p class="teks-2">' + esc(v.sekolah || '') + '</p></div>' + (v.nomor ? '<dl class="dl-rapi"><dt>Nomor dokumen</dt><dd>' + esc(v.nomor) + '</dd><dt>Jenis</dt><dd>' + esc(v.jenis) + '</dd>' + (v.judul ? '<dt>Perihal</dt><dd>' + esc(v.judul) + '</dd>' : '') + '<dt>Tanggal sah</dt><dd>' + I.tgl(v.tglSah) + '</dd><dt>Disahkan oleh</dt><dd>' + esc(v.disahkanOleh || '-') + '</dd>' + (v.hash ? '<dt>Sidik digital</dt><dd><code>' + esc(v.hash) + '…</code></dd>' : '') + (v.alasan ? '<dt>Alasan ditarik</dt><dd>' + esc(v.alasan) + '</dd>' : '') + '</dl>' : '<p class="teks-2 tengah">Kode <code>' + esc(kode) + '</code> tidak terdaftar. Pastikan QR dipindai dari dokumen asli.</p>');
    }).catch(function (e) { $('.modal-isi', m.el).innerHTML = '<div class="kosong">' + ik('awas') + esc(e.message) + '</div>'; });
  }

  if (D.readyState === 'loading') D.addEventListener('DOMContentLoaded', mulai); else mulai();
})(window, document);
