/* ==========================================================================
   admin-tambahan.js (v1.1) — Peserta Didik, Penerima PIP (+ captcha),
   Arsip Surat (SKBM & Surat Keterangan Aktif Mengajar, PDF + Word).
   Halaman baru; halaman lama tidak diubah.
   ========================================================================== */
(function (W, D) {
  'use strict';
  var I = W.Inti, A = W.Admin, $ = I.$, $$ = I.$$, esc = I.esc, ik = I.ik, UI = I.UI, Q = I.Q, T = I.T, Form = I.Form;
  var Router = A.Router, Sesi = A.Sesi, muatData = A.muatData, tulis = A.tulis;
  I.aksiBaca('siswa.list pip.list pip.captchaContoh arsip.data arsip.pratinjau arsip.unduh');

  /* ------------------------------------------------------------ helper */
  function tabs(st, daftar) { return '<div class="tab-admin" role="tablist">' + daftar.map(function (t) { return '<button role="tab" data-tab="' + t[0] + '" class="' + (st.tab === t[0] ? 'aktif' : '') + '" aria-selected="' + (st.tab === t[0]) + '">' + (t[2] ? ik(t[2]) : '') + esc(t[1]) + '</button>'; }).join('') + '</div>'; }
  function pasangTab(ctx) { $$('[data-tab]', ctx.el).forEach(function (b) { b.onclick = function () { ctx.st.tab = b.dataset.tab; Router.segarkanDiam(); }; }); }
  function kartu(judul, sub, isi, aksi, kelas) { return '<div class="kartu kartu-pad ' + (kelas || '') + '"><div class="kartu-judul"><div><h3>' + judul + '</h3>' + (sub ? '<small>' + sub + '</small>' : '') + '</div>' + (aksi || '') + '</div>' + isi + '</div>'; }
  function kpi(ikon, nilai, label) { return '<div class="kartu kpi" style="cursor:default"><div class="atas"><span class="ikon">' + ik(ikon) + '</span></div><b>' + esc(nilai) + '</b><small>' + esc(label) + '</small></div>'; }
  function galatForm(el, e) { if (e && e.fields) Form.galat(el, e.fields); UI.galat(e); }
  function modalForm(o) {
    return UI.modal({ judul: o.judul, sub: o.sub, lebar: o.lebar || 680, isi: '<form class="f-modal" novalidate>' + Form.render(o.spec, o.nilai || {}) + '</form>',
      tombol: [{ label: 'Batal', aksi: function (el, t) { t(); } }, { label: 'Simpan', kelas: 'btn-primer', aksi: function (el, t, b) {
        var v = Form.baca($('.f-modal', el)); UI.sibuk(b, true, 'Menyimpan…');
        Promise.resolve(o.simpan(v)).then(function () { t(); UI.toast(o.pesan || 'Tersimpan.'); }).catch(function (e) { UI.sibuk(b, false); galatForm(el, e); });
      } }] });
  }
  function pilihBerkas(accept) { return new Promise(function (ok) { var i = D.createElement('input'); i.type = 'file'; i.accept = accept; i.onchange = function () { ok(i.files[0] || null); }; i.click(); }); }
  function rp(n) { n = Number(n) || 0; return n ? 'Rp ' + n.toLocaleString('id-ID') : '-'; }
  function rpRingkas(n) { n = Number(n) || 0; return n >= 1e9 ? 'Rp ' + (n / 1e9).toFixed(1).replace('.', ',') + ' M' : n >= 1e6 ? 'Rp ' + (n / 1e6).toFixed(1).replace('.', ',') + ' jt' : rp(n); }
  function urutRombel(a, b) { return String(a).localeCompare(String(b), 'id', { numeric: true }); }

  /* ---------- Excel: baca, petakan kolom berdasarkan NAMA header (urutan kolom bebas) ---------- */
  function normKepala(s) { return String(s == null ? '' : s).toLowerCase().replace(/[._:()\-]/g, ' ').replace(/\s+/g, ' ').trim(); }
  function nilaiSel(v) {
    if (v instanceof Date) { var d = new Date(v.getTime() - v.getTimezoneOffset() * 60000); return d.toISOString().slice(0, 10); }
    if (typeof v === 'number') return Math.abs(v) >= 1e9 ? v.toLocaleString('fullwide', { useGrouping: false }) : String(v);
    return v == null ? '' : String(v).replace(/^'/, '').trim();
  }
  function bacaExcel(file) {
    return I.muatLib('xlsx').then(function (X) {
      return file.arrayBuffer().then(function (buf) {
        var wb = X.read(buf, { type: 'array', cellDates: true }), ws = wb.Sheets[wb.SheetNames[0]];
        return X.utils.sheet_to_json(ws, { header: 1, raw: true, defval: '' });
      });
    });
  }
  function petakan(baris, ALIAS, tambahan) {
    var peta = {}; Object.keys(ALIAS).forEach(function (k) { ALIAS[k].forEach(function (a) { peta[a] = k; }); });
    var kepala = -1, kolom = null;
    for (var r = 0; r < Math.min(25, baris.length); r++) {
      var m = {}, n = 0; baris[r].forEach(function (h, i) { var k = peta[normKepala(h)]; if (k && m[k] === undefined) { m[k] = i; n++; } });
      if (n >= 3 && m.nama !== undefined) { kepala = r; kolom = m; break; }
    }
    if (kepala < 0) throw new Error('Baris judul kolom tidak ditemukan. Pastikan ada kolom "Nama" dan minimal dua kolom lain (mis. NISN, NIK).');
    var ext = {}; if (tambahan) baris[kepala].forEach(function (h, i) { var k = normKepala(h); if (tambahan.indexOf(k) > -1) ext[k] = i; });
    var data = baris.slice(kepala + 1).filter(function (b) { return b.some(function (x) { return String(x).trim() !== ''; }); }).map(function (b) {
      var o = {}; Object.keys(kolom).forEach(function (k) { o[k] = nilaiSel(b[kolom[k]]); });
      o.__ext = {}; Object.keys(ext).forEach(function (k) { o.__ext[k] = nilaiSel(b[ext[k]]); });
      return o;
    });
    return { data: data, kolom: Object.keys(kolom), kepala: kepala + 1 };
  }
  function unduhXlsx(nama, lembar, kepala, baris, lebar) {
    return I.muatLib('xlsx').then(function (X) {
      var ws = X.utils.aoa_to_sheet([kepala].concat(baris)); ws['!cols'] = (lebar || kepala.map(function () { return 16; })).map(function (w) { return { wch: w }; });
      var wb = X.utils.book_new(); X.utils.book_append_sheet(wb, ws, lembar); X.writeFile(wb, nama);
    });
  }
  function ringkasImpor(h) {
    return '<div class="grid-kpi" style="grid-template-columns:repeat(3,1fr);margin-bottom:12px">' + kpi('tambah', h.tambah, 'baris baru') + kpi('ubah', h.ubah, 'diperbarui') + kpi('info', h.lewat, 'dilewati / sama') + '</div>' +
      (h.galat.length ? '<div class="kotak-catatan kecil"><b>Baris yang dilewati karena data tidak valid:</b><ul style="margin:6px 0 0;padding-left:18px">' + h.galat.slice(0, 12).map(function (g) { return '<li>Baris ' + g.baris + ' (' + esc(g.nama) + '): ' + esc(g.pesan) + '</li>'; }).join('') + '</ul>' + (h.galat.length > 12 ? '<div>…dan ' + (h.galat.length - 12) + ' lainnya.</div>' : '') + '</div>' : '');
  }
  /* alur impor: baca → petakan → dry-run (pratinjau) → konfirmasi → impor */
  function alurImpor(o) {   // { judul, aksi, ALIAS, tambahan, olah(rows, nilaiForm), formTambahan, sesudah }
    return pilihBerkas('.xlsx,.xls,.csv').then(function (file) {
      if (!file) return;
      return bacaExcel(file).then(function (baris) {
        var p = petakan(baris, o.ALIAS, o.tambahan);
        if (!p.data.length) throw new Error('Tidak ada baris data di bawah judul kolom.');
        var m = UI.modal({ judul: o.judul, sub: file.name, lebar: 720, isi: '<p class="teks-2 kecil">Judul kolom ditemukan di baris ' + p.kepala + '. Kolom terbaca: <b>' + esc(p.kolom.join(', ')) + '</b>. ' + p.data.length + ' baris data.</p>' +
          (o.formTambahan ? '<form class="f-impor" novalidate>' + Form.render(o.formTambahan) + '</form>' : '') + '<div class="hasil-impor"><div class="kerangka" style="height:90px"></div></div>',
          tombol: [{ label: 'Batal', aksi: function (el, t) { t(); } }, { label: 'Impor sekarang', kelas: 'btn-primer', aksi: function (el, t, b) {
            UI.sibuk(b, true, 'Mengimpor…');
            T(o.aksi, { rows: kirim(el) }, { batasMs: 280000 }).then(function (h) { t(); UI.toast(h.tambah + ' baris baru, ' + h.ubah + ' diperbarui.'); if (o.sesudah) o.sesudah(); }).catch(function (e) { UI.sibuk(b, false); UI.galat(e); });
          } }] });
        var kirim = function (el) { var v = o.formTambahan ? Form.baca($('.f-impor', el)) : {}; return o.olah ? o.olah(p.data, v) : p.data; };
        var uji = function () { var el = m.el; T(o.aksi, { rows: kirim(el), dryRun: true }, { batasMs: 120000 }).then(function (h) { $('.hasil-impor', el).innerHTML = '<p class="kecil" style="margin:12px 0 8px"><b>Uji coba (belum disimpan):</b></p>' + ringkasImpor(h); }).catch(function (e) { $('.hasil-impor', el).innerHTML = '<div class="kotak-catatan">' + esc(e.message) + '</div>'; }); };
        uji(); if (o.formTambahan) $('.f-impor', m.el).addEventListener('change', uji);
      });
    }).catch(UI.galat);
  }

  /* ====================================================================== PESERTA DIDIK */
  var ALIAS_SISWA = {
    nisn: ['nisn'], nis: ['nis', 'nipd', 'no induk', 'nomor induk', 'nis lokal'], nama: ['nama', 'nama siswa', 'nama peserta didik', 'nama lengkap', 'nama pd'],
    jk: ['jk', 'l/p', 'l p', 'jenis kelamin', 'kelamin'], tempat_lahir: ['tempat lahir', 'tmp lahir'], tanggal_lahir: ['tanggal lahir', 'tgl lahir'],
    nik: ['nik', 'nik siswa', 'no nik'], no_kk: ['no kk', 'nomor kk', 'kk', 'no kartu keluarga', 'nomor kartu keluarga'], alamat: ['alamat', 'alamat rumah', 'alamat jalan'],
    rombel: ['rombel', 'kelas', 'rombel saat ini', 'rombongan belajar', 'nama rombel'], status: ['status', 'status siswa']
  };
  var KOLOM_SISWA = [['nisn', 'NISN'], ['nis', 'NIS'], ['nama', 'Nama Siswa'], ['jk', 'L/P'], ['tempat_lahir', 'Tempat Lahir'], ['tanggal_lahir', 'Tanggal Lahir'], ['nik', 'NIK'], ['no_kk', 'No. KK'], ['alamat', 'Alamat Rumah'], ['rombel', 'Rombel/Kelas'], ['status', 'Status']];
  function specSiswa(status) {
    return [{ k: 'nama', label: 'Nama siswa', wajib: true, lebar: 'penuh' }, { k: 'nisn', label: 'NISN', ph: '10 digit', attr: ' inputmode="numeric" maxlength="10"' }, { k: 'nis', label: 'NIS', attr: ' maxlength="20"' },
      { k: 'jk', label: 'Jenis kelamin', tipe: 'select', opsi: [['L', 'L — Laki-laki'], ['P', 'P — Perempuan']], wajib: true }, { k: 'rombel', label: 'Rombel/Kelas', wajib: true, ph: 'mis. 1.A', bantuan: '"1A", "1 a", "Kelas 1 A" otomatis jadi 1.A' },
      { k: 'tempat_lahir', label: 'Tempat lahir' }, { k: 'tanggal_lahir', label: 'Tanggal lahir', tipe: 'date' },
      { k: 'nik', label: 'NIK', ph: '16 digit', attr: ' inputmode="numeric" maxlength="16"' }, { k: 'no_kk', label: 'No. KK', ph: '16 digit', attr: ' inputmode="numeric" maxlength="16"' },
      { k: 'alamat', label: 'Alamat rumah', tipe: 'textarea', baris: 2 }, { k: 'status', label: 'Status', tipe: 'select', opsi: status }];
  }
  Router.daftar('siswa', {
    judul: 'Peserta Didik', kerangka: 'tabel',
    muat: function () { return [['siswa.list', {}], ['pengaturan.get', {}]]; },
    render: function (ctx) {
      var st = ctx.st; st.f = st.f || { status: 'Aktif' }; st.hal = st.hal || 1; st.pilih = st.pilih || {};
      return muatData(this, ctx).then(function (h) {
        var S = h[0], rows = S.rows, rk = S.rekap, publikAktif = h[1].config.siswa_publik_aktif !== 'TIDAK', f = st.f, q = String(f.q || '').toLowerCase();
        var rombelAda = []; rows.forEach(function (r) { if (r.rombel && rombelAda.indexOf(r.rombel) < 0) rombelAda.push(r.rombel); }); rombelAda.sort(urutRombel);
        var tampil = rows.filter(function (r) { return (!f.rombel || r.rombel === f.rombel) && (!f.jk || r.jk === f.jk) && (!f.status || (r.status || 'Aktif') === f.status) && (!q || [r.nama, r.nisn, r.nis, r.nik].join(' ').toLowerCase().indexOf(q) > -1); });
        var PER = 100, hal = Math.min(st.hal, Math.max(1, Math.ceil(tampil.length / PER))), potong = tampil.slice((hal - 1) * PER, hal * PER), nPilih = Object.keys(st.pilih).filter(function (k) { return st.pilih[k]; }).length;
        ctx.el.innerHTML = '<div class="tumpuk">' +
          '<div class="grid-kpi">' + kpi('topi', rk.total.jumlah, 'Siswa aktif') + kpi('user', rk.total.L, 'Laki-laki (L)') + kpi('user', rk.total.P, 'Perempuan (P)') + kpi('grid', rk.rombel.length, 'Rombel') + kpi('users', rows.length, 'Semua data') + kpi('globe', publikAktif ? 'Tampil' : 'Disembunyikan', 'Rekap di beranda') + '</div>' +
          '<div class="kartu"><div class="bilah-alat"><label class="kotak-cari field" style="max-width:none;margin:0;flex:2 1 240px">' + ik('cari') + '<input type="search" id="sw-q" placeholder="Cari nama, NISN, NIS, NIK…" value="' + esc(f.q || '') + '" aria-label="Cari siswa"></label>' +
          '<select id="sw-rombel" aria-label="Rombel"><option value="">Semua rombel</option>' + rombelAda.map(function (r) { return '<option' + (f.rombel === r ? ' selected' : '') + '>' + esc(r) + '</option>'; }).join('') + '</select>' +
          '<select id="sw-jk" aria-label="Jenis kelamin"><option value="">L & P</option><option value="L"' + (f.jk === 'L' ? ' selected' : '') + '>Laki-laki</option><option value="P"' + (f.jk === 'P' ? ' selected' : '') + '>Perempuan</option></select>' +
          '<select id="sw-status" aria-label="Status"><option value="">Semua status</option>' + S.status.map(function (s) { return '<option' + (f.status === s ? ' selected' : '') + '>' + s + '</option>'; }).join('') + '</select>' +
          '<span class="dorong"></span><button class="btn btn-primer btn-kecil" data-x="tambah">' + ik('tambah') + 'Tambah</button><button class="btn btn-garis btn-kecil" data-x="impor">' + ik('unggah') + 'Impor Excel</button>' +
          '<button class="btn btn-garis btn-kecil" data-x="ekspor">' + ik('unduh') + 'Ekspor</button><button class="btn-mini" data-x="templat" title="Unduh templat Excel" aria-label="Templat Excel">' + ik('berkas') + '</button></div>' +
          '<div class="tabel-gulir"><table class="tabel-admin" style="font-size:13.5px"><thead><tr><th><input type="checkbox" id="sw-semua" aria-label="Pilih semua"></th><th>No</th>' + KOLOM_SISWA.map(function (k) { return '<th>' + k[1] + '</th>'; }).join('') + '<th></th></tr></thead><tbody>' +
          (potong.length ? potong.map(function (r, i) {
            return '<tr' + (st.pilih[r.id] ? ' class="dipilih"' : '') + ' data-id="' + r.id + '"><td><input type="checkbox" data-pilih="' + r.id + '"' + (st.pilih[r.id] ? ' checked' : '') + ' aria-label="Pilih ' + esc(r.nama) + '"></td><td class="teks-2">' + ((hal - 1) * PER + i + 1) + '</td>' +
              '<td class="mono">' + esc(r.nisn || '-') + '</td><td>' + esc(r.nis || '-') + '</td><td style="min-width:180px"><b>' + esc(r.nama) + '</b></td><td>' + esc(r.jk) + '</td><td>' + esc(r.tempat_lahir || '-') + '</td><td style="white-space:nowrap">' + esc(r.tanggal_lahir ? I.tgl(r.tanggal_lahir) : '-') + '</td>' +
              '<td class="mono" style="color:inherit;font-weight:500">' + esc(r.nik || '-') + '</td><td class="mono" style="color:inherit;font-weight:500">' + esc(r.no_kk || '-') + '</td><td style="min-width:200px">' + esc(r.alamat || '-') + '</td><td><b>' + esc(r.rombel) + '</b></td><td>' + UI.lencana(r.status || 'Aktif') + '</td>' +
              '<td><div class="sel-aksi"><button class="btn-mini" data-ubah="' + r.id + '" aria-label="Ubah">' + ik('ubah') + '</button><button class="btn-mini bahaya" data-hapus="' + r.id + '" aria-label="Hapus">' + ik('hapus') + '</button></div></td></tr>';
          }).join('') : '<tr><td colspan="14" class="tengah teks-2" style="padding:28px">' + (rows.length ? 'Tidak ada siswa sesuai filter.' : 'Belum ada data peserta didik. Klik <b>Impor Excel</b> (ekspor Dapodik) atau <b>Tambah</b>.') + '</td></tr>') +
          '</tbody></table></div>' +
          '<div class="baris antara" style="padding:10px 12px"><small class="teks-2">' + tampil.length + ' siswa sesuai filter' + (tampil.length > PER ? ' · halaman ' + hal + ' dari ' + Math.ceil(tampil.length / PER) : '') + '</small><div class="baris">' + (hal > 1 ? '<button class="btn btn-garis btn-kecil" data-hal="' + (hal - 1) + '">‹ Sebelumnya</button>' : '') + (hal * PER < tampil.length ? '<button class="btn btn-garis btn-kecil" data-hal="' + (hal + 1) + '">Berikutnya ›</button>' : '') + '</div></div></div>' +
          (nPilih ? '<div class="bilah-massal"><b>' + nPilih + ' dipilih</b><span class="dorong"></span><button class="btn btn-emas btn-kecil" data-x="pindah">' + ik('geser') + 'Pindah rombel</button><button class="btn btn-garis btn-kecil" style="color:#fff;border-color:rgba(255,255,255,.4)" data-x="status">Ubah status</button><button class="btn btn-garis btn-kecil" style="color:#fff;border-color:rgba(255,255,255,.4)" data-x="hapusMassal">' + ik('hapus') + 'Hapus</button><button class="btn-mini" data-x="batal" aria-label="Batal pilih">' + ik('x') + '</button></div>' : '') +
          '<div class="grid-2">' + kartu('Rekap per Rombel', 'Inilah yang tampil di beranda (hanya status Aktif, tanpa data pribadi)',
            '<div style="overflow:auto"><table class="tabel-admin"><thead><tr><th>Rombel</th><th>L</th><th>P</th><th>Jumlah</th></tr></thead><tbody>' + rk.rombel.map(function (r) { return '<tr style="cursor:default"><td><b>' + esc(r.rombel) + '</b></td><td>' + r.L + '</td><td>' + r.P + '</td><td><b>' + r.jumlah + '</b></td></tr>'; }).join('') +
            '<tr style="cursor:default;background:var(--krem)"><td><b>Total</b></td><td><b>' + rk.total.L + '</b></td><td><b>' + rk.total.P + '</b></td><td><b>' + rk.total.jumlah + '</b></td></tr></tbody></table></div>') +
          kartu('Informasi Publik', 'Data pribadi (NIK, No. KK, alamat, tanggal lahir) tidak pernah dikirim ke beranda.',
            '<label class="saklar"><input type="checkbox" id="sw-publik"' + (publikAktif ? ' checked' : '') + '><span class="saklar-jalur"></span><span><b>Tampilkan rekap peserta didik di beranda</b><small>Daftar rombel, jumlah L/P per rombel, dan total siswa.</small></span></label>' +
            '<div class="kotak-catatan kecil" style="margin-top:14px">Impor dari Dapodik: buka <b>Dapodik → Peserta Didik → Unduh (Excel)</b>, lalu unggah berkasnya di sini. Kolom dicocokkan dari nama judul (NISN, NIPD/NIS, Nama, JK, Tempat Lahir, Tanggal Lahir, NIK, No KK, Alamat, Rombel Saat Ini). Impor aman diulang: siswa yang sama diperbarui, bukan digandakan.</div>') + '</div></div>';

        var el = ctx.el, terap = I.debounce(function () { st.f = { q: $('#sw-q', el).value, rombel: $('#sw-rombel', el).value, jk: $('#sw-jk', el).value, status: $('#sw-status', el).value }; st.hal = 1; Router.segarkanDiam(); }, 300);
        ['sw-q', 'sw-rombel', 'sw-jk', 'sw-status'].forEach(function (id) { $('#' + id, el).addEventListener(id === 'sw-q' ? 'input' : 'change', terap); });
        var semua = $('#sw-semua', el); semua.checked = potong.length > 0 && potong.every(function (r) { return st.pilih[r.id]; });
        semua.onchange = function () { potong.forEach(function (r) { st.pilih[r.id] = semua.checked; }); Router.segarkanDiam(); };
        $('#sw-publik', el).onchange = function (e) { var on = e.target.checked; tulis('pengaturan.simpan', { kv: { siswa_publik_aktif: on ? 'YA' : 'TIDAK' } }).then(function () { UI.toast(on ? 'Rekap tampil di beranda.' : 'Rekap disembunyikan dari beranda.'); }).catch(function (er) { e.target.checked = !on; UI.galat(er); }); };
        var dipilih = function () { return Object.keys(st.pilih).filter(function (k) { return st.pilih[k]; }); };
        var form = function (r) { modalForm({ judul: r ? 'Ubah Peserta Didik' : 'Tambah Peserta Didik', nilai: r || { status: 'Aktif', rombel: f.rombel || '' }, spec: specSiswa(S.status), simpan: function (v) { if (r) v.id = r.id; return tulis('siswa.simpan', { row: v }); } }); };
        el.addEventListener('change', function (e) { var c = e.target.closest('[data-pilih]'); if (c) { st.pilih[c.dataset.pilih] = c.checked; Router.segarkanDiam(); } });
        el.addEventListener('click', function (e) {
          var b = e.target.closest('[data-x],[data-ubah],[data-hapus],[data-hal]'); if (!b) return;
          var cari = function (id) { return rows.filter(function (r) { return r.id === id; })[0]; };
          if (b.dataset.hal) { st.hal = Number(b.dataset.hal); return Router.segarkanDiam(); }
          if (b.dataset.ubah) return form(cari(b.dataset.ubah));
          if (b.dataset.hapus) { var r = cari(b.dataset.hapus); return UI.konfirmasi({ judul: 'Hapus data siswa?', pesan: 'Data <b>' + esc(r.nama) + '</b> (' + esc(r.rombel) + ') dihapus permanen. Untuk siswa pindah, sebaiknya ubah status menjadi Mutasi.', ya: 'Hapus', bahaya: true }).then(function (y) { if (y) return tulis('siswa.hapus', { ids: [r.id] }).then(function () { UI.toast('Data dihapus.'); }); }).catch(UI.galat); }
          var x = b.dataset.x;
          if (x === 'tambah') return form(null);
          if (x === 'batal') { st.pilih = {}; return Router.segarkanDiam(); }
          if (x === 'templat') return unduhXlsx('Templat_Peserta_Didik.xlsx', 'Peserta Didik', KOLOM_SISWA.map(function (k) { return k[1]; }), [['0151234567', '1001', 'CONTOH NAMA SISWA', 'L', 'Tangerang', '2016-07-15', '3603120000000001', '3603120000000002', 'Kp. Rawa Gempol RT 001/002 Desa Gempol Sari', '1.A', 'Aktif']], [13, 8, 28, 5, 14, 13, 19, 19, 40, 12, 9]).catch(UI.galat);
          if (x === 'ekspor') { var isi = tampil.map(function (r) { return KOLOM_SISWA.map(function (k) { return r[k[0]] || ''; }); }); UI.sibuk(b, true); return unduhXlsx('Peserta_Didik_' + I.hariIni() + '.xlsx', 'Peserta Didik', KOLOM_SISWA.map(function (k) { return k[1]; }), isi, [13, 8, 28, 5, 14, 13, 19, 19, 40, 12, 9]).then(function () { T('siswa.catat', { format: 'xlsx', jumlah: isi.length }, { diam: true }).catch(function () { }); UI.toast(isi.length + ' baris diekspor.'); }).catch(UI.galat).finally(function () { UI.sibuk(b, false); }); }
          if (x === 'impor') return alurImpor({ judul: 'Impor Peserta Didik', aksi: 'siswa.impor', ALIAS: ALIAS_SISWA, tambahan: ['rt', 'rw', 'dusun', 'kelurahan', 'desa', 'desa/kelurahan', 'kecamatan'],
            olah: function (data) { return data.map(function (o) { var e2 = o.__ext || {}, rtrw = [e2.rt, e2.rw].filter(String).join('/'), tambah = [rtrw ? 'RT/RW ' + rtrw : '', e2.dusun, e2.kelurahan || e2.desa || e2['desa/kelurahan'], e2.kecamatan ? 'Kec. ' + e2.kecamatan : ''].filter(String).join(', ');
              var r = {}; Object.keys(o).forEach(function (k) { if (k !== '__ext') r[k] = o[k]; }); if (tambah) r.alamat = [r.alamat, tambah].filter(String).join(', '); return r; }); },
            sesudah: function () { Q('siswa.list', {}, { paksa: true }).then(function () { Router.segarkanDiam(); }); } });
          var ids = dipilih();
          if (x === 'pindah') return UI.konfirmasi({ judul: 'Pindah rombel', pesan: ids.length + ' siswa dipindahkan ke rombel:', isiTambahan: '<div class="field" style="margin-top:10px"><input id="m-rombel" placeholder="mis. 2.A" list="m-rombel-l"><datalist id="m-rombel-l">' + rombelAda.map(function (r) { return '<option value="' + esc(r) + '">'; }).join('') + '</datalist></div>', ya: 'Pindahkan', ambil: function (m) { var v = $('#m-rombel', m).value.trim(); return v || null; } })
            .then(function (v) { if (v) return tulis('siswa.status', { ids: ids, rombel: v }).then(function (r) { st.pilih = {}; UI.toast(r.diubah + ' siswa dipindah ke ' + v + '.'); }); }).catch(UI.galat);
          if (x === 'status') return UI.konfirmasi({ judul: 'Ubah status', pesan: ids.length + ' siswa diubah statusnya menjadi:', isiTambahan: '<div class="field" style="margin-top:10px"><select id="m-status">' + S.status.map(function (s) { return '<option>' + s + '</option>'; }).join('') + '</select></div>', ya: 'Ubah', ambil: function (m) { return $('#m-status', m).value; } })
            .then(function (v) { if (v) return tulis('siswa.status', { ids: ids, status: v }).then(function (r) { st.pilih = {}; UI.toast(r.diubah + ' siswa: ' + v + '.'); }); }).catch(UI.galat);
          if (x === 'hapusMassal') return UI.konfirmasi({ judul: 'Hapus ' + ids.length + ' siswa?', pesan: 'Data dihapus permanen dari database.', ya: 'Hapus', bahaya: true }).then(function (y) { if (y) return tulis('siswa.hapus', { ids: ids }).then(function (r) { st.pilih = {}; UI.toast(r.dihapus + ' data dihapus.'); }); }).catch(UI.galat);
        });
      });
    }
  });

  /* ====================================================================== PENERIMA PIP */
  var ALIAS_PIP = {
    nisn: ['nisn'], nik: ['nik', 'nik siswa'], nama: ['nama', 'nama siswa', 'nama peserta didik', 'nama penerima', 'nama pd'], rombel: ['rombel', 'kelas', 'tingkat', 'tingkat kelas', 'rombel saat ini'],
    tahun: ['tahun', 'tahun anggaran', 'tahun penerimaan', 'tahun sk', 'tahun penyaluran'], tahap: ['tahap', 'termin', 'tahap pencairan', 'tahap penyaluran'],
    nominal: ['nominal', 'nilai', 'jumlah', 'besaran', 'nominal bantuan', 'nominal pip', 'jumlah dana'], status_sk: ['status', 'status sk', 'jenis sk', 'keterangan sk', 'status penerima', 'status kelayakan'],
    nomor_sk: ['no sk', 'nomor sk', 'sk pemberian', 'nomor sk pemberian', 'no sk pemberian'], status_pencairan: ['status pencairan', 'pencairan', 'status cair', 'status penyaluran', 'status dana'],
    tanggal_cair: ['tanggal cair', 'tgl cair', 'tanggal pencairan', 'tanggal penyaluran'], bank: ['bank', 'bank penyalur', 'nama bank'], keterangan: ['keterangan', 'ket', 'catatan']
  };
  var KOLOM_PIP = [['nisn', 'NISN'], ['nik', 'NIK'], ['nama', 'Nama Siswa'], ['rombel', 'Rombel'], ['tahun', 'Tahun'], ['tahap', 'Tahap'], ['nominal', 'Nominal'], ['status_sk', 'Status SK'], ['nomor_sk', 'Nomor SK'], ['status_pencairan', 'Status Pencairan'], ['tanggal_cair', 'Tanggal Cair'], ['bank', 'Bank'], ['keterangan', 'Keterangan']];
  function specPip() {
    return [{ k: 'nama', label: 'Nama siswa', wajib: true, lebar: 'penuh' }, { k: 'nisn', label: 'NISN', wajib: true, attr: ' inputmode="numeric" maxlength="10"' }, { k: 'nik', label: 'NIK', bantuan: 'Kosongkan bila NIK diambil dari data Peserta Didik', attr: ' inputmode="numeric" maxlength="16"' },
      { k: 'rombel', label: 'Rombel' }, { k: 'tahun', label: 'Tahun', wajib: true, ph: '2026', attr: ' inputmode="numeric" maxlength="4"' }, { k: 'tahap', label: 'Tahap', ph: 'Tahap 1' }, { k: 'nominal', label: 'Nominal (Rp)', attr: ' inputmode="numeric"', ph: '450000' },
      { k: 'status_sk', label: 'Status SK', tipe: 'select', opsi: ['Penerima (SK Pemberian)', 'Diusulkan (SK Nominasi)', 'Tidak layak'] }, { k: 'nomor_sk', label: 'Nomor SK' },
      { k: 'status_pencairan', label: 'Status pencairan', tipe: 'select', opsi: ['Sudah dicairkan', 'Belum dicairkan', 'Dalam proses'] }, { k: 'tanggal_cair', label: 'Tanggal cair', tipe: 'date' }, { k: 'bank', label: 'Bank penyalur', ph: 'BRI / BNI / BSI' },
      { k: 'keterangan', label: 'Keterangan', tipe: 'textarea', baris: 2 }];
  }
  Router.daftar('pip', {
    judul: 'Penerima PIP', kerangka: 'tabel',
    muat: function () { return [['pip.list', {}]]; },
    render: function (ctx) {
      var st = ctx.st; st.tab = st.tab || 'data'; st.f = st.f || {};
      return muatData(this, ctx).then(function (h) {
        var P = h[0], c = P.pengaturan;
        ctx.el.innerHTML = tabs(st, [['data', 'Data Penerima', 'kartu'], ['atur', 'Pengaturan Cek Publik & Captcha', 'shield']]) + '<div id="isi-pip"></div>'; pasangTab(ctx);
        var el = $('#isi-pip', ctx.el);
        if (st.tab === 'data') {
          var tahun = Object.keys(P.tahun).sort().reverse(), f = st.f, q = String(f.q || '').toLowerCase();
          var rows = P.rows.filter(function (r) { return (!f.tahun || r.tahun === f.tahun) && (!f.cair || r.status_pencairan === f.cair) && (!q || [r.nama, r.nisn].join(' ').toLowerCase().indexOf(q) > -1); });
          var cair = P.rows.filter(function (r) { return /sudah/i.test(r.status_pencairan); }).length, total = P.rows.reduce(function (a, r) { return a + (Number(r.nominal) || 0); }, 0);
          el.innerHTML = '<div class="tumpuk"><div class="grid-kpi">' + kpi('kartu', P.rows.length, 'Baris data') + kpi('users', Object.keys(P.rows.reduce(function (a, r) { a[r.nisn] = 1; return a; }, {})).length, 'Siswa penerima') + kpi('centangBulat', cair, 'Sudah dicairkan') + kpi('jam', P.rows.length - cair, 'Belum / proses') + kpi('bank', rpRingkas(total), 'Total nominal') + kpi('kalender', c.pip_diperbarui ? I.tgl(c.pip_diperbarui) : '-', 'Diperbarui') + '</div>' +
            '<div class="kotak-catatan kecil">' + ik('info') + ' Data diambil dari akun <b>SIPINTAR</b> sekolah (unduh daftar penerima → Excel), lalu diimpor di sini. Portal tidak terhubung langsung ke server SIPINTAR karena SIPINTAR tidak menyediakan API publik. Pengunjung mencari dengan NISN + NIK + captcha dan diberi tautan ke <a href="' + esc(P.situsResmi) + '" target="_blank" rel="noopener" style="text-decoration:underline">situs resmi</a> untuk cek silang.</div>' +
            '<div class="kartu"><div class="bilah-alat"><label class="kotak-cari field" style="max-width:none;margin:0;flex:2 1 240px">' + ik('cari') + '<input type="search" id="pp-q" placeholder="Cari nama atau NISN…" value="' + esc(f.q || '') + '" aria-label="Cari penerima"></label>' +
            '<select id="pp-tahun" aria-label="Tahun"><option value="">Semua tahun</option>' + tahun.map(function (t) { return '<option' + (f.tahun === t ? ' selected' : '') + '>' + t + '</option>'; }).join('') + '</select>' +
            '<select id="pp-cair" aria-label="Status pencairan"><option value="">Semua status cair</option>' + ['Sudah dicairkan', 'Belum dicairkan', 'Dalam proses'].map(function (t) { return '<option' + (f.cair === t ? ' selected' : '') + '>' + t + '</option>'; }).join('') + '</select>' +
            '<span class="dorong"></span><button class="btn btn-primer btn-kecil" data-x="tambah">' + ik('tambah') + 'Tambah</button><button class="btn btn-garis btn-kecil" data-x="impor">' + ik('unggah') + 'Impor Excel SIPINTAR</button><button class="btn btn-garis btn-kecil" data-x="ekspor">' + ik('unduh') + 'Ekspor</button>' +
            '<button class="btn-mini" data-x="templat" title="Unduh templat Excel" aria-label="Templat">' + ik('berkas') + '</button>' + (f.tahun ? '<button class="btn btn-garis btn-kecil" data-x="kosongkan" style="color:var(--merah)">' + ik('hapus') + 'Kosongkan ' + esc(f.tahun) + '</button>' : '') + '</div>' +
            '<div class="tabel-gulir"><table class="tabel-admin" style="font-size:13.5px"><thead><tr><th>NISN</th><th>Nama</th><th>Rombel</th><th>Tahun</th><th>Tahap</th><th>Nominal</th><th>Status SK</th><th>Pencairan</th><th>Bank</th><th>NIK</th><th></th></tr></thead><tbody>' +
            (rows.length ? rows.map(function (r) {
              var lc = /sudah/i.test(r.status_pencairan) ? 'hijau' : /proses/i.test(r.status_pencairan) ? 'biru' : 'kuning';
              return '<tr style="cursor:default"><td class="mono">' + esc(r.nisn) + '</td><td><b>' + esc(r.nama) + '</b></td><td>' + esc(r.rombel || '-') + '</td><td>' + esc(r.tahun) + '</td><td>' + esc(r.tahap || '-') + '</td><td style="white-space:nowrap">' + rp(r.nominal) + '</td><td>' + esc(r.status_sk || '-') + '</td><td><span class="lencana lencana-' + lc + '">' + esc(r.status_pencairan || 'Belum dicairkan') + '</span></td><td>' + esc(r.bank || '-') + '</td><td class="teks-2 kecil">' + (r.nik ? '✔ ada' : 'dari data siswa') + '</td>' +
                '<td><div class="sel-aksi"><button class="btn-mini" data-ubah="' + r.id + '" aria-label="Ubah">' + ik('ubah') + '</button><button class="btn-mini bahaya" data-hapus="' + r.id + '" aria-label="Hapus">' + ik('hapus') + '</button></div></td></tr>';
            }).join('') : '<tr><td colspan="11" class="tengah teks-2" style="padding:28px">' + (P.rows.length ? 'Tidak ada data sesuai filter.' : 'Belum ada data penerima PIP. Klik <b>Impor Excel SIPINTAR</b>.') + '</td></tr>') + '</tbody></table></div></div></div>';
          var terap = I.debounce(function () { st.f = { q: $('#pp-q', el).value, tahun: $('#pp-tahun', el).value, cair: $('#pp-cair', el).value }; Router.segarkanDiam(); }, 300);
          ['pp-q', 'pp-tahun', 'pp-cair'].forEach(function (id) { $('#' + id, el).addEventListener(id === 'pp-q' ? 'input' : 'change', terap); });
          var form = function (r) { modalForm({ judul: r ? 'Ubah Data PIP' : 'Tambah Penerima PIP', nilai: r || { tahun: I.hariIni().slice(0, 4), status_sk: 'Penerima (SK Pemberian)', status_pencairan: 'Belum dicairkan' }, spec: specPip(), simpan: function (v) { if (r) v.id = r.id; return tulis('pip.simpan', { row: v }); } }); };
          el.addEventListener('click', function (e) {
            var b = e.target.closest('[data-x],[data-ubah],[data-hapus]'); if (!b) return;
            var cari = function (id) { return P.rows.filter(function (r) { return r.id === id; })[0]; };
            if (b.dataset.ubah) return form(cari(b.dataset.ubah));
            if (b.dataset.hapus) { var r = cari(b.dataset.hapus); return UI.konfirmasi({ judul: 'Hapus data PIP?', pesan: esc(r.nama) + ' · ' + esc(r.tahun) + ' ' + esc(r.tahap || ''), ya: 'Hapus', bahaya: true }).then(function (y) { if (y) return tulis('pip.hapus', { ids: [r.id] }).then(function () { UI.toast('Dihapus.'); }); }).catch(UI.galat); }
            var x = b.dataset.x;
            if (x === 'tambah') return form(null);
            if (x === 'templat') return unduhXlsx('Templat_Penerima_PIP.xlsx', 'Penerima PIP', KOLOM_PIP.map(function (k) { return k[1]; }), [['0151234567', '3603120000000001', 'CONTOH NAMA SISWA', '5.A', '2026', 'Tahap 1', 450000, 'Penerima (SK Pemberian)', '0001/SK/PIP/2026', 'Sudah dicairkan', '2026-04-15', 'BRI', '']]).catch(UI.galat);
            if (x === 'ekspor') return unduhXlsx('Penerima_PIP_' + I.hariIni() + '.xlsx', 'Penerima PIP', KOLOM_PIP.map(function (k) { return k[1]; }), rows.map(function (r) { return KOLOM_PIP.map(function (k) { return k[0] === 'nominal' ? Number(r.nominal) || 0 : r[k[0]] || ''; }); })).catch(UI.galat);
            if (x === 'kosongkan') return UI.konfirmasi({ judul: 'Kosongkan data tahun ' + f.tahun + '?', pesan: 'Semua baris PIP tahun ' + esc(f.tahun) + ' dihapus. Gunakan sebelum mengimpor ulang data tahun yang sama dari SIPINTAR.', ya: 'Kosongkan', bahaya: true }).then(function (y) { if (y) return tulis('pip.hapus', { tahun: f.tahun }).then(function (r) { UI.toast(r.dihapus + ' baris dihapus.'); }); }).catch(UI.galat);
            if (x === 'impor') return alurImpor({ judul: 'Impor Penerima PIP (SIPINTAR)', aksi: 'pip.impor', ALIAS: ALIAS_PIP,
              formTambahan: [{ k: 'tahun', label: 'Tahun (bila tidak ada kolom Tahun)', bawaan: I.hariIni().slice(0, 4), attr: ' inputmode="numeric" maxlength="4"' }, { k: 'tahap', label: 'Tahap (bila tidak ada kolom Tahap)', ph: 'mis. Tahap 1' }],
              olah: function (data, v) { return data.map(function (o) { var r = {}; Object.keys(o).forEach(function (k) { if (k !== '__ext') r[k] = o[k]; }); if (!r.tahun) r.tahun = v.tahun; if (!r.tahap && v.tahap) r.tahap = v.tahap; return r; }); },
              sesudah: function () { Q('pip.list', {}, { paksa: true }).then(function () { Router.segarkanDiam(); }); } });
          });
        } else {
          el.innerHTML = '<div class="grid-2">' + kartu('Layanan Cek PIP di Beranda', 'Pengunjung mencari dengan NISN + NIK',
            '<form id="f-pip" novalidate>' + Form.render([
              { k: 'pip_publik_aktif', label: 'Tampilkan layanan cek PIP di beranda', tipe: 'switch', bawaan: c.pip_publik_aktif, lebar: 'penuh' },
              { k: 'pip_captcha_aktif', label: 'Wajib isi captcha', tipe: 'switch', bawaan: c.pip_captcha_aktif, lebar: 'penuh' },
              { k: 'pip_captcha_jenis', label: 'Jenis captcha', tipe: 'select', opsi: [['TEKS', 'Huruf & angka acak'], ['HITUNG', 'Soal hitungan (mis. 7 + 5)']], bawaan: c.pip_captcha_jenis },
              { k: 'pip_captcha_kesulitan', label: 'Tingkat kesulitan', tipe: 'select', opsi: [['MUDAH', 'Mudah'], ['SEDANG', 'Sedang'], ['SULIT', 'Sulit (lebih banyak garis pengganggu)']], bawaan: c.pip_captcha_kesulitan },
              { k: 'pip_captcha_panjang', label: 'Jumlah karakter (huruf & angka)', tipe: 'select', opsi: ['4', '5', '6'], bawaan: c.pip_captcha_panjang },
              { k: 'pip_batas_gagal', label: 'Batas salah per NISN (kunci 15 menit)', tipe: 'select', opsi: ['3', '4', '5', '6', '8', '10'], bawaan: c.pip_batas_gagal },
              { k: 'pip_info', label: 'Keterangan di kotak cek PIP', tipe: 'textarea', baris: 3, bawaan: c.pip_info }]) +
            '<button class="btn btn-primer btn-kecil" style="margin-top:14px">Simpan pengaturan</button></form>') +
            kartu('Pratinjau Captcha', 'Contoh gambar yang dilihat pengunjung (mengikuti pilihan di kiri)', '<div class="tengah" style="padding:18px;background:var(--krem);border-radius:12px"><img id="cpt-img" alt="Contoh captcha" style="height:72px;margin:0 auto;border-radius:8px"><p class="teks-2 kecil" id="cpt-ket" style="margin:10px 0 0"></p></div><button class="btn btn-garis btn-kecil" style="margin-top:12px" id="cpt-muat">' + ik('segar') + 'Contoh lain</button>' +
              '<div class="kotak-catatan kecil" style="margin-top:14px">Captcha berupa gambar kerangka huruf (bukan teks), sekali pakai, dan kedaluwarsa 10 menit. Setiap NISN dikunci 15 menit bila salah berulang kali.</div>') + '</div>';
          var fm = $('#f-pip', el);
          var contoh = function () { var v = Form.baca(fm); T('pip.captchaContoh', { jenis: v.pip_captcha_jenis, panjang: v.pip_captcha_panjang, kesulitan: v.pip_captcha_kesulitan }, { diam: true }).then(function (r) { $('#cpt-img', el).src = r.gambar; $('#cpt-ket', el).textContent = r.petunjuk; }).catch(UI.galat); };
          contoh(); $('#cpt-muat', el).onclick = contoh; fm.addEventListener('change', function (e) { if (/captcha/.test(e.target.name)) contoh(); });
          fm.addEventListener('submit', function (e) {
            e.preventDefault(); var v = Form.baca(fm), b = $('button', fm), kv = {};
            Object.keys(v).forEach(function (k) { kv[k] = typeof v[k] === 'boolean' ? (v[k] ? 'YA' : 'TIDAK') : v[k]; });
            UI.sibuk(b, true, 'Menyimpan…'); tulis('pip.pengaturan.simpan', { kv: kv }).then(function (r) { UI.toast(r.diubah.length ? 'Pengaturan cek PIP disimpan.' : 'Tidak ada perubahan.'); }).catch(function (er) { UI.sibuk(b, false); galatForm(fm, er); });
          });
        }
      });
    }
  });

  /* ====================================================================== ARSIP SURAT */
  function bukaPratinjau(html, judul) {
    var m = UI.modal({ judul: judul, sub: 'Pratinjau (nomor & tanggal dapat berbeda saat dibuat)', lebar: 920, isi: '<div class="pratinjau-a4" style="padding:10px"><iframe title="Pratinjau surat" style="width:100%;height:72vh;border:0;background:#fff;border-radius:6px"></iframe></div>' });
    $('iframe', m.el).srcdoc = html.replace('<body>', '<body style="padding:1.1cm 2cm;max-width:21cm;margin:0 auto;box-sizing:border-box">');
  }
  function unduhArsip(id, format, b) { UI.sibuk(b, true); return T('arsip.unduh', { id: id, format: format }, { batasMs: 120000 }).then(function (f) { I.Berkas.unduhBase64(f.base64, f.mime, f.nama); }).catch(UI.galat).finally(function () { UI.sibuk(b, false); }); }
  Router.daftar('arsip', {
    judul: 'Arsip Surat', kerangka: 'tabel',
    muat: function () { return [['arsip.data', {}]]; },
    render: function (ctx) {
      var st = ctx.st; st.tab = st.tab || 'buat'; st.sem = st.sem || 1; st.guru = st.guru || {};
      return muatData(this, ctx).then(function (h) {
        var R = h[0];
        ctx.el.innerHTML = tabs(st, [['buat', 'Buat Surat', 'pena'], ['guru', 'Data Guru (SKBM)', 'users'], ['arsip', 'Arsip (' + R.arsip.length + ')', 'arsip'], ['atur', 'Pengaturan Surat', 'gear']]) + '<div id="isi-arsip"></div>'; pasangTab(ctx);
        var el = $('#isi-arsip', ctx.el);
        ({ buat: tabBuat, guru: tabGuru, arsip: tabArsip, atur: tabAtur })[st.tab](ctx, R, el);
      });
    }
  });
  function semToggle(st) { return '<div class="segmen" style="grid-template-columns:1fr 1fr;max-width:420px"><button type="button" data-sem="1" class="' + (st.sem === 1 ? 'aktif' : '') + '">Semester 1 (Ganjil)</button><button type="button" data-sem="2" class="' + (st.sem === 2 ? 'aktif' : '') + '">Semester 2 (Genap)</button></div>'; }
  function tabBuat(ctx, R, el) {
    var st = ctx.st, tgl = R.tanggalAwal[st.sem], guruList = R.ptk, nG = guruList.filter(function (p) { return st.guru[p.id]; }).length;
    var peringatan = [];
    if (!R.kepsek.nama || /^Nama Kepala/.test(R.kepsek.nama)) peringatan.push('Nama & NIP Kepala Sekolah belum diisi (Pengaturan Sistem → Kepala Sekolah, TTD & Stempel).');
    if (!R.adaLogo) peringatan.push('Logo kop belum lengkap (menu Kop Surat: logo Pemkab & logo sekolah).');
    if (!R.ptk.some(function (p) { return p.golongan || p.jjm || p.adaRombel; })) peringatan.push('Data SKBM guru (golongan, tugas, rombel, JJM) belum diisi — buka tab Data Guru (SKBM).');
    if (!R.rombel.length) peringatan.push('Data Peserta Didik kosong, kolom "Jumlah Siswa Per-Rombel" akan berisi tanda "-".');
    var umum = '<div class="form-grid" style="margin:14px 0"><div class="field"><label for="ab-tp">Tahun pelajaran</label><input id="ab-tp" value="' + esc(st.tp || R.tp) + '" placeholder="2026/2027"></div>' +
      '<div class="field"><label for="ab-tgl">Tanggal penetapan</label><input id="ab-tgl" type="date" value="' + esc(st.tgl && st.tglSem === st.sem ? st.tgl : tgl) + '"></div>' +
      '<label class="saklar penuh"><input type="checkbox" id="ab-ttd"' + (st.ttd === false ? '' : ' checked') + '><span class="saklar-jalur"></span><span><b>Sertakan TTD & stempel digital</b><small>' + (R.stempelMode === 'MANUAL' ? 'Mode stempel MANUAL: hanya ruang tanda tangan basah.' : R.adaTtd ? 'Gambar TTD tersimpan akan dipasang.' : 'Belum ada gambar TTD — ruang tanda tangan dikosongkan.') + '</small></span></label></div>';
    el.innerHTML = '<div class="tumpuk">' + (peringatan.length ? '<div class="kotak-catatan kecil"><b>' + ik('awas') + ' Periksa sebelum membuat surat:</b><ul style="margin:6px 0 0;padding-left:18px">' + peringatan.map(function (p) { return '<li>' + esc(p) + '</li>'; }).join('') + '</ul></div>' : '') +
      '<div class="kartu kartu-pad"><div class="baris antara"><div><h3 class="judul-serif" style="font-size:19px">Semester & tanggal</h3><small class="teks-2">Berlaku untuk SKBM dan SK Aktif Mengajar di bawah</small></div>' + semToggle(st) + '</div>' + umum + '</div>' +
      '<div class="grid-2 rata">' +
      kartu('SK Pembagian Tugas Mengajar (SKBM)', 'Keputusan Kepala Sekolah + lampiran daftar ' + R.ptk.length + ' PTK', '<div class="field"><label for="ab-no-skbm">Nomor surat</label><input id="ab-no-skbm" placeholder="Otomatis: ' + esc(nomorContoh(R, 'skbm', st)) + '"><small class="bantuan">Kosongkan agar nomor dibuat otomatis berurutan.</small></div>' +
        '<div class="baris" style="margin-top:14px"><button class="btn btn-garis btn-kecil" data-prat="SKBM">' + ik('mata') + 'Pratinjau</button><button class="btn btn-primer btn-kecil" data-buat="SKBM">' + ik('berkas') + 'Buat PDF + Word</button></div>', '', '') +
      kartu('Surat Keterangan Aktif Mengajar', 'Satu surat per guru', '<div class="baris antara" style="margin-bottom:8px"><small class="teks-2">' + nG + ' dipilih</small><div class="baris"><button class="btn btn-garis btn-kecil" data-pilih-guru="guru">Semua guru</button><button class="btn btn-garis btn-kecil" data-pilih-guru="kosong">Kosongkan</button></div></div>' +
        '<div style="max-height:260px;overflow:auto;border:1px solid var(--garis);border-radius:10px">' + guruList.map(function (p) { return '<label class="baris" style="padding:9px 12px;border-bottom:1px solid var(--garis);cursor:pointer;flex-wrap:nowrap"><input type="checkbox" data-guru="' + p.id + '"' + (st.guru[p.id] ? ' checked' : '') + ' style="width:18px;height:18px;accent-color:var(--navy)"><span style="min-width:0"><b>' + esc(p.nama) + '</b><br><small class="teks-2">' + esc([p.tugas, p.nip ? 'NIP ' + p.nip : p.nuptk ? 'NUPTK ' + p.nuptk : ''].filter(String).join(' · ')) + '</small></span></label>'; }).join('') + '</div>' +
        '<div class="baris" style="margin-top:14px"><button class="btn btn-garis btn-kecil" data-prat="SKAM"' + (nG ? '' : ' disabled') + '>' + ik('mata') + 'Pratinjau</button><button class="btn btn-primer btn-kecil" data-buat="SKAM"' + (nG ? '' : ' disabled') + '>' + ik('berkas') + 'Buat untuk ' + nG + ' guru</button></div>' +
        '<div id="ab-progres" class="kecil teks-2" style="margin-top:10px"></div>') + '</div></div>';
    var simpanUmum = function () { st.tp = $('#ab-tp', el).value.trim(); st.tgl = $('#ab-tgl', el).value; st.tglSem = st.sem; st.ttd = $('#ab-ttd', el).checked; };
    ['ab-tp', 'ab-tgl', 'ab-ttd'].forEach(function (id) { $('#' + id, el).addEventListener('change', simpanUmum); });
    el.addEventListener('change', function (e) { var c = e.target.closest('[data-guru]'); if (c) { st.guru[c.dataset.guru] = c.checked; Router.segarkanDiam(); } });
    el.addEventListener('click', function (e) {
      var b = e.target.closest('[data-sem],[data-pilih-guru],[data-prat],[data-buat]'); if (!b) return;
      if (b.dataset.sem) { simpanUmum(); st.sem = Number(b.dataset.sem); st.tgl = ''; return Router.segarkanDiam(); }
      if (b.dataset.pilihGuru) { st.guru = {}; if (b.dataset.pilihGuru === 'guru') R.ptk.forEach(function (p) { if (/guru/i.test(p.tugas + ' ' + p.kategori + ' ' + p.jabatan) && !/kepala/i.test(p.tugas)) st.guru[p.id] = true; }); return Router.segarkanDiam(); }
      simpanUmum();
      var dasar = { semester: st.sem, tp: st.tp || R.tp, tanggal: st.tgl || tgl, ttd: st.ttd !== false };
      var dipilih = R.ptk.filter(function (p) { return st.guru[p.id]; });
      if (b.dataset.prat) {
        UI.sibuk(b, true); var pl = Object.assign({ jenis: b.dataset.prat, nomor: b.dataset.prat === 'SKBM' ? $('#ab-no-skbm', el).value.trim() : '' }, dasar); if (b.dataset.prat === 'SKAM') pl.ptkId = dipilih[0].id;
        return T('arsip.pratinjau', pl, { batasMs: 90000 }).then(function (r) { bukaPratinjau(r.html, b.dataset.prat === 'SKBM' ? 'SKBM ' + 'Semester ' + st.sem : 'SK Aktif Mengajar — ' + dipilih[0].nama); }).catch(UI.galat).finally(function () { UI.sibuk(b, false); });
      }
      if (b.dataset.buat === 'SKBM') {
        return UI.konfirmasi({ judul: 'Buat SKBM Semester ' + st.sem + '?', pesan: 'PDF dan Word dibuat untuk TP ' + esc(dasar.tp) + ', tanggal ' + esc(I.tgl(dasar.tanggal)) + ', dan disimpan di Arsip.', ya: 'Buat' }).then(function (y) {
          if (!y) return; UI.sibuk(b, true, 'Membuat…');
          return T('arsip.buat', Object.assign({ jenis: 'SKBM', nomor: $('#ab-no-skbm', el).value.trim() }, dasar), { batasMs: 280000 }).then(function (r) { UI.toast('SKBM dibuat: ' + r.nomor); st.tab = 'arsip'; return Q('arsip.data', {}, { paksa: true }); }).then(function () { Router.segarkanDiam(); });
        }).catch(UI.galat).finally(function () { UI.sibuk(b, false); });
      }
      if (b.dataset.buat === 'SKAM') {
        return UI.konfirmasi({ judul: 'Buat ' + dipilih.length + ' SK Aktif Mengajar?', pesan: 'Setiap guru mendapat nomor surat sendiri (berurutan). Proses berjalan satu per satu; jangan tutup halaman sampai selesai.', ya: 'Buat' }).then(function (y) {
          if (!y) return; UI.sibuk(b, true, 'Membuat…'); var prog = $('#ab-progres', el), ok = 0, gagal = [];
          return dipilih.reduce(function (p, g, i) {
            return p.then(function () { prog.textContent = 'Membuat ' + (i + 1) + ' dari ' + dipilih.length + ': ' + g.nama + '…'; return T('arsip.buat', Object.assign({ jenis: 'SKAM', ptkId: g.id }, dasar), { batasMs: 280000 }).then(function () { ok++; }).catch(function (er) { gagal.push(g.nama + ' (' + er.message + ')'); }); });
          }, Promise.resolve()).then(function () {
            UI.toast(ok + ' surat dibuat' + (gagal.length ? ', ' + gagal.length + ' gagal' : '') + '.', gagal.length ? 'galat' : 'ok');
            if (!gagal.length) { st.tab = 'arsip'; st.guru = {}; } else prog.textContent = 'Gagal: ' + gagal.join('; ');
            return Q('arsip.data', {}, { paksa: true }).then(function () { Router.segarkanDiam(); });
          });
        }).catch(UI.galat).finally(function () { UI.sibuk(b, false); });
      }
    });
  }
  function nomorContoh(R, j, st) {
    var c = R.pengaturan, f = j === 'skbm' ? c.arsip_format_skbm : c.arsip_format_skam, tgl = st.tgl || R.tanggalAwal[st.sem], th = tgl.slice(0, 4), u = (R.urut.filter(function (x) { return x.tahun === th; })[0] || { berikut: 1 }).berikut;
    return String(f).replace('{urut}', ('00' + u).slice(-3)).replace('{bulan_romawi}', ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI', 'XII'][Number(tgl.slice(5, 7)) - 1]).replace('{bulan}', tgl.slice(5, 7)).replace('{tahun}', th);
  }
  function tabGuru(ctx, R, el) {
    var per = {}; R.rombel.forEach(function (r) { per[r.rombel] = r.jumlah; });
    var inp = function (p, k, w, ph) { return '<input data-id="' + p.id + '" data-k="' + k + '" value="' + esc(p[{ golongan: 'golongan', pangkat: 'pangkat', nuptk: 'nuptk', nrg: 'nrg', tugas_mengajar: 'tugas', rombel_ajar: 'rombelAjar', jjm: 'jjm' }[k]] || '') + '" placeholder="' + (ph || '') + '" style="min-height:36px;padding:6px 9px;border-radius:8px;border:1.5px solid var(--garis);background:var(--kartu);width:' + w + 'px" aria-label="' + k + ' ' + esc(p.nama) + '">'; };
    el.innerHTML = '<div class="tumpuk"><div class="kotak-catatan kecil">Kolom ini khusus untuk SKBM & Surat Keterangan Mengajar. Nama, NIP/NUPTK, dan urutan diubah di <b>Konten Website → Guru &amp; Tendik</b>. <b>Rombel diajar</b> dipisah koma (mis. <code>1.A, 1.B</code>); jumlah siswanya dihitung otomatis dari data Peserta Didik.</div>' +
      '<div class="kartu"><div class="tabel-gulir"><table class="tabel-admin" style="font-size:13px"><thead><tr><th>No</th><th>Nama / NIP</th><th>Gol.</th><th>Pangkat</th><th>NUPTK</th><th>NRG</th><th>Jabatan / Tugas Mengajar</th><th>Rombel diajar</th><th>JJM</th><th>Siswa 1–6</th></tr></thead><tbody>' +
      (R.ptk.length ? R.ptk.map(function (p, i) {
        return '<tr style="cursor:default"><td class="teks-2">' + (i + 1) + '</td><td style="min-width:190px"><b>' + esc(p.nama) + '</b><br><small class="teks-2">' + esc(p.nip ? 'NIP ' + p.nip : p.nuptk ? 'NUPTK ' + p.nuptk : '—') + '</small></td>' +
          '<td>' + inp(p, 'golongan', 70, 'III/b') + '</td><td>' + inp(p, 'pangkat', 140, 'PENATA') + '</td><td>' + inp(p, 'nuptk', 150, '16 digit') + '</td><td>' + inp(p, 'nrg', 120) + '</td><td>' + inp(p, 'tugas_mengajar', 170, 'Guru Kelas 1.A') + '</td><td>' + inp(p, 'rombel_ajar', 110, '1.A') + '</td><td>' + inp(p, 'jjm', 56, '24') + '</td>' +
          '<td class="kecil" style="white-space:nowrap">' + p.siswa.map(function (n) { return n || '-'; }).join(' · ') + '</td></tr>';
      }).join('') : '<tr><td colspan="10" class="tengah teks-2" style="padding:28px">Belum ada PTK. Tambahkan di Konten Website → Guru &amp; Tendik.</td></tr>') + '</tbody></table></div>' +
      '<div class="baris antara" style="padding:12px"><small class="teks-2">Rombel tersedia: ' + (R.rombel.map(function (r) { return esc(r.rombel) + ' (' + r.jumlah + ')'; }).join(', ') || 'belum ada data siswa') + '</small><button class="btn btn-primer btn-kecil" id="ag-simpan"' + (R.ptk.length ? '' : ' disabled') + '>' + ik('centang') + 'Simpan semua</button></div></div></div>';
    $('#ag-simpan', el).onclick = function (e) {
      var b = e.currentTarget, rows = {}; $$('input[data-id]', el).forEach(function (i) { (rows[i.dataset.id] = rows[i.dataset.id] || { id: i.dataset.id })[i.dataset.k] = i.value.trim(); });
      UI.sibuk(b, true, 'Menyimpan…'); tulis('arsip.ptk.simpan', { rows: Object.keys(rows).map(function (k) { return rows[k]; }) }).then(function (r) { UI.toast(r.disimpan + ' PTK disimpan.'); }).catch(function (er) { UI.sibuk(b, false); UI.galat(er); });
    };
  }
  function tabArsip(ctx, R, el) {
    var st = ctx.st, f = st.fa || '', rows = R.arsip.filter(function (a) { return !f || a.jenis === f; });
    el.innerHTML = '<div class="kartu"><div class="bilah-alat"><select id="aa-jenis" aria-label="Jenis surat"><option value="">Semua surat</option><option value="SKBM"' + (f === 'SKBM' ? ' selected' : '') + '>SKBM</option><option value="SKAM"' + (f === 'SKAM' ? ' selected' : '') + '>SK Aktif Mengajar</option></select><span class="dorong"></span><small class="teks-2">Berkas tersimpan di Drive: 09_Arsip_Surat</small></div>' +
      '<div class="tabel-gulir"><table class="tabel-admin" style="font-size:13.5px"><thead><tr><th>Surat</th><th>Nomor</th><th>Semester / TP</th><th>Tanggal</th><th>Dibuat</th><th>Status</th><th></th></tr></thead><tbody>' +
      (rows.length ? rows.map(function (a) {
        return '<tr style="cursor:default"><td style="min-width:220px"><b>' + esc(a.jenis === 'SKBM' ? 'SKBM' : 'SK Aktif Mengajar') + '</b><br><small class="teks-2">' + esc(a.judul.split(' · ')[0].replace(/^Surat Keterangan Aktif Mengajar — /, '')) + '</small></td><td class="kecil">' + esc(a.nomor) + '</td><td>Sem ' + esc(a.semester) + ' · ' + esc(a.tp) + '</td><td style="white-space:nowrap">' + esc(I.tgl(a.tanggal)) + '</td><td class="kecil teks-2">' + esc(a.dibuat) + '<br>' + esc(a.oleh) + '</td><td>' + UI.lencana(a.status === 'SELESAI' ? 'TERBIT' : a.status) + '</td>' +
          '<td><div class="sel-aksi"><button class="btn btn-garis btn-kecil" data-unduh="pdf" data-id="' + a.id + '"' + (a.pdf ? '' : ' disabled') + '>' + ik('unduh') + 'PDF</button><button class="btn btn-garis btn-kecil" data-unduh="docx" data-id="' + a.id + '"' + (a.docx ? '' : ' disabled') + '>' + ik('unduh') + 'Word</button><button class="btn-mini bahaya" data-hapus="' + a.id + '" aria-label="Hapus">' + ik('hapus') + '</button></div></td></tr>';
      }).join('') : '<tr><td colspan="7" class="tengah teks-2" style="padding:28px">Belum ada arsip. Buat SKBM atau SK Aktif Mengajar di tab Buat Surat.</td></tr>') + '</tbody></table></div></div>';
    $('#aa-jenis', el).onchange = function (e) { st.fa = e.target.value; Router.segarkanDiam(); };
    el.addEventListener('click', function (e) {
      var b = e.target.closest('[data-unduh],[data-hapus]'); if (!b) return;
      if (b.dataset.unduh) return unduhArsip(b.dataset.id, b.dataset.unduh, b);
      var a = R.arsip.filter(function (x) { return x.id === b.dataset.hapus; })[0];
      UI.konfirmasi({ judul: 'Hapus arsip?', pesan: esc(a.nomor) + '<br>Berkas PDF & Word dipindah ke Sampah Google Drive (dapat dipulihkan 30 hari).', ya: 'Hapus', bahaya: true }).then(function (y) { if (y) return tulis('arsip.hapus', { id: a.id }).then(function () { UI.toast('Arsip dihapus.'); }); }).catch(UI.galat);
    });
  }
  function tabAtur(ctx, R, el) {
    var c = R.pengaturan, u = R.urut;
    el.innerHTML = '<form id="f-arsip" novalidate><div class="grid-2 rata">' +
      kartu('Kop Surat Arsip', 'Baris 1–3 dan logo diambil dari menu Kop Surat', Form.render([{ k: 'arsip_kop_baris_4', label: 'Baris 4 (tebal)', bawaan: c.arsip_kop_baris_4, lebar: 'penuh' }, { k: 'arsip_kop_alamat', label: 'Alamat (boleh 2 baris)', tipe: 'textarea', baris: 2, bawaan: c.arsip_kop_alamat }, { k: 'arsip_kop_kontak', label: 'Kode pos & e-mail', bawaan: c.arsip_kop_kontak, lebar: 'penuh' }])) +
      kartu('Identitas di Isi Surat', 'Kepala Sekolah: ' + esc(R.kepsek.nama || '-') + ' · ' + esc(R.kepsek.pangkatGol), Form.render([{ k: 'arsip_nama_resmi', label: 'Nama resmi sekolah', bawaan: c.arsip_nama_resmi, lebar: 'penuh' }, { k: 'arsip_nama_pendek', label: 'Nama pendek (blok TTD)', bawaan: c.arsip_nama_pendek }, { k: 'arsip_tempat', label: 'Tempat penetapan', bawaan: c.arsip_tempat },
        { k: 'arsip_kecamatan', label: 'Kecamatan', bawaan: c.arsip_kecamatan }, { k: 'arsip_kabupaten', label: 'Kabupaten', bawaan: c.arsip_kabupaten }, { k: 'arsip_provinsi', label: 'Provinsi', bawaan: c.arsip_provinsi }, { k: 'arsip_kepsek_pangkat', label: 'Pangkat/Gol. Kepala Sekolah', bawaan: c.arsip_kepsek_pangkat, ph: 'PEMBINA, IV/a', bantuan: 'Dipakai bila belum diisi di tab Data Guru' }])) +
      kartu('Penomoran', 'Variabel: {urut} {bulan_romawi} {bulan} {tahun} (dari tanggal penetapan)', Form.render([{ k: 'arsip_format_skbm', label: 'Format nomor SKBM', bawaan: c.arsip_format_skbm, lebar: 'penuh' }, { k: 'arsip_format_skam', label: 'Format nomor SK Aktif Mengajar', bawaan: c.arsip_format_skam, lebar: 'penuh' }]) +
        '<div class="form-grid" style="margin-top:8px">' + u.map(function (x) { return '<div class="field"><label for="au-' + x.tahun + '">Nomor urut berikutnya ' + x.tahun + '</label><input id="au-' + x.tahun + '" data-urut="' + x.tahun + '" type="number" min="1" value="' + x.berikut + '"></div>'; }).join('') + '</div><small class="teks-2">SKBM & SK Mengajar memakai urutan bersama per tahun, sama seperti contoh (017, 018, …).</small>') +
      kartu('Isi SKBM', 'Satu baris satu butir · {tp} {semester} {pendek} {kecamatan} diganti otomatis', Form.render([{ k: 'arsip_menimbang', label: 'Menimbang', tipe: 'textarea', baris: 3, bawaan: c.arsip_menimbang }, { k: 'arsip_mengingat', label: 'Mengingat', tipe: 'textarea', baris: 5, bawaan: c.arsip_mengingat }, { k: 'arsip_diktum', label: 'Diktum (PERTAMA, KEDUA, …)', tipe: 'textarea', baris: 5, bawaan: c.arsip_diktum }])) +
      '</div><div class="baris" style="margin-top:16px"><button class="btn btn-primer">' + ik('centang') + 'Simpan pengaturan surat</button></div></form>';
    var fm = $('#f-arsip', el);
    fm.addEventListener('submit', function (e) {
      e.preventDefault(); var v = Form.baca(fm), b = $('button.btn-primer', fm), kv = {}; Object.keys(v).forEach(function (k) { if (/^arsip_/.test(k)) kv[k] = v[k]; });
      var urut = $$('[data-urut]', fm).filter(function (i) { var x = u.filter(function (y) { return y.tahun === i.dataset.urut; })[0]; return String(x.berikut) !== i.value; });
      UI.sibuk(b, true, 'Menyimpan…');
      var p = tulis('arsip.pengaturan.simpan', { kv: kv });
      urut.forEach(function (i) { p = p.then(function () { return tulis('arsip.pengaturan.simpan', { kv: {}, urutBerikut: i.value, tahunUrut: i.dataset.urut }); }); });
      p.then(function () { UI.toast('Pengaturan surat disimpan.'); }).catch(function (er) { UI.sibuk(b, false); galatForm(fm, er); });
    });
  }
})(window, document);
