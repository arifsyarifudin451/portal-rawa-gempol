/* ==========================================================================
   core.js — inti klien Portal SD N Rawa Gempol (publik + admin)
   API REST (POST text/plain, tanpa preflight) · cache SWR + dedupe + batch ·
   prefetch · komponen UI · tema gelap · PWA · kompresi gambar
   ========================================================================== */
(function (W, D) {
  'use strict';
  var CFG = W.CONFIG || {};

  /* ------------------------------------------------------------ utilitas */
  var $ = function (s, el) { return (el || D).querySelector(s); };
  var $$ = function (s, el) { return Array.prototype.slice.call((el || D).querySelectorAll(s)); };
  function esc(s) { return String(s === null || s === undefined ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function debounce(fn, ms) { var t; return function () { var a = arguments, s = this; clearTimeout(t); t = setTimeout(function () { fn.apply(s, a); }, ms); }; }
  function jeda(ms) { return new Promise(function (ok) { setTimeout(ok, ms); }); }
  function hashData(d) { var s = JSON.stringify(d), h = 5381; for (var i = 0; i < s.length; i++) h = ((h << 5) + h + s.charCodeAt(i)) | 0; return h; }
  var BULAN = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];
  var HARI = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];
  function tgl(s, jam) {
    if (!s) return '-'; var m = String(s).match(/^(\d{4})-(\d{2})-(\d{2})(?:[ T](\d{2}):(\d{2}))?/); if (!m) return esc(s);
    return Number(m[3]) + ' ' + BULAN[Number(m[2]) - 1] + ' ' + m[1] + (jam && m[4] ? ', ' + m[4] + ':' + m[5] + ' WIB' : '');
  }
  function tglPendek(s) { var m = String(s || '').match(/^(\d{4})-(\d{2})-(\d{2})/); return m ? Number(m[3]) + ' ' + BULAN[Number(m[2]) - 1].slice(0, 3) + ' ' + m[1] : '-'; }
  function hariIni() { var d = new Date(Date.now() + 7 * 3600e3); return d.toISOString().slice(0, 10); }
  function angka(n) { return Number(n || 0).toLocaleString('id-ID'); }
  function samarNama(n) { var k = String(n || '').trim().split(/\s+/); return k[0] ? k[0] + (k[1] ? ' ' + k[1].charAt(0).toUpperCase() + '***' : '') : ''; }
  function urlParam(k) { try { return new URLSearchParams(location.search).get(k); } catch (e) { return null; } }

  /* ------------------------------------------------------------ ikon (sprite SVG garis) */
  var IKON = {
    menu: 'M4 6h16M4 12h16M4 18h16', x: 'M18 6 6 18M6 6l12 12', sun: 'M12 3v2M12 19v2M5 5l1.5 1.5M17.5 17.5 19 19M3 12h2M19 12h2M5 19l1.5-1.5M17.5 6.5 19 5M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8z',
    moon: 'M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z', panah: 'M5 12h14M13 6l6 6-6 6', kembali: 'M19 12H5M11 18l-6-6 6-6', cari: 'M11 4a7 7 0 1 0 0 14 7 7 0 0 0 0-14zM21 21l-4.3-4.3',
    user: 'M20 21a8 8 0 0 0-16 0M12 3a5 5 0 1 0 0 10 5 5 0 0 0 0-10z', users: 'M17 21a6 6 0 0 0-12 0M11 3a4 4 0 1 0 0 8 4 4 0 0 0 0-8zM22 21a6 6 0 0 0-4-5.6M16 3.1a4 4 0 0 1 0 7.8',
    kunci: 'M6 11h12v10H6zM8 11V7a4 4 0 1 1 8 0v4', mata: 'M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12zM12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6z', mataTutup: 'M3 3l18 18M10.6 5.1A10 10 0 0 1 12 5c6 0 10 7 10 7a17 17 0 0 1-3.2 3.9M6.6 6.6C3.9 8.4 2 12 2 12s4 7 10 7a10 10 0 0 0 4.4-1M9.9 9.9a3 3 0 0 0 4.2 4.2',
    telp: 'M22 16.9v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3.1 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 2.1 4.2 2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7c.1 1 .4 1.9.7 2.8a2 2 0 0 1-.5 2.1L8 9.9a16 16 0 0 0 6 6l1.3-1.3a2 2 0 0 1 2.1-.4c.9.3 1.8.6 2.8.7a2 2 0 0 1 1.7 2z',
    surel: 'M3 5h18v14H3zM3 6l9 7 9-7', lokasi: 'M12 22s7-6.2 7-12a7 7 0 1 0-14 0c0 5.8 7 12 7 12zM12 7a3 3 0 1 0 0 6 3 3 0 0 0 0-6z', kalender: 'M4 5h16v16H4zM4 10h16M9 3v4M15 3v4', jam: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM12 7v5l3 2',
    centang: 'M5 12l5 5L20 7', centangBulat: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM8 12l3 3 5-6', awas: 'M12 3 2 20h20L12 3zM12 10v4M12 17h.01', info: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM12 11v5M12 8h.01',
    kartu: 'M3 6h18v12H3zM3 10h18M7 15h4', arsip: 'M3 4h18v5H3zM5 9v11h14V9M10 13h4',
    unggah: 'M12 16V4M7 9l5-5 5 5M4 16v4h16v-4', unduh: 'M12 4v12M7 11l5 5 5-5M4 20h16', cetak: 'M7 8V3h10v5M7 17H4v-7h16v7h-3M7 14h10v7H7z', berkas: 'M14 3H6v18h12V7zM14 3v4h4M9 13h6M9 17h6',
    grid: 'M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z', globe: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM3 12h18M12 3c2.5 2.5 3.8 5.5 3.8 9s-1.3 6.5-3.8 9c-2.5-2.5-3.8-5.5-3.8-9S9.5 5.5 12 3z',
    bank: 'M3 10h18L12 4 3 10zM5 10v8M9 10v8M15 10v8M19 10v8M3 20h18', stamp: 'M8 15h8M5 19h14M12 3a3 3 0 0 0-3 3c0 2 1.5 3 1.5 5v2h3v-2c0-2 1.5-3 1.5-5a3 3 0 0 0-3-3z', gear: 'M12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6zM19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z',
    shield: 'M12 3l8 3v6c0 5-3.5 8.5-8 9-4.5-.5-8-4-8-9V6l8-3z', chat: 'M21 12a8 8 0 0 1-11.8 7L3 21l2-6A8 8 0 1 1 21 12z', card: 'M3 6h18v12H3zM3 10h18M7 15h4', mail: 'M4 4h16v16H4zM8 9h8M8 13h8M8 17h5',
    buku: 'M4 5a2 2 0 0 1 2-2h14v16H6a2 2 0 0 0-2 2V5zM4 19a2 2 0 0 0 2 2h14', guru: 'M2 9l10-5 10 5-10 5L2 9zM6 11v5c3 2.5 9 2.5 12 0v-5M22 9v6', bola: 'M8 21h8M12 17v4M7 4h10v5a5 5 0 0 1-10 0V4zM17 6h3a3 3 0 0 1-3 4M7 6H4a3 3 0 0 0 3 4',
    perisai: 'M12 3l8 3v6c0 5-3.5 8.5-8 9-4.5-.5-8-4-8-9V6l8-3zM9 12l2 2 4-4', layar: 'M3 4h18v12H3zM8 20h8M12 16v4', keluar: 'M15 4h4v16h-4M10 17l5-5-5-5M15 12H3', tambah: 'M12 5v14M5 12h14',
    ubah: 'M4 20h4L19 9l-4-4L4 16v4zM14 6l4 4', hapus: 'M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3', segar: 'M20 11a8 8 0 0 0-14.9-3M4 4v4h4M4 13a8 8 0 0 0 14.9 3M20 20v-4h-4', saring: 'M3 5h18l-7 8v6l-4-2v-4L3 5z',
    luar: 'M14 4h6v6M20 4l-9 9M18 14v6H4V6h6', gambar: 'M3 5h18v14H3zM8.5 10a1.5 1.5 0 1 0 0-3 1.5 1.5 0 0 0 0 3zM21 15l-5-5L5 19', bintang: 'M12 3l2.8 5.8 6.2.9-4.5 4.4 1 6.2L12 17.4 6.5 20.3l1-6.2L3 9.7l6.2-.9L12 3z', piala: 'M12 15a6 6 0 0 0 6-6V3H6v6a6 6 0 0 0 6 6zM8.2 14 7 22l5-3 5 3-1.2-8',
    wa: 'M3.5 20.5l1.3-4.2A8.6 8.6 0 1 1 8 19.3l-4.5 1.2zM9 8.5c0 3.5 3 6.5 6.5 6.5l1.2-1.3-2-1-1 .8a4.5 4.5 0 0 1-2.2-2.2l.8-1-1-2L9 8.5z', ig: 'M4 4h16v16H4zM12 8.5a3.5 3.5 0 1 0 0 7 3.5 3.5 0 0 0 0-7zM17 7h.01', fb: 'M15 3h-3a4 4 0 0 0-4 4v3H6v4h2v7h4v-7h3l1-4h-4V7a1 1 0 0 1 1-1h2V3z', yt: 'M22 8.5a3 3 0 0 0-2-2C18.2 6 12 6 12 6s-6.2 0-8 .5a3 3 0 0 0-2 2C1.5 10.3 1.5 12 1.5 12s0 1.7.5 3.5a3 3 0 0 0 2 2c1.8.5 8 .5 8 .5s6.2 0 8-.5a3 3 0 0 0 2-2c.5-1.8.5-3.5.5-3.5s0-1.7-.5-3.5zM10 15V9l5 3-5 3z',
    bawah: 'M6 9l6 6 6-6', kiri: 'M15 6l-6 6 6 6', kanan: 'M9 6l6 6-6 6', atas: 'M6 15l6-6 6 6', zoom: 'M11 4a7 7 0 1 0 0 14 7 7 0 0 0 0-14zM21 21l-4.3-4.3M11 8v6M8 11h6', putar: 'M20 11a8 8 0 1 0-2.3 5.7M20 4v7h-7', layarPenuh: 'M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5',
    kirim: 'M22 2 11 13M22 2l-7 20-4-9-9-4 20-7z', rumah: 'M3 11l9-8 9 8M5 9v12h14V9', daftar: 'M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01', grafik: 'M4 20V10M10 20V4M16 20v-7M22 20H2', toa: 'M3 11v2a1 1 0 0 0 1 1h2l5 4V6L6 10H4a1 1 0 0 0-1 1zM15 9a3 3 0 0 1 0 6M18 6a7 7 0 0 1 0 12',
    lapisan: 'M12 3 2 8l10 5 10-5-10-5zM2 13l10 5 10-5M2 17.5l10 5 10-5', qr: 'M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h3v3h-3zM18 18h3v3h-3zM14 20h2M20 14v2', pena: 'M12 20h9M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4 12.5-12.5z', ponsel: 'M7 2h10v20H7zM11 18h2', tautan: 'M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1',
    salin: 'M9 9h11v11H9zM5 15H4V4h11v1', geser: 'M8 6h.01M8 12h.01M8 18h.01M16 6h.01M16 12h.01M16 18h.01', topi: 'M2 9l10-5 10 5-10 5L2 9z'
  };
  function pasangSprite() {
    if ($('#sprite-ikon')) return;
    var s = '<svg id="sprite-ikon" xmlns="http://www.w3.org/2000/svg" style="display:none">' + Object.keys(IKON).map(function (k) {
      return '<symbol id="i-' + k + '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="' + IKON[k] + '"/></symbol>';
    }).join('') + '</svg>';
    D.body.insertAdjacentHTML('afterbegin', s);
  }
  function ik(n, kls) { return '<svg class="ik ' + (kls || '') + '" aria-hidden="true"><use href="#i-' + n + '"/></svg>'; }

  /* ------------------------------------------------------------ bilah progres */
  var Muat = {
    n: 0, el: null,
    mulai: function () { this.n++; if (!this.el) { this.el = D.createElement('div'); this.el.className = 'bilah-muat'; D.body.appendChild(this.el); } this.el.classList.add('aktif'); },
    selesai: function () { this.n = Math.max(0, this.n - 1); if (!this.n && this.el) this.el.classList.remove('aktif'); }
  };

  /* ------------------------------------------------------------ API (turbo2 §4.1) */
  var BACA = {};
  function aksiBaca(daftar) { daftar.split(/\s+/).forEach(function (a) { if (a) BACA[a] = 1; }); }
  aksiBaca('pub.beranda pub.hasil pub.hasilPdf spmb.mulai spmb.cek dok.verifikasi auth.boot dash.data pendaftar.list pendaftar.berkas konten.list pengaturan.get dokumen.list dokumen.pdf laporan.rekap ' +
    'akun.list audit.list retensi.info crm.list crm.interaksi blast.list antrian.list notif.pengaturan notif.device de.template.list de.dokumen.list de.dokumen.unduh de.kunci tpl.list studio.data file.get file.getBanyak migrasi.pindai');
  function ApiError(code, message, fields) { this.code = code || 'SERVER'; this.message = message || 'Terjadi kesalahan.'; this.fields = fields || null; }
  ApiError.prototype = Object.create(Error.prototype);

  /* ------------------------------------------------------------ Mode demo (skill appweb-demo-mandiri)
     Aktif bila ?demo=1, CONFIG.DEMO === true, atau CONFIG.DEMO === 'otomatis' dan URL API kosong.
     Backend asli dijalankan di peramban (demo/*.js) dan dimuat HANYA saat mode demo. Bila berkas demo
     tidak ada (paket produksi), aplikasi kembali ke server biasa. */
  function modeDemo() { return /[?&]demo=1(&|$)/.test(location.search) || CFG.DEMO === true || (CFG.DEMO === 'otomatis' && !CFG.GAS_API_URL); }
  function muatSkrip(src) { return new Promise(function (ok, gagal) { var s = D.createElement('script'); s.src = src; s.onload = ok; s.onerror = function () { gagal(new Error('Gagal memuat ' + src)); }; D.head.appendChild(s); }); }
  var _demo = null;
  function siapDemo() {
    if (_demo) return _demo;
    if (!modeDemo()) return (_demo = Promise.resolve(false));
    var v = '?v=' + (CFG.VERSI || '1.1.0');
    var muat = W.DemoServer ? Promise.resolve() : ['demo/gas-sim.js', 'demo/backend.js', 'demo/aset-benih.js', 'js/demo.js'].reduce(function (p, s) { return p.then(function () { return muatSkrip(s + v); }); }, Promise.resolve());
    return (_demo = muat.then(function () { return W.DemoServer.siap(); }).then(function () { API.demo = true; return true; },
      function (e) { if (W.console) console.warn('Mode demo tidak tersedia, memakai server biasa:', e.message); return false; }));
  }

  var API = {
    token: '', putus: false, lastMs: 0, versiServer: '', onAuth: null,
    panggil: function (action, payload, o) {
      o = o || {};
      var self = this, req = { action: action, token: this.token, payload: payload || {} };
      if (o.sesudah) req.payload._sesudah = o.sesudah;
      if (!o.diam) Muat.mulai();
      return this._kirim(req, o, 0).then(function (res) {
        if (!o.diam) Muat.selesai();
        if (res.tokenBaru) { self.token = res.tokenBaru; if (W.Sesi) Sesi.simpanToken(res.tokenBaru); }
        if (res.ms != null) self.lastMs = res.ms;
        if (res.v) self.versiServer = res.v;
        if (res.nq > 0) kurasNotif();
        if (!res.ok) {
          var er = res.error || {};
          if (er.code === 'AUTH_REQUIRED' && action !== 'auth.login' && self.onAuth) self.onAuth(er.message);
          throw new ApiError(er.code, er.message, er.fields);
        }
        if (!BACA[action] && action !== 'batch' && !o.tanpaEpoch) Data.setelahTulis(o.sesudah, res.sesudah);
        return o.lengkap ? res : res.data;
      }, function (err) {
        if (!o.diam) Muat.selesai();
        throw err instanceof ApiError ? err : new ApiError('JARINGAN', (err && err.message) || 'Koneksi gagal.');
      });
    },
    _kirim: function (req, o, coba) {
      var self = this;
      if (!this._demoDicek && modeDemo()) return siapDemo().then(function () { self._demoDicek = true; return self._kirim(req, o, coba); });
      if (this.demo && W.DemoServer) return W.DemoServer.kirim(req);
      if (!CFG.GAS_API_URL) return Promise.reject(new ApiError('SETUP', 'URL API belum diisi di js/config.js.'));
      var ctrl = W.AbortController ? new AbortController() : null;
      var batas = setTimeout(function () { if (ctrl) ctrl.abort(); }, o.batasMs || 45000);
      var bolehUlang = BACA[req.action] || req.action === 'batch';
      return fetch(CFG.GAS_API_URL, {
        method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' },
        body: JSON.stringify(req), redirect: 'follow', signal: ctrl ? ctrl.signal : undefined
      }).then(function (r) { clearTimeout(batas); if (!r.ok) throw new Error('HTTP ' + r.status); return r.text(); })
        .then(function (t) { try { return JSON.parse(t); } catch (e) { throw new Error('Respons bukan JSON. Periksa URL /exec dan akses "Anyone".'); } })
        .then(function (res) {
          self.putus = false;
          if (!res.ok && res.error && res.error.code === 'SERVER_BUSY' && coba < 2) return jeda(700 * (coba + 1)).then(function () { return self._kirim(req, o, coba + 1); });
          return res;
        }, function (err) {
          clearTimeout(batas);
          if (bolehUlang && coba < 2) return jeda(600 * (coba + 1)).then(function () { return self._kirim(req, o, coba + 1); });
          self.putus = true;
          throw new ApiError('JARINGAN', err && err.name === 'AbortError' ? 'Server tidak merespons (batas waktu). Coba lagi.' : 'Tidak dapat terhubung ke server. Periksa koneksi internet.');
        });
    },
    hangatkan: function (lingkup) {
      if (CFG.DEMO || this.demo || modeDemo() || !CFG.GAS_API_URL) return;
      try { var k = 'warm_' + lingkup, t = +sessionStorage.getItem(k) || 0; if (Date.now() - t < 240000) return; sessionStorage.setItem(k, Date.now()); fetch(CFG.GAS_API_URL + '?w=' + lingkup, { mode: 'no-cors' }).catch(function () { }); } catch (e) { }
    }
  };
  var kurasNotif = debounce(function () { API.panggil('notif.kuras', {}, { diam: true, tanpaEpoch: true }).then(function (r) { if (API.onKuras) API.onKuras(r); }).catch(function () { }); }, 600);

  /* ------------------------------------------------------------ Data: SWR + dedupe + epoch + batch + prefetch (turbo2 §4.2) */
  var Data = {
    c: {}, inflight: {}, epoch: 0, dipakai: {}, antre: null, SEGAR: 30000, uid: 'publik', onBerubah: null,
    kunci: function (a, p) { return a + '|' + JSON.stringify(p || {}); },
    ambil: function (a, p, o) {
      o = o || {}; var k = this.kunci(a, p), e = this.c[k], segar = o.ttl == null ? this.SEGAR : o.ttl;
      this.dipakai[k] = 1;
      if (e && !o.paksa && !e.tulis) { if (e.basi || Date.now() - e.t > segar) this._jaringan(a, p, k, true); return Promise.resolve(e.d); }
      return this._jaringan(a, p, k, false, o.paksa);
    },
    ada: function (a, p) { var e = this.c[this.kunci(a, p)]; return e && !e.tulis ? e.d : undefined; },
    _jaringan: function (a, p, k, latar, paksa) {
      var self = this, ep = this.epoch;
      if (this.inflight[k]) return this.inflight[k];
      var pp = paksa ? Object.assign({}, p || {}, { _fresh: true }) : p;
      var pr = this._antre(a, pp, latar).then(function (d) {
        delete self.inflight[k];
        if (ep !== self.epoch && latar) return d;
        var lama = self.c[k], h = hashData(d);
        self.c[k] = { d: d, t: Date.now(), h: h };
        self.simpanSesi();
        if (latar && lama && lama.h !== h && self.dipakai[k] && self.onBerubah) self.onBerubah(a);
        return d;
      }, function (er) { delete self.inflight[k]; if (latar) return null; throw er; });
      this.inflight[k] = pr; return pr;
    },
    _antre: function (a, p, diam) {
      var self = this;
      return new Promise(function (ok, gagal) {
        if (!self.antre) { self.antre = []; setTimeout(function () { self._kirimAntre(); }, 0); }
        self.antre.push({ a: a, p: p, ok: ok, gagal: gagal, diam: diam });
      });
    },
    _kirimAntre: function () {
      var q = this.antre; this.antre = null;
      while (q && q.length) {
        var paket = q.splice(0, 10);
        if (paket.length === 1) { var j = paket[0]; API.panggil(j.a, j.p, { diam: j.diam }).then(j.ok, j.gagal); continue; }
        (function (paket) {
          API.panggil('batch', { calls: paket.map(function (j) { return { action: j.a, payload: j.p }; }) }, { diam: paket.every(function (j) { return j.diam; }) })
            .then(function (hasil) {
              paket.forEach(function (j, i) {
                var r = hasil[i] || {};
                if (r.tokenBaru) { API.token = r.tokenBaru; if (W.Sesi) Sesi.simpanToken(r.tokenBaru); }
                if (r.ok) j.ok(r.data);
                else { if (r.error && r.error.code === 'AUTH_REQUIRED' && API.onAuth) API.onAuth(r.error.message); j.gagal(new ApiError((r.error || {}).code, (r.error || {}).message)); }
              });
            }, function (er) { paket.forEach(function (j) { j.gagal(er); }); });
        })(paket);
      }
    },
    setelahTulis: function (minta, hasil) {
      this.epoch++; var c = this.c, self = this;
      Object.keys(c).forEach(function (k) { c[k].basi = true; c[k].tulis = true; });
      (hasil || []).forEach(function (r, i) { var q = minta && minta[i]; if (r && r.ok && q) self.c[self.kunci(q[0], q[1])] = { d: r.data, t: Date.now(), h: hashData(r.data) }; });
    },
    hapusSemua: function () { this.c = {}; this.inflight = {}; this.epoch++; try { sessionStorage.removeItem('swr_' + this.uid); } catch (e) { } },
    prefetch: function (daftar, segera) {
      var self = this, f = function () { daftar.forEach(function (x) { var k = self.kunci(x[0], x[1]); if (!self.c[k] && !self.inflight[k]) self._jaringan(x[0], x[1] || {}, k, true); }); };
      if (segera) f(); else if (W.requestIdleCallback) requestIdleCallback(f, { timeout: 2500 }); else setTimeout(f, 900);
    },
    simpanSesi: debounce(function () {
      if (Data.uid === 'publik') return;
      try { var o = {}; Object.keys(Data.c).filter(function (k) { return !/^(pendaftar\.berkas|file\.|dokumen\.pdf|de\.dokumen\.unduh|pub\.hasilPdf)/.test(k); }).sort(function (a, b) { return Data.c[b].t - Data.c[a].t; }).slice(0, 30).forEach(function (k) { o[k] = Data.c[k]; }); sessionStorage.setItem('swr_' + Data.uid, JSON.stringify(o)); } catch (e) { }
    }, 1200),
    pulihkanSesi: function () { try { var o = JSON.parse(sessionStorage.getItem('swr_' + this.uid) || '{}'); Object.keys(o).forEach(function (k) { o[k].basi = true; Data.c[k] = o[k]; }); } catch (e) { } }
  };
  function Q(a, p, o) { return Data.ambil(a, p, o); }
  function T(a, p, o) { return API.panggil(a, p, o); }

  /* ------------------------------------------------------------ UI: toast, modal, konfirmasi */
  var UI = {
    toast: function (pesan, jenis, ms) {
      var wadah = $('#wadah-toast'); if (!wadah) { wadah = D.createElement('div'); wadah.id = 'wadah-toast'; wadah.setAttribute('role', 'status'); wadah.setAttribute('aria-live', 'polite'); D.body.appendChild(wadah); }
      var el = D.createElement('div'); el.className = 'toast toast-' + (jenis || 'ok');
      el.innerHTML = ik(jenis === 'galat' ? 'awas' : jenis === 'info' ? 'info' : 'centangBulat') + '<span>' + esc(pesan) + '</span>';
      wadah.appendChild(el); requestAnimationFrame(function () { el.classList.add('tampil'); });
      setTimeout(function () { el.classList.remove('tampil'); setTimeout(function () { el.remove(); }, 300); }, ms || (jenis === 'galat' ? 5200 : 3200));
    },
    galat: function (e) { UI.toast((e && e.message) || String(e), 'galat'); },
    /** modal({judul, isi, lebar, tombol:[{label,kelas,aksi(el,tutup)}], onBuka, label}) */
    modal: function (o) {
      var el = D.createElement('div'); el.className = 'modal-latar';
      el.innerHTML = '<div class="modal ' + (o.kelas || '') + '" role="dialog" aria-modal="true" aria-label="' + esc(o.judul || o.label || 'Dialog') + '" style="' + (o.lebar ? 'max-width:' + o.lebar + 'px' : '') + '">' +
        (o.judul !== undefined ? '<div class="modal-kepala"><div>' + (o.sub ? '<div class="label-emas">' + esc(o.sub) + '</div>' : '') + '<h3 class="judul-serif">' + esc(o.judul) + '</h3></div><button class="btn-ikon" data-tutup aria-label="Tutup">' + ik('x') + '</button></div>' : '') +
        '<div class="modal-isi">' + (o.isi || '') + '</div>' +
        (o.tombol && o.tombol.length ? '<div class="modal-kaki">' + o.tombol.map(function (t, i) { return '<button class="btn ' + (t.kelas || 'btn-garis') + '" data-i="' + i + '">' + (t.ikon ? ik(t.ikon) : '') + esc(t.label) + '</button>'; }).join('') + '</div>' : '') + '</div>';
      var fokusLama = D.activeElement;
      function tutup() { el.classList.remove('tampil'); D.removeEventListener('keydown', onKey); setTimeout(function () { el.remove(); if (!$('.modal-latar')) D.body.classList.remove('terkunci'); if (fokusLama && fokusLama.focus) fokusLama.focus(); if (o.onTutup) o.onTutup(); }, 200); }
      function onKey(e) { if (e.key === 'Escape' && !o.wajib) tutup(); }
      el.addEventListener('click', function (e) {
        if ((e.target === el && !o.wajib) || e.target.closest('[data-tutup]')) { tutup(); return; }
        var b = e.target.closest('.modal-kaki [data-i]'); if (b && o.tombol[b.dataset.i].aksi) o.tombol[b.dataset.i].aksi(el, tutup, b);
      });
      D.addEventListener('keydown', onKey);
      D.body.appendChild(el); D.body.classList.add('terkunci');
      requestAnimationFrame(function () { el.classList.add('tampil'); var f = el.querySelector('[autofocus], input:not([type=hidden]), select, textarea, button:not([data-tutup])'); if (f) f.focus({ preventScroll: true }); });
      if (o.onBuka) o.onBuka(el, tutup);
      return { el: el, tutup: tutup };
    },
    konfirmasi: function (o) {
      return new Promise(function (ok) {
        UI.modal({ judul: o.judul || 'Konfirmasi', lebar: 460, isi: '<p class="teks-2">' + (o.pesan || '') + '</p>' + (o.isiTambahan || ''),
          tombol: [{ label: 'Batal', kelas: 'btn-garis', aksi: function (el, t) { t(); ok(false); } },
            { label: o.ya || 'Ya, lanjutkan', kelas: o.bahaya ? 'btn-bahaya' : 'btn-primer', aksi: function (el, t) { var v = o.ambil ? o.ambil(el) : true; if (v === null) return; t(); ok(v); } }],
          onTutup: function () { ok(false); } });
      });
    },
    sibuk: function (btn, ya, teks) {
      if (!btn) return; if (ya) { btn.dataset.teks = btn.innerHTML; btn.disabled = true; btn.classList.add('memuat'); if (teks) btn.innerHTML = '<span class="pemutar"></span>' + esc(teks); }
      else { btn.disabled = false; btn.classList.remove('memuat'); if (btn.dataset.teks) btn.innerHTML = btn.dataset.teks; }
    },
    lencana: function (status) {
      var k = { 'Menunggu': 'kuning', 'Cadangan': 'kuning', 'Perlu Revisi': 'oranye', 'Terverifikasi': 'hijau', 'Diterima': 'hijau', 'Tidak Diterima': 'merah', 'DRAF': 'kuning', 'SAH': 'hijau', 'DITARIK': 'merah', 'TERBIT': 'hijau', 'MENUNGGU_TTD': 'kuning', 'PROSES': 'biru', 'DITOLAK': 'merah', 'AKTIF': 'hijau', 'NONAKTIF': 'merah', 'Terkirim': 'hijau', 'Antri': 'kuning', 'Gagal': 'merah', 'Proses': 'biru', 'Batal': 'abu', 'Berjalan': 'biru', 'Selesai': 'hijau', 'Dihentikan': 'merah' }[status] || 'abu';
      return '<span class="lencana lencana-' + k + '">' + esc(String(status || '-').replace('_', ' ')) + '</span>';
    }
  };

  /* ------------------------------------------------------------ Form helper */
  var Form = {
    /** spec: [{k,label,tipe,opsi,wajib,bantuan,ph,lebar:'penuh',maks,attr}] */
    render: function (spec, v) {
      v = v || {};
      return '<div class="form-grid">' + spec.map(function (f) {
        if (f.tipe === 'judul') return '<div class="form-judul penuh">' + esc(f.label) + '</div>';
        var val = v[f.k] === undefined || v[f.k] === null ? (f.bawaan === undefined ? '' : f.bawaan) : v[f.k], id = 'f_' + f.k + '_' + Math.random().toString(36).slice(2, 6), inp;
        var a = (f.wajib ? ' required' : '') + (f.maks ? ' maxlength="' + f.maks + '"' : '') + (f.attr || '') + (f.ph ? ' placeholder="' + esc(f.ph) + '"' : '');
        if (f.tipe === 'textarea') inp = '<textarea id="' + id + '" name="' + f.k + '" rows="' + (f.baris || 3) + '"' + a + '>' + esc(val) + '</textarea>';
        else if (f.tipe === 'select') inp = '<select id="' + id + '" name="' + f.k + '"' + a + '>' + (f.opsi || []).map(function (o) { var ov = Array.isArray(o) ? o[0] : o, ol = Array.isArray(o) ? o[1] : o; return '<option value="' + esc(ov) + '"' + (String(ov) === String(val) ? ' selected' : '') + '>' + esc(ol) + '</option>'; }).join('') + '</select>';
        else if (f.tipe === 'switch') return '<label class="saklar ' + (f.lebar === 'penuh' ? 'penuh' : '') + '"><input type="checkbox" name="' + f.k + '"' + (val === true || val === 'YA' || val === 'on' ? ' checked' : '') + (f.attr || '') + '><span class="saklar-jalur"></span><span><b>' + esc(f.label) + '</b>' + (f.bantuan ? '<small>' + esc(f.bantuan) + '</small>' : '') + '</span></label>';
        else inp = '<input id="' + id + '" name="' + f.k + '" type="' + (f.tipe || 'text') + '" value="' + esc(val) + '"' + a + '>';
        return '<div class="field ' + (f.lebar === 'penuh' || f.tipe === 'textarea' ? 'penuh' : '') + '"><label for="' + id + '">' + esc(f.label) + (f.wajib ? ' <span class="wajib">*</span>' : '') + '</label>' + inp + (f.bantuan ? '<small class="bantuan">' + esc(f.bantuan) + '</small>' : '') + '<small class="pesan-galat"></small></div>';
      }).join('') + '</div>';
    },
    baca: function (el) {
      var o = {}; $$('[name]', el).forEach(function (i) { if (i.type === 'checkbox') o[i.name] = i.checked; else if (i.type === 'radio') { if (i.checked) o[i.name] = i.value; } else o[i.name] = i.value; }); return o;
    },
    galat: function (el, fields) {
      $$('.field.salah', el).forEach(function (f) { f.classList.remove('salah'); var p = $('.pesan-galat', f); if (p) p.textContent = ''; });
      var pertama = null;
      Object.keys(fields || {}).forEach(function (k) {
        var i = $('[name="' + k + '"]', el); if (!i) return; var f = i.closest('.field') || i.parentElement; f.classList.add('salah');
        var p = $('.pesan-galat', f); if (p) p.textContent = fields[k]; if (!pertama) pertama = i;
      });
      if (pertama) { pertama.focus(); pertama.scrollIntoView({ block: 'center', behavior: 'smooth' }); }
    }
  };

  /* ------------------------------------------------------------ Tema gelap */
  var Tema = {
    pasang: function () {
      var t = null; try { t = localStorage.getItem('tema'); } catch (e) { }
      if (!t) t = W.matchMedia && matchMedia('(prefers-color-scheme: dark)').matches ? 'gelap' : 'terang';
      D.documentElement.dataset.tema = t; this.ikon();
    },
    ganti: function () { var t = D.documentElement.dataset.tema === 'gelap' ? 'terang' : 'gelap'; D.documentElement.dataset.tema = t; try { localStorage.setItem('tema', t); } catch (e) { } this.ikon(); },
    ikon: function () { $$('[data-tema-ikon]').forEach(function (b) { b.innerHTML = ik(D.documentElement.dataset.tema === 'gelap' ? 'sun' : 'moon'); b.setAttribute('aria-label', D.documentElement.dataset.tema === 'gelap' ? 'Mode terang' : 'Mode gelap'); }); }
  };

  /* ------------------------------------------------------------ PWA */
  var PWA = {
    prompt: null,
    pasang: function () {
      if ('serviceWorker' in navigator && location.protocol === 'https:') W.addEventListener('load', function () { navigator.serviceWorker.register('./sw.js').catch(function () { }); });
      W.addEventListener('beforeinstallprompt', function (e) { e.preventDefault(); PWA.prompt = e; $$('[data-pasang-app]').forEach(function (b) { b.hidden = false; }); });
      W.addEventListener('appinstalled', function () { $$('[data-pasang-app]').forEach(function (b) { b.hidden = true; }); UI.toast('Aplikasi terpasang di perangkat Anda.'); });
      D.addEventListener('click', function (e) {
        var b = e.target.closest('[data-pasang-app]'); if (!b) return;
        if (PWA.prompt) { PWA.prompt.prompt(); PWA.prompt.userChoice.finally(function () { PWA.prompt = null; }); }
        else UI.modal({ judul: 'Pasang di HP', lebar: 420, isi: '<p class="teks-2"><b>Android (Chrome):</b> ketuk menu ⋮ lalu <b>Tambahkan ke layar utama</b>.</p><p class="teks-2"><b>iPhone (Safari):</b> ketuk tombol Bagikan lalu <b>Tambah ke Layar Utama</b>.</p>' });
      });
      var standalone = W.matchMedia && matchMedia('(display-mode: standalone)').matches;
      if (/iphone|ipad/i.test(navigator.userAgent) && !standalone) setTimeout(function () { $$('[data-pasang-app]').forEach(function (b) { b.hidden = false; }); }, 0);
    }
  };

  /* ------------------------------------------------------------ Berkas & gambar */
  var Berkas = {
    keBase64: function (blob) { return new Promise(function (ok, gagal) { var r = new FileReader(); r.onload = function () { ok(String(r.result).split(',')[1]); }; r.onerror = gagal; r.readAsDataURL(blob); }); },
    /** Kompres gambar: sisi terpanjang ≤ maksSisi, ukuran ≤ maksByte (PRD: 1600 px & 500 KB). */
    kompres: function (file, maksSisi, maksByte, mime) {
      maksSisi = maksSisi || 1600; maksByte = maksByte || 500 * 1024;
      return new Promise(function (ok, gagal) {
        var url = URL.createObjectURL(file), img = new Image();
        img.onload = function () {
          URL.revokeObjectURL(url);
          var s = Math.min(1, maksSisi / Math.max(img.width, img.height)), w = Math.round(img.width * s), h = Math.round(img.height * s);
          var c = D.createElement('canvas'), g = c.getContext('2d'), q = 0.86, keluar = mime || 'image/jpeg';
          function coba() {
            c.width = w; c.height = h; if (keluar === 'image/jpeg') { g.fillStyle = '#fff'; g.fillRect(0, 0, w, h); } g.drawImage(img, 0, 0, w, h);
            c.toBlob(function (b) {
              if (!b) return gagal(new Error('Gagal memproses gambar.'));
              if (b.size > maksByte && (q > 0.45 || w > 700)) { if (q > 0.45) q -= 0.1; else { w = Math.round(w * 0.85); h = Math.round(h * 0.85); } return coba(); }
              ok({ blob: b, mime: keluar, ukuran: b.size, lebar: w, tinggi: h });
            }, keluar, q);
          }
          coba();
        };
        img.onerror = function () { URL.revokeObjectURL(url); gagal(new Error('Berkas bukan gambar yang valid.')); };
        img.src = url;
      });
    },
    unduhBase64: function (b64, mime, nama) { var bin = atob(b64), u = new Uint8Array(bin.length); for (var i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i); Berkas.unduhBlob(new Blob([u], { type: mime }), nama); },
    blobDariBase64: function (b64, mime) { var bin = atob(b64), u = new Uint8Array(bin.length); for (var i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i); return new Blob([u], { type: mime }); },
    unduhBlob: function (blob, nama) { var a = D.createElement('a'); a.href = URL.createObjectURL(blob); a.download = nama; D.body.appendChild(a); a.click(); setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 1500); },
    ukuranTeks: function (n) { return n > 1048576 ? (n / 1048576).toFixed(1) + ' MB' : Math.round(n / 1024) + ' KB'; }
  };

  /* ------------------------------------------------------------ Pustaka luar (dimuat bila perlu) */
  var LIB = { xlsx: ['https://cdn.jsdelivr.net/npm/xlsx@0.18.5/dist/xlsx.full.min.js', 'XLSX'], jspdf: ['https://cdn.jsdelivr.net/npm/jspdf@2.5.1/dist/jspdf.umd.min.js', 'jspdf'], pptx: ['https://cdn.jsdelivr.net/npm/pptxgenjs@3.12.0/dist/pptxgen.bundle.js', 'PptxGenJS'] };
  var _lib = {};
  function muatLib(nama) {
    if (_lib[nama]) return _lib[nama];
    var x = LIB[nama];
    return (_lib[nama] = new Promise(function (ok, gagal) {
      if (W[x[1]]) return ok(W[x[1]]);
      var s = D.createElement('script'); s.src = x[0]; s.async = true;
      s.onload = function () { ok(W[x[1]]); }; s.onerror = function () { delete _lib[nama]; gagal(new Error('Gagal memuat pustaka ' + nama + '. Periksa koneksi.')); };
      D.head.appendChild(s);
    }));
  }
  function qrDataUrl(teks, ukuran) {
    var q = W.qrcode(0, 'M'); q.addData(String(teks)); q.make();
    var n = q.getModuleCount(), sel = Math.max(2, Math.floor((ukuran || 240) / (n + 4)));
    return q.createDataURL(sel, sel * 2);
  }
  function animasiAngka(el) {
    var akhir = Number(String(el.dataset.angka || el.textContent).replace(/[^\d]/g, '')) || 0, akhiran = el.dataset.akhiran || '';
    if (W.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches) { el.textContent = angka(akhir) + akhiran; return; }
    var t0 = performance.now(), dur = 1100;
    (function f(t) { var p = Math.min(1, (t - t0) / dur), e = 1 - Math.pow(1 - p, 3); el.textContent = angka(Math.round(akhir * e)) + akhiran; if (p < 1) requestAnimationFrame(f); })(t0);
  }
  function amati(sel, fn) {
    var els = $$(sel); if (!els.length) return;
    if (!('IntersectionObserver' in W)) { els.forEach(fn); return; }
    var io = new IntersectionObserver(function (en) { en.forEach(function (e) { if (e.isIntersecting) { io.unobserve(e.target); fn(e.target); } }); }, { rootMargin: '0px 0px -8% 0px' });
    els.forEach(function (e) { io.observe(e); });
  }

  W.Inti = { CFG: CFG, $: $, $$: $$, esc: esc, debounce: debounce, jeda: jeda, hashData: hashData, tgl: tgl, tglPendek: tglPendek, hariIni: hariIni, angka: angka, samarNama: samarNama, urlParam: urlParam,
    ik: ik, pasangSprite: pasangSprite, Muat: Muat, API: API, ApiError: ApiError, Data: Data, Q: Q, T: T, aksiBaca: aksiBaca, UI: UI, Form: Form, Tema: Tema, PWA: PWA, Berkas: Berkas,
    muatLib: muatLib, qrDataUrl: qrDataUrl, modeDemo: modeDemo, siapDemo: siapDemo, animasiAngka: animasiAngka, amati: amati, BULAN: BULAN, HARI: HARI };
})(window, document);
