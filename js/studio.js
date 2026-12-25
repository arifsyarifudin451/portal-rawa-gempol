/* ==========================================================================
   studio.js — halaman Studio Kartu: daftar template, editor kanvas (seret &
   ubah ukuran), panel properti, generate per RENTANG + tombol Lanjutkan.
   Progres rentang diingat per periode + jenis + filter (localStorage).
   ========================================================================== */
(function (W, D) {
  'use strict';
  var I = W.Inti, A = W.Admin, M = W.AdminModul, G = W.DocGen, $ = I.$, $$ = I.$$, esc = I.esc, ik = I.ik, UI = I.UI, Q = I.Q, T = I.T;
  var JENIS = ['KARTU_SPMB', 'LABEL_MAP', 'IDCARD_PTK', 'PIAGAM', 'SLIDE_PTK'];
  var fotoCache = {};
  function salin(o) { return JSON.parse(JSON.stringify(o)); }
  function kunciRentang(st) { return 'genr:' + (A.Sesi.boot.spmb.tahunAjaran || '') + ':' + st.jenis + ':' + (st.fStatus || '') + ':' + (st.fJalur || ''); }
  function bacaProgres(st) { try { return JSON.parse(localStorage.getItem(kunciRentang(st)) || 'null'); } catch (e) { return null; } }
  function simpanProgres(st, p) { try { if (p) localStorage.setItem(kunciRentang(st), JSON.stringify(p)); else localStorage.removeItem(kunciRentang(st)); } catch (e) { } }
  function perLembar(j) { var L = G.LEMBAR[j]; return L ? L.kolom * L.baris : 1; }
  function bulatBatch(j, n) { var p = perLembar(j); return p > 1 ? Math.max(p, Math.round(n / p) * p) : n; }
  function pad(n, tot) { return String(n).padStart(String(tot).length, '0'); }
  function muatFoto(ids) {
    var perlu = ids.filter(function (id) { return id && fotoCache[id] === undefined; });
    var potong = []; for (var i = 0; i < perlu.length; i += 10) potong.push(perlu.slice(i, i + 10));
    return potong.reduce(function (p, c) { return p.then(function () { return T('file.getBanyak', { ids: c }, { diam: true, tanpaEpoch: true }).then(function (m) { c.forEach(function (id) { fotoCache[id] = m[id] || null; }); }); }); }, Promise.resolve());
  }
  function rowsPiagam() { try { return localStorage.getItem('studio_piagam') || ''; } catch (e) { return ''; } }
  function dataBaris(st, data) {
    var v = data.vars || {}, rows = data.rows || [];
    if (st.jenis === 'PIAGAM') rows = rowsPiagam().split('\n').map(function (l, i) { var a = l.split('|'); return { nama: (a[0] || '').trim(), keterangan: (a[1] || '').trim(), nomor: (a[2] || '').trim() || (String(i + 1).padStart(3, '0') + '/PGH/SDN-RG/' + new Date().getFullYear()), qr: (a[0] || '').trim() }; }).filter(function (r) { return r.nama; });
    return rows.map(function (r) { var o = {}; Object.keys(v).forEach(function (k) { o[k] = v[k]; }); Object.keys(r).forEach(function (k) { o[k] = r[k]; }); o.fotoUrl = r.foto ? fotoCache[r.foto] || '' : ''; return o; });
  }

  A.Router.daftar('studio', {
    judul: 'Studio Kartu & Dokumen',
    muat: function () { var st = A.HST().studio || {}, j = st.jenis || 'KARTU_SPMB'; return [['tpl.list', { jenis: j }], ['studio.data', { jenis: j }]]; },
    render: function (ctx) {
      var st = ctx.st; st.jenis = st.jenis || 'KARTU_SPMB'; st.sel = st.sel == null ? -1 : st.sel; st.contoh = st.contoh || 0;
      var def = this;
      return A.muatData(def, ctx).then(function (h) {
        var daftarTpl = h[0].template, data = h[1], aktif = data.template;
        if (!st.tpl || st.tpl.jenis !== st.jenis) {
          var t = aktif || null; st.tpl = { id: t ? t.id : '', jenis: st.jenis, nama: t ? t.nama : 'Desain bawaan', lebar: t ? t.lebar_mm : G.UK[st.jenis][0], tinggi: t ? t.tinggi_mm : G.UK[st.jenis][1], file_png: t ? t.file_png : '', fields: t ? ((function () { try { return JSON.parse(t.layout_json).fields; } catch (e) { return null; } })() || salin(G.BAWAAN[st.jenis])) : salin(G.BAWAAN[st.jenis]) };
          st.bgUrl = ''; st.sel = -1;
        }
        var semua = dataBaris(st, data);
        if (st.fStatus) semua = semua.filter(function (r) { return r.status === st.fStatus; });
        if (st.fJalur) semua = semua.filter(function (r) { return r.jalur === st.fJalur; });
        var N = semua.length; if (st.contoh >= N) st.contoh = 0;
        var prog = bacaProgres(st), batchAwal = bulatBatch(st.jenis, 50);
        if (!st.rentang || st.rentang.kunci !== kunciRentang(st)) { var b = prog ? prog.batch : batchAwal, d0 = prog && prog.selesai < N ? prog.selesai + 1 : 1; st.rentang = { kunci: kunciRentang(st), dari: Math.min(d0, Math.max(1, N)), sampai: Math.min(N, d0 + b - 1), batch: b, manual: false }; }
        var r = st.rentang, tpl = st.tpl, sel = st.sel >= 0 ? tpl.fields[st.sel] : null;
        var kunciOps = G.KUNCI[st.jenis].concat([['static', 'Teks bebas']]);
        ctx.el.innerHTML = '<div class="tab-admin" role="tablist">' + JENIS.map(function (j) { return '<button role="tab" data-jenis="' + j + '" class="' + (st.jenis === j ? 'aktif' : '') + '">' + esc(G.NAMA[j]) + '</button>'; }).join('') + '</div>' +
          '<div style="display:grid;gap:16px;grid-template-columns:1fr" class="studio-grid">' +
          '<div class="kartu kartu-pad"><div class="kartu-judul"><div><h3>Template</h3><small>' + G.UK[st.jenis][0] + ' × ' + G.UK[st.jenis][1] + ' mm' + (perLembar(st.jenis) > 1 ? ' · ' + perLembar(st.jenis) + ' per lembar A4' : ' · 1 per halaman') + '</small></div></div>' +
          '<div class="daftar-item"><button class="kartu item-baris" data-tpl="" style="text-align:left;box-shadow:none;' + (!tpl.id ? 'border-color:var(--emas)' : '') + '"><span class="thumb">' + ik('grid') + '</span><span class="tengah-isi"><b>Desain bawaan</b><small>Navy–emas, langsung siap cetak</small></span></button>' +
          daftarTpl.map(function (t) { return '<button class="kartu item-baris" data-tpl="' + t.id + '" style="text-align:left;box-shadow:none;' + (tpl.id === t.id ? 'border-color:var(--emas)' : '') + '"><span class="thumb">' + ik(t.file_png ? 'gambar' : 'grid') + '</span><span class="tengah-isi"><b>' + esc(t.nama) + '</b><small>' + (t.file_png ? 'Desain PNG' : 'Latar bawaan') + '</small></span>' + (t.aktif === 'YA' ? '<span class="lencana lencana-hijau">Aktif</span>' : '') + '</button>'; }).join('') + '</div>' +
          '<div class="baris" style="margin-top:12px"><button class="btn btn-garis btn-kecil" data-x="png">' + ik('unggah') + 'PNG baru</button><select class="input" id="tambah-kolom" style="max-width:200px;min-height:38px;padding:6px 10px"><option value="">+ Tambah kolom data</option>' + kunciOps.map(function (k) { return '<option value="' + k[0] + '">' + esc(k[1]) + '</option>'; }).join('') + '</select></div>' +
          '<div class="kotak-catatan kecil" style="margin-top:12px"><b>Desain di Canva:</b> ukuran persis ' + G.UK[st.jenis][0] + '×' + G.UK[st.jenis][1] + ' mm, ekspor PNG ≥ 2000 px. Kosongkan area nama, nomor, foto, dan QR.</div></div>' +
          '<div class="kartu kartu-pad"><div class="kartu-judul"><div><h3>Pratinjau & Tata Letak</h3><small>Seret kotak untuk memindah · tarik sudut kanan-bawah untuk mengubah ukuran</small></div><div class="baris" style="flex-wrap:nowrap"><button class="btn-mini" data-x="prev" aria-label="Contoh sebelumnya">' + ik('kiri') + '</button><small class="teks-2">' + (N ? (st.contoh + 1) + '/' + N : '0') + '</small><button class="btn-mini" data-x="next" aria-label="Contoh berikutnya">' + ik('kanan') + '</button></div></div>' +
          '<div id="wadah-kanvas" style="position:relative;margin:0 auto;max-width:' + (G.UK[st.jenis][0] > G.UK[st.jenis][1] ? '100%' : '360px') + '"><canvas id="kanvas" style="width:100%;height:auto;display:block;border-radius:8px;box-shadow:var(--bayang)"></canvas><div id="lapisan" style="position:absolute;inset:0"></div></div>' +
          '<div class="baris" style="margin-top:14px"><input class="input" id="nama-tpl" value="' + esc(tpl.nama) + '" style="flex:1;min-width:160px;min-height:40px;padding:8px 12px;border:1.5px solid var(--garis);border-radius:10px;background:var(--kartu)" aria-label="Nama template"><button class="btn btn-primer btn-kecil" data-x="simpan">' + ik('centang') + 'Simpan template</button>' + (tpl.id ? '<button class="btn btn-garis btn-kecil" data-x="aktif">Jadikan aktif</button><button class="btn-mini bahaya" data-x="hapus" aria-label="Hapus template">' + ik('hapus') + '</button>' : '') + '<button class="btn btn-hantu btn-kecil" data-x="bawaan">Tata letak bawaan</button></div></div>' +
          '<div class="kartu kartu-pad" id="panel-prop">' + panelProp(sel, kunciOps) + '</div>' +
          '<div class="kartu kartu-pad" id="panel-gen"><div class="kartu-judul"><div><h3>Generate</h3><small>' + N + ' data' + (perLembar(st.jenis) > 1 ? ' · ' + perLembar(st.jenis) + ' per lembar A4' : '') + '</small></div>' + ik('cetak') + '</div>' +
          (st.jenis === 'KARTU_SPMB' || st.jenis === 'LABEL_MAP' ? '<div class="form-grid" style="margin-bottom:12px"><div class="field"><label>Status</label><select id="f-status"><option value="">Semua status</option>' + ['Menunggu', 'Perlu Revisi', 'Terverifikasi', 'Diterima', 'Cadangan', 'Tidak Diterima'].map(function (s) { return '<option' + (st.fStatus === s ? ' selected' : '') + '>' + s + '</option>'; }).join('') + '</select></div><div class="field"><label>Jalur</label><select id="f-jalur"><option value="">Semua jalur</option>' + A.Sesi.boot.spmb.jalur.map(function (s) { return '<option' + (st.fJalur === s ? ' selected' : '') + '>' + esc(s) + '</option>'; }).join('') + '</select></div></div>' : '') +
          (st.jenis === 'PIAGAM' ? '<div class="field" style="margin-bottom:12px"><label for="piagam-data">Daftar penerima — satu baris: <code>Nama | Keterangan | Nomor (opsional)</code></label><textarea id="piagam-data" rows="5" placeholder="Aisyah Putri | Juara 1 Lomba Pidato Tingkat Kecamatan">' + esc(rowsPiagam()) + '</textarea></div>' : '') +
          (G.LEMBAR[st.jenis] ? '<details style="margin-bottom:12px"><summary class="kecil tebal" style="cursor:pointer">Pengaturan lembar A4 & koreksi printer</summary><div class="form-grid" style="margin-top:10px"><div class="field"><label>Geser X (mm)</label><input type="number" step="0.5" id="o-x" value="' + esc(st.offX || 0) + '"></div><div class="field"><label>Geser Y (mm)</label><input type="number" step="0.5" id="o-y" value="' + esc(st.offY || 0) + '"></div></div><button class="btn btn-garis btn-kecil" style="margin-top:10px" data-x="uji">' + ik('cetak') + 'Halaman uji cetak</button></details>' : '') +
          '<div id="panel-rentang">' + panelRentang(st, r, N, prog, semua) + '</div></div></div>';
        gaya();
        var kanvas = $('#kanvas', ctx.el), lap = $('#lapisan', ctx.el);
        var contoh = function () { return semua[st.contoh] || contohKosong(st.jenis, data.vars); };
        var siapBg = tpl.file_png && !st.bgUrl ? Q('file.get', { id: tpl.file_png }, { ttl: 6e5 }).then(function (f) { st.bgUrl = f.dataUrl; }).catch(function () { }) : Promise.resolve();
        var gambarUlang = function () {
          if (!kanvas.isConnected) return;
          var d = contoh(); var mf = d.foto && fotoCache[d.foto] === undefined ? muatFoto([d.foto]).then(function () { d.fotoUrl = fotoCache[d.foto] || ''; }) : Promise.resolve();
          return siapBg.then(function () { return mf; }).then(function () { var lebarPx = Math.max(240, (kanvas.parentElement.clientWidth || 360)); return G.gambar({ jenis: tpl.jenis, lebar: tpl.lebar, tinggi: tpl.tinggi, bgUrl: st.bgUrl, fields: tpl.fields }, d, { canvas: kanvas, pxPerMm: Math.min(12, lebarPx * 2 / tpl.lebar) }); }).then(gambarLapisan);
        };
        function gambarLapisan() {
          lap.innerHTML = tpl.fields.map(function (fd, i) { return '<div class="kotak-kolom' + (i === st.sel ? ' dipilih' : '') + '" data-i="' + i + '" style="left:' + fd.x + '%;top:' + fd.y + '%;width:' + fd.w + '%;height:' + fd.h + '%" title="' + esc(fd.key === 'static' ? 'Teks bebas' : fd.key) + '"><span class="label-kotak">' + esc(fd.key === 'static' ? 'teks' : fd.key) + '</span><span class="pegangan"></span></div>'; }).join('');
        }
        ctx.nanti(function () { gambarUlang(); if (D.fonts && D.fonts.ready) D.fonts.ready.then(gambarUlang); });
        var gr = I.debounce(gambarUlang, 60);
        lap.addEventListener('pointerdown', function (e) {
          var k = e.target.closest('.kotak-kolom'); if (!k) { st.sel = -1; $('#panel-prop', ctx.el).innerHTML = panelProp(null, kunciOps); gambarLapisan(); return; }
          var i = Number(k.dataset.i), fd = tpl.fields[i], ubah = e.target.classList.contains('pegangan'), rect = lap.getBoundingClientRect(), x0 = e.clientX, y0 = e.clientY, a = { x: fd.x, y: fd.y, w: fd.w, h: fd.h };
          if (st.sel !== i) { st.sel = i; $('#panel-prop', ctx.el).innerHTML = panelProp(fd, kunciOps); gambarLapisan(); k = $('.kotak-kolom[data-i="' + i + '"]', lap); }
          e.preventDefault(); lap.setPointerCapture(e.pointerId);
          var gerak = function (ev) {
            var dx = (ev.clientX - x0) / rect.width * 100, dy = (ev.clientY - y0) / rect.height * 100;
            if (ubah) { fd.w = Math.max(3, Math.min(100 - fd.x, a.w + dx)); fd.h = Math.max(2, Math.min(100 - fd.y, a.h + dy)); }
            else { fd.x = Math.max(0, Math.min(100 - fd.w, a.x + dx)); fd.y = Math.max(0, Math.min(100 - fd.h, a.y + dy)); }
            fd.x = Math.round(fd.x * 10) / 10; fd.y = Math.round(fd.y * 10) / 10; fd.w = Math.round(fd.w * 10) / 10; fd.h = Math.round(fd.h * 10) / 10;
            k.style.left = fd.x + '%'; k.style.top = fd.y + '%'; k.style.width = fd.w + '%'; k.style.height = fd.h + '%';
          };
          var lepas = function () { lap.removeEventListener('pointermove', gerak); lap.removeEventListener('pointerup', lepas); lap.removeEventListener('pointercancel', lepas); isiPosisi(); gr(); };
          lap.addEventListener('pointermove', gerak); lap.addEventListener('pointerup', lepas); lap.addEventListener('pointercancel', lepas);
        });
        function isiPosisi() { var fd = tpl.fields[st.sel]; if (!fd) return; ['x', 'y', 'w', 'h'].forEach(function (k) { var i = $('[data-p="' + k + '"]', ctx.el); if (i) i.value = fd[k]; }); }
        ctx.el.addEventListener('input', function (e) {
          var p = e.target.dataset.p; if (!p || st.sel < 0) return; var fd = tpl.fields[st.sel], v = e.target.type === 'checkbox' ? e.target.checked : e.target.value;
          if (['x', 'y', 'w', 'h', 'size', 'radius'].indexOf(p) > -1) v = Number(v) || 0;
          if (p === 'bg' && !e.target.closest('[data-p-bgon]') && !$('#bg-on', ctx.el).checked) return;
          fd[p] = v;
          if (p === 'key') { fd.shape = v === 'qr' ? 'qr' : v === 'foto' ? 'photo' : undefined; $('#panel-prop', ctx.el).innerHTML = panelProp(fd, kunciOps); }
          if (['x', 'y', 'w', 'h'].indexOf(p) > -1) gambarLapisan();
          gr();
        });
        ctx.el.addEventListener('change', function (e) {
          if (e.target.id === 'bg-on' && st.sel >= 0) { var fd = tpl.fields[st.sel]; if (e.target.checked) fd.bg = $('[data-p="bg"]', ctx.el).value || '#F2B233'; else delete fd.bg; gr(); }
          if (e.target.id === 'tambah-kolom' && e.target.value) { var key = e.target.value; tpl.fields.push(G.f(key, 10, 10, key === 'qr' || key === 'foto' ? 20 : 50, key === 'qr' || key === 'foto' ? 25 : 10, 5, key === 'qr' ? { shape: 'qr' } : key === 'foto' ? { shape: 'photo', radius: 4 } : key === 'static' ? { text: 'Teks bebas {{sekolah}}' } : {})); st.sel = tpl.fields.length - 1; e.target.value = ''; $('#panel-prop', ctx.el).innerHTML = panelProp(tpl.fields[st.sel], kunciOps); gambarUlang(); }
          if (e.target.id === 'f-status' || e.target.id === 'f-jalur') { st[e.target.id === 'f-status' ? 'fStatus' : 'fJalur'] = e.target.value; st.rentang = null; st.contoh = 0; A.Router.segarkanDiam(); }
          if (e.target.id === 'piagam-data') { try { localStorage.setItem('studio_piagam', e.target.value); } catch (er) { } st.rentang = null; A.Router.segarkanDiam(); }
          if (e.target.id === 'o-x' || e.target.id === 'o-y') { st[e.target.id === 'o-x' ? 'offX' : 'offY'] = Number(e.target.value) || 0; }
          if (e.target.dataset.r) { var rr = st.rentang; rr[e.target.dataset.r] = Math.max(1, Number(e.target.value) || 1); if (e.target.dataset.r === 'batch') { rr.batch = bulatBatch(st.jenis, rr.batch); rr.sampai = Math.min(N, rr.dari + rr.batch - 1); } rr.manual = e.target.dataset.r !== 'batch'; rr.sampai = Math.min(Math.max(rr.sampai, rr.dari), N); setTimeout(function () { $('#panel-rentang', ctx.el).innerHTML = panelRentang(st, rr, N, bacaProgres(st), semua); }, 0); }
        });
        ctx.el.addEventListener('click', function (e) {
          var b;
          if ((b = e.target.closest('[data-jenis]'))) { st.jenis = b.dataset.jenis; st.tpl = null; st.rentang = null; st.contoh = 0; return A.Router.tampilkan(); }
          if ((b = e.target.closest('[data-tpl]'))) { var id = b.dataset.tpl, t = daftarTpl.filter(function (x) { return x.id === id; })[0]; st.tpl = { id: t ? t.id : '', jenis: st.jenis, nama: t ? t.nama : 'Desain bawaan', lebar: t ? t.lebar_mm : G.UK[st.jenis][0], tinggi: t ? t.tinggi_mm : G.UK[st.jenis][1], file_png: t ? t.file_png : '', fields: t ? ((function () { try { return JSON.parse(t.layout_json).fields; } catch (er) { return null; } })() || salin(G.BAWAAN[st.jenis])) : salin(G.BAWAAN[st.jenis]) }; st.bgUrl = ''; st.sel = -1; return A.Router.segarkanDiam(); }
          if ((b = e.target.closest('[data-hapus-kolom]')) && st.sel >= 0) { tpl.fields.splice(st.sel, 1); st.sel = -1; $('#panel-prop', ctx.el).innerHTML = panelProp(null, kunciOps); return gambarUlang(); }
          if (!(b = e.target.closest('[data-x]'))) return;
          var x = b.dataset.x;
          if (x === 'prev' || x === 'next') { st.contoh = (st.contoh + (x === 'next' ? 1 : -1) + Math.max(1, N)) % Math.max(1, N); b.parentElement.querySelector('small').textContent = (N ? st.contoh + 1 : 0) + '/' + N; return gambarUlang(); }
          if (x === 'bawaan') { tpl.fields = salin(G.BAWAAN[st.jenis]); st.sel = -1; $('#panel-prop', ctx.el).innerHTML = panelProp(null, kunciOps); return gambarUlang(); }
          if (x === 'png') return M.pilihBerkas('image/png,image/jpeg').then(function (fs) {
            if (!fs[0]) return; UI.sibuk(b, true, 'Mengunggah…');
            return I.Berkas.kompres(fs[0], 3200, 3.5 * 1024 * 1024, 'image/png').then(function (hh) { return I.Berkas.keBase64(hh.blob).then(function (b64) { return T('file.unggah', { tujuan: 'studio', mime: 'image/png', base64: b64, nama: 'desain_' + st.jenis + '.png' }, { tanpaEpoch: true }); }); })
              .then(function (rr) { tpl.file_png = rr.fileId; st.bgUrl = URL.createObjectURL(fs[0]); if (!tpl.id) tpl.nama = 'Desain ' + G.NAMA[st.jenis]; return simpanTpl(); }).then(function () { UI.toast('Desain PNG diunggah & template disimpan.'); });
          }).catch(UI.galat).finally(function () { UI.sibuk(b, false); });
          if (x === 'simpan') { UI.sibuk(b, true, 'Menyimpan…'); return simpanTpl().then(function () { UI.toast('Template disimpan.'); }).catch(UI.galat).finally(function () { UI.sibuk(b, false); }); }
          if (x === 'aktif') return A.tulis('tpl.aktif', { id: tpl.id }).then(function () { UI.toast('Template dijadikan aktif.'); }).catch(UI.galat);
          if (x === 'hapus') return UI.konfirmasi({ judul: 'Hapus template?', ya: 'Hapus', bahaya: true }).then(function (y) { if (y) return A.tulis('tpl.hapus', { id: tpl.id }).then(function () { st.tpl = null; UI.toast('Template dihapus.'); }); }).catch(UI.galat);
          if (x === 'uji') return G.ujiCetak(st.jenis, { offsetX: st.offX, offsetY: st.offY }).then(function (doc) { doc.save('Uji_Cetak_' + st.jenis + '.pdf'); }).catch(UI.galat);
          if (x === 'gen' || x === 'lanjut' || x === 'semua' || x === 'pptx') {
            var rr = st.rentang, p = bacaProgres(st);
            if (x === 'lanjut' && p) { rr.dari = p.selesai + 1; rr.sampai = Math.min(N, rr.dari + rr.batch - 1); }
            if (x === 'semua') { rr.dari = 1; rr.sampai = N; }
            return generate(st, semua.slice(rr.dari - 1, rr.sampai), rr, N, x === 'pptx', b, ctx);
          }
          if (x === 'ulang') { simpanProgres(st, null); st.rentang = null; return A.Router.segarkanDiam(); }
        });
        function simpanTpl() {
          tpl.nama = $('#nama-tpl', ctx.el).value || tpl.nama;
          return A.tulis('tpl.save', { id: tpl.id, jenis: st.jenis, nama: tpl.nama, lebar_mm: tpl.lebar, tinggi_mm: tpl.tinggi, file_png: tpl.file_png, layout_json: { fields: tpl.fields } }, { segarkan: false }).then(function (row) { tpl.id = row.id; A.Router.segarkanDiam(); });
        }
      });
    }
  });
  function contohKosong(j, v) { var o = {}; Object.keys(v || {}).forEach(function (k) { o[k] = v[k]; }); o.nama = 'Nama Contoh'; o.no = 'SPMB-2027-001'; o.jalur = 'Domisili'; o.ttl = 'Tangerang, 14 Mei 2020'; o.jabatan = 'Guru Kelas 1'; o.kategori = 'Guru Kelas'; o.nip = 'NIP 19xxxxxxxx'; o.keterangan = 'Juara 1 Lomba Pidato'; o.nomor = '001/PGH/2027'; o.qr = 'CONTOH'; o.ortu = 'Budi'; return o; }
  function panelProp(fd, ops) {
    if (!fd) return '<div class="kartu-judul"><div><h3>Properti Kolom</h3><small>Klik salah satu kotak di pratinjau</small></div></div><p class="teks-2 kecil">Tambahkan kolom data dari daftar di panel Template, lalu atur posisinya di atas desain.</p>';
    var w = function (k, lbl, tipe, val, at) { return '<div class="field"><label>' + lbl + '</label><input data-p="' + k + '" type="' + (tipe || 'text') + '" value="' + esc(val == null ? '' : val) + '"' + (at || '') + '></div>'; };
    return '<div class="kartu-judul"><div><h3>Properti Kolom</h3><small>' + esc(fd.key) + '</small></div><button class="btn-mini bahaya" data-hapus-kolom aria-label="Hapus kolom">' + ik('hapus') + '</button></div><div class="form-grid">' +
      '<div class="field penuh"><label>Data</label><select data-p="key">' + ops.map(function (o) { return '<option value="' + o[0] + '"' + (fd.key === o[0] ? ' selected' : '') + '>' + esc(o[1]) + '</option>'; }).join('') + '</select></div>' +
      (fd.key === 'static' ? '<div class="field penuh"><label>Teks (boleh memakai {{variabel}})</label><textarea data-p="text" rows="2">' + esc(fd.text || '') + '</textarea></div>' : '') +
      (fd.shape ? (fd.shape === 'photo' ? w('radius', 'Sudut membulat', 'number', fd.radius || 4, ' min="0" max="50"') : '') : w('size', 'Ukuran huruf (% tinggi)', 'number', fd.size, ' step="0.2" min="1"') + w('color', 'Warna', 'color', fd.color || '#1A2238') +
        '<div class="field"><label>Huruf</label><select data-p="font"><option value="sans"' + (fd.font === 'sans' ? ' selected' : '') + '>Sans</option><option value="serif"' + (fd.font === 'serif' ? ' selected' : '') + '>Serif</option><option value="arab"' + (fd.font === 'arab' ? ' selected' : '') + '>Arab</option></select></div>' +
        '<div class="field"><label>Rata</label><select data-p="align"><option value="left"' + (fd.align === 'left' ? ' selected' : '') + '>Kiri</option><option value="center"' + (fd.align === 'center' ? ' selected' : '') + '>Tengah</option><option value="right"' + (fd.align === 'right' ? ' selected' : '') + '>Kanan</option></select></div>' +
        '<label class="cek"><input type="checkbox" data-p="bold"' + (fd.bold ? ' checked' : '') + '>Tebal</label><div class="field"><label class="cek" style="margin-bottom:6px"><input type="checkbox" id="bg-on"' + (fd.bg ? ' checked' : '') + '>Latar kotak</label><input data-p="bg" type="color" value="' + esc(fd.bg || '#F2B233') + '"></div>') +
      w('x', 'X (%)', 'number', fd.x, ' step="0.1"') + w('y', 'Y (%)', 'number', fd.y, ' step="0.1"') + w('w', 'Lebar (%)', 'number', fd.w, ' step="0.1"') + w('h', 'Tinggi (%)', 'number', fd.h, ' step="0.1"') + '</div>';
  }
  function panelRentang(st, r, N, prog, rows) {
    if (!N) return '<div class="kosong">' + ik('info') + (st.jenis === 'PIAGAM' ? 'Isi daftar penerima di atas.' : 'Tidak ada data untuk filter ini.') + '</div>';
    var pl = perLembar(st.jenis), saran = pl > 1 && r.batch % pl ? '<small class="teks-emas">Saran: batch kelipatan ' + pl + ' agar setiap lembar penuh.</small>' : '';
    var selesai = prog ? Math.min(prog.selesai, N) : 0, lanjutDari = selesai + 1, lanjutSampai = Math.min(N, lanjutDari + r.batch - 1);
    var labelUtama = (!r.manual && prog && r.dari === lanjutDari) ? 'Lanjutkan · Generate PDF no. ' + r.dari + '–' + r.sampai : 'Generate PDF no. ' + r.dari + '–' + r.sampai;
    return '<div class="baris antara kecil"><b>Rentang data</b><span class="teks-2">' + N + ' data' + (pl > 1 ? ' · ' + pl + ' per lembar A4' : '') + '</span></div>' +
      '<div class="form-grid" style="grid-template-columns:repeat(3,1fr);margin-top:8px"><div class="field"><label>Dari no.</label><input type="number" min="1" max="' + N + '" data-r="dari" value="' + r.dari + '"></div><div class="field"><label>Sampai no.</label><input type="number" min="1" max="' + N + '" data-r="sampai" value="' + r.sampai + '"></div><div class="field"><label>Per batch</label><input type="number" min="1" data-r="batch" value="' + r.batch + '"></div></div>' + saran +
      '<p class="teks-2 kecil" style="margin:8px 0">No. ' + r.dari + ' = ' + esc((rows[r.dari - 1] || {}).nama || '-') + ' · No. ' + r.sampai + ' = ' + esc((rows[r.sampai - 1] || {}).nama || '-') + '</p>' +
      '<div class="batang" style="margin:6px 0"><div class="trek"><div class="isi-b" style="width:' + (selesai / N * 100) + '%;background:var(--emas)"></div></div></div>' +
      '<p class="kecil teks-2" style="margin:0 0 10px">' + (prog ? 'Terakhir dibuat: no. ' + prog.dari + '–' + prog.sampai + ' dari ' + N + (selesai < N ? ' · berikutnya no. ' + lanjutDari + '–' + lanjutSampai + '.' : ' · semua selesai.') : 'Belum ada yang dibuat untuk filter ini.') + '</p>' +
      '<div class="baris"><button class="btn btn-emas btn-kecil" data-x="gen">' + ik('unduh') + esc(labelUtama) + '</button>' + (r.manual && prog && selesai < N ? '<button class="btn btn-garis btn-kecil" data-x="lanjut">Lanjutkan ' + lanjutDari + '–' + lanjutSampai + '</button>' : '') +
      '<button class="btn btn-garis btn-kecil" data-x="semua">Semua 1–' + N + '</button>' + (st.jenis === 'PIAGAM' || st.jenis === 'SLIDE_PTK' ? '<button class="btn btn-garis btn-kecil" data-x="pptx">' + ik('layar') + 'PPTX ' + r.dari + '–' + r.sampai + '</button>' : '') + (prog ? '<button class="btn btn-hantu btn-kecil" data-x="ulang">' + ik('segar') + 'Ulang dari awal</button>' : '') + '</div><div id="indikator" class="kecil teks-2" style="margin-top:8px"></div>';
  }
  function generate(st, rows, r, N, sebagaiPptx, btn, ctx) {
    if (!rows.length) return UI.toast('Rentang kosong.', 'info');
    var tpl = st.tpl, ind = $('#indikator', ctx.el), nama = G.NAMA[st.jenis].replace(/[^\w\s]/g, '').trim() + (r.dari === 1 && r.sampai === N ? '' : ' (' + pad(r.dari, N) + '-' + pad(r.sampai, N) + ')');
    UI.sibuk(btn, true, 'Menyiapkan…');
    var ids = rows.map(function (x) { return x.foto; }).filter(Boolean);
    return muatFoto(ids).then(function () {
      rows.forEach(function (x) { x.fotoUrl = x.foto ? fotoCache[x.foto] || '' : ''; });
      var bgP = tpl.file_png && !st.bgUrl ? Q('file.get', { id: tpl.file_png }).then(function (f) { st.bgUrl = f.dataUrl; }) : Promise.resolve();
      return bgP;
    }).then(function () {
      var t = { jenis: tpl.jenis, lebar: tpl.lebar, tinggi: tpl.tinggi, bgUrl: st.bgUrl, fields: tpl.fields };
      var prog = function (i, n) { if (ind) ind.textContent = 'Membuat ' + (r.dari + i - 1) + ' (' + i + '/' + n + ')…'; };
      return sebagaiPptx ? G.pptx(t, rows, prog).then(function (pres) { return pres.writeFile({ fileName: nama + '.pptx' }); }) : G.pdf(t, rows, { offsetX: st.offX, offsetY: st.offY }, prog).then(function (doc) { doc.save(nama + '.pdf'); });
    }).then(function () {
      var lama = bacaProgres(st), p = { dari: r.dari, sampai: r.sampai, batch: r.batch, selesai: Math.max(r.sampai, lama ? lama.selesai : 0), akhir: N };
      simpanProgres(st, p);
      if (r.sampai < N) { r.dari = r.sampai + 1; r.sampai = Math.min(N, r.dari + r.batch - 1); }
      r.manual = false;
      UI.toast(nama + (sebagaiPptx ? '.pptx' : '.pdf') + ' diunduh.');
      T('pendaftar.catatEkspor', { format: sebagaiPptx ? 'pptx' : 'pdf', jumlah: rows.length, filter: 'Studio ' + st.jenis }, { diam: true, tanpaEpoch: true }).catch(function () { });
      A.Router.segarkanDiam();
    }).catch(function (e) { UI.galat(e); }).finally(function () { UI.sibuk(btn, false); if (ind) ind.textContent = ''; });
  }
  function gaya() {
    if ($('#gaya-studio')) return;
    var s = D.createElement('style'); s.id = 'gaya-studio';
    s.textContent = '@media(min-width:1180px){.studio-grid{grid-template-columns:300px 1fr 300px !important}.studio-grid #panel-gen{grid-column:1/-1}}' +
      '.kotak-kolom{position:absolute;border:1.5px dashed rgba(242,90,54,.85);border-radius:4px;cursor:move;touch-action:none;background:rgba(242,178,51,.06)}.kotak-kolom.dipilih{border:2px solid #F2B233;background:rgba(242,178,51,.14);z-index:2}' +
      '.kotak-kolom .label-kotak{position:absolute;top:-17px;left:-1px;font-size:10px;font-weight:700;background:#0B1F4B;color:#fff;padding:0 5px;border-radius:3px;white-space:nowrap;pointer-events:none}.kotak-kolom .pegangan{position:absolute;right:-6px;bottom:-6px;width:13px;height:13px;border-radius:3px;background:#F2B233;border:2px solid #fff;cursor:nwse-resize}';
    D.head.appendChild(s);
  }
})(window, document);
