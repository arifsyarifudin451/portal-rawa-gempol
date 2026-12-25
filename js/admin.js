/* ==========================================================================
   admin.js — panel Admin: sesi, router instan (turbo2 §4.5), login 1 panggilan,
   F5 tanpa menunggu, prefetch niat, Dashboard, Pendaftar SPMB (laci verifikasi),
   Laporan & Dokumen Resmi.
   ========================================================================== */
(function (W, D) {
  'use strict';
  var I = W.Inti, $ = I.$, $$ = I.$$, esc = I.esc, ik = I.ik, UI = I.UI, API = I.API, Data = I.Data, Q = I.Q, T = I.T, Form = I.Form;
  var Halaman = {}, HST = {};

  /* ============================ SESI ============================ */
  var Sesi = {
    uid: '', token: '', me: null, boot: null,
    muat: function () { try { var s = JSON.parse(sessionStorage.getItem('sesi') || 'null'); if (s && s.token) { this.token = API.token = s.token; this.me = s.me; this.uid = Data.uid = s.me.id; return true; } } catch (e) { } return false; },
    simpan: function (token, me) { this.token = API.token = token; this.me = me; this.uid = Data.uid = me.id; try { sessionStorage.setItem('sesi', JSON.stringify({ token: token, me: me })); } catch (e) { } },
    simpanToken: function (t) { this.token = API.token = t; try { var s = JSON.parse(sessionStorage.getItem('sesi') || '{}'); s.token = t; sessionStorage.setItem('sesi', JSON.stringify(s)); } catch (e) { } },
    terapkanBoot: function (b) { this.boot = b; this.me = Object.assign(this.me || {}, b.me); try { sessionStorage.setItem('boot_' + this.uid, JSON.stringify(b)); } catch (e) { } },
    bootTersimpan: function () { try { return JSON.parse(sessionStorage.getItem('boot_' + this.uid) || 'null'); } catch (e) { return null; } },
    hapus: function () { try { sessionStorage.removeItem('sesi'); sessionStorage.removeItem('boot_' + this.uid); } catch (e) { } Data.hapusSemua(); this.token = API.token = ''; this.boot = null; this.me = null; HST = {}; Laci.tutup(); },
    berakhir: function (pesan) { if (!Sesi.token) return; Sesi.hapus(); tampilLogin(pesan || 'Sesi berakhir. Silakan masuk kembali.'); },
    sa: function () { return this.me && this.me.role === 'superadmin'; }
  };
  W.Sesi = Sesi;
  API.onAuth = function (m) { Sesi.berakhir(m); };

  /* ============================ ROUTER ============================ */
  var Router = {
    seq: 0, saatIni: null,
    daftar: function (id, def) { Halaman[id] = def; },
    parse: function () { var h = location.hash.replace(/^#\/?/, ''), a = h.split('?'), q = {}; try { new URLSearchParams(a[1] || '').forEach(function (v, k) { q[k] = v; }); } catch (e) { } return { id: a[0] || 'dashboard', q: q }; },
    ke: function (id, q) { var s = Object.keys(q || {}).map(function (k) { return k + '=' + encodeURIComponent(q[k]); }).join('&'); location.hash = '#/' + id + (s ? '?' + s : ''); },
    tampilkan: function (opsi) {
      opsi = opsi || {};
      if (!Sesi.boot) return;
      var r = this.parse(), id = r.id, menu = Sesi.boot.menu.map(function (m) { return m.id; });
      if (menu.indexOf(id) < 0) id = 'dashboard';
      var def = Halaman[id];
      if (!def && id === 'studio') { muatModulStudio().then(function () { Router.tampilkan(opsi); }).catch(UI.galat); return; }
      if (!def) { $('#isi').innerHTML = '<div class="kartu kosong">' + ik('info') + 'Modul sedang dimuat…</div>'; return; }
      var seq = ++this.seq, wadah = $('#isi'), ganti = this.saatIni !== id; this.saatIni = id;
      $$('.menu-admin a').forEach(function (a) { a.classList.toggle('aktif', a.dataset.id === id); });
      var m = Sesi.boot.menu.filter(function (x) { return x.id === id; })[0] || {};
      $('#judul-hal').textContent = def.judul || m.label; $('#remah').textContent = 'Admin / ' + (def.judul || m.label); D.title = (def.judul || m.label) + ' — Panel Admin';
      var el = D.createElement('div'); el.className = 'isi-hal';
      var ctx = { id: id, q: r.q, el: el, seq: seq, basi: function () { return seq !== Router.seq; }, _nanti: [], nanti: function (f) { this._nanti.push(f); }, st: HST[id] = HST[id] || {} };
      var gulir = opsi.diam ? W.scrollY : 0, fokus = null, ae = D.activeElement;
      if (opsi.diam && ae && ae.id && wadah.contains(ae)) fokus = { id: ae.id, a: ae.selectionStart, b: ae.selectionEnd };
      var skel = opsi.diam ? null : setTimeout(function () { if (!ctx.basi()) wadah.innerHTML = kerangka(def.kerangka); }, 90);
      Promise.resolve().then(function () { return def.render(ctx); }).then(function () {
        clearTimeout(skel); if (ctx.basi()) return;
        wadah.innerHTML = ''; if (opsi.diam) el.classList.remove('isi-hal'); wadah.appendChild(el); wadah.classList.remove('memuat-ulang');
        if (opsi.diam) W.scrollTo(0, gulir); else if (ganti) W.scrollTo(0, 0);
        if (fokus) { var f2 = D.getElementById(fokus.id); if (f2) { f2.focus({ preventScroll: true }); try { if (fokus.a != null) f2.setSelectionRange(fokus.a, fokus.b); } catch (e) { } } }
        ctx._nanti.forEach(function (f) { try { f(); } catch (e) { console.error(e); } });
      }).catch(function (e) {
        clearTimeout(skel); if (ctx.basi()) return; wadah.classList.remove('memuat-ulang');
        wadah.innerHTML = '<div class="kartu kosong">' + ik('awas') + '<p>' + esc(e.message) + '</p><button class="btn btn-garis btn-kecil" id="coba-lagi">' + ik('segar') + 'Coba lagi</button></div>';
        $('#coba-lagi').onclick = function () { Router.tampilkan(); };
      });
      tutupSidebar();
    },
    segarkanDiam: I.debounce(function () { if (Sesi.boot) Router.tampilkan({ diam: true }); }, 120),
    muatUlang: function () { var w = $('#isi'); if (w) w.classList.add('memuat-ulang'); Router.tampilkan({ diam: true }); }
  };
  Data.onBerubah = function () { Router.segarkanDiam(); };
  API.onKuras = function (r) {                 // antrean selesai diproses (render surat, PDF bukti, notifikasi) → segarkan data halaman di latar
    if (!r || !r.diproses || !Sesi.boot) return;
    Object.keys(Data.c).forEach(function (k) { Data.c[k].basi = true; });
    Router.segarkanDiam();
  };
  function kerangka(jenis) {
    var k = function (h, w) { return '<div class="kerangka" style="height:' + h + 'px;' + (w ? 'width:' + w : '') + '"></div>'; };
    if (jenis === 'kpi') return '<div class="tumpuk"><div class="grid-kpi">' + [1, 2, 3, 4, 5, 6].map(function () { return k(110); }).join('') + '</div>' + k(130) + '<div class="grid-3">' + k(260) + k(260) + k(260) + '</div></div>';
    if (jenis === 'tabel') return '<div class="tumpuk">' + k(64) + k(44, '60%') + k(420) + '</div>';
    return '<div class="tumpuk">' + k(200) + k(300) + '</div>';
  }
  function muatData(def, ctx) { return Promise.all(def.muat(ctx.q).map(function (x) { return Q(x[0], x[1]); })); }
  function tulis(aksi, payload, opsi) {     // tulis + segarkan halaman ini dalam SATU panggilan (_sesudah)
    opsi = opsi || {}; var def = Halaman[Router.saatIni];
    var ses = (opsi.sesudah || (def && def.muat ? def.muat(Router.parse().q) : [])).slice(0, 6);
    return T(aksi, payload, { sesudah: ses, diam: opsi.diam }).then(function (d) { if (opsi.segarkan !== false) Router.segarkanDiam(); return d; });
  }

  /* ============================ LOGIN ============================ */
  function tampilLogin(pesan) {
    D.body.className = 'admin';
    $('#aplikasi').innerHTML = '<div class="layar-login"><div class="kartu-login"><div class="ikon-login">' + ik('shield') + '</div><div class="label-emas">Portal SD N Rawa Gempol</div><h1>Masuk Panel Admin</h1><p class="teks-2">Khusus panitia SPMB dan Kepala Sekolah</p>' +
      (pesan ? '<div class="kotak-catatan revisi" role="alert" style="text-align:left">' + esc(pesan) + '</div>' : '') +
      '<form id="form-login" novalidate><div class="field"><label for="lg-u">Nama Pengguna</label><div class="input-ikon">' + ik('user') + '<input id="lg-u" name="username" autocomplete="username" autocapitalize="none" placeholder="Masukkan nama pengguna" required></div></div>' +
      '<div class="field"><label for="lg-p">Kata Sandi</label><div class="input-ikon">' + ik('kunci') + '<input id="lg-p" name="password" type="password" autocomplete="current-password" placeholder="Masukkan kata sandi" required><button type="button" class="lihat" aria-label="Tampilkan sandi">' + ik('mata') + '</button></div></div>' +
      '<div id="lg-galat" role="alert" style="color:var(--merah);font-weight:600;font-size:14px;min-height:0"></div><button class="btn btn-primer btn-blok" type="submit">Masuk</button></form>' +
      '<div style="border-top:1px solid var(--garis);margin-top:22px;padding-top:16px;display:flex;justify-content:space-between;gap:10px;flex-wrap:wrap"><a href="./index.html" class="teks-2 kecil" style="display:inline-flex;gap:6px;align-items:center">' + ik('kembali') + 'Kembali ke Beranda</a><button class="btn-hantu kecil" data-tema-ikon style="border:0;background:none;cursor:pointer"></button></div></div></div>';
    I.Tema.ikon();
    $('[data-tema-ikon]').onclick = function () { I.Tema.ganti(); };
    var f = $('#form-login');
    $('.lihat', f).onclick = function () { var p = $('#lg-p'); p.type = p.type === 'password' ? 'text' : 'password'; this.innerHTML = ik(p.type === 'password' ? 'mata' : 'mataTutup'); };
    setTimeout(function () { $('#lg-u').focus(); }, 50);
    f.onsubmit = function (e) {
      e.preventDefault();
      var v = Form.baca(f), b = $('button[type=submit]', f), g = $('#lg-galat'); g.textContent = '';
      if (!v.username || !v.password) { g.textContent = 'Isi nama pengguna dan kata sandi.'; return; }
      UI.sibuk(b, true, 'Memeriksa…'); Data.hapusSemua();
      var awal = Halaman.dashboard.muat({});
      T('auth.login', { username: v.username, password: v.password }, { lengkap: true, sesudah: [['auth.boot', {}]].concat(awal) }).then(function (res) {
        Sesi.simpan(res.data.token, res.data.me);
        var boot = res.sesudah && res.sesudah[0];
        var lanjut = function (b) { Sesi.terapkanBoot(b); tampilShell(); if (!location.hash || location.hash === '#') location.hash = '#/dashboard'; Router.tampilkan(); if (b.me.wajibGanti) gantiSandi(true); };
        if (boot && boot.ok) lanjut(boot.data); else return API.panggil('auth.boot', {}, {}).then(lanjut);
      }).catch(function (e) { UI.sibuk(b, false); g.textContent = e.message; });
    };
  }
  function gantiSandi(wajib) {
    var m = UI.modal({ judul: wajib ? 'Ganti Sandi Awal' : 'Ganti Kata Sandi', lebar: 460, wajib: !!wajib, isi: (wajib ? '<div class="kotak-catatan revisi">Demi keamanan, sandi sementara wajib diganti sebelum melanjutkan.</div>' : '') +
      '<form id="f-sandi" style="margin-top:12px">' + Form.render([{ k: 'lama', label: 'Sandi saat ini', tipe: 'password', lebar: 'penuh', attr: ' autocomplete="current-password"' }, { k: 'baru', label: 'Sandi baru', tipe: 'password', lebar: 'penuh', bantuan: 'Minimal 8 karakter, gabungan huruf dan angka.', attr: ' autocomplete="new-password"' }, { k: 'ulang', label: 'Ulangi sandi baru', tipe: 'password', lebar: 'penuh', attr: ' autocomplete="new-password"' }]) + '</form>',
      tombol: (wajib ? [] : [{ label: 'Batal', aksi: function (el, t) { t(); } }]).concat([{ label: 'Simpan Sandi', kelas: 'btn-primer', aksi: function (el, t, b) {
        var v = Form.baca($('#f-sandi', el));
        if (v.baru !== v.ulang) return Form.galat(el, { ulang: 'Tidak sama dengan sandi baru.' });
        UI.sibuk(b, true, 'Menyimpan…');
        T('auth.gantiSandi', { lama: v.lama, baru: v.baru }).then(function (r) { Sesi.simpanToken(r.token); Sesi.boot.me.wajibGanti = false; Sesi.terapkanBoot(Sesi.boot); t(); UI.toast('Sandi berhasil diganti.'); })
          .catch(function (e) { UI.sibuk(b, false); if (e.fields) Form.galat(el, e.fields); else UI.galat(e); });
      } }]) });
    return m;
  }

  /* ============================ SHELL ============================ */
  function tampilShell() {
    var b = Sesi.boot, me = b.me;
    D.body.className = 'admin';
    $('#aplikasi').innerHTML = '<div class="shell"><aside class="sidebar" id="sidebar" aria-label="Menu admin"><div class="sidebar-kepala"><span class="logo">' + (b.sekolah.logo ? '<img src="' + esc(b.sekolah.logo) + '" alt="" referrerpolicy="no-referrer">' : ik('topi')) + '</span><span><b>Panel Admin</b><small>' + esc(b.sekolah.nama) + '</small></span></div>' +
      '<nav class="menu-admin" id="menu-admin"></nav><div class="sidebar-kaki"><div class="profil-mini"><span class="av">' + esc(String(me.nama || me.username).split(/\s+/).slice(0, 2).map(function (s) { return s[0]; }).join('').toUpperCase()) + '</span><span style="min-width:0"><b>' + esc(me.nama || me.username) + '</b><small>' + (me.role === 'superadmin' ? 'Superadmin' : 'Admin SPMB') + (me.darurat ? ' · darurat' : '') + '</small></span></div>' +
      '<button class="btn btn-hantu btn-blok" style="color:#FFB4B4;margin-top:8px" id="keluar">' + ik('keluar') + 'Keluar</button></div></aside><div class="tirai" id="tirai"></div>' +
      '<div class="utama-admin"><header class="topbar-admin"><button class="btn-ikon tombol-sidebar" id="buka-sidebar" aria-label="Buka menu">' + ik('menu') + '</button><div style="min-width:0"><h1 id="judul-hal">Dashboard</h1><div class="remah" id="remah">Admin / Dashboard</div></div>' +
      '<div class="aksi"><button class="btn-ikon" data-pasang-app hidden title="Pasang aplikasi di HP" aria-label="Pasang aplikasi">' + ik('ponsel') + '</button><button class="btn-ikon" data-tema-ikon id="tema" aria-label="Ganti mode"></button>' +
      '<a class="btn btn-garis btn-kecil sembunyi-hp" href="./index.html" target="_blank" rel="noopener">Lihat Website ' + ik('luar') + '</a></div></header><main id="isi" tabindex="-1"></main></div></div>';
    gambarMenu(); I.Tema.ikon();
    $('#tema').onclick = function () { I.Tema.ganti(); };
    $('#buka-sidebar').onclick = function () { $('#sidebar').classList.add('buka'); $('#tirai').classList.add('buka'); };
    $('#tirai').onclick = tutupSidebar;
    $('#keluar').onclick = function () { UI.konfirmasi({ judul: 'Keluar dari panel?', pesan: 'Sesi di perangkat ini akan diakhiri.', ya: 'Keluar' }).then(function (y) { if (y) { Sesi.hapus(); tampilLogin(); } }); };
    pasangPrefetch(); mulaiPolling();
    D.dispatchEvent(new Event('admin:siap'));
  }
  function tutupSidebar() { var s = $('#sidebar'); if (s) { s.classList.remove('buka'); $('#tirai').classList.remove('buka'); } }
  function gambarMenu() {
    var b = Sesi.boot, el = $('#menu-admin'); if (!el) return;
    el.innerHTML = b.menu.map(function (m) { var bd = m.id === 'pendaftar' && b.badge.pendaftar ? '<span class="badge">' + b.badge.pendaftar + '</span>' : ''; return '<a href="#/' + m.id + '" data-id="' + m.id + '">' + ik(m.ikon) + '<span>' + esc(m.label) + '</span>' + bd + '</a>'; }).join('');
    var r = Router.parse(); $$('.menu-admin a').forEach(function (a) { a.classList.toggle('aktif', a.dataset.id === (Router.saatIni || r.id)); });
  }
  function pasangPrefetch() {
    var menu = Sesi.boot.menu.slice(0, 5), daftar = [];
    menu.forEach(function (m) { var d = Halaman[m.id]; if (d && d.muat) daftar = daftar.concat(d.muat({})); });
    Data.prefetch(daftar);
    var niat = {};
    ['mouseover', 'touchstart', 'focusin'].forEach(function (ev) {
      D.addEventListener(ev, function (e) {
        var a = e.target.closest && e.target.closest('a[href^="#/"]'); if (!a) return;
        var id = a.getAttribute('href').slice(2).split(/[?\/]/)[0], d = Halaman[id];
        if (!d || !d.muat || Date.now() - (niat[id] || 0) < 30000) return;
        niat[id] = Date.now(); Data.prefetch(d.muat({}), true);
      }, { passive: true });
    });
  }
  var aktifTerakhir = Date.now();
  function mulaiPolling() {
    ['click', 'keydown', 'touchstart'].forEach(function (ev) { D.addEventListener(ev, function () { aktifTerakhir = Date.now(); }, { passive: true }); });
    var jalan = function () {
      var jeda = Date.now() - aktifTerakhir > 120000 ? 180000 : 60000;
      setTimeout(function () {
        if (Sesi.boot && D.visibilityState === 'visible') API.panggil('auth.boot', {}, { diam: true }).then(function (b) { if (I.hashData(b.badge) !== I.hashData(Sesi.boot.badge) || b.retensi !== Sesi.boot.retensi) { Sesi.terapkanBoot(b); gambarMenu(); } }).catch(function () { });
        if (Sesi.boot) jalan();
      }, jeda);
    };
    jalan();
  }
  var _studio = null;
  function muatModulStudio() {
    if (_studio) return _studio;
    var muat = function (src) { return new Promise(function (ok, gagal) { var s = D.createElement('script'); s.src = src; s.onload = ok; s.onerror = function () { gagal(new Error('Gagal memuat ' + src)); }; D.head.appendChild(s); }); };
    return (_studio = (W.qrcode ? Promise.resolve() : muat('./js/qr.js?v=1.0.0')).then(function () { return muat('./js/docgen.js?v=1.0.0'); }).then(function () { return muat('./js/studio.js?v=1.0.0'); }));
  }

  /* ============================ GRAFIK SVG ============================ */
  var WARNA_STATUS = { 'Menunggu': '#D99A00', 'Perlu Revisi': '#E8590C', 'Terverifikasi': '#2B6CB0', 'Diterima': '#1F9D55', 'Cadangan': '#B7791F', 'Tidak Diterima': '#C92A2A' };
  var WARNA_JALUR = ['#1E3A6E', '#F2B233', '#7C93C9', '#1F9D55', '#E8590C', '#9F7AEA'];
  function grafikGaris(seri) {
    var w = 560, h = 190, pl = 28, pb = 26, pt = 12, max = Math.max(1, Math.max.apply(null, seri.map(function (s) { return s.n; })));
    var x = function (i) { return pl + i * (w - pl - 8) / Math.max(1, seri.length - 1); }, y = function (n) { return pt + (h - pt - pb) * (1 - n / max); };
    var garis = seri.map(function (s, i) { return (i ? 'L' : 'M') + x(i).toFixed(1) + ' ' + y(s.n).toFixed(1); }).join(' ');
    var area = garis + ' L' + x(seri.length - 1) + ' ' + (h - pb) + ' L' + pl + ' ' + (h - pb) + ' Z';
    var hr = ['Min', 'Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab'];
    return '<svg viewBox="0 0 ' + w + ' ' + h + '" width="100%" role="img" aria-label="Grafik pendaftar per hari"><defs><linearGradient id="gArea" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#F2B233" stop-opacity=".35"/><stop offset="1" stop-color="#F2B233" stop-opacity="0"/></linearGradient></defs>' +
      [0, .5, 1].map(function (f) { var yy = y(max * f); return '<line x1="' + pl + '" x2="' + (w - 8) + '" y1="' + yy + '" y2="' + yy + '" stroke="currentColor" stroke-opacity=".12" stroke-dasharray="4 4"/><text x="2" y="' + (yy + 4) + '" font-size="10" fill="currentColor" opacity=".55">' + Math.round(max * f) + '</text>'; }).join('') +
      '<path d="' + area + '" fill="url(#gArea)"/><path d="' + garis + '" fill="none" stroke="#F2B233" stroke-width="2.5" stroke-linejoin="round"/>' +
      seri.map(function (s, i) { var d = new Date(s.tgl + 'T00:00:00'); return '<circle cx="' + x(i) + '" cy="' + y(s.n) + '" r="3.5" fill="#F2B233"><title>' + I.tgl(s.tgl) + ': ' + s.n + '</title></circle>' + (i % 2 === seri.length % 2 ? '' : '<text x="' + x(i) + '" y="' + (h - 6) + '" font-size="10.5" text-anchor="middle" fill="currentColor" opacity=".6">' + hr[d.getDay()] + '</text>'); }).join('') + '</svg>';
  }
  function donat(data, total) {
    var r = 52, c = 2 * Math.PI * r, mulai = 0;
    var seg = data.filter(function (d) { return d.n; }).map(function (d) { var p = d.n / Math.max(1, total), s = '<circle r="' + r + '" cx="70" cy="70" fill="none" stroke="' + d.warna + '" stroke-width="18" stroke-dasharray="' + (p * c).toFixed(2) + ' ' + c.toFixed(2) + '" stroke-dashoffset="' + (-mulai * c).toFixed(2) + '" transform="rotate(-90 70 70)"><title>' + esc(d.label) + ': ' + d.n + '</title></circle>'; mulai += p; return s; }).join('');
    return '<svg viewBox="0 0 140 140" width="150" height="150" role="img" aria-label="Status pendaftar"><circle r="' + r + '" cx="70" cy="70" fill="none" stroke="currentColor" stroke-opacity=".08" stroke-width="18"/>' + seg +
      '<text x="70" y="70" text-anchor="middle" font-family="Playfair Display,serif" font-size="26" font-weight="700" fill="currentColor">' + total + '</text><text x="70" y="88" text-anchor="middle" font-size="10" fill="currentColor" opacity=".6">Total</text></svg>';
  }

  /* ============================ DASHBOARD ============================ */
  Router.daftar('dashboard', {
    judul: 'Dashboard', kerangka: 'kpi',
    muat: function () { return [['dash.data', {}]]; },
    render: function (ctx) {
      return muatData(this, ctx).then(function (h) {
        var d = h[0], b = Sesi.boot, sp = b.spmb, ps = d.perStatus, bh = d.baruHari;
        var kpi = [['Total Pendaftar', d.kpi.total, 'users', bh.total, ''], ['Menunggu', ps['Menunggu'], 'jam', 0, 'Menunggu'], ['Perlu Revisi', ps['Perlu Revisi'], 'awas', bh['Perlu Revisi'], 'Perlu Revisi'], ['Terverifikasi', ps['Terverifikasi'], 'centangBulat', bh['Terverifikasi'], 'Terverifikasi'], ['Diterima', ps['Diterima'], 'piala', bh['Diterima'], 'Diterima'], ['Cadangan', ps['Cadangan'], 'lapisan', bh['Cadangan'], 'Cadangan']];
        var totalJ = d.perJalur.reduce(function (a, x) { return a + x.n; }, 0) || 1;
        var stDonat = Object.keys(WARNA_STATUS).map(function (s) { return { label: s, n: ps[s] || 0, warna: WARNA_STATUS[s] }; });
        ctx.el.innerHTML = '<div class="tumpuk"><div class="grid-kpi">' + kpi.map(function (k) { return '<div class="kartu kpi" data-status="' + esc(k[4]) + '" tabindex="0" role="button"><div class="atas"><span class="ikon">' + ik(k[2]) + '</span>' + (k[3] ? '<span class="delta">+' + k[3] + ' hari ini</span>' : '') + '</div><b>' + I.angka(k[1]) + '</b><small>' + k[0] + '</small></div>'; }).join('') + '</div>' +
          '<div class="kartu kartu-pad kartu-periode"><div><div class="baris"><span class="lencana ' + (sp.buka ? 'lencana-hijau' : 'lencana-merah') + '">' + (sp.buka ? '● SPMB Dibuka' : '● SPMB Ditutup') + '</span><span class="teks-2 kecil">Tahun Ajaran ' + esc(sp.tahunAjaran) + '</span>' + (sp.terbit ? '<span class="lencana lencana-biru">Hasil diterbitkan</span>' : '') + '</div>' +
          '<h3 class="judul-serif" style="font-size:22px;margin-top:8px">Periode Pendaftaran: ' + I.tglPendek(sp.tglBuka) + ' – ' + I.tglPendek(sp.tglTutup) + '</h3><p class="teks-2 kecil" style="margin:4px 0 0">Jalur: ' + esc(sp.jalur.join(', ')) + (d.antrean ? ' · ' + d.antrean + ' notifikasi dalam antrean' : '') + '</p></div>' +
          '<div class="sisa-waktu" id="sisa-waktu"><small class="teks-2">Sisa waktu pendaftaran</small><br><b>—</b></div>' +
          (Sesi.sa() ? '<label class="saklar" style="align-items:center"><input type="checkbox" id="saklar-spmb"' + (sp.status === 'BUKA' ? ' checked' : '') + '><span class="saklar-jalur"></span><b>Buka/Tutup Pendaftaran</b></label>' : '<span></span>') + '</div>' +
          '<div class="grid-3"><div class="kartu kartu-pad"><div class="kartu-judul"><div><h3>Pendaftar per Jalur</h3><small>Distribusi ' + d.kpi.total + ' calon murid</small></div>' + ik('grafik') + '</div>' +
          d.perJalur.map(function (j, i) { return '<div class="batang"><div class="lbl"><span>' + esc(j.jalur) + '</span><span class="teks-emas">' + j.n + ' (' + Math.round(j.n / totalJ * 100) + '%)</span></div><div class="trek"><div class="isi-b" style="width:' + (j.n / totalJ * 100) + '%;background:' + WARNA_JALUR[i % 6] + '"></div></div></div>'; }).join('') + '</div>' +
          '<div class="kartu kartu-pad"><div class="kartu-judul"><div><h3>Pendaftar per Hari</h3><small>14 hari terakhir</small></div></div>' + grafikGaris(d.perHari) + '</div>' +
          '<div class="kartu kartu-pad"><div class="kartu-judul"><div><h3>Status Pendaftar</h3><small>Proporsi verifikasi saat ini</small></div></div><div class="donat-wadah">' + donat(stDonat, d.kpi.total) + '<div class="legenda" style="min-width:150px">' + stDonat.map(function (s) { return '<span><i style="background:' + s.warna + '"></i>' + s.label + '<b>' + s.n + '</b></span>'; }).join('') + '</div></div></div></div>' +
          '<div class="kartu" style="overflow:hidden"><div class="kartu-judul kartu-pad" style="margin:0;padding-bottom:12px"><div><h3>Pendaftar Terbaru</h3><small>Pengajuan berkas masuk terakhir</small></div><a href="#/pendaftar" class="teks-emas tebal" style="display:inline-flex;gap:6px;align-items:center">Lihat Semua ' + ik('panah') + '</a></div>' +
          (d.terbaru.length ? '<div style="overflow-x:auto"><table class="tabel-admin"><thead><tr><th>No. Registrasi</th><th>Nama Calon Murid</th><th>Jalur</th><th>Tanggal</th><th>Status</th></tr></thead><tbody>' + d.terbaru.map(function (r) { return '<tr data-id="' + esc(r.id) + '"><td class="mono">' + esc(r.no) + '</td><td><b>' + esc(r.nama) + '</b></td><td>' + esc(r.jalur) + '</td><td class="teks-2">' + I.tgl(r.tgl, true) + '</td><td>' + UI.lencana(r.status) + '</td></tr>'; }).join('') + '</tbody></table></div>' : '<div class="kosong">' + ik('users') + 'Belum ada pendaftar.</div>') + '</div>' +
          (d.retensi && d.retensi.jumlah ? '<div class="peringatan-bar"><span class="ikon-bulat">' + ik('awas') + '</span><div style="flex:1;min-width:220px"><b>' + d.retensi.jumlah + ' pendaftar dengan berkas melewati masa simpan</b><br><small class="teks-2">Berkas pendaftar Tidak Diterima & Cadangan dapat dihapus (masuk Sampah Drive, dapat dipulihkan 30 hari).</small></div><a class="btn btn-garis btn-kecil" href="#/pengaturan?bagian=retensi">' + ik('hapus') + 'Tinjau & Hapus</a></div>' : '') + '</div>';
        ctx.el.addEventListener('click', function (e) {
          var k = e.target.closest('.kpi'); if (k) return Router.ke('pendaftar', k.dataset.status ? { status: k.dataset.status } : {});
          var tr = e.target.closest('tr[data-id]'); if (tr) Router.ke('pendaftar', { buka: tr.dataset.id });
        });
        var sk = $('#saklar-spmb', ctx.el);
        if (sk) sk.onchange = function () {
          var buka = sk.checked;
          UI.konfirmasi({ judul: buka ? 'Buka pendaftaran SPMB?' : 'Tutup pendaftaran SPMB?', pesan: buka ? 'Formulir publik akan menerima kiriman dalam rentang tanggal ' + I.tgl(sp.tglBuka) + ' – ' + I.tgl(sp.tglTutup) + '.' : 'Formulir publik akan ditolak server sampai dibuka kembali.', ya: buka ? 'Buka' : 'Tutup', bahaya: !buka })
            .then(function (y) { if (!y) { sk.checked = !buka; return; } return T('pengaturan.simpan', { kv: { spmb_status: buka ? 'BUKA' : 'TUTUP' } }, { sesudah: [['auth.boot', {}], ['dash.data', {}]] }).then(function () { return API.panggil('auth.boot', {}, { diam: true }); }).then(function (bb) { Sesi.terapkanBoot(bb); Router.segarkanDiam(); UI.toast(buka ? 'SPMB dibuka.' : 'SPMB ditutup.'); }); })
            .catch(function (e) { sk.checked = !buka; UI.galat(e); });
        };
        var target = sp.buka ? sp.tglTutup + 'T23:59:59+07:00' : null, sw = $('#sisa-waktu b', ctx.el);
        if (target) { var tk = function () { if (!D.body.contains(sw)) return clearInterval(iv); var s = Math.max(0, new Date(target) - Date.now()); sw.textContent = Math.floor(s / 864e5) + ' Hari : ' + ('0' + Math.floor(s % 864e5 / 36e5)).slice(-2) + ' Jam : ' + ('0' + Math.floor(s % 36e5 / 6e4)).slice(-2) + ' Menit'; }; var iv = setInterval(tk, 30000); ctx.nanti(tk); }
        else sw.textContent = sp.status === 'BUKA' ? 'Di luar rentang tanggal' : 'Pendaftaran ditutup';
      });
    }
  });

  /* ============================ PENDAFTAR SPMB ============================ */
  var KOLOM_EKSPOR = [['no_registrasi', 'No. Registrasi'], ['tgl_daftar', 'Tanggal Daftar'], ['nama_calon', 'Nama Calon'], ['nik', 'NIK'], ['jk', 'JK'], ['tempat_lahir', 'Tempat Lahir'], ['tgl_lahir', 'Tanggal Lahir'], ['usia_teks', 'Usia'], ['asal_tk', 'Asal TK'], ['alamat', 'Alamat'], ['rt_rw', 'RT/RW'], ['kelurahan', 'Kelurahan'], ['nama_ortu', 'Nama Orang Tua'], ['no_wa', 'No. WhatsApp'], ['email_ortu', 'Email'], ['jalur', 'Jalur'], ['status', 'Status'], ['catatan_admin', 'Catatan'], ['verifikator', 'Verifikator'], ['tgl_verifikasi', 'Tgl Verifikasi']];
  function saringPendaftar(rows, st) {
    var q = String(st.q || '').toLowerCase();
    return rows.filter(function (r) {
      if (st.status && st.status !== 'Semua' && r.status !== st.status) return false;
      if (st.jalur && r.jalur !== st.jalur) return false;
      if (st.dari && String(r.tgl_daftar).slice(0, 10) < st.dari) return false;
      if (st.sampai && String(r.tgl_daftar).slice(0, 10) > st.sampai) return false;
      if (q && (r.nama_calon + ' ' + r.no_registrasi + ' ' + r.nik + ' ' + r.nama_ortu).toLowerCase().indexOf(q) < 0) return false;
      return true;
    });
  }
  function eksporPendaftar(rows, format, label) {
    var nama = 'Rekap_SPMB_' + (Sesi.boot.spmb.tahunAjaran || '').replace('/', '-') + '_' + I.hariIni();
    var data = rows.map(function (r) { var o = {}; KOLOM_EKSPOR.forEach(function (k) { o[k[1]] = r[k[0]] == null ? '' : String(r[k[0]]); }); return o; });
    var catat = function () { T('pendaftar.catatEkspor', { format: format, jumlah: rows.length, filter: label }, { diam: true, tanpaEpoch: true }).catch(function () { }); };
    if (format === 'csv') {
      var aman = function (v) { v = String(v == null ? '' : v); if (/^[=+\-@]/.test(v)) v = "'" + v; return '"' + v.replace(/"/g, '""') + '"'; };
      var csv = '\ufeff' + [KOLOM_EKSPOR.map(function (k) { return aman(k[1]); }).join(',')].concat(rows.map(function (r) { return KOLOM_EKSPOR.map(function (k) { return aman(r[k[0]]); }).join(','); })).join('\r\n');
      I.Berkas.unduhBlob(new Blob([csv], { type: 'text/csv;charset=utf-8' }), nama + '.csv'); catat(); return Promise.resolve();
    }
    return I.muatLib('xlsx').then(function (X) {
      var ws = X.utils.json_to_sheet(data, { header: KOLOM_EKSPOR.map(function (k) { return k[1]; }) });
      Object.keys(ws).forEach(function (a) { if (a[0] !== '!' && ws[a].t === 'n') { ws[a].t = 's'; ws[a].v = String(ws[a].v); } });
      ws['!cols'] = KOLOM_EKSPOR.map(function (k) { return { wch: Math.max(10, k[1].length + 4) }; });
      var wb = X.utils.book_new(); X.utils.book_append_sheet(wb, ws, 'Pendaftar'); X.writeFile(wb, nama + '.xlsx'); catat();
    });
  }
  Router.daftar('pendaftar', {
    judul: 'Pendaftar SPMB', kerangka: 'tabel',
    muat: function () { return [['pendaftar.list', {}]]; },
    render: function (ctx) {
      var st = ctx.st; if (ctx.q.status) st.status = ctx.q.status; st.status = st.status || 'Semua'; st.pilih = st.pilih || {}; st.batas = st.batas || 60;
      return muatData(this, ctx).then(function (h) {
        var semua = h[0], jalur = Sesi.boot.spmb.jalur, hit = { Semua: semua.length };
        semua.forEach(function (r) { hit[r.status] = (hit[r.status] || 0) + 1; });
        var rows = saringPendaftar(semua, st), pilih = st.pilih;
        Object.keys(pilih).forEach(function (id) { if (!semua.some(function (r) { return r.id === id; })) delete pilih[id]; });
        var nPilih = Object.keys(pilih).length;
        ctx.el.innerHTML = '<div class="kartu" style="margin-bottom:14px"><div class="bilah-alat"><label class="kotak-cari field" style="max-width:none;margin:0;flex:2 1 240px"><span class="sr">Cari</span>' + ik('cari') + '<input type="search" id="p-cari" placeholder="Cari nama, nomor registrasi, NIK…" value="' + esc(st.q || '') + '"></label>' +
          '<select id="p-jalur" aria-label="Filter jalur"><option value="">Jalur: Semua</option>' + jalur.map(function (j) { return '<option' + (st.jalur === j ? ' selected' : '') + '>' + esc(j) + '</option>'; }).join('') + '</select>' +
          '<input class="input" type="date" id="p-dari" value="' + esc(st.dari || '') + '" aria-label="Dari tanggal" title="Dari tanggal"><input class="input" type="date" id="p-sampai" value="' + esc(st.sampai || '') + '" aria-label="Sampai tanggal" title="Sampai tanggal">' +
          '<button class="btn btn-primer btn-kecil" data-x="xlsx">' + ik('unduh') + 'Ekspor Excel</button><button class="btn btn-garis btn-kecil" data-x="csv">CSV</button><button class="btn-mini" data-x="segar" title="Segarkan dari server" aria-label="Segarkan">' + ik('segar') + '</button></div></div>' +
          '<div class="saringan" role="tablist">' + ['Semua'].concat(Object.keys(WARNA_STATUS)).map(function (s) { return '<button class="chip' + (st.status === s ? ' aktif' : '') + '" data-st="' + esc(s) + '">' + esc(s) + ' <span class="hitung">' + (hit[s] || 0) + '</span></button>'; }).join('') + '</div>' +
          '<div class="kartu" style="overflow:hidden"><div class="tabel-gulir"><table class="tabel-admin"><thead><tr><th style="width:36px"><input type="checkbox" id="p-semua" aria-label="Pilih semua"' + (rows.length && rows.every(function (r) { return pilih[r.id]; }) ? ' checked' : '') + '></th><th>No. Registrasi</th><th>Nama Calon</th><th>JK</th><th>Jalur</th><th>Tanggal Daftar</th><th>Status</th></tr></thead><tbody>' +
          (rows.length ? rows.slice(0, st.batas).map(function (r) { return '<tr data-id="' + esc(r.id) + '"' + (pilih[r.id] ? ' class="dipilih"' : '') + '><td><input type="checkbox" data-pilih="' + esc(r.id) + '"' + (pilih[r.id] ? ' checked' : '') + ' aria-label="Pilih ' + esc(r.nama_calon) + '"></td><td class="mono">' + esc(r.no_registrasi) + '</td><td><b>' + esc(r.nama_calon) + '</b><br><small class="teks-2">' + esc(r.nama_ortu) + '</small></td><td>' + esc(r.jk) + '</td><td>' + esc(r.jalur) + '</td><td class="teks-2">' + I.tgl(r.tgl_daftar, true) + '</td><td>' + UI.lencana(r.status) + (r.berkas_dihapus ? ' <span class="lencana lencana-abu">berkas dihapus</span>' : '') + '</td></tr>'; }).join('')
            : '<tr><td colspan="7"><div class="kosong">' + ik('cari') + (semua.length ? 'Tidak ada pendaftar yang cocok dengan filter.' : 'Belum ada pendaftar pada periode ini.') + '</div></td></tr>') + '</tbody></table></div>' +
          (rows.length > st.batas ? '<div class="tengah" style="padding:12px"><button class="btn btn-garis btn-kecil" data-x="lagi">Tampilkan lebih banyak (' + (rows.length - st.batas) + ' lagi)</button></div>' : '') + '</div>' +
          '<p class="teks-2 kecil" style="margin-top:8px">' + rows.length + ' dari ' + semua.length + ' pendaftar ditampilkan.</p>' +
          (nPilih ? '<div class="bilah-massal"><b>' + nPilih + ' dipilih</b><button class="btn btn-emas btn-kecil" data-massal="Terverifikasi">' + ik('centang') + 'Tandai Terverifikasi</button><button class="btn btn-garis-terang btn-kecil" data-massal="Diterima">Diterima</button><button class="btn btn-garis-terang btn-kecil" data-massal="Cadangan">Cadangan</button><button class="btn btn-garis-terang btn-kecil" data-massal="Tidak Diterima">Tidak Diterima</button><button class="btn btn-hantu btn-kecil dorong" style="color:#fff" data-x="batal-pilih">Batal</button></div>' : '');
        var gambarUlang = function () { Router.segarkanDiam(); };
        var cari = $('#p-cari', ctx.el); cari.oninput = I.debounce(function () { st.q = cari.value; st.batas = 60; gambarUlang(); }, 180);
        $('#p-jalur', ctx.el).onchange = function () { st.jalur = this.value; gambarUlang(); };
        $('#p-dari', ctx.el).onchange = function () { st.dari = this.value; gambarUlang(); }; $('#p-sampai', ctx.el).onchange = function () { st.sampai = this.value; gambarUlang(); };
        $('#p-semua', ctx.el).onchange = function () { var on = this.checked; rows.forEach(function (r) { if (on) pilih[r.id] = 1; else delete pilih[r.id]; }); gambarUlang(); };
        ctx.el.addEventListener('click', function (e) {
          var c = e.target.closest('[data-st]'); if (c) { st.status = c.dataset.st; st.batas = 60; if (ctx.q.status) { history.replaceState(null, '', '#/pendaftar'); } return gambarUlang(); }
          var cb = e.target.closest('[data-pilih]'); if (cb) { if (cb.checked) pilih[cb.dataset.pilih] = 1; else delete pilih[cb.dataset.pilih]; e.stopPropagation(); return gambarUlang(); }
          var x = e.target.closest('[data-x]');
          if (x) {
            var a = x.dataset.x;
            if (a === 'lagi') { st.batas += 100; return gambarUlang(); }
            if (a === 'segar') return Q('pendaftar.list', {}, { paksa: true }).then(function () { Router.segarkanDiam(); UI.toast('Data disegarkan dari server.'); }).catch(UI.galat);
            if (a === 'batal-pilih') { st.pilih = {}; return gambarUlang(); }
            if (a === 'xlsx' || a === 'csv') { UI.sibuk(x, true); return eksporPendaftar(rows, a, [st.status, st.jalur, st.q, st.dari, st.sampai].filter(Boolean).join(' · ') || 'Semua').then(function () { UI.toast('Berkas ekspor diunduh (' + rows.length + ' baris).'); }).catch(UI.galat).finally(function () { UI.sibuk(x, false); }); }
          }
          var m = e.target.closest('[data-massal]');
          if (m) {
            var ids = Object.keys(pilih), sts = m.dataset.massal;
            return UI.konfirmasi({ judul: 'Ubah status ' + ids.length + ' pendaftar?', pesan: 'Status akan diubah menjadi <b>' + esc(sts) + '</b>. Pendaftar yang tidak memenuhi syarat transisi akan dilewati.', ya: 'Ubah status' }).then(function (y) {
              if (!y) return;
              return tulis('pendaftar.massal', { ids: ids, status: sts }).then(function (r) { st.pilih = {}; UI.toast(r.ok + ' pendaftar diperbarui' + (r.lewat.length ? ', ' + r.lewat.length + ' dilewati.' : '.'), r.lewat.length ? 'info' : 'ok'); if (r.lewat.length) console.info(r.lewat); });
            }).catch(UI.galat);
          }
          var tr = e.target.closest('tr[data-id]'); if (tr && !e.target.closest('input')) Laci.buka(tr.dataset.id);
        });
        if (ctx.q.buka) { var idb = ctx.q.buka; ctx.nanti(function () { history.replaceState(null, '', '#/pendaftar'); Laci.buka(idb); }); }
        if (Laci.id) ctx.nanti(function () { Laci.segarkan(); });
      });
    }
  });

  /* ---------------- Laci verifikasi ---------------- */
  var Laci = {
    id: null, tab: 'data', el: null, rot: {},
    cari: function () { var l = Data.ada('pendaftar.list', {}) || []; return l.filter(function (r) { return r.id === Laci.id; })[0]; },
    buka: function (id) {
      this.id = id; this.tab = this.tab || 'data'; this.rot = {};
      if (!this.el) {
        this.el = D.createElement('aside'); this.el.className = 'laci'; this.el.setAttribute('role', 'dialog'); this.el.setAttribute('aria-modal', 'true');
        D.body.appendChild(this.el);
        var tir = D.createElement('div'); tir.className = 'tirai'; tir.id = 'tirai-laci'; tir.style.zIndex = 65; D.body.appendChild(tir); tir.onclick = function () { Laci.tutup(); };
        D.addEventListener('keydown', function (e) { if (e.key === 'Escape' && Laci.id && !$('.modal-latar')) Laci.tutup(); });
      }
      this.segarkan(); requestAnimationFrame(function () { Laci.el.classList.add('buka'); $('#tirai-laci').classList.add('buka'); });
    },
    tutup: function () { if (!this.el) return; this.id = null; this.el.classList.remove('buka'); var t = $('#tirai-laci'); if (t) t.classList.remove('buka'); },
    segarkan: function () {
      var r = this.cari(); if (!r) { this.tutup(); return; }
      var akhir = ['Diterima', 'Cadangan', 'Tidak Diterima'], bolehAkhir = r.status === 'Terverifikasi' || akhir.indexOf(r.status) > -1;
      var riw = []; try { riw = JSON.parse(r.riwayat || '[]'); } catch (e) { }
      var tab = this.tab, isi = '';
      if (tab === 'data') {
        var baris = [['No. Registrasi', r.no_registrasi], ['Tanggal daftar', I.tgl(r.tgl_daftar, true)], ['Nama lengkap', r.nama_calon], ['NIK', r.nik], ['Jenis kelamin', r.jk === 'L' ? 'Laki-laki' : 'Perempuan'], ['Tempat, tgl lahir', r.tempat_lahir + ', ' + I.tgl(r.tgl_lahir)], ['Usia (acuan)', r.usia_teks || '-'], ['Asal TK/RA', r.asal_tk || '-'], ['Jalur', r.jalur],
          ['Nama orang tua/wali', r.nama_ortu], ['No. WhatsApp', r.no_wa], ['Email', r.email_ortu || '-'], ['Alamat', r.alamat + (r.rt_rw ? ', RT/RW ' + r.rt_rw : '') + ', ' + r.kelurahan], ['Verifikator', r.verifikator ? r.verifikator + ' · ' + I.tgl(r.tgl_verifikasi, true) : '-']];
        isi = '<dl class="dl-data">' + baris.map(function (x) { return '<div><dt>' + x[0] + '</dt><dd>' + esc(x[1]) + '</dd></div>'; }).join('') + '</dl>' +
          '<div class="field" style="margin-top:16px"><label for="laci-cat">Catatan untuk orang tua</label><textarea id="laci-cat" rows="3" maxlength="1000" placeholder="Tampil di Cek Status orang tua">' + esc(r.catatan_admin || '') + '</textarea></div><button class="btn btn-garis btn-kecil" id="simpan-cat" style="margin-top:8px">' + ik('centang') + 'Simpan catatan</button>' +
          (r.no_wa ? ' <a class="btn btn-hantu btn-kecil" target="_blank" rel="noopener" href="https://wa.me/' + esc(String(r.no_wa).replace(/^0/, '62')) + '">' + ik('wa') + 'Hubungi via WhatsApp</a>' : '');
      } else if (tab === 'berkas') {
        isi = [['kk', 'Kartu Keluarga (KK)', 'card'], ['akta', 'Akta Kelahiran', 'berkas'], ['pasfoto', 'Pasfoto 3×4', 'user']].map(function (x) {
          var ada = !!r['file_' + x[0] + '_id'];
          return '<div class="kartu-berkas" data-j="' + x[0] + '"><div class="kepala">' + ik(x[2]) + esc(x[1]) + (String(r.revisi_berkas || '').indexOf(x[0]) > -1 ? ' <span class="lencana lencana-oranye">diminta revisi</span>' : '') + '<span class="dorong">' + (ada ? '<button class="btn-mini" data-b="putar" title="Putar" aria-label="Putar">' + ik('putar') + '</button><button class="btn-mini" data-b="penuh" title="Layar penuh" aria-label="Layar penuh">' + ik('layarPenuh') + '</button>' : '') + '</span></div><div class="badan">' + (ada ? '<div class="kerangka" style="width:100%;height:200px"></div>' : '<span class="teks-2 kecil">' + (r.berkas_dihapus ? 'Berkas dihapus (masa simpan berakhir)' : 'Tidak ada berkas') + '</span>') + '</div></div>';
        }).join('');
      } else {
        isi = '<ul class="linimasa">' + riw.slice().reverse().map(function (x) { return '<li><span class="titik' + (x.s === 'Menunggu' ? ' tunggu' : '') + '">' + ik(x.s === 'Perlu Revisi' ? 'awas' : x.s === 'Menunggu' ? 'jam' : 'centang') + '</span><div><b>' + esc(x.s) + '</b> <small>oleh ' + esc(x.o || '-') + '</small><br><small>' + I.tgl(x.t, true) + '</small>' + (x.c ? '<div class="kotak-catatan" style="margin-top:6px;padding:8px 10px">' + esc(x.c) + '</div>' : '') + '</div></li>'; }).join('') + '</ul>';
      }
      this.el.setAttribute('aria-label', 'Verifikasi ' + r.nama_calon);
      this.el.innerHTML = '<div class="laci-kepala"><div class="baris antara" style="align-items:flex-start"><div style="min-width:0"><div class="baris"><h2>' + esc(r.nama_calon) + '</h2>' + UI.lencana(r.status) + '</div><div class="mono teks-2" style="margin-top:4px">' + esc(r.no_registrasi) + ' · ' + esc(r.jalur) + '</div></div><button class="btn-ikon" data-l="tutup" aria-label="Tutup">' + ik('x') + '</button></div>' +
        '<div class="laci-tab" role="tablist">' + [['data', 'Data Diri'], ['berkas', 'Berkas'], ['riwayat', 'Riwayat']].map(function (t) { return '<button role="tab" data-tab="' + t[0] + '" class="' + (tab === t[0] ? 'aktif' : '') + '" aria-selected="' + (tab === t[0]) + '">' + t[1] + '</button>'; }).join('') + '</div></div>' +
        '<div class="laci-isi">' + isi + '</div><div class="laci-kaki"><div class="segmen" role="group" aria-label="Status akhir">' + akhir.map(function (s) { return '<button data-status="' + s + '"' + (r.status === s ? ' class="aktif"' : '') + (bolehAkhir ? '' : ' disabled title="Tersedia setelah Terverifikasi"') + '>' + s + '</button>'; }).join('') + '</div>' +
        '<div style="display:grid;grid-template-columns:1fr 1fr;gap:10px"><button class="btn btn-garis" data-l="revisi">' + ik('awas') + 'Perlu Revisi</button><button class="btn btn-emas" data-status="Terverifikasi"' + (r.status === 'Terverifikasi' || akhir.indexOf(r.status) > -1 ? ' disabled' : '') + '>' + ik('centangBulat') + 'Tandai Terverifikasi</button></div></div>';
      var el = this.el;
      el.onclick = function (e) {
        var t = e.target.closest('[data-tab]'); if (t) { Laci.tab = t.dataset.tab; return Laci.segarkan(); }
        if (e.target.closest('[data-l="tutup"]')) return Laci.tutup();
        if (e.target.closest('[data-l="revisi"]')) return Laci.revisi(r);
        var s = e.target.closest('[data-status]'); if (s && !s.disabled) return Laci.ubah(r, s.dataset.status, s);
        var bb = e.target.closest('[data-b]'); if (bb) { var kb = bb.closest('.kartu-berkas'), j = kb.dataset.j, img = $('.badan img', kb); if (bb.dataset.b === 'putar' && img) { Laci.rot[j] = ((Laci.rot[j] || 0) + 90) % 360; img.style.transform = 'rotate(' + Laci.rot[j] + 'deg)'; } if (bb.dataset.b === 'penuh') { var m = $('.badan img, .badan iframe', kb); if (m && m.requestFullscreen) m.requestFullscreen(); } }
      };
      var sc = $('#simpan-cat', el); if (sc) sc.onclick = function () { var b = this; UI.sibuk(b, true, 'Menyimpan…'); tulis('pendaftar.catatan', { id: r.id, catatan: $('#laci-cat', el).value }).then(function () { UI.toast('Catatan disimpan.'); }).catch(UI.galat).finally(function () { UI.sibuk(b, false); }); };
      if (tab === 'berkas') $$('.kartu-berkas', el).forEach(function (kb) {
        var j = kb.dataset.j; if (!r['file_' + j + '_id']) return;
        Q('pendaftar.berkas', { id: r.id, jenis: j }, { ttl: 6e5 }).then(function (f) {
          if (Laci.id !== r.id || Laci.tab !== 'berkas') return;
          var badan = $('.badan', kb);
          if (/pdf/.test(f.mime)) { var u = URL.createObjectURL(I.Berkas.blobDariBase64(f.base64, f.mime)); badan.innerHTML = '<iframe src="' + u + '#toolbar=0" title="' + esc(f.nama) + '"></iframe>'; }
          else badan.innerHTML = '<img src="data:' + f.mime + ';base64,' + f.base64 + '" alt="' + esc(f.nama) + '">';
        }).catch(function (e) { $('.badan', kb).innerHTML = '<span class="teks-2 kecil">' + esc(e.message) + '</span>'; });
      });
    },
    ubah: function (r, status, btn) {
      UI.sibuk(btn, true);
      tulis('pendaftar.status', { id: r.id, status: status, catatan: r.catatan_admin }, { sesudah: [['pendaftar.list', {}], ['dash.data', {}]] }).then(function () { UI.toast(r.no_registrasi + ' → ' + status); Laci.segarkan(); badgeSegar(); })
        .catch(function (e) { UI.sibuk(btn, false); UI.galat(e); });
    },
    revisi: function (r) {
      UI.modal({ judul: 'Perlu Revisi', sub: r.no_registrasi + ' · ' + r.nama_calon, lebar: 520, isi: '<form id="f-rev"><p class="teks-2" style="margin-top:0">Pilih berkas yang perlu diunggah ulang orang tua dan tulis catatan yang jelas.</p><div style="display:grid;gap:8px;margin-bottom:14px">' +
        [['kk', 'Kartu Keluarga (KK)'], ['akta', 'Akta Kelahiran'], ['pasfoto', 'Pasfoto']].map(function (x) { return '<label class="cek"><input type="checkbox" name="rv_' + x[0] + '"' + (String(r.revisi_berkas).indexOf(x[0]) > -1 ? ' checked' : '') + '><span>' + x[1] + '</span></label>'; }).join('') + '<small class="pesan-galat" id="rv-galat" style="color:var(--merah)"></small></div>' +
        '<div class="field"><label for="rv-cat">Catatan untuk orang tua <span class="wajib">*</span></label><textarea id="rv-cat" name="catatan" rows="3" maxlength="500" placeholder="Contoh: Foto Kartu Keluarga kurang jelas, mohon unggah ulang.">' + esc(r.status === 'Perlu Revisi' ? r.catatan_admin : '') + '</textarea><small class="pesan-galat"></small></div></form>',
        tombol: [{ label: 'Batal', aksi: function (el, t) { t(); } }, { label: 'Kirim Permintaan Revisi', kelas: 'btn-emas', aksi: function (el, t, b) {
          var v = Form.baca(el), rev = ['kk', 'akta', 'pasfoto'].filter(function (j) { return v['rv_' + j]; });
          if (!rev.length) { $('#rv-galat', el).textContent = 'Pilih minimal satu berkas.'; return; }
          if (!String(v.catatan || '').trim()) return Form.galat(el, { catatan: 'Catatan wajib diisi untuk status Perlu Revisi.' });
          UI.sibuk(b, true, 'Mengirim…');
          tulis('pendaftar.status', { id: r.id, status: 'Perlu Revisi', catatan: v.catatan, revisi: rev }, { sesudah: [['pendaftar.list', {}], ['dash.data', {}]] }).then(function () { t(); UI.toast('Permintaan revisi dikirim.'); Laci.segarkan(); badgeSegar(); })
            .catch(function (e) { UI.sibuk(b, false); if (e.fields) Form.galat(el, e.fields); UI.galat(e); });
        } }] });
    }
  };
  function badgeSegar() { var l = Data.ada('pendaftar.list', {}); if (l && Sesi.boot) { Sesi.boot.badge.pendaftar = l.filter(function (r) { return r.status === 'Menunggu'; }).length; Sesi.terapkanBoot(Sesi.boot); gambarMenu(); } }

  /* ============================ LAPORAN & DOKUMEN RESMI ============================ */
  function kopHtml(k) {
    return '<div class="kop">' + (k.logoPemda ? '<img src="' + esc(k.logoPemda) + '" alt="" referrerpolicy="no-referrer">' : '<span></span>') + '<div><div class="b1">' + esc(k.b1) + '</div><div class="b2">' + esc(k.b2) + '</div><div class="b3">' + esc(k.b3) + '</div><div class="al">' + esc(k.alamat) + '</div></div>' +
      (k.logo ? '<img src="' + esc(k.logo) + '" alt="" referrerpolicy="no-referrer">' : '<span></span>') + '</div><div class="garis-ganda"></div><div class="garis-ganda"></div>';
  }
  function pratinjauDok(jenis, L, dok) {
    var sah = dok && dok.status === 'SAH', ttd = '<table class="tanpa-garis" style="margin-top:18px"><tr><td style="width:55%"></td><td style="text-align:center">' + esc(L.kepsek.kota || 'Tangerang') + ', ' + I.tgl(sah ? dok.tgl_sah : I.hariIni()) + '<br>Kepala ' + esc(L.kop.sekolah) + '<div style="height:64px;color:#C92A2A;font-size:11px;padding-top:22px">' + (sah ? '[TTD & ' + (L.stempelMode === 'MANUAL' ? 'ruang stempel basah' : 'stempel digital') + ']' : '[DRAF — belum ditandatangani]') + '</div><b style="text-decoration:underline">' + esc(L.kepsek.nama) + '</b><br>NIP. ' + esc(L.kepsek.nip) + '</td></tr></table>';
    var kepala = kopHtml(L.kop) + '<h2>' + (jenis === 'REKAP' ? 'REKAPITULASI HASIL SELEKSI SPMB' : 'PENGUMUMAN HASIL SELEKSI SPMB') + '</h2><p style="text-align:center;margin:0">Tahun Ajaran ' + esc(L.rekap.tahunAjaran) + '<br>Nomor: ' + esc(sah ? dok.nomor_dokumen : nomorContoh(L.formatNomor)) + '</p>';
    var body;
    if (jenis === 'REKAP') {
      var R = L.rekap;
      body = '<p style="text-align:justify">Berdasarkan hasil verifikasi berkas dan seleksi SPMB Tahun Ajaran ' + esc(R.tahunAjaran) + ', bersama ini ditetapkan rekapitulasi calon peserta didik sebagai berikut:</p><table><tr><th style="width:auto">Jalur</th>' + R.status.map(function (s) { return '<th style="width:auto;text-align:center">' + s + '</th>'; }).join('') + '<th style="width:auto;text-align:center">Jumlah</th></tr>' +
        R.jalur.map(function (j) { var m = R.matriks[j] || {}, t = 0; return '<tr><td>' + esc(j) + '</td>' + R.status.map(function (s) { t += m[s] || 0; return '<td style="text-align:center">' + (m[s] || 0) + '</td>'; }).join('') + '<td style="text-align:center"><b>' + t + '</b></td></tr>'; }).join('') + '<tr><th>Jumlah</th>' + R.status.map(function (s) { var t = 0; R.jalur.forEach(function (j) { t += (R.matriks[j] || {})[s] || 0; }); return '<th style="text-align:center">' + t + '</th>'; }).join('') + '<th style="text-align:center">' + R.total + '</th></tr></table>' + ttd +
        '<p style="margin-top:18px"><b>Lampiran: Daftar Pendaftar (' + R.daftar.length + ')</b></p><table><tr><th style="width:30px">No</th><th style="width:auto">No. Registrasi</th><th style="width:auto">Nama</th><th style="width:auto">JK</th><th style="width:auto">Jalur</th><th style="width:auto">Status</th></tr>' + R.daftar.slice(0, 40).map(function (x, i) { return '<tr><td>' + (i + 1) + '</td><td>' + esc(x.no) + '</td><td>' + esc(x.nama) + '</td><td>' + esc(x.jk) + '</td><td>' + esc(x.jalur) + '</td><td>' + esc(x.status) + '</td></tr>'; }).join('') + (R.daftar.length > 40 ? '<tr><td colspan="6" style="text-align:center">… ' + (R.daftar.length - 40) + ' baris lainnya di PDF</td></tr>' : '') + '</table>';
    } else {
      var P = L.pengumuman;
      body = '<p style="text-align:justify">Kepala ' + esc(L.kop.sekolah) + ' mengumumkan calon peserta didik yang dinyatakan <b>Diterima</b> dan <b>Cadangan</b>:</p>' + P.jalur.map(function (j) { var d = P.daftar.filter(function (x) { return x.jalur === j; }); return d.length ? '<p><b>Jalur ' + esc(j) + '</b></p><table><tr><th style="width:30px">No</th><th style="width:auto">No. Registrasi</th><th style="width:auto">Nama</th><th style="width:auto">Hasil</th></tr>' + d.map(function (x, i) { return '<tr><td>' + (i + 1) + '</td><td>' + esc(x.no) + '</td><td>' + esc(x.nama) + '</td><td>' + esc(x.hasil) + '</td></tr>'; }).join('') + '</table>' : ''; }).join('') +
        (P.daftar.length ? '' : '<p style="color:#C92A2A">Belum ada pendaftar berstatus Diterima/Cadangan.</p>') + '<p><b>Ketentuan Daftar Ulang</b></p><ol>' + P.ketentuan.map(function (k) { return '<li>' + esc(k) + '</li>'; }).join('') + '</ol>' + ttd;
    }
    return '<div class="a4' + (sah ? '' : ' watermark-draf') + '">' + kepala + body + '</div>';
  }
  function nomorContoh(f) {
    var d = new Date(), R = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI', 'XII'];
    return String(f || '421.2/{urut}/SDN-RG/{bulan_romawi}/{tahun}').replace('{urut}', '…').replace('{bulan_romawi}', R[d.getMonth()]).replace('{bulan}', ('0' + (d.getMonth() + 1)).slice(-2)).replace('{tahun}', d.getFullYear()) + ' (diberikan saat disahkan)';
  }
  function tahapDok(dok) { var s = !dok ? 0 : dok.status === 'DRAF' ? 2 : dok.status === 'SAH' ? 3 : 1; return '<div class="langkah-dok">' + ['Draf', 'Ditinjau', 'Sah'].map(function (t, i) { return (i ? '<span class="g' + (s > i ? ' on' : '') + '"></span>' : '') + '<span class="t' + (s > i ? ' on' : '') + '"><span>' + (s > i ? '✓' : i + 1) + '</span>' + t + '</span>'; }).join('') + '</div>'; }
  Router.daftar('laporan', {
    judul: 'Laporan & Dokumen Resmi',
    muat: function () { return [['laporan.rekap', {}], ['dokumen.list', {}]]; },
    render: function (ctx) {
      var st = ctx.st; st.pratinjau = st.pratinjau || 'REKAP';
      return muatData(this, ctx).then(function (h) {
        var L = h[0], docs = h[1], ta = L.rekap.tahunAjaran;
        var terakhir = function (j) { return docs.filter(function (d) { return d.jenis === j && d.periode_data === ta && d.status !== 'DITARIK'; })[0] || null; };
        var dR = terakhir('REKAP'), dP = terakhir('PENGUMUMAN'), dPilih = st.pratinjau === 'REKAP' ? dR : dP;
        var kartuDok = function (j, d, judul, ket) {
          return '<div class="kartu kartu-pad"><div class="baris antara"><span class="ikon-bulat" style="width:42px;height:42px">' + ik(j === 'REKAP' ? 'berkas' : 'toa') + '</span>' + (d ? UI.lencana(d.status) : '<span class="lencana lencana-abu">Belum disusun</span>') + '</div><h3 class="judul-serif" style="font-size:20px;margin-top:12px">' + judul + '</h3><p class="teks-2 kecil">' + ket + '</p>' + tahapDok(d) +
            '<div style="display:grid;grid-template-columns:1fr 1fr;gap:8px"><button class="btn btn-garis btn-kecil" data-susun="' + j + '"' + (d && d.status === 'SAH' ? ' title="Susun draf baru untuk revisi"' : '') + '>' + ik('pena') + 'Susun Draf</button><button class="btn btn-garis btn-kecil" data-pdf="' + (d ? d.id : '') + '"' + (d ? '' : ' disabled') + '>' + ik('unduh') + 'PDF</button></div>' +
            (Sesi.sa() ? '<button class="btn btn-emas btn-blok btn-kecil" style="margin-top:8px" data-ke-sah="' + j + '"' + (d && d.status === 'DRAF' ? '' : ' disabled') + '>' + ik('centangBulat') + 'Sahkan & Tandatangani</button>' : '<p class="teks-2 kecil" style="margin:8px 0 0">Pengesahan oleh Kepala Sekolah (Superadmin).</p>') + '</div>';
        };
        ctx.el.innerHTML = '<div class="tumpuk"><div class="grid-3"><div class="kartu kartu-pad"><div class="baris antara"><span class="ikon-bulat" style="width:42px;height:42px">' + ik('unduh') + '</span><span class="lencana lencana-kuning">Data terkini</span></div><h3 class="judul-serif" style="font-size:20px;margin-top:12px">Ekspor Data</h3><p class="teks-2 kecil">Unduh rekap seluruh kolom pendaftar periode ' + esc(ta) + ' (' + L.rekap.total + ' pendaftar).</p>' +
          '<div class="kotak-catatan kecil">Untuk ekspor dengan filter (status, jalur, tanggal), gunakan tombol Ekspor di menu Pendaftar SPMB.</div><div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-top:12px"><button class="btn btn-primer btn-kecil" data-ekspor="xlsx">' + ik('unduh') + 'Excel (.xlsx)</button><button class="btn btn-garis btn-kecil" data-ekspor="csv">CSV</button></div></div>' +
          kartuDok('REKAP', dR, 'Rekap SPMB Resmi', 'Berita acara rekapitulasi hasil penerimaan untuk arsip sekolah dan dinas.') + kartuDok('PENGUMUMAN', dP, 'Pengumuman Hasil Seleksi', 'Daftar Diterima & Cadangan per jalur dengan nama tersamar, tampil di website setelah disahkan.') + '</div>' +
          '<div class="grid-2"><div class="kartu kartu-pad"><div class="kartu-judul"><div><h3>Pratinjau Dokumen</h3><small>Format A4 — ' + (dPilih && dPilih.status === 'SAH' ? 'versi sah' : 'data terkini (draf)') + '</small></div><div class="segmen" style="grid-template-columns:1fr 1fr;min-width:220px"><button data-prat="REKAP" class="' + (st.pratinjau === 'REKAP' ? 'aktif' : '') + '">Rekap</button><button data-prat="PENGUMUMAN" class="' + (st.pratinjau === 'PENGUMUMAN' ? 'aktif' : '') + '">Pengumuman</button></div></div><div class="pratinjau-a4" id="prat-a4">' + pratinjauDok(st.pratinjau, L, dPilih) + '</div></div>' +
          '<div class="kartu kartu-pad" id="panel-sah"><div class="kartu-judul"><div><h3>Pengesahan Dokumen</h3><small>Validasi akhir sebelum penerbitan resmi</small></div>' + ik('pena') + '</div>' +
          (dPilih ? '<dl class="dl-rapi" style="margin-top:0"><dt>Jenis</dt><dd>' + (dPilih.jenis === 'REKAP' ? 'Rekap SPMB Resmi' : 'Pengumuman Hasil Seleksi') + '</dd><dt>Status</dt><dd>' + UI.lencana(dPilih.status) + '</dd><dt>Nomor</dt><dd>' + esc(dPilih.nomor_dokumen || 'diberikan saat disahkan') + '</dd><dt>Disusun</dt><dd>' + esc(dPilih.dibuat_oleh) + ' · ' + I.tglPendek(dPilih.tgl_dibuat) + '</dd>' + (dPilih.status === 'SAH' ? '<dt>Disahkan</dt><dd>' + esc(dPilih.disahkan_oleh) + ' · ' + I.tgl(dPilih.tgl_sah, true) + '</dd>' : '') + '</dl>' : '<p class="teks-2">Belum ada draf ' + (st.pratinjau === 'REKAP' ? 'rekap' : 'pengumuman') + '. Klik <b>Susun Draf</b>.</p>') +
          '<div class="kotak-catatan" style="margin-top:14px"><b>Tanda tangan:</b> ' + esc(L.kepsek.nama) + ' · NIP ' + esc(L.kepsek.nip) + '<br><b>Mode stempel:</b> ' + (L.stempelMode === 'MANUAL' ? 'Stempel basah (ruang kosong)' : 'Digital') + ' <a href="#/pengaturan?bagian=ttd" class="teks-emas tebal kecil">ubah</a></div>' +
          (Sesi.sa() && dPilih && dPilih.status === 'DRAF' ? '<label class="cek" style="margin-top:14px"><input type="checkbox" id="setuju-sah"><span>Saya menyetujui isi dokumen ini dan bertanggung jawab atas keabsahan data yang tercantum.</span></label><button class="btn btn-emas btn-blok" id="tombol-sah" style="margin-top:12px" disabled data-sah="' + esc(dPilih.id) + '">' + ik('centangBulat') + 'Sahkan Dokumen</button>' : '') + '</div></div>' +
          '<div class="kartu" style="overflow:hidden"><div class="kartu-judul kartu-pad" style="margin:0;padding-bottom:10px"><div><h3>Arsip Dokumen Resmi</h3><small>Seluruh dokumen yang disusun dan disahkan</small></div><span class="lencana lencana-abu">Total: ' + docs.length + '</span></div><div style="overflow-x:auto"><table class="tabel-admin"><thead><tr><th>Nomor Dokumen</th><th>Jenis</th><th>Periode</th><th>Status</th><th>Disahkan Oleh</th><th>Tanggal</th><th>Website</th><th></th></tr></thead><tbody>' +
          (docs.length ? docs.map(function (d) { return '<tr style="cursor:default"><td class="mono">' + esc(d.nomor_dokumen || '—') + '</td><td>' + (d.jenis === 'REKAP' ? 'Rekap SPMB' : 'Pengumuman Hasil') + '</td><td>' + esc(d.periode_data) + '</td><td>' + UI.lencana(d.status) + '</td><td>' + esc(d.disahkan_oleh || '—') + '</td><td class="teks-2">' + I.tglPendek(d.tgl_sah || d.tgl_dibuat) + '</td>' +
            '<td>' + (d.jenis === 'PENGUMUMAN' && d.status === 'SAH' ? '<label class="saklar" title="Terbitkan ke website"><input type="checkbox" data-tampil="' + d.id + '"' + (d.tampil_publik === 'YA' ? ' checked' : '') + (Sesi.sa() ? '' : ' disabled') + '><span class="saklar-jalur"></span></label>' : '—') + '</td>' +
            '<td><div class="sel-aksi"><button class="btn-mini" data-pdf="' + d.id + '" title="Unduh PDF" aria-label="Unduh PDF">' + ik('unduh') + '</button>' + (d.status === 'SAH' && d.kode_verifikasi ? '<a class="btn-mini" target="_blank" rel="noopener" href="./index.html?verifikasi=' + esc(d.kode_verifikasi) + '" title="Halaman verifikasi QR" aria-label="Verifikasi">' + ik('qr') + '</a>' : '') + (Sesi.sa() && d.status === 'SAH' ? '<button class="btn-mini bahaya" data-tarik="' + d.id + '" title="Tarik dokumen" aria-label="Tarik">' + ik('x') + '</button>' : '') + (d.status === 'DRAF' ? '<button class="btn-mini bahaya" data-hapus="' + d.id + '" title="Hapus draf" aria-label="Hapus draf">' + ik('hapus') + '</button>' : '') + '</div></td></tr>'; }).join('')
            : '<tr><td colspan="8"><div class="kosong">' + ik('berkas') + 'Belum ada dokumen.</div></td></tr>') + '</tbody></table></div></div></div>';
        var setuju = $('#setuju-sah', ctx.el); if (setuju) setuju.onchange = function () { $('#tombol-sah', ctx.el).disabled = !setuju.checked; };
        ctx.el.addEventListener('click', function (e) {
          var b;
          if ((b = e.target.closest('[data-prat]'))) { st.pratinjau = b.dataset.prat; return Router.segarkanDiam(); }
          if ((b = e.target.closest('[data-ekspor]'))) { UI.sibuk(b, true); return Q('pendaftar.list', {}).then(function (rows) { return eksporPendaftar(rows, b.dataset.ekspor, 'Semua (Laporan)'); }).then(function () { UI.toast('Ekspor diunduh.'); }).catch(UI.galat).finally(function () { UI.sibuk(b, false); }); }
          if ((b = e.target.closest('[data-susun]'))) { var j = b.dataset.susun; UI.sibuk(b, true, 'Menyusun…'); st.pratinjau = j; return tulis('dokumen.susun', { jenis: j }).then(function () { UI.toast('Draf ' + (j === 'REKAP' ? 'rekap' : 'pengumuman') + ' disusun dari data terkini.'); }).catch(function (er) { UI.sibuk(b, false); UI.galat(er); }); }
          if ((b = e.target.closest('[data-ke-sah]'))) { st.pratinjau = b.dataset.keSah; Router.segarkanDiam(); return setTimeout(function () { var p = $('#panel-sah'); if (p) p.scrollIntoView({ behavior: 'smooth', block: 'center' }); }, 200); }
          if ((b = e.target.closest('[data-pdf]')) && b.dataset.pdf) { UI.sibuk(b, true); return Q('dokumen.pdf', { id: b.dataset.pdf }, { ttl: 0 }).then(function (f) { I.Berkas.unduhBase64(f.base64, f.mime, f.nama); }).catch(UI.galat).finally(function () { UI.sibuk(b, false); }); }
          if ((b = e.target.closest('[data-sah]'))) {
            var dok = docs.filter(function (d) { return d.id === b.dataset.sah; })[0];
            return UI.konfirmasi({ judul: 'Sahkan dokumen?', pesan: 'Sistem akan memberi nomor dokumen, menambahkan TTD Kepala Sekolah' + (L.stempelMode === 'MANUAL' ? '' : ' dan stempel digital') + ', serta kode verifikasi QR.' + (dok.jenis === 'PENGUMUMAN' ? '<br><br><b>Pengumuman akan langsung tampil di website</b> dan notifikasi dikirim ke orang tua (bila aktif).' : ''), ya: 'Sahkan sekarang' }).then(function (y) {
              if (!y) return; UI.sibuk(b, true, 'Membuat PDF resmi…');
              return tulis('dokumen.sahkan', { id: dok.id, setuju: true }).then(function (r) { UI.toast('Dokumen disahkan: ' + r.nomor_dokumen); });
            }).catch(function (er) { UI.sibuk(b, false); UI.galat(er); });
          }
          if ((b = e.target.closest('[data-tarik]'))) {
            return UI.konfirmasi({ judul: 'Tarik dokumen?', bahaya: true, ya: 'Tarik dokumen', pesan: 'Dokumen akan berstatus DITARIK dan QR verifikasi menampilkan "telah ditarik". Pengumuman disembunyikan dari website.', isiTambahan: '<div class="field" style="margin-top:12px"><label for="alasan-tarik">Alasan penarikan <span class="wajib">*</span></label><textarea id="alasan-tarik" rows="2" maxlength="300"></textarea><small class="pesan-galat"></small></div>',
              ambil: function (el) { var a = $('#alasan-tarik', el).value.trim(); if (!a) { Form.galat(el, {}); $('#alasan-tarik', el).closest('.field').classList.add('salah'); $('#alasan-tarik', el).nextElementSibling.textContent = 'Alasan wajib diisi.'; return null; } return a; } })
              .then(function (alasan) { if (!alasan) return; return tulis('dokumen.tarik', { id: b.dataset.tarik, alasan: alasan }).then(function () { UI.toast('Dokumen ditarik.'); }); }).catch(UI.galat);
          }
          if ((b = e.target.closest('[data-hapus]'))) return UI.konfirmasi({ judul: 'Hapus draf?', pesan: 'Draf akan dihapus dari arsip.', ya: 'Hapus', bahaya: true }).then(function (y) { if (y) return tulis('dokumen.hapusDraf', { id: b.dataset.hapus }).then(function () { UI.toast('Draf dihapus.'); }); }).catch(UI.galat);
        });
        $$('[data-tampil]', ctx.el).forEach(function (c) { c.onchange = function () { var on = c.checked; tulis('dokumen.tampil', { id: c.dataset.tampil, tampil: on }).then(function () { UI.toast(on ? 'Pengumuman diterbitkan ke website.' : 'Pengumuman disembunyikan dari website.'); }).catch(function (e) { c.checked = !on; UI.galat(e); }); }; });
      });
    }
  });

  /* ============================ MULAI ============================ */
  function mulai() {
    I.pasangSprite(); I.Tema.pasang(); I.PWA.pasang();
    API.hangatkan('admin');
    W.addEventListener('hashchange', function () { Laci.tutup(); Router.tampilkan(); });
    if (!Sesi.muat()) return tampilLogin();
    var lama = Sesi.bootTersimpan();
    Data.pulihkanSesi();
    if (lama) {                                                              // F5: 0 menunggu
      Sesi.terapkanBoot(lama); tampilShell(); Router.tampilkan();
      API.panggil('auth.boot', {}, { diam: true }).then(function (b) { if (I.hashData(b) !== I.hashData(lama)) { Sesi.terapkanBoot(b); gambarMenu(); } }).catch(function (er) { if (er.code === 'AUTH_REQUIRED') Sesi.berakhir(er.message); });
    } else {
      API.panggil('auth.boot', {}, {}).then(function (b) { Sesi.terapkanBoot(b); tampilShell(); Router.tampilkan(); }).catch(function (er) { if (er.code === 'AUTH_REQUIRED') { Sesi.hapus(); tampilLogin(er.message); } else { $('#aplikasi').innerHTML = '<div class="layar-login"><div class="kartu-login"><p>' + esc(er.message) + '</p><button class="btn btn-primer" onclick="location.reload()">Muat ulang</button></div></div>'; } });
    }
  }
  W.Admin = { Router: Router, Halaman: Halaman, HST: function () { return HST; }, Sesi: Sesi, muatData: muatData, tulis: tulis, kopHtml: kopHtml, gantiSandi: gantiSandi, gambarMenu: gambarMenu };
  if (D.readyState === 'complete') mulai(); else D.addEventListener('DOMContentLoaded', mulai);   // tunggu admin-modul.js (defer) terdaftar
})(window, document);
