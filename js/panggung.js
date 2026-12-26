/* panggung.js — halaman depan 3D: panggung putar → isi terurai saat digulir → panel pilihan & harga.
 * Mandiri: tidak butuh pustaka atau kode app lain. Teks & warna ada di isi-panggung.js, bentuk benda di js/panggung3d.js.
 *
 * Mengisi data dari app (harga, nama paket) — salah satu:
 *   Panggung.isi({ merek: 'Nama Usaha', item: [{ id, grup, nama, ket, catatan, harga, satuan }] })
 *   document.dispatchEvent(new CustomEvent('panggung:data', { detail: { … } }))
 * Menerima pilihan pengunjung:
 *   document.addEventListener('panggung:pilih', e => { e.detail = { id, grup } })     // tombol di panel
 *   document.addEventListener('panggung:semua', e => { e.detail = { grup } })         // "Lihat semua"
 *   Tanpa e.preventDefault(), halaman bergulir ke PANGGUNG.tujuan / PANGGUNG.tujuanSemua. */
(function (W, D) {
  'use strict';
  var A = D.getElementById('panggung'), K = W.PANGGUNG; if (!A || !K) return;
  var CFG = K.daftar, TX = Object.assign({ mulai: 'Mulai', harga: 'Harga', panel: 'Pilihan {nama}', pilih: 'Pilih', semua: 'Lihat semua {n} pilihan', lain: 'Lihat pilihan lain' }, K.teks || {});
  var qs = function (s) { return A.querySelector(s); }, qsa = function (s, r) { return [].slice.call((r || A).querySelectorAll(s)); }, e = function (t) { return String(t == null ? '' : t).replace(/[&<>"']/g, function (c) { return '&#' + c.charCodeAt(0) + ';'; }); }, rp = K.rupiah || function (n) { return 'Rp ' + Number(n).toLocaleString('id-ID'); };
  var layar = qs('.pg-layar'), kanvas = qs('canvas'), nama = qs('.pg-nama'), kepala = D.querySelector('[data-pg-kepala]'), foto = qs('.pg-foto'), daftar = [], kini = -1, data = null, M = null, statis = false, fase = -1, q = 0, lebar = 0, sisa = -1;
  var jepit = function (x) { return Math.min(1, Math.max(0, x)); }, halus = function (x) { x = jepit(x); return x * x * (3 - 2 * x); };
  var diam = matchMedia('(prefers-reduced-motion: reduce)').matches, kon = navigator.connection || {}, hemat = kon.saveData || /2g/.test(kon.effectiveType || ''), MESIN = A.dataset.mesin || 'js/panggung3d.js', GAMBAR = A.dataset.gambar || 'img/3d/';
  function gl() { try { var g = D.createElement('canvas').getContext('webgl2'); if (!g) return false; var x = g.getExtension('WEBGL_lose_context'); if (x) x.loseContext(); return true; } catch (x) { return false; } }
  function hp() { return innerWidth < 760 || matchMedia('(pointer: coarse)').matches; }
  function slug(k) { return k.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, ''); }
  function foto3d(n) { var j = GAMBAR + n + '.webp'; return (W.__ASET && W.__ASET[j]) || j; }   // __ASET = peta gambar tertanam milik skill appweb-demo-mandiri

  /* ---------- isi dari app ---------- */
  function isi(d) {
    data = d || {}; data.item = data.item || []; var ada = {}, L; data.item.forEach(function (m) { ada[m.grup] = 1; });
    /* hanya benda yang punya pilihan yang ditampilkan; bila tidak ada data sama sekali, tampilkan semua */
    L = Object.keys(CFG).filter(function (k) { return ada[k]; }); if (!L.length) L = Object.keys(CFG);
    if (L.join() !== daftar.join() || (M && data.merek && namaM !== data.merek)) {
      var lama = daftar[kini]; daftar = L; A.classList.toggle('pg-satu', L.length < 2); tab();
      if (M) { M.hancur(); M = null; A.classList.remove('pg-siap'); var c = kanvas.cloneNode(false); kanvas.replaceWith(c); kanvas = c; ikatTarik(); }
      pilih(Math.max(0, L.indexOf(lama || K.awal)), 0, true); muat();
    } else info(); pasNama();
  }
  D.addEventListener('panggung:data', function (x) { isi(x.detail); });
  function tab() { qs('.pg-pilihan').innerHTML = daftar.map(function (k, i) { return '<button type="button" role="tab" class="pg-chip" id="pg-t' + i + '" data-i="' + i + '" aria-controls="panggung-isi" aria-selected="false" tabindex="-1">' + e(k) + '</button>'; }).join(''); }
  function info() {
    var k = daftar[kini], c = CFG[k], L = data ? data.item.filter(function (m) { return m.grup === k; }) : [], m = L.filter(function (x) { return x.harga > 0; }).sort(function (a, b) { return a.harga - b.harga; })[0], h = qs('.pg-harga');
    h.hidden = !m; if (m) h.innerHTML = '<span>' + e(L.length > 1 ? TX.mulai : TX.harga) + '</span><b>' + e(rp(m.harga)) + '</b><span>' + e([m.satuan, m.catatan].filter(Boolean).join(', ')) + '</span>';
    qs('.pg-kalimat').textContent = c.kalimat;
    qs('.pg-panel').innerHTML = '<h2>' + e(TX.panel.replace('{nama}', k)) + '</h2>' + (L.length ? '<ul>' + L.slice(0, 4).map(function (x) { return '<li><div><b>' + e(x.nama) + '</b>' + (x.ket ? '<p>' + e(x.ket) + '</p>' : '') + (x.catatan ? '<small>' + e(x.catatan.charAt(0).toUpperCase() + x.catatan.slice(1)) + '</small>' : '') + '</div><div>' + (x.harga > 0 ? '<strong>' + e(rp(x.harga)) + '</strong>' : '') + '<button type="button" class="pg-btn pg-utama" data-pg-item="' + e(x.id) + '">' + e(TX.pilih) + '</button></div></li>'; }).join('') + '</ul>' : (c.poin || []).length ? '<ul class="pg-poin">' + c.poin.map(function (x) { return '<li>' + e(x) + '</li>'; }).join('') + '</ul>' : '') + '<button type="button" class="pg-btn" data-pg-grup="' + e(k) + '">' + e(L.length > 4 ? TX.semua.replace('{n}', L.length) : TX.lain) + '</button>';
    if (!M) { var u = foto3d(slug(k)); if (foto.getAttribute('src') !== u) foto.src = u; foto.alt = statis ? k : ''; }
    if (statis) { var f = qs('.pg-foto-isi'); f.src = foto3d(slug(k) + '-isi'); f.alt = 'Isi ' + k; garis.innerHTML = ''; label = []; kotak.innerHTML = (c.bagian || []).map(function (x) { return '<li>' + e(x) + '</li>'; }).join(''); }
  }

  /* ---------- nama besar di belakang benda ---------- */
  function huruf(t, arah) { nama.style.setProperty('--pg-arah', arah || 1); nama.innerHTML = t.split(' ').map(function (w) { return '<span>' + w.split('').map(function (c) { return '<i>' + e(c) + '</i>'; }).join('') + '</span>'; }).join(' '); qsa('i', nama).forEach(function (x, i) { x.style.animationDelay = i * 26 + 'ms'; }); pasNama(); }
  function pasNama() {
    nama.style.fontSize = '100px'; var sp = nama.children, ak = sp[sp.length - 1], w = ak ? ak.offsetLeft + ak.offsetWidth - sp[0].offsetLeft : 1, kp = qs('.pg-atas');
    nama.style.fontSize = Math.min(lebar * (hp() ? .93 : .8) / w * 100, innerHeight * (innerWidth < 760 ? .2 : .32)) + 'px'; nama.style.top = statis ? '' : kp.offsetTop + kp.offsetHeight + (innerWidth < 960 ? 2 : -4) + 'px'; if (fase === 0) tata();
  }

  /* ---------- memilih benda ---------- */
  function pilih(i, arah, awal) {
    if (i === kini && !awal) return; kini = i; var k = daftar[i], c = CFG[k], g = qs('.pg-sapuan'); [A, D.body].forEach(function (x) { x.style.setProperty('--pg-teks', c.teks); });
    if (awal || diam) A.style.setProperty('--pg', c.latar); else { g.style.background = c.latar; g.classList.remove('pg-jalan'); void g.offsetWidth; g.classList.add('pg-jalan'); g.onanimationend = function () { A.style.setProperty('--pg', c.latar); g.classList.remove('pg-jalan'); }; }
    qsa('.pg-chip').forEach(function (b, n) { var y = n === i; b.setAttribute('aria-selected', y); b.tabIndex = y ? 0 : -1; b.classList.toggle('pg-aktif', y); if (y && !awal) { var p = b.parentNode; p.scrollTo({ left: b.offsetLeft - p.clientWidth / 2 + b.offsetWidth / 2, behavior: diam ? 'auto' : 'smooth' }); } });
    if (awal && nama.dataset.t === k) pasNama(); else { nama.dataset.t = k; huruf(k, arah); } info(); if (label.length) kosongkan(); if (M) { M.ke(i); lanjutkan(); }
  }
  function geserKe(d) { pilih((kini + d + daftar.length) % daftar.length, d); }
  /* mode penutup: benda berikutnya disiapkan saat senggang. Mode etalase: semuanya sudah disiapkan sebelum 3D ditampilkan */
  var tl = 0; function lanjutkan() { clearTimeout(tl); if (M && !M.etalase) tl = setTimeout(function () { if (M) M.siapkan(kini + 1); }, 900); }

  /* ---------- label yang menunjuk bagian ---------- */
  var kotak = qs('.pg-label'), garis = qs('.pg-garis'), label = [], NS = 'http://www.w3.org/2000/svg';
  function kosongkan() { kotak.innerHTML = garis.innerHTML = ''; label = []; }
  function taruhLabel(u) {
    var on = fase === 1 && u > .8; kotak.classList.toggle('pg-ada', on); garis.classList.toggle('pg-ada', on); if (!on || !M) return; var P = M.label(); if (!P.length) return;
    if (label.length !== P.length || label[0].n !== P[0].n) {
      kosongkan(); label = P.map(function (p) { var l = D.createElement('li'), g = D.createElementNS(NS, 'path'), c = D.createElementNS(NS, 'circle'); l.textContent = p.n; c.setAttribute('r', 5); kotak.appendChild(l); garis.appendChild(g); garis.appendChild(c); return { n: p.n, l: l, g: g, c: c, s: p.s }; });
      label.forEach(function (o) { o.w = o.l.offsetWidth; o.h = o.l.offsetHeight; });
    }
    var L = layar.clientWidth, cx = P.reduce(function (a, p) { return a + p.x; }, 0) / P.length, sempit = L < 760, jr = sempit ? 0 : Math.min(300, L * .2), kiri = 12; if (L >= 960) { var c = qs('.pg-cerita'); kiri = c.offsetLeft + c.offsetWidth + 14; }
    [-1, 1].forEach(function (s) {
      var last = -1e4; label.map(function (o, i) { return { o: o, p: P[i] }; }).filter(function (z) { return z.o.s === s; }).sort(function (a, b) { return a.p.y - b.p.y; }).forEach(function (z) {
        var o = z.o, y = Math.max(z.p.y, last + o.h + 10), x = sempit ? (s < 0 ? 12 : L - 12 - o.w) : s < 0 ? cx - jr - o.w : cx + jr; last = y; x = Math.max(s < 0 ? kiri : 12, Math.min(L - 12 - o.w, x));
        o.l.style.transform = 'translate(' + x.toFixed(1) + 'px,' + (y - o.h / 2).toFixed(1) + 'px)'; o.g.setAttribute('d', 'M' + (s < 0 ? x + o.w : x).toFixed(1) + ' ' + y.toFixed(1) + 'L' + z.p.x.toFixed(1) + ' ' + z.p.y.toFixed(1)); o.c.setAttribute('cx', z.p.x.toFixed(1)); o.c.setAttribute('cy', z.p.y.toFixed(1));
      });
    });
  }

  /* ---------- gulir menentukan tahap: 0 panggung, 1 terurai, 2 panel ---------- */
  function gulir() {
    var b = A.getBoundingClientRect(), vh = layar.offsetHeight, ss = Math.max(0, Math.round(b.top)); if (ss !== sisa) { sisa = ss; layar.style.setProperty('--pg-sisa', ss + 'px'); if (fase === 0) tata(); }
    D.body.classList.toggle('pg-di-panggung', statis ? b.bottom > 90 : b.bottom >= vh - 6); if (statis) return;
    var t = b.height - vh; q = t > 0 ? jepit(-b.top / t) : 0; var f = q < .11 ? 0 : q < .63 ? 1 : 2;
    if (M) { M.tampil(b.bottom > 0 && b.top < innerHeight && !D.hidden); M.urai(halus((q - .06) / .34) * (1 - halus((q - .6) / .17))); }
    if (f !== fase) { fase = f; A.dataset.fase = f; qsa('[data-f]').forEach(function (x) { x.inert = +x.dataset.f !== f; }); tata(); } else if (M) taruhLabel(M.kini || 0);
  }
  function ruang(s) { var L = layar.getBoundingClientRect(), n = nama.getBoundingClientRect(), g = parseFloat(nama.style.fontSize) || 100, h = qs('.pg-harga'), t = (s && !h.hidden ? h : qs('.pg-putar')).getBoundingClientRect(); return { atas: n.top - L.top + g * .56, bawah: t.top - L.top - (s ? 12 : 18) }; }
  /* selama 3D disiapkan: gambar benda yang sama, dipasang tepat di posisi meja nanti (angka mengikuti 3d/poster.js & bingkai() di panggung3d.js) */
  function tg(a) { return 2.6 * Math.cos(a) + 2.05 * Math.sin(a); }
  function tataFoto() { if (statis || fase > 0) return; var r = ruang(innerWidth < 960), w = layar.clientWidth, tegak = w / layar.clientHeight < .8, s = Math.min((r.bawah - r.atas) / tg(tegak ? .27 : .2), w / (tegak ? (w > 600 ? 6 : 4.7) : 9)) / Math.min(345 / tg(.2), 1400 / 9); foto.style.width = 1400 * s + 'px'; foto.style.top = r.bawah - 560 * s + 'px'; }
  function tata() { if (!M) return tataFoto(); var s = innerWidth < 960; M.tata(fase === 1 ? { x: s ? 0 : .15, y: s ? .11 : .035, jauh: 1.08 } : fase === 2 ? { x: s ? 0 : -.23, y: s ? -.16 : .06, jauh: s ? 1 : 1.1 } : ruang(s)); }
  var minta = 0; addEventListener('scroll', function () { if (!minta) minta = requestAnimationFrame(function () { minta = 0; gulir(); }); }, { passive: true });
  function ukurKepala() { if (kepala) A.style.setProperty('--pg-kepala', kepala.offsetHeight + 'px'); }
  addEventListener('resize', function () { if (innerWidth === lebar && hp()) return; lebar = innerWidth; ukurKepala(); if (!statis && innerHeight < 480) return jadiStatis(); pasNama(); if (M) M.ukur(); tata(); gulir(); }); D.addEventListener('visibilitychange', gulir);

  /* ---------- seret, ketuk, tombol, papan ketik ---------- */
  function ikatTarik() {
    var aktif = 0, x0 = 0, xl = 0, t0 = 0, v = 0;
    kanvas.addEventListener('pointerdown', function (x) { if (x.button) return; aktif = 1; x0 = xl = x.clientX; t0 = x.timeStamp; v = 0; });
    kanvas.addEventListener('pointermove', function (x) {
      if (!M) return; if (!aktif) { if (x.pointerType === 'mouse') M.miring((x.clientX / innerWidth - .5) * 1.6); return; }
      if (aktif === 1) { if (Math.abs(x.clientX - x0) < 7) return; aktif = 2; kanvas.setPointerCapture(x.pointerId); A.classList.add('pg-diputar'); }
      var d = x.clientX - xl; xl = x.clientX; if (fase === 0 && daftar.length > 1) { var k = (hp() ? 2.1 : 1.5) / innerWidth * M.langkah / 1.05; v = d * k / Math.max(.008, (x.timeStamp - t0) / 1000); t0 = x.timeStamp; M.tarik(d * k); } else M.putarBenda(d * .008);
    });
    var usai = function (x) {
      if (aktif === 2 && M) { A.classList.remove('pg-diputar'); if (fase === 0 && daftar.length > 1) { var arah = xl < x0 ? 1 : -1, i = M.lepas(Math.max(-7, Math.min(7, v))); if (i === kini && Math.abs(xl - x0) > 80) geserKe(arah); else pilih(i, arah); } }
      else if (aktif === 1 && x.type === 'pointerup' && fase === 0) { var p = x.clientX / innerWidth; if (daftar.length > 1 && p < .3) geserKe(-1); else if (daftar.length > 1 && p > .7) geserKe(1); else buka(); } aktif = 0;
    }; kanvas.addEventListener('pointerup', usai); kanvas.addEventListener('pointercancel', usai);
  }
  var mulus = diam ? 'auto' : 'smooth';
  function buka() { if (statis) return qs('.pg-kalimat').scrollIntoView({ behavior: mulus, block: 'center' }); var b = A.getBoundingClientRect(); scrollTo({ top: scrollY + b.top + (b.height - layar.offsetHeight) * .47, behavior: mulus }); }
  function kirim(nm, detail, tuju) { if (D.dispatchEvent(new CustomEvent(nm, { detail: detail, cancelable: true })) && tuju) { var t = D.querySelector(tuju); if (t) t.scrollIntoView({ behavior: mulus }); } }
  A.addEventListener('click', function (x) {
    var c = function (s) { return x.target.closest(s); }, t = c('.pg-chip'), g = c('[data-putar]'), m = c('[data-pg-item]'), r = c('[data-pg-grup]');
    if (t) pilih(+t.dataset.i, +t.dataset.i > kini ? 1 : -1); if (g) geserKe(+g.dataset.putar); if (c('[data-buka]')) buka();
    if (m) kirim('panggung:pilih', { id: m.dataset.pgItem, grup: daftar[kini] }, K.tujuan); if (r) kirim('panggung:semua', { grup: r.dataset.pgGrup }, K.tujuanSemua || K.tujuan);
  });
  qs('.pg-pilihan').addEventListener('keydown', function (x) { var d = { ArrowRight: 1, ArrowLeft: -1 }[x.key]; if (!d) return; x.preventDefault(); geserKe(d); D.getElementById('pg-t' + kini).focus(); });

  /* ---------- 3D menyusul setelah halaman tampil ---------- */
  function jadiStatis() { statis = true; nama.style.top = ''; foto.style.cssText = ''; if (M) { M.hancur(); M = null; } A.classList.remove('pg-siap'); A.classList.add('pg-statis'); qsa('[data-f]').forEach(function (x) { x.inert = false; }); if (kini >= 0) info(); pasNama(); gulir(); }
  var diminta = false, tMulai = Date.now(), tunda = 0, namaM = '';
  function muat() {
    if (statis || M || !daftar.length) return; if (W.Panggung3D) return mulai(); if (diminta) return; diminta = true;
    var f = function () { var s = D.createElement('script'); s.src = MESIN; s.onload = mulai; s.onerror = jadiStatis; D.head.appendChild(s); }, n = function () { W.requestIdleCallback ? requestIdleCallback(f, { timeout: 1500 }) : setTimeout(f, 200); }; D.readyState === 'complete' ? n() : addEventListener('load', n);
  }
  function mulai() {
    if (M || statis || !W.Panggung3D) return; clearTimeout(tunda); var tunggu = data || K.tanpaData ? 0 : tMulai + 2500 - Date.now(); if (tunggu > 0) { tunda = setTimeout(mulai, tunggu); return; }   // data app ditunggu sebentar, lalu jalan tanpa itu
    (D.fonts && K.font ? D.fonts.load(K.font).catch(function () { }) : Promise.resolve()).then(function () {
      if (M || statis) return; try { namaM = (data && data.merek) || K.merek || ''; M = W.Panggung3D.buat(kanvas, daftar, { nama: namaM, ringan: hp(), saatGambar: function (u) { if (M) M.kini = u; taruhLabel(u); }, saatBerat: jadiStatis }); } catch (x) { return jadiStatis(); }
      M.ke(kini); fase = -1; gulir(); var m = M; (function siap(i) { if (M !== m) return; if (m.etalase && i < daftar.length) { m.siapkan(kini + i); return void setTimeout(siap, 0, i + 1); } if (foto.complete && foto.naturalWidth) m.loncat(); A.classList.add('pg-siap'); lanjutkan(); })(1);
      kanvas.addEventListener('webglcontextlost', function (x) { x.preventDefault(); jadiStatis(); });
    });
  }

  lebar = innerWidth; ukurKepala(); ikatTarik(); if (diam || hemat || innerHeight < 480 || (navigator.deviceMemory && navigator.deviceMemory <= 1) || !gl()) jadiStatis();
  daftar = Object.keys(CFG); A.classList.toggle('pg-satu', daftar.length < 2); tab(); pilih(Math.max(0, daftar.indexOf(K.awal)), 0, true); gulir(); if (W.PANGGUNG_DATA) isi(W.PANGGUNG_DATA); muat(); if (D.fonts) D.fonts.ready.then(function () { ukurKepala(); pasNama(); });
  W.Panggung = { isi: isi, pilih: function (k) { var i = daftar.indexOf(k); if (i >= 0) pilih(i, i > kini ? 1 : -1); }, buka: buka, data: function () { return { daftar: daftar, kini: kini, statis: statis, q: q, fase: fase, M: M }; } };
})(window, document);
