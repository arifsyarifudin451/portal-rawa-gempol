/* ==========================================================================
   docgen.js — mesin Studio Kartu (gas-studio-dokumen), disesuaikan untuk
   SD N Rawa Gempol: Kartu Peserta SPMB, Label Map Berkas, ID Card PTK,
   Piagam/Sertifikat, Slide Profil Guru (PPTX).
   Latar = PNG desain (Canva/CorelDRAW) atau desain bawaan navy–emas.
   Posisi kolom dalam % kanvas; ukuran huruf dalam % tinggi kanvas.
   ========================================================================== */
(function (W) {
  'use strict';
  var UK = { KARTU_SPMB: [85.6, 54], LABEL_MAP: [70, 35], IDCARD_PTK: [54, 86], PIAGAM: [297, 210], SLIDE_PTK: [338.67, 190.5] };
  var NAMA = { KARTU_SPMB: 'Kartu Peserta SPMB', LABEL_MAP: 'Label Map Berkas', IDCARD_PTK: 'ID Card Guru & Tendik', PIAGAM: 'Piagam / Sertifikat', SLIDE_PTK: 'Slide Profil Guru (PPTX)' };
  var LEMBAR = { KARTU_SPMB: { kolom: 2, baris: 5, gapX: 4, gapY: 3, garisPotong: true }, LABEL_MAP: { kolom: 3, baris: 8, gapX: 0, gapY: 0 }, IDCARD_PTK: { kolom: 3, baris: 3, gapX: 2, gapY: 2, garisPotong: true } };
  var KUNCI = {
    KARTU_SPMB: [['nama', 'Nama calon'], ['no', 'No. registrasi'], ['jalur', 'Jalur'], ['ttl', 'Tempat, tgl lahir'], ['jk', 'Jenis kelamin'], ['ortu', 'Orang tua'], ['status', 'Status'], ['foto', 'Pasfoto'], ['qr', 'QR cek status'], ['sekolah', 'Nama sekolah'], ['tahun_ajaran', 'Tahun ajaran']],
    LABEL_MAP: [['nama', 'Nama calon'], ['no', 'No. registrasi'], ['jalur', 'Jalur'], ['status', 'Status'], ['ortu', 'Orang tua'], ['tahun_ajaran', 'Tahun ajaran']],
    IDCARD_PTK: [['nama', 'Nama'], ['jabatan', 'Jabatan'], ['kategori', 'Kategori'], ['nip', 'NIP/NUPTK'], ['foto', 'Foto'], ['qr', 'QR'], ['sekolah', 'Nama sekolah'], ['tahun_ajaran', 'Tahun ajaran']],
    PIAGAM: [['nama', 'Nama penerima'], ['keterangan', 'Keterangan/prestasi'], ['nomor', 'Nomor piagam'], ['sekolah', 'Nama sekolah'], ['kepsek_nama', 'Kepala sekolah'], ['kepsek_nip', 'NIP kepala sekolah'], ['kota', 'Kota'], ['tanggal', 'Tanggal'], ['qr', 'QR']],
    SLIDE_PTK: [['nama', 'Nama'], ['jabatan', 'Jabatan'], ['kategori', 'Kategori'], ['pendidikan', 'Pendidikan'], ['nip', 'NIP/NUPTK'], ['foto', 'Foto'], ['sekolah', 'Nama sekolah'], ['no', 'Nomor urut']]
  };
  var NAVY = '#0B1F4B', EMAS = '#F2B233';
  function f(key, x, y, w, h, size, o) { var b = { key: key, x: x, y: y, w: w, h: h, size: size, color: '#1A2238', bold: false, align: 'center', font: 'sans' }; for (var k in (o || {})) b[k] = o[k]; return b; }
  var BAWAAN = {
    KARTU_SPMB: [f('sekolah', 4, 4, 70, 9, 6.4, { bold: true, color: '#FFFFFF', align: 'left', font: 'serif' }), f('static', 4, 13, 70, 7, 4.6, { text: 'KARTU PESERTA SPMB {{tahun_ajaran}}', color: EMAS, align: 'left', bold: true }), f('foto', 5, 30, 24, 52, 0, { shape: 'photo', radius: 3 }),
      f('no', 33, 29, 63, 11, 8, { bold: true, color: NAVY, align: 'left' }), f('nama', 33, 42, 63, 12, 7.2, { bold: true, align: 'left', font: 'serif' }), f('ttl', 33, 56, 46, 8, 4.6, { align: 'left', color: '#5B6478' }), f('static', 33, 66, 46, 8, 4.8, { text: 'Jalur {{jalur}}', align: 'left', color: NAVY, bold: true }), f('qr', 79, 55, 18, 30, 0, { shape: 'qr' })],
    LABEL_MAP: [f('no', 7, 10, 60, 22, 14, { bold: true, color: NAVY, align: 'left' }), f('jalur', 62, 10, 32, 18, 10, { align: 'right', color: '#B7791F', bold: true }), f('nama', 7, 38, 86, 32, 15, { bold: true, align: 'left', font: 'serif' }), f('static', 7, 74, 86, 16, 8.5, { text: 'SPMB {{tahun_ajaran}} · Orang tua: {{ortu}}', align: 'left', color: '#5B6478' })],
    IDCARD_PTK: [f('sekolah', 6, 4, 88, 6, 3.6, { bold: true, color: '#FFFFFF', font: 'serif' }), f('static', 6, 10, 88, 5, 2.6, { text: 'KARTU IDENTITAS GURU & TENDIK', color: EMAS, bold: true }), f('foto', 25, 20, 50, 34, 0, { shape: 'photo', radius: 4 }), f('nama', 6, 57, 88, 9, 4.4, { bold: true, font: 'serif' }), f('jabatan', 6, 66, 88, 6, 3, { color: '#5B6478' }), f('kategori', 18, 73, 64, 5, 2.6, { bold: true, color: NAVY, bg: EMAS }), f('qr', 36, 80, 28, 16, 0, { shape: 'qr' }), f('nip', 6, 96, 88, 3, 1.9, { color: '#5B6478' })],
    PIAGAM: [f('sekolah', 10, 11, 80, 6, 3.6, { bold: true, color: NAVY }), f('static', 10, 18, 80, 11, 9, { text: 'PIAGAM PENGHARGAAN', font: 'serif', bold: true, color: NAVY }), f('nomor', 25, 30, 50, 4, 2.4, { color: '#5B6478' }), f('static', 20, 37, 60, 4, 2.8, { text: 'diberikan kepada' }), f('nama', 10, 43, 80, 10, 7, { bold: true, font: 'serif', color: '#B7791F' }),
      f('keterangan', 14, 55, 72, 10, 3, {}), f('static', 55, 70, 35, 4, 2.4, { text: '{{kota}}, {{tanggal}}' }), f('static', 55, 74, 35, 4, 2.4, { text: 'Kepala {{sekolah}}' }), f('kepsek_nama', 55, 87, 35, 4, 2.6, { bold: true }), f('kepsek_nip', 55, 91, 35, 3.5, 2.1, { color: '#5B6478' }), f('qr', 12, 72, 11, 16, 0, { shape: 'qr' })],
    SLIDE_PTK: [f('sekolah', 40, 8, 56, 6, 3.4, { color: EMAS, align: 'left', bold: true }), f('nama', 40, 22, 56, 14, 7, { bold: true, color: '#FFFFFF', align: 'left', font: 'serif' }), f('jabatan', 40, 38, 56, 7, 4.2, { color: '#FFFFFF', align: 'left' }), f('kategori', 40, 48, 26, 6, 3.2, { color: NAVY, bg: EMAS, bold: true }), f('pendidikan', 40, 60, 56, 6, 3.4, { color: '#C8D2E8', align: 'left' }), f('nip', 40, 68, 56, 6, 3.2, { color: '#C8D2E8', align: 'left' }), f('foto', 6, 14, 28, 72, 0, { shape: 'photo', radius: 6 })]
  };
  function latarBawaan(g, jenis, w, h) {
    var u = Math.min(w, h) / 100;
    if (jenis === 'KARTU_SPMB') { g.fillStyle = '#FFFFFF'; g.fillRect(0, 0, w, h); g.fillStyle = NAVY; g.fillRect(0, 0, w, h * 0.24); g.fillStyle = EMAS; g.fillRect(0, h * 0.24, w, h * 0.02); g.fillStyle = 'rgba(242,178,51,.12)'; g.beginPath(); g.arc(w * 0.95, h * 1.05, h * 0.55, 0, Math.PI * 2); g.fill(); g.strokeStyle = '#E6E1D6'; g.lineWidth = u * 0.6; g.strokeRect(u * 0.3, u * 0.3, w - u * 0.6, h - u * 0.6); return; }
    if (jenis === 'LABEL_MAP') { g.fillStyle = '#FFFFFF'; g.fillRect(0, 0, w, h); g.fillStyle = NAVY; g.fillRect(0, 0, w * 0.035, h); g.fillStyle = EMAS; g.fillRect(w * 0.035, 0, w * 0.01, h); return; }
    if (jenis === 'IDCARD_PTK') { g.fillStyle = '#FAF6EE'; g.fillRect(0, 0, w, h); g.fillStyle = NAVY; g.fillRect(0, 0, w, h * 0.17); g.fillStyle = EMAS; g.fillRect(0, h * 0.17, w, h * 0.01); g.fillStyle = 'rgba(11,31,75,.08)'; g.beginPath(); g.arc(w * 0.5, h * 0.37, w * 0.3, 0, Math.PI * 2); g.fill(); g.fillStyle = NAVY; g.fillRect(0, h * 0.985, w, h * 0.015); return; }
    if (jenis === 'PIAGAM') { g.fillStyle = '#FFFDF7'; g.fillRect(0, 0, w, h); g.strokeStyle = NAVY; g.lineWidth = u * 1.6; g.strokeRect(u * 3, u * 3, w - u * 6, h - u * 6); g.strokeStyle = EMAS; g.lineWidth = u * 0.6; g.strokeRect(u * 5, u * 5, w - u * 10, h - u * 10); g.fillStyle = 'rgba(242,178,51,.18)'; g.beginPath(); g.arc(w, h, h * 0.3, 0, Math.PI * 2); g.fill(); g.fillStyle = 'rgba(11,31,75,.08)'; g.beginPath(); g.arc(0, 0, h * 0.26, 0, Math.PI * 2); g.fill(); return; }
    if (jenis === 'SLIDE_PTK') { var gr = g.createLinearGradient(0, 0, w, h); gr.addColorStop(0, '#0B1F4B'); gr.addColorStop(1, '#081530'); g.fillStyle = gr; g.fillRect(0, 0, w, h); g.fillStyle = EMAS; g.fillRect(0, h * 0.95, w, h * 0.05); g.strokeStyle = EMAS; g.lineWidth = u * 0.5; g.strokeRect(w * 0.05, h * 0.12, w * 0.3, h * 0.76); return; }
    g.fillStyle = '#fff'; g.fillRect(0, 0, w, h);
  }
  var FONT = { sans: "'Plus Jakarta Sans', Arial, sans-serif", serif: "'Playfair Display', Georgia, serif", arab: "'Noto Naskh Arabic', 'Amiri', serif" };
  function isi(fd, data) { return fd.key === 'static' ? String(fd.text || '').replace(/\{\{(\w+)\}\}/g, function (m, k) { return data[k] == null ? '' : String(data[k]); }) : (data[fd.key] == null ? '' : String(data[fd.key])); }
  function teksKotak(g, txt, fd, x, y, w, h, H) {
    if (!txt) return;
    var size = Math.max(4, fd.size / 100 * H), rtl = fd.font === 'arab' || /[\u0600-\u06FF]/.test(txt), fam = rtl ? FONT.arab : (FONT[fd.font] || FONT.sans);
    if (fd.bg) { g.fillStyle = fd.bg; var r = Math.min(h / 2, size * 0.6); g.beginPath(); if (g.roundRect) g.roundRect(x, y, w, h, r); else g.rect(x, y, w, h); g.fill(); }
    g.fillStyle = fd.color || '#1A2238'; g.textBaseline = 'middle'; g.direction = rtl ? 'rtl' : 'ltr';
    var lines;
    for (var it = 0; it < 12; it++) {
      g.font = (fd.bold ? '700 ' : '400 ') + size + 'px ' + fam;
      var kata = txt.split(/\s+/); lines = [''];
      kata.forEach(function (k) { var t = lines[lines.length - 1] ? lines[lines.length - 1] + ' ' + k : k; if (g.measureText(t).width > w * 0.96 && lines[lines.length - 1]) lines.push(k); else lines[lines.length - 1] = t; });
      if (lines.length * size * 1.18 <= h * 1.05 && lines.every(function (l) { return g.measureText(l).width <= w * 0.98; })) break;
      size *= 0.9;
    }
    var al = fd.align || 'center'; g.textAlign = al === 'left' ? (rtl ? 'right' : 'left') : al === 'right' ? (rtl ? 'left' : 'right') : 'center';
    var tx = al === 'left' ? x + w * 0.02 : al === 'right' ? x + w * 0.98 : x + w / 2, lh = size * 1.18, y0 = y + h / 2 - (lines.length - 1) * lh / 2;
    lines.forEach(function (l, i) { g.fillText(l, tx, y0 + i * lh); });
    g.direction = 'ltr';
  }
  var cache = {};
  function muatGambar(src) { if (!src) return Promise.resolve(null); if (cache[src]) return cache[src]; return (cache[src] = new Promise(function (ok) { var i = new Image(); i.onload = function () { ok(i); }; i.onerror = function () { ok(null); }; i.src = src; })); }
  function cover(g, img, x, y, w, h, r) { var s = Math.max(w / img.width, h / img.height), iw = img.width * s, ih = img.height * s; g.save(); g.beginPath(); if (g.roundRect) g.roundRect(x, y, w, h, r || 0); else g.rect(x, y, w, h); g.clip(); g.drawImage(img, x + (w - iw) / 2, y + (h - ih) / 2, iw, ih); g.restore(); }
  /** Gambar satu dokumen ke canvas. tpl = {jenis, lebar, tinggi, bgUrl, fields}. */
  function gambar(tpl, data, opt) {
    opt = opt || {};
    var mmW = Number(tpl.lebar) || UK[tpl.jenis][0], mmH = Number(tpl.tinggi) || UK[tpl.jenis][1], ppm = opt.pxPerMm || 6, w = Math.round(mmW * ppm), h = Math.round(mmH * ppm);
    var c = opt.canvas || document.createElement('canvas'); c.width = w; c.height = h;
    var g = c.getContext('2d'); g.clearRect(0, 0, w, h);
    return (tpl.bgUrl ? muatGambar(tpl.bgUrl) : Promise.resolve(null)).then(function (bg) {
      if (bg) g.drawImage(bg, 0, 0, w, h); else latarBawaan(g, tpl.jenis, w, h);
      return (tpl.fields || []).reduce(function (p, fd) {
        return p.then(function () {
          var x = fd.x / 100 * w, y = fd.y / 100 * h, fw = fd.w / 100 * w, fh = fd.h / 100 * h;
          if (fd.shape === 'qr') { if (opt.tanpaTeks) return; var v = data.qr || data[fd.key]; if (!v) return; return muatGambar(W.Inti.qrDataUrl(v, 600)).then(function (q) { if (!q) return; var s = Math.min(fw, fh); g.fillStyle = '#fff'; g.fillRect(x + (fw - s) / 2, y + (fh - s) / 2, s, s); g.drawImage(q, x + (fw - s) / 2, y + (fh - s) / 2, s, s); }); }
          if (fd.shape === 'photo') { return (data.fotoUrl ? muatGambar(data.fotoUrl) : Promise.resolve(null)).then(function (im) { if (im) cover(g, im, x, y, fw, fh, (fd.radius || 4) / 100 * Math.min(w, h)); else if (!opt.tanpaTeks) { g.fillStyle = 'rgba(11,31,75,.12)'; g.fillRect(x, y, fw, fh); g.fillStyle = '#5B6478'; g.font = (fh * 0.12) + 'px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('FOTO', x + fw / 2, y + fh / 2); } }); }
          if (opt.tanpaTeks) return;
          teksKotak(g, isi(fd, data), fd, x, y, fw, fh, h);
        });
      }, Promise.resolve());
    }).then(function () { return c; });
  }
  /** PDF: lembar A4 (kolom × baris) untuk kartu/label, atau satu dokumen per halaman. */
  function pdf(tpl, rows, opt, onProg) {
    opt = opt || {};
    return W.Inti.muatLib('jspdf').then(function (lib) {
      var jsPDF = lib.jsPDF, jenis = tpl.jenis, mmW = Number(tpl.lebar) || UK[jenis][0], mmH = Number(tpl.tinggi) || UK[jenis][1], c = document.createElement('canvas'), doc, L = LEMBAR[jenis];
      var i = 0, langkah;
      if (L) {
        var kol = opt.kolom || L.kolom, bar = opt.baris || L.baris, gx = opt.gapX != null ? opt.gapX : (L.gapX || 0), gy = opt.gapY != null ? opt.gapY : (L.gapY || 0), per = kol * bar;
        var ml = opt.marginKiri != null && opt.marginKiri !== '' ? Number(opt.marginKiri) : (210 - kol * mmW - (kol - 1) * gx) / 2, mt = opt.marginAtas != null && opt.marginAtas !== '' ? Number(opt.marginAtas) : (297 - bar * mmH - (bar - 1) * gy) / 2;
        doc = new jsPDF({ unit: 'mm', format: 'a4', orientation: 'portrait' });
        langkah = function () {
          if (i && i % per === 0) doc.addPage();
          var p = i % per, cx = p % kol, cy = Math.floor(p / kol), x = ml + cx * (mmW + gx) + Number(opt.offsetX || 0), y = mt + cy * (mmH + gy) + Number(opt.offsetY || 0);
          return gambar(tpl, rows[i], { pxPerMm: 11.8, canvas: c }).then(function () { doc.addImage(c.toDataURL('image/jpeg', 0.92), 'JPEG', x, y, mmW, mmH, undefined, 'FAST'); if (opt.garisPotong !== false && L.garisPotong) { doc.setDrawColor(190); doc.setLineWidth(0.1); doc.rect(x, y, mmW, mmH); } });
        };
      } else {
        var or = mmW > mmH ? 'landscape' : 'portrait'; doc = new jsPDF({ unit: 'mm', format: [mmW, mmH], orientation: or });
        langkah = function () { if (i) doc.addPage([mmW, mmH], or); return gambar(tpl, rows[i], { pxPerMm: jenis === 'PIAGAM' ? 6 : 7, canvas: c }).then(function () { doc.addImage(c.toDataURL('image/jpeg', 0.9), 'JPEG', 0, 0, mmW, mmH, undefined, 'FAST'); }); };
      }
      var putar = function () { if (i >= rows.length) return doc; return langkah().then(function () { i++; if (onProg) onProg(i, rows.length); return new Promise(function (ok) { setTimeout(ok, 0); }).then(putar); }); };
      return putar();
    });
  }
  function ujiCetak(jenis, opt) {
    opt = opt || {}; var L = LEMBAR[jenis] || {}, w = UK[jenis][0], h = UK[jenis][1];
    return W.Inti.muatLib('jspdf').then(function (lib) {
      var doc = new lib.jsPDF({ unit: 'mm', format: 'a4' }), kol = opt.kolom || L.kolom, bar = opt.baris || L.baris, gx = opt.gapX != null ? opt.gapX : (L.gapX || 0), gy = opt.gapY != null ? opt.gapY : (L.gapY || 0);
      var ml = opt.marginKiri ? Number(opt.marginKiri) : (210 - kol * w - (kol - 1) * gx) / 2, mt = opt.marginAtas ? Number(opt.marginAtas) : (297 - bar * h - (bar - 1) * gy) / 2;
      doc.setDrawColor(242, 178, 51); doc.setLineWidth(0.25); doc.setFontSize(7);
      for (var r = 0; r < bar; r++) for (var k = 0; k < kol; k++) { var x = ml + k * (w + gx) + Number(opt.offsetX || 0), y = mt + r * (h + gy) + Number(opt.offsetY || 0); doc.rect(x, y, w, h); doc.text(w + '×' + h + ' mm', x + w / 2, y + h / 2, { align: 'center' }); }
      doc.setTextColor(120); doc.text('UJI CETAK — cetak skala 100% (Actual size), tempel di atas lembar untuk mengecek posisi.', 105, 5, { align: 'center' });
      return doc;
    });
  }
  function pptx(tpl, rows, onProg) {
    return W.Inti.muatLib('pptx').then(function (P) {
      var pres = new P(); pres.layout = 'LAYOUT_WIDE'; var Wi = 13.333, Hi = 7.5, c = document.createElement('canvas'), i = 0;
      var putar = function () {
        if (i >= rows.length) return pres;
        var d = rows[i], s = pres.addSlide();
        return gambar(tpl, d, { pxPerMm: 5.5, canvas: c, tanpaTeks: true }).then(function () {
          s.background = { data: c.toDataURL('image/jpeg', 0.88) };
          (tpl.fields || []).forEach(function (fd) {
            if (fd.shape) return; var txt = isi(fd, d); if (!txt) return;
            var o = { x: fd.x / 100 * Wi, y: fd.y / 100 * Hi, w: fd.w / 100 * Wi, h: fd.h / 100 * Hi, fontSize: Math.max(8, Math.round(fd.size / 100 * Hi * 72 * 0.92)), bold: !!fd.bold, color: String(fd.color || '#1A2238').replace('#', ''), align: fd.align || 'center', valign: 'middle', fontFace: fd.font === 'serif' ? 'Georgia' : 'Calibri', fit: 'shrink', margin: 2 };
            if (fd.bg) o.fill = { color: String(fd.bg).replace('#', '') };
            s.addText(txt, o);
          });
          i++; if (onProg) onProg(i, rows.length);
          return new Promise(function (ok) { setTimeout(ok, 0); }).then(putar);
        });
      };
      return putar();
    });
  }
  W.DocGen = { UK: UK, NAMA: NAMA, LEMBAR: LEMBAR, KUNCI: KUNCI, BAWAAN: BAWAAN, gambar: gambar, pdf: pdf, pptx: pptx, ujiCetak: ujiCetak, isi: isi, f: f };
})(window);
