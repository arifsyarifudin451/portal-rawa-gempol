/* ==========================================================================
   admin-modul.js — Konten Website, Portal Resmi, Kop Surat, Pengaturan Sistem,
   Akun & Audit, WhatsApp & CRM, Surat Template (Doc Engine).
   ========================================================================== */
(function (W, D) {
  'use strict';
  var I = W.Inti, A = W.Admin, $ = I.$, $$ = I.$$, esc = I.esc, ik = I.ik, UI = I.UI, Q = I.Q, T = I.T, Form = I.Form, Data = I.Data, API = I.API;
  var Router = A.Router, Sesi = A.Sesi, muatData = A.muatData, tulis = A.tulis;

  /* ------------------------------------------------------------ helper umum */
  function unggahAset(file, tujuan, maks, mime) {
    return I.Berkas.kompres(file, maks || 1200, 900 * 1024, mime || (tujuan === 'ttd' ? 'image/png' : 'image/jpeg')).then(function (h) {
      return I.Berkas.keBase64(h.blob).then(function (b64) { return T('file.unggah', { tujuan: tujuan, mime: h.mime, base64: b64, nama: (file.name || 'aset').replace(/\.[^.]+$/, '') + (h.mime === 'image/png' ? '.png' : '.jpg') }, { tanpaEpoch: true }); });
    });
  }
  function pilihBerkas(accept, banyak) { return new Promise(function (ok) { var i = D.createElement('input'); i.type = 'file'; i.accept = accept || 'image/*'; i.multiple = !!banyak; i.onchange = function () { ok(Array.prototype.slice.call(i.files)); }; i.click(); }); }
  function thumb(id, w) { if (!id) return ''; return /^https?:/.test(id) ? id : 'https://drive.google.com/thumbnail?id=' + id + '&sz=w' + (w || 200); }
  function tabs(st, daftar, kunci) { return '<div class="tab-admin" role="tablist">' + daftar.map(function (t) { return '<button role="tab" data-tab="' + t[0] + '" class="' + (st[kunci || 'tab'] === t[0] ? 'aktif' : '') + '" aria-selected="' + (st[kunci || 'tab'] === t[0]) + '">' + (t[2] ? ik(t[2]) : '') + esc(t[1]) + '</button>'; }).join('') + '</div>'; }
  function pasangTab(ctx, kunci) { $$('[data-tab]', ctx.el).forEach(function (b) { b.onclick = function () { ctx.st[kunci || 'tab'] = b.dataset.tab; Router.segarkanDiam(); }; }); }
  function kartu(judul, sub, isi, aksi) { return '<div class="kartu kartu-pad"><div class="kartu-judul"><div><h3>' + judul + '</h3>' + (sub ? '<small>' + sub + '</small>' : '') + '</div>' + (aksi || '') + '</div>' + isi + '</div>'; }
  function galatForm(el, e) { if (e && e.fields) Form.galat(el, e.fields); UI.galat(e); }
  function modalForm(o) {      // { judul, spec, nilai, simpan(v, el) → Promise, ekstra(el), lebar }
    var m = UI.modal({ judul: o.judul, sub: o.sub, lebar: o.lebar || 640, isi: '<form class="f-modal" novalidate>' + Form.render(o.spec, o.nilai || {}) + (o.isiTambahan || '') + '</form>',
      tombol: [{ label: 'Batal', aksi: function (el, t) { t(); } }, { label: o.tombolSimpan || 'Simpan', kelas: 'btn-primer', aksi: function (el, t, b) {
        var v = Form.baca($('.f-modal', el)); UI.sibuk(b, true, 'Menyimpan…');
        Promise.resolve(o.simpan(v, el)).then(function (r) { t(); if (r !== false) UI.toast(o.pesan || 'Tersimpan.'); }).catch(function (e) { UI.sibuk(b, false); galatForm(el, e); });
      } }], onBuka: function (el) { if (o.ekstra) o.ekstra(el); } });
    return m;
  }
  function yaTidak(v) { return v === true || v === 'YA' || v === 'on' ? 'YA' : 'TIDAK'; }

  /* ============================ KONTEN WEBSITE ============================ */
  var TAB_KONTEN = { profil: 'ProfilSekolah', ptk: 'PTK', jadwal: 'JadwalPelajaran', ekskul: 'Ekstrakurikuler', pengumuman: 'Pengumuman' };
  Router.daftar('konten', {
    judul: 'Konten Website', kerangka: 'tabel',
    muat: function (q) { var t = (q && q.tab) || (A.HST().konten || {}).tab || 'profil'; return t === 'profil' ? [['konten.list', { tabel: 'ProfilSekolah' }], ['pengaturan.get', {}]] : [['konten.list', { tabel: TAB_KONTEN[t] }]]; },
    render: function (ctx) {
      var st = ctx.st; st.tab = ctx.q.tab || st.tab || 'profil';
      return muatData(this, { q: { tab: st.tab } }).then(function (h) {
        var head = tabs(st, [['profil', 'Profil & Beranda', 'rumah'], ['ptk', 'Guru & Tendik', 'users'], ['jadwal', 'Jadwal', 'kalender'], ['ekskul', 'Ekstrakurikuler', 'piala'], ['pengumuman', 'Pengumuman', 'toa']]);
        var f = { profil: kontenProfil, ptk: kontenPTK, jadwal: kontenJadwal, ekskul: kontenEkskul, pengumuman: kontenPengumuman }[st.tab];
        ctx.el.innerHTML = head + '<div id="isi-konten"></div>'; pasangTab(ctx);
        f(ctx, h, $('#isi-konten', ctx.el));
      });
    }
  });
  function kontenProfil(ctx, h, el) {
    var p = {}; h[0].forEach(function (r) { p[r.section_key] = r; }); var c = h[1].config, json = function (k, d) { try { return JSON.parse((p[k] || {}).konten || ''); } catch (e) { return d; } };
    var hero = String((p.hero || {}).judul || '').split('|'), ung = json('keunggulan', []), stt = json('statistik', {});
    while (ung.length < 5) ung.push({ ikon: 'buku', judul: '', teks: '' });
    var IKON_O = [['buku', 'Buku'], ['guru', 'Topi wisuda'], ['bola', 'Piala'], ['perisai', 'Perisai'], ['layar', 'Layar']];
    var foto = function (k, lbl) { return '<div class="unggah-aset"><span class="thumb">' + (c[k] ? '<img src="' + thumb(c[k], 300) + '" alt="" referrerpolicy="no-referrer">' : ik('gambar')) + '</span><div style="flex:1"><b>' + lbl + '</b><br><small class="teks-2">' + (c[k] ? 'Tersimpan di 01_Aset_Branding' : 'Belum ada foto') + '</small></div><button class="btn btn-garis btn-kecil" data-foto="' + k + '">' + ik('unggah') + 'Unggah</button></div>'; };
    el.innerHTML = '<div class="grid-2 rata">' +
      kartu('Hero Beranda', 'Judul serif dua baris (baris kedua berwarna emas)', '<form data-sek="hero">' + Form.render([{ k: 'b1', label: 'Judul baris 1', bawaan: hero[0] || '' }, { k: 'b2', label: 'Judul baris 2 (emas)', bawaan: hero[1] || '' }, { k: 'konten', label: 'Subjudul', tipe: 'textarea', baris: 2, bawaan: (p.hero || {}).konten || '' }]) + '<button class="btn btn-primer btn-kecil" style="margin-top:12px">Simpan</button></form>') +
      kartu('Foto Beranda', 'Gunakan dokumentasi asli sekolah; foto siswa hanya dengan izin orang tua', '<div class="tumpuk">' + foto('hero_file_id', 'Foto hero') + foto('gedung_file_id', 'Foto gedung sekolah') + foto('spmb_file_id', 'Foto blok SPMB') + '</div>') +
      kartu('Wallpaper Beranda', 'Gambar latar halus di belakang beranda publik (tidak tampil di panel Admin)', '<div class="tumpuk">' + foto('wallpaper_file_id', 'Gambar wallpaper') +
        '<label class="saklar"><input type="checkbox" id="wp-aktif"' + (c.wallpaper_aktif === 'YA' ? ' checked' : '') + '><span class="saklar-jalur"></span><span><b>Tampilkan wallpaper di beranda</b><small>Gunakan foto lebar (lanskap) minimal 1600 px.</small></span></label>' +
        '<div class="field"><label for="wp-op">Opacity: <b id="wp-nilai">' + (c.wallpaper_opacity || 18) + '%</b></label><input type="range" id="wp-op" min="0" max="100" step="1" value="' + (c.wallpaper_opacity || 18) + '" style="accent-color:var(--navy);width:100%"></div>' +
        '<div id="wp-pratinjau" style="position:relative;height:110px;border-radius:12px;overflow:hidden;border:1px solid var(--garis);background:var(--latar)">' + (c.wallpaper_file_id ? '<img src="' + thumb(c.wallpaper_file_id, 800) + '" alt="" referrerpolicy="no-referrer" style="position:absolute;inset:0;width:100%;height:100%;object-fit:cover;opacity:' + ((c.wallpaper_opacity || 18) / 100) + '">' : '') + '<div style="position:relative;padding:16px"><b class="judul-serif" style="font-size:20px">Contoh teks beranda</b><p class="teks-2 kecil" style="margin:4px 0 0">Pastikan teks tetap mudah dibaca.</p></div></div>' +
        '<button type="button" class="btn btn-primer btn-kecil" data-wallpaper-simpan style="justify-self:start">Simpan wallpaper</button></div>') +
      kartu('Tentang Sekolah', '', '<form data-sek="sejarah">' + Form.render([{ k: 'judul', label: 'Judul', lebar: 'penuh', bawaan: (p.sejarah || {}).judul || '' }, { k: 'konten', label: 'Sejarah singkat', tipe: 'textarea', baris: 4, bawaan: (p.sejarah || {}).konten || '' }]) + '<button class="btn btn-primer btn-kecil" style="margin-top:12px">Simpan</button></form>') +
      kartu('Sambutan Kepala Sekolah', '', '<form data-sek="sambutan"><div class="unggah-aset" style="margin-bottom:12px"><span class="thumb">' + ((p.sambutan || {}).gambar_url ? '<img src="' + thumb(p.sambutan.gambar_url, 300) + '" referrerpolicy="no-referrer" alt="">' : ik('user')) + '</span><div style="flex:1"><b>Foto Kepala Sekolah</b></div><button type="button" class="btn btn-garis btn-kecil" data-foto-sambutan>' + ik('unggah') + 'Unggah</button></div>' + Form.render([{ k: 'konten', label: 'Teks sambutan', tipe: 'textarea', baris: 4, bawaan: (p.sambutan || {}).konten || '' }]) + '<button class="btn btn-primer btn-kecil" style="margin-top:12px">Simpan</button></form>') +
      kartu('Visi', '', '<form data-sek="visi">' + Form.render([{ k: 'konten', label: 'Visi sekolah', tipe: 'textarea', baris: 2, bawaan: (p.visi || {}).konten || '' }]) + '<button class="btn btn-primer btn-kecil" style="margin-top:12px">Simpan</button></form>') +
      kartu('Misi & Tujuan', 'Satu butir per baris', '<form data-sek="misi">' + Form.render([{ k: 'konten', label: 'Misi', tipe: 'textarea', baris: 5, bawaan: (p.misi || {}).konten || '' }]) + '<button class="btn btn-primer btn-kecil" style="margin-top:10px">Simpan misi</button></form><form data-sek="tujuan" style="margin-top:14px">' + Form.render([{ k: 'konten', label: 'Tujuan', tipe: 'textarea', baris: 4, bawaan: (p.tujuan || {}).konten || '' }]) + '<button class="btn btn-primer btn-kecil" style="margin-top:10px">Simpan tujuan</button></form>') +
      kartu('Pita Keunggulan', 'Lima keunggulan dengan ikon emas', '<form data-sek="keunggulan">' + ung.slice(0, 5).map(function (u, i) { return '<div class="form-grid" style="grid-template-columns:120px 1fr;margin-bottom:10px">' + '<div class="field"><select name="ikon' + i + '" aria-label="Ikon ' + (i + 1) + '">' + IKON_O.map(function (o) { return '<option value="' + o[0] + '"' + (u.ikon === o[0] ? ' selected' : '') + '>' + o[1] + '</option>'; }).join('') + '</select></div><div class="field"><input name="judul' + i + '" placeholder="Judul" value="' + esc(u.judul) + '" aria-label="Judul ' + (i + 1) + '"></div><div class="field penuh" style="margin-top:-8px"><input name="teks' + i + '" placeholder="Keterangan singkat" value="' + esc(u.teks) + '" aria-label="Keterangan ' + (i + 1) + '"></div></div>'; }).join('') + '<button class="btn btn-primer btn-kecil">Simpan</button></form>') +
      kartu('Angka Statistik', 'Kosongkan Guru/Ekskul agar dihitung otomatis', '<form data-sek="statistik">' + Form.render([{ k: 'siswa', label: 'Jumlah siswa', tipe: 'number', bawaan: stt.siswa }, { k: 'guru', label: 'Guru & tendik', tipe: 'number', bawaan: stt.guru }, { k: 'rombel', label: 'Rombel', tipe: 'number', bawaan: stt.rombel }, { k: 'ekskul', label: 'Ekstrakurikuler', tipe: 'number', bawaan: stt.ekskul }, { k: 'prestasi', label: 'Prestasi', tipe: 'number', bawaan: stt.prestasi }, { k: 'tahun_berdiri', label: 'Tahun berdiri', tipe: 'number', bawaan: stt.tahun_berdiri }]) + '<button class="btn btn-primer btn-kecil" style="margin-top:12px">Simpan</button></form>') + '</div>';
    el.addEventListener('submit', function (e) {
      e.preventDefault(); var f = e.target, sek = f.dataset.sek, v = Form.baca(f), b = $('button', f), row = { section_key: sek };
      if (sek === 'hero') { row.judul = (v.b1 || '') + '|' + (v.b2 || ''); row.konten = v.konten; }
      else if (sek === 'keunggulan') { var arr = []; for (var i = 0; i < 5; i++) if (v['judul' + i]) arr.push({ ikon: v['ikon' + i], judul: v['judul' + i], teks: v['teks' + i] }); row.konten = JSON.stringify(arr); row.judul = 'Keunggulan'; }
      else if (sek === 'statistik') { row.konten = JSON.stringify(v); row.judul = 'Statistik'; }
      else { row.konten = v.konten; if (v.judul !== undefined) row.judul = v.judul; else row.judul = (p[sek] || {}).judul || sek; }
      if (p[sek] && p[sek].gambar_url && row.gambar_url === undefined) row.gambar_url = p[sek].gambar_url;
      UI.sibuk(b, true, 'Menyimpan…');
      tulis('konten.simpan', { tabel: 'ProfilSekolah', row: row }).then(function () { UI.toast('Bagian "' + sek + '" disimpan. Beranda diperbarui.'); }).catch(function (er) { UI.sibuk(b, false); galatForm(f, er); });
    });
    var wpOp = $('#wp-op', el); if (wpOp) wpOp.addEventListener('input', function () { $('#wp-nilai', el).textContent = wpOp.value + '%'; var im = $('#wp-pratinjau img', el); if (im) im.style.opacity = wpOp.value / 100; });
    el.addEventListener('click', function (e) {
      var bw = e.target.closest('[data-wallpaper-simpan]');
      if (bw) { UI.sibuk(bw, true, 'Menyimpan…'); tulis('pengaturan.simpan', { kv: { wallpaper_aktif: $('#wp-aktif', el).checked ? 'YA' : 'TIDAK', wallpaper_opacity: String(wpOp.value) } }).then(function () { UI.toast('Wallpaper beranda disimpan.'); }).catch(function (er) { UI.sibuk(bw, false); UI.galat(er); }); }
    });
    el.addEventListener('click', function (e) {
      var b = e.target.closest('[data-foto]'), bs = e.target.closest('[data-foto-sambutan]');
      if (b) pilihBerkas('image/*').then(function (fs) { if (!fs[0]) return; UI.sibuk(b, true, 'Mengunggah…'); var kv = {}; return unggahAset(fs[0], 'branding', 1600).then(function (r) { kv[b.dataset.foto] = r.fileId; return tulis('pengaturan.simpan', { kv: kv }); }).then(function () { UI.toast('Foto diperbarui.'); }); }).catch(function (er) { UI.sibuk(b, false); UI.galat(er); });
      if (bs) pilihBerkas('image/*').then(function (fs) { if (!fs[0]) return; UI.sibuk(bs, true, 'Mengunggah…'); return unggahAset(fs[0], 'branding', 600).then(function (r) { return tulis('konten.simpan', { tabel: 'ProfilSekolah', row: { section_key: 'sambutan', judul: (p.sambutan || {}).judul || 'Sambutan Kepala Sekolah', konten: (p.sambutan || {}).konten || '', gambar_url: r.fileId } }); }).then(function () { UI.toast('Foto kepala sekolah diperbarui.'); }); }).catch(function (er) { UI.sibuk(bs, false); UI.galat(er); });
    });
  }
  function daftarItem(rows, fItem, kosong) { return rows.length ? '<div class="daftar-item">' + rows.map(fItem).join('') + '</div>' : '<div class="kartu kosong">' + ik('info') + kosong + '</div>'; }
  function kontenPTK(ctx, h, el) {
    var rows = h[0], KAT = ['Guru Kelas', 'Guru Mapel', 'Tenaga Kependidikan', 'Kepala Sekolah'];
    el.innerHTML = '<div class="baris antara" style="margin-bottom:12px"><p class="teks-2 kecil" style="margin:0">' + rows.length + ' PTK · urutan menentukan tampilan di beranda.</p><button class="btn btn-primer btn-kecil" data-tambah>' + ik('tambah') + 'Tambah PTK</button></div>' +
      daftarItem(rows, function (r, i) { return '<div class="kartu item-baris"><span class="thumb">' + (r.foto_url ? '<img src="' + thumb(r.foto_url) + '" alt="" referrerpolicy="no-referrer" loading="lazy">' : esc(String(r.nama).charAt(0))) + '</span><div class="tengah-isi"><b>' + esc(r.nama) + '</b><small>' + esc([r.kategori, r.jabatan, r.nip_nuptk].filter(Boolean).join(' · ')) + '</small></div>' + (r.aktif === 'TIDAK' ? '<span class="lencana lencana-abu">Disembunyikan</span>' : '') +
        '<div class="sel-aksi"><button class="btn-mini" data-naik="' + i + '" aria-label="Naikkan" title="Naikkan"' + (i ? '' : ' disabled') + '>' + ik('atas') + '</button><button class="btn-mini" data-turun="' + i + '" aria-label="Turunkan" title="Turunkan"' + (i < rows.length - 1 ? '' : ' disabled') + '>' + ik('bawah') + '</button><button class="btn-mini" data-ubah="' + r.id + '" aria-label="Ubah">' + ik('ubah') + '</button><button class="btn-mini bahaya" data-hapus="' + r.id + '" aria-label="Hapus">' + ik('hapus') + '</button></div></div>'; }, 'Belum ada data guru & tendik.');
    var form = function (r) {
      var fotoId = r ? r.foto_url : '';
      modalForm({ judul: r ? 'Ubah PTK' : 'Tambah PTK', nilai: r || { aktif: 'YA', kategori: 'Guru Kelas' }, spec: [{ k: 'nama', label: 'Nama lengkap & gelar', wajib: true, lebar: 'penuh' }, { k: 'nip_nuptk', label: 'NIP / NUPTK' }, { k: 'kategori', label: 'Kategori', tipe: 'select', opsi: KAT }, { k: 'jabatan', label: 'Jabatan', ph: 'Wali Kelas 1' }, { k: 'pendidikan', label: 'Pendidikan', ph: 'S1 PGSD' }, { k: 'aktif', label: 'Tampilkan di beranda', tipe: 'switch' }],
        isiTambahan: '<div class="unggah-aset" style="margin-top:14px"><span class="thumb" id="ptk-thumb">' + (fotoId ? '<img src="' + thumb(fotoId, 300) + '" alt="" referrerpolicy="no-referrer">' : ik('user')) + '</span><div style="flex:1"><b>Foto profil</b><br><small class="teks-2">Rasio potret, otomatis dikompres.</small></div><button type="button" class="btn btn-garis btn-kecil" id="ptk-foto">' + ik('unggah') + 'Pilih foto</button></div>',
        ekstra: function (el) { $('#ptk-foto', el).onclick = function () { var b = this; pilihBerkas('image/*').then(function (fs) { if (!fs[0]) return; UI.sibuk(b, true, 'Mengunggah…'); return unggahAset(fs[0], 'ptk', 700).then(function (x) { fotoId = x.fileId; $('#ptk-thumb', el).innerHTML = '<img src="' + URL.createObjectURL(fs[0]) + '" alt="">'; }); }).catch(UI.galat).finally(function () { UI.sibuk(b, false); }); }; },
        simpan: function (v) { var row = Object.assign({}, v, { aktif: yaTidak(v.aktif), foto_url: fotoId }); if (r) row.id = r.id; return tulis('konten.simpan', { tabel: 'PTK', row: row }); } });
    };
    el.addEventListener('click', function (e) {
      var b;
      if (e.target.closest('[data-tambah]')) return form(null);
      if ((b = e.target.closest('[data-ubah]'))) return form(rows.filter(function (r) { return r.id === b.dataset.ubah; })[0]);
      if ((b = e.target.closest('[data-hapus]'))) return UI.konfirmasi({ judul: 'Hapus PTK?', pesan: 'Data akan dihapus dari direktori.', ya: 'Hapus', bahaya: true }).then(function (y) { if (y) return tulis('konten.hapus', { tabel: 'PTK', id: b.dataset.hapus }).then(function () { UI.toast('Dihapus.'); }); }).catch(UI.galat);
      if ((b = e.target.closest('[data-naik],[data-turun]'))) { var i = Number(b.dataset.naik || b.dataset.turun), j = b.dataset.naik !== undefined ? i - 1 : i + 1, ids = rows.map(function (r) { return r.id; }); var t = ids[i]; ids[i] = ids[j]; ids[j] = t; return tulis('konten.urut', { tabel: 'PTK', ids: ids }).catch(UI.galat); }
    });
  }
  var HARI = ['Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];
  function kontenJadwal(ctx, h, el) {
    var rows = h[0], st = ctx.st, kelas = [];
    rows.forEach(function (r) { if (kelas.indexOf(String(r.kelas)) < 0) kelas.push(String(r.kelas)); }); kelas.sort(function (a, b) { return a.localeCompare(b, 'id', { numeric: true }); });
    if (kelas.indexOf(st.kelas) < 0) st.kelas = kelas[0] || '';
    var r2 = rows.filter(function (r) { return String(r.kelas) === st.kelas; }).sort(function (a, b) { return HARI.indexOf(a.hari) - HARI.indexOf(b.hari) || Number(a.jam_ke) - Number(b.jam_ke); });
    el.innerHTML = '<div class="baris antara" style="margin-bottom:12px"><div class="saringan" style="margin:0">' + kelas.map(function (k) { return '<button class="chip' + (k === st.kelas ? ' aktif' : '') + '" data-kelas="' + esc(k) + '">Kelas ' + esc(k) + '</button>'; }).join('') + '</div><div class="baris"><button class="btn btn-garis btn-kecil" data-templat>' + ik('unduh') + 'Templat CSV</button><button class="btn btn-garis btn-kecil" data-impor>' + ik('unggah') + 'Impor CSV/Excel</button><button class="btn btn-primer btn-kecil" data-tambah>' + ik('tambah') + 'Tambah</button></div></div>' +
      (r2.length ? '<div class="kartu" style="overflow:auto"><table class="tabel-admin"><thead><tr><th>Hari</th><th>Jam</th><th>Waktu</th><th>Mata Pelajaran</th><th>Guru</th><th>Ruang</th><th>Semester</th><th></th></tr></thead><tbody>' + r2.map(function (r) { return '<tr style="cursor:default"><td>' + esc(r.hari) + '</td><td>' + esc(r.jam_ke) + '</td><td>' + esc(r.waktu) + '</td><td><b>' + esc(r.mata_pelajaran) + '</b></td><td>' + esc(r.guru_pengampu) + '</td><td>' + esc(r.ruang) + '</td><td>' + esc(r.semester) + '</td><td><div class="sel-aksi"><button class="btn-mini" data-ubah="' + r.id + '" aria-label="Ubah">' + ik('ubah') + '</button><button class="btn-mini bahaya" data-hapus="' + r.id + '" aria-label="Hapus">' + ik('hapus') + '</button></div></td></tr>'; }).join('') + '</tbody></table></div>'
        : '<div class="kartu kosong">' + ik('kalender') + 'Belum ada jadwal. Tambah satu per satu atau impor dari CSV/Excel (kolom: kelas, hari, jam_ke, waktu, mata_pelajaran, guru_pengampu, ruang, semester).</div>');
    var form = function (r) { modalForm({ judul: r ? 'Ubah Jadwal' : 'Tambah Jadwal', nilai: r || { kelas: st.kelas || '1', hari: 'Senin' }, spec: [{ k: 'kelas', label: 'Kelas / rombel', wajib: true, ph: '1 atau 1A' }, { k: 'hari', label: 'Hari', tipe: 'select', opsi: HARI }, { k: 'jam_ke', label: 'Jam ke', tipe: 'number' }, { k: 'waktu', label: 'Waktu', ph: '07.00–07.35' }, { k: 'mata_pelajaran', label: 'Mata pelajaran', wajib: true, bantuan: 'Tulis "Istirahat" untuk baris istirahat.' }, { k: 'guru_pengampu', label: 'Guru pengampu' }, { k: 'ruang', label: 'Ruang' }, { k: 'semester', label: 'Semester', ph: 'Ganjil 2027/2028' }],
      simpan: function (v) { if (r) v.id = r.id; st.kelas = v.kelas; return tulis('konten.simpan', { tabel: 'JadwalPelajaran', row: v }); } }); };
    el.addEventListener('click', function (e) {
      var b;
      if ((b = e.target.closest('[data-kelas]'))) { st.kelas = b.dataset.kelas; return Router.segarkanDiam(); }
      if (e.target.closest('[data-tambah]')) return form(null);
      if ((b = e.target.closest('[data-ubah]'))) return form(rows.filter(function (r) { return r.id === b.dataset.ubah; })[0]);
      if ((b = e.target.closest('[data-hapus]'))) return UI.konfirmasi({ judul: 'Hapus baris jadwal?', ya: 'Hapus', bahaya: true }).then(function (y) { if (y) return tulis('konten.hapus', { tabel: 'JadwalPelajaran', id: b.dataset.hapus }); }).catch(UI.galat);
      if (e.target.closest('[data-templat]')) return I.Berkas.unduhBlob(new Blob(['\ufeffkelas,hari,jam_ke,waktu,mata_pelajaran,guru_pengampu,ruang,semester\r\n1,Senin,1,07.00-07.35,Upacara Bendera,Wali Kelas,Lapangan,Ganjil\r\n1,Senin,2,07.35-08.10,Bahasa Indonesia,Wali Kelas,Kelas 1,Ganjil\r\n'], { type: 'text/csv' }), 'Templat_Jadwal.csv');
      if (e.target.closest('[data-impor]')) return pilihBerkas('.csv,.xlsx,.xls').then(function (fs) {
        if (!fs[0]) return;
        return I.muatLib('xlsx').then(function (X) { return fs[0].arrayBuffer().then(function (buf) { var wb = X.read(buf, { type: 'array' }); return X.utils.sheet_to_json(wb.Sheets[wb.SheetNames[0]], { defval: '', raw: false }); }); }).then(function (data) {
          var norm = data.map(function (o) { var n = {}; Object.keys(o).forEach(function (k) { n[k.toLowerCase().trim().replace(/[\s.]+/g, '_').replace('mapel', 'mata_pelajaran').replace(/^guru$/, 'guru_pengampu').replace(/^jam$/, 'jam_ke')] = String(o[k]).trim(); }); return n; }).filter(function (r) { return r.kelas && r.hari && r.mata_pelajaran; });
          if (!norm.length) throw new Error('Tidak ada baris valid. Pastikan header: kelas, hari, jam_ke, waktu, mata_pelajaran, guru_pengampu, ruang, semester.');
          var kls = []; norm.forEach(function (r) { if (kls.indexOf(r.kelas) < 0) kls.push(r.kelas); });
          return UI.konfirmasi({ judul: 'Impor ' + norm.length + ' baris jadwal?', pesan: 'Kelas: ' + esc(kls.join(', ')) + '.', isiTambahan: '<label class="cek" style="margin-top:12px"><input type="checkbox" id="imp-ganti" checked><span><b>Ganti</b> jadwal kelas tersebut (hapus baris lama kelas yang sama)</span></label>', ya: 'Impor', ambil: function (el) { return { ganti: $('#imp-ganti', el).checked }; } })
            .then(function (o) { if (!o) return; return tulis('jadwal.impor', { rows: norm, mode: o.ganti ? 'ganti' : 'tambah' }).then(function (r) { st.kelas = kls[0]; UI.toast(r.tambah + ' baris diimpor' + (r.hapus ? ', ' + r.hapus + ' baris lama diganti.' : '.')); }); });
        });
      }).catch(UI.galat);
    });
  }
  function kontenEkskul(ctx, h, el) {
    var rows = h[0];
    el.innerHTML = '<div class="baris antara" style="margin-bottom:12px"><p class="teks-2 kecil" style="margin:0">' + rows.length + ' ekstrakurikuler</p><button class="btn btn-primer btn-kecil" data-tambah>' + ik('tambah') + 'Tambah Ekskul</button></div>' +
      daftarItem(rows, function (r) { var f = String(r.foto_url || '').split(',').filter(Boolean); return '<div class="kartu item-baris"><span class="thumb">' + (f[0] ? '<img src="' + thumb(f[0]) + '" alt="" referrerpolicy="no-referrer" loading="lazy">' : ik('piala')) + '</span><div class="tengah-isi"><b>' + esc(r.nama_ekskul) + '</b><small>' + esc([r.kategori, r.jadwal_latihan, r.pembina, f.length + ' foto'].filter(Boolean).join(' · ')) + '</small></div>' + (r.aktif === 'TIDAK' ? '<span class="lencana lencana-abu">Disembunyikan</span>' : '') + '<div class="sel-aksi"><button class="btn-mini" data-ubah="' + r.id + '" aria-label="Ubah">' + ik('ubah') + '</button><button class="btn-mini bahaya" data-hapus="' + r.id + '" aria-label="Hapus">' + ik('hapus') + '</button></div></div>'; }, 'Belum ada ekstrakurikuler.');
    var form = function (r) {
      var foto = String((r && r.foto_url) || '').split(',').filter(Boolean);
      var gambarFoto = function (el) { $('#eks-foto', el).innerHTML = foto.map(function (id, i) { return '<span class="thumb" style="position:relative;width:72px;height:72px;border-radius:10px;overflow:hidden;display:inline-block;margin:4px"><img src="' + thumb(id, 200) + '" alt="" referrerpolicy="no-referrer" style="width:100%;height:100%;object-fit:cover"><button type="button" data-hf="' + i + '" class="btn-mini bahaya" style="position:absolute;top:2px;right:2px;width:24px;height:24px" aria-label="Hapus foto">' + ik('x') + '</button></span>'; }).join('') || '<small class="teks-2">Belum ada foto galeri.</small>'; };
      modalForm({ judul: r ? 'Ubah Ekstrakurikuler' : 'Tambah Ekstrakurikuler', nilai: r || { aktif: 'YA' }, lebar: 700, spec: [{ k: 'nama_ekskul', label: 'Nama ekskul', wajib: true }, { k: 'kategori', label: 'Kategori', ph: 'Olahraga / Seni / Wajib' }, { k: 'pembina', label: 'Pembina' }, { k: 'jadwal_latihan', label: 'Jadwal latihan', ph: 'Jumat, 14.00' }, { k: 'lokasi', label: 'Lokasi' }, { k: 'prestasi', label: 'Prestasi' }, { k: 'deskripsi', label: 'Deskripsi', tipe: 'textarea', baris: 3 }, { k: 'aktif', label: 'Tampilkan di beranda', tipe: 'switch' }],
        isiTambahan: '<div style="margin-top:14px"><div class="baris antara"><b>Galeri foto</b><button type="button" class="btn btn-garis btn-kecil" id="eks-tambah-foto">' + ik('unggah') + 'Tambah foto</button></div><div id="eks-foto" style="margin-top:8px"></div></div>',
        ekstra: function (el) {
          gambarFoto(el);
          $('#eks-foto', el).onclick = function (e) { var b = e.target.closest('[data-hf]'); if (b) { foto.splice(Number(b.dataset.hf), 1); gambarFoto(el); } };
          $('#eks-tambah-foto', el).onclick = function () { var b = this; pilihBerkas('image/*', true).then(function (fs) { if (!fs.length) return; UI.sibuk(b, true, 'Mengunggah ' + fs.length + '…'); return fs.reduce(function (p, f) { return p.then(function () { return unggahAset(f, 'ekskul', 1200).then(function (x) { foto.push(x.fileId); gambarFoto(el); }); }); }, Promise.resolve()); }).catch(UI.galat).finally(function () { UI.sibuk(b, false); }); };
        },
        simpan: function (v) { var row = Object.assign({}, v, { aktif: yaTidak(v.aktif), foto_url: foto.join(',') }); if (r) row.id = r.id; return tulis('konten.simpan', { tabel: 'Ekstrakurikuler', row: row }); } });
    };
    el.addEventListener('click', function (e) {
      var b; if (e.target.closest('[data-tambah]')) return form(null);
      if ((b = e.target.closest('[data-ubah]'))) return form(rows.filter(function (r) { return r.id === b.dataset.ubah; })[0]);
      if ((b = e.target.closest('[data-hapus]'))) return UI.konfirmasi({ judul: 'Hapus ekskul?', ya: 'Hapus', bahaya: true }).then(function (y) { if (y) return tulis('konten.hapus', { tabel: 'Ekstrakurikuler', id: b.dataset.hapus }); }).catch(UI.galat);
    });
  }
  function kontenPengumuman(ctx, h, el) {
    var rows = h[0], KAT = ['Jadwal Seleksi', 'Persyaratan', 'Daftar Ulang', 'Umum'];
    el.innerHTML = '<div class="baris antara" style="margin-bottom:12px"><p class="teks-2 kecil" style="margin:0">Hanya pengumuman dengan "Tampil di beranda" aktif yang muncul di halaman depan.</p><button class="btn btn-primer btn-kecil" data-tambah>' + ik('tambah') + 'Tulis Pengumuman</button></div>' +
      daftarItem(rows, function (r) { return '<div class="kartu item-baris"><span class="thumb">' + ik('toa') + '</span><div class="tengah-isi"><b>' + esc(r.judul) + '</b><small>' + esc(r.kategori) + ' · ' + I.tgl(r.tanggal) + '</small></div>' + (r.aktif === 'TIDAK' ? '<span class="lencana lencana-abu">Nonaktif</span>' : r.tampil_landing === 'TIDAK' ? '<span class="lencana lencana-kuning">Tidak di beranda</span>' : '<span class="lencana lencana-hijau">Tampil</span>') + '<div class="sel-aksi"><button class="btn-mini" data-ubah="' + r.id + '" aria-label="Ubah">' + ik('ubah') + '</button><button class="btn-mini bahaya" data-hapus="' + r.id + '" aria-label="Hapus">' + ik('hapus') + '</button></div></div>'; }, 'Belum ada pengumuman.');
    var form = function (r) { modalForm({ judul: r ? 'Ubah Pengumuman' : 'Tulis Pengumuman', lebar: 700, nilai: r || { kategori: 'Umum', tanggal: I.hariIni(), tampil_landing: 'YA', aktif: 'YA' }, spec: [{ k: 'judul', label: 'Judul', wajib: true, lebar: 'penuh' }, { k: 'kategori', label: 'Kategori', tipe: 'select', opsi: KAT }, { k: 'tanggal', label: 'Tanggal', tipe: 'date' }, { k: 'isi', label: 'Isi pengumuman', tipe: 'textarea', baris: 6 }, { k: 'lampiran_url', label: 'Tautan lampiran (opsional)', ph: 'https://drive.google.com/…', lebar: 'penuh' }, { k: 'tampil_landing', label: 'Tampil di beranda', tipe: 'switch' }, { k: 'aktif', label: 'Aktif', tipe: 'switch' }],
      simpan: function (v) { var row = Object.assign({}, v, { tampil_landing: yaTidak(v.tampil_landing), aktif: yaTidak(v.aktif) }); if (r) row.id = r.id; return tulis('konten.simpan', { tabel: 'Pengumuman', row: row }); } }); };
    el.addEventListener('click', function (e) {
      var b; if (e.target.closest('[data-tambah]')) return form(null);
      if ((b = e.target.closest('[data-ubah]'))) return form(rows.filter(function (r) { return r.id === b.dataset.ubah; })[0]);
      if ((b = e.target.closest('[data-hapus]'))) return UI.konfirmasi({ judul: 'Hapus pengumuman?', ya: 'Hapus', bahaya: true }).then(function (y) { if (y) return tulis('konten.hapus', { tabel: 'Pengumuman', id: b.dataset.hapus }); }).catch(UI.galat);
    });
  }

  /* ============================ PORTAL RESMI FOOTER ============================ */
  Router.daftar('portal', {
    judul: 'Portal Resmi Footer', kerangka: 'tabel',
    muat: function () { return [['konten.list', { tabel: 'PortalResmi' }]]; },
    render: function (ctx) {
      return muatData(this, ctx).then(function (h) {
        var rows = h[0];
        ctx.el.innerHTML = '<div class="grid-2"><div>' + kartu('Daftar Portal Resmi Pendidikan', 'Tampil di footer, dua kolom. Klik nama langsung membuka URL tujuan.', daftarItem(rows, function (r, i) {
          return '<div class="kartu item-baris" style="box-shadow:none"><span class="thumb">' + (i + 1) + '</span><div class="tengah-isi"><b>' + esc(r.nama_tampilan) + '</b><small><a href="' + esc(r.url_tujuan) + '" target="_blank" rel="noopener" class="teks-emas">' + esc(r.url_tujuan) + '</a></small></div>' +
            '<label class="saklar" title="Tampilkan"><input type="checkbox" data-aktif="' + r.id + '"' + (r.aktif !== 'TIDAK' ? ' checked' : '') + '><span class="saklar-jalur"></span></label><div class="sel-aksi"><button class="btn-mini" data-naik="' + i + '"' + (i ? '' : ' disabled') + ' aria-label="Naikkan">' + ik('atas') + '</button><button class="btn-mini" data-turun="' + i + '"' + (i < rows.length - 1 ? '' : ' disabled') + ' aria-label="Turunkan">' + ik('bawah') + '</button><button class="btn-mini" data-ubah="' + r.id + '" aria-label="Ubah">' + ik('ubah') + '</button><button class="btn-mini bahaya" data-hapus="' + r.id + '" aria-label="Hapus">' + ik('hapus') + '</button></div></div>';
        }, 'Belum ada portal.'), '<button class="btn btn-primer btn-kecil" data-tambah>' + ik('tambah') + 'Tambah</button>') + '</div>' +
          '<div>' + kartu('Pratinjau Footer', 'Sesuai tampilan publik', '<div class="footer" style="border-radius:12px;padding:20px"><h4>Portal Resmi Pendidikan</h4><ul class="portal-resmi">' + rows.filter(function (r) { return r.aktif !== 'TIDAK'; }).map(function (r) { return '<li><a href="' + esc(r.url_tujuan) + '" target="_blank" rel="noopener">' + ik('luar') + esc(r.nama_tampilan) + '</a></li>'; }).join('') + '</ul></div><p class="teks-2 kecil" style="margin-top:12px">Setiap perubahan nama/URL tercatat di Audit Log. Beranda diperbarui seketika (cache otomatis disegarkan).</p>') + '</div></div>';
        var form = function (r) { modalForm({ judul: r ? 'Ubah Portal' : 'Tambah Portal', nilai: r || { aktif: 'YA', buka_tab_baru: 'YA' }, spec: [{ k: 'nama_tampilan', label: 'Nama tampilan', wajib: true, lebar: 'penuh' }, { k: 'url_tujuan', label: 'URL tujuan', wajib: true, lebar: 'penuh', ph: 'https://', bantuan: 'Wajib diawali https:// atau http://' }, { k: 'aktif', label: 'Tampilkan', tipe: 'switch' }, { k: 'buka_tab_baru', label: 'Buka di tab baru', tipe: 'switch' }],
          simpan: function (v) { var row = Object.assign({}, v, { aktif: yaTidak(v.aktif), buka_tab_baru: yaTidak(v.buka_tab_baru) }); if (r) { row.id = r.id; row.urutan = r.urutan; } return tulis('konten.simpan', { tabel: 'PortalResmi', row: row }); } }); };
        ctx.el.addEventListener('click', function (e) {
          var b; if (e.target.closest('[data-tambah]')) return form(null);
          if ((b = e.target.closest('[data-ubah]'))) return form(rows.filter(function (r) { return r.id === b.dataset.ubah; })[0]);
          if ((b = e.target.closest('[data-hapus]'))) return UI.konfirmasi({ judul: 'Hapus portal?', ya: 'Hapus', bahaya: true }).then(function (y) { if (y) return tulis('konten.hapus', { tabel: 'PortalResmi', id: b.dataset.hapus }); }).catch(UI.galat);
          if ((b = e.target.closest('[data-naik],[data-turun]'))) { var i = Number(b.dataset.naik || b.dataset.turun), j = b.dataset.naik !== undefined ? i - 1 : i + 1, ids = rows.map(function (r) { return r.id; }); var t = ids[i]; ids[i] = ids[j]; ids[j] = t; return tulis('konten.urut', { tabel: 'PortalResmi', ids: ids }).catch(UI.galat); }
        });
        $$('[data-aktif]', ctx.el).forEach(function (c) { c.onchange = function () { var r = rows.filter(function (x) { return x.id === c.dataset.aktif; })[0]; tulis('konten.simpan', { tabel: 'PortalResmi', row: Object.assign({}, r, { aktif: c.checked ? 'YA' : 'TIDAK' }) }).catch(function (e) { c.checked = !c.checked; UI.galat(e); }); }; });
      });
    }
  });

  /* ============================ KOP SURAT ============================ */
  Router.daftar('kop', {
    judul: 'Kop Surat',
    muat: function () { return [['pengaturan.get', {}]]; },
    render: function (ctx) {
      return muatData(this, ctx).then(function (h) {
        var c = h[0].config, sa = Sesi.sa();
        var pr = function (v) { return '<div class="kop-pratinjau"><div class="a4" style="padding:0;box-shadow:none;max-width:none">' + A.kopHtml({ b1: v.kop_baris_1, b2: v.kop_baris_2, b3: v.kop_baris_3, alamat: v.kop_alamat, logo: c.logo_file_id ? thumb(c.logo_file_id, 200) : '', logoPemda: c.logo_pemda_file_id ? thumb(c.logo_pemda_file_id, 200) : '' }) + '<p style="text-align:center;color:#5B6478;font-size:12px">… isi dokumen …</p></div></div>'; };
        var logo = function (k, lbl) { return '<div class="unggah-aset"><span class="thumb">' + (c[k] ? '<img src="' + thumb(c[k], 200) + '" alt="" referrerpolicy="no-referrer">' : ik('gambar')) + '</span><div style="flex:1"><b>' + lbl + '</b><br><small class="teks-2">PNG/JPG persegi, latar transparan lebih baik.</small></div>' + (sa ? '<button class="btn btn-garis btn-kecil" data-logo="' + k + '">' + ik('unggah') + 'Unggah</button>' : '<small class="teks-2">Superadmin</small>') + '</div>'; };
        ctx.el.innerHTML = '<div class="grid-2 rata">' + kartu('Teks Kop Surat', 'Berlaku untuk semua PDF berikutnya (bukti, rekap, pengumuman)', '<form id="f-kop">' + Form.render([{ k: 'kop_baris_1', label: 'Baris 1', lebar: 'penuh' }, { k: 'kop_baris_2', label: 'Baris 2', lebar: 'penuh' }, { k: 'kop_baris_3', label: 'Baris 3 (tebal & besar)', lebar: 'penuh' }, { k: 'kop_alamat', label: 'Baris alamat', tipe: 'textarea', baris: 2 }], c) + '<button class="btn btn-primer" style="margin-top:14px">' + ik('centang') + 'Simpan Kop</button></form>') +
          '<div class="tumpuk">' + kartu('Pratinjau Kop', 'Logo Pemkab di kiri, logo sekolah di kanan, garis ganda', '<div id="kop-prat">' + pr(c) + '</div>') + kartu('Logo', '', '<div class="tumpuk">' + logo('logo_pemda_file_id', 'Logo Pemkab (kiri)') + logo('logo_file_id', 'Logo sekolah (kanan)') + '</div>') + '</div></div>';
        var f = $('#f-kop', ctx.el);
        f.oninput = I.debounce(function () { $('#kop-prat', ctx.el).innerHTML = pr(Object.assign({}, c, Form.baca(f))); }, 120);
        f.onsubmit = function (e) { e.preventDefault(); var b = $('button', f); UI.sibuk(b, true, 'Menyimpan…'); tulis('pengaturan.simpan', { kv: Form.baca(f) }).then(function (r) { UI.toast(r.diubah.length ? 'Kop surat disimpan & tercatat di Audit Log.' : 'Tidak ada perubahan.'); }).catch(function (er) { UI.sibuk(b, false); galatForm(f, er); }); };
        ctx.el.addEventListener('click', function (e) { var b = e.target.closest('[data-logo]'); if (!b) return; pilihBerkas('image/png,image/jpeg').then(function (fs) { if (!fs[0]) return; UI.sibuk(b, true, 'Mengunggah…'); var kv = {}; return unggahAset(fs[0], 'branding', 400, 'image/png').then(function (x) { kv[b.dataset.logo] = x.fileId; return tulis('pengaturan.simpan', { kv: kv }); }).then(function () { UI.toast('Logo diperbarui.'); }); }).catch(function (er) { UI.sibuk(b, false); UI.galat(er); }); });
      });
    }
  });

  /* ============================ PENGATURAN SISTEM (Superadmin) ============================ */
  function gabungTtd(ttdUrl, stpUrl) {           // gambar TTD + stempel → 1 PNG (stempel menumpuk TTD)
    var muat = function (u) { return new Promise(function (ok, gagal) { var i = new Image(); i.onload = function () { ok(i); }; i.onerror = gagal; i.src = u; }); };
    return Promise.all([muat(ttdUrl), muat(stpUrl)]).then(function (im) {
      var t = im[0], s = im[1], H = 260, tw = t.width * H / t.height, sh = H * 1.05, sw = s.width * sh / s.height;
      var c = D.createElement('canvas'); c.width = Math.round(sw * 0.62 + tw); c.height = Math.round(Math.max(H, sh)); var g = c.getContext('2d');
      g.globalAlpha = .85; g.drawImage(s, 0, (c.height - sh) / 2, sw, sh); g.globalAlpha = 1; g.drawImage(t, sw * 0.62, (c.height - H) / 2, tw, H);
      return new Promise(function (ok) { c.toBlob(ok, 'image/png'); });
    });
  }
  Router.daftar('pengaturan', {
    judul: 'Pengaturan Sistem',
    muat: function () { return [['pengaturan.get', {}], ['retensi.info', {}]]; },
    render: function (ctx) {
      return muatData(this, ctx).then(function (h) {
        var P = h[0], c = P.config, R = h[1], S = P.sistem || {};
        var simpanKartu = function (id, judul, sub, spec, ekstra) { return '<div class="kartu kartu-pad" id="bag-' + id + '"><div class="kartu-judul"><div><h3>' + judul + '</h3><small>' + sub + '</small></div></div><form data-kv="' + id + '">' + Form.render(spec, c) + (ekstra || '') + '<button class="btn btn-primer btn-kecil" style="margin-top:14px">' + ik('centang') + 'Simpan</button></form></div>'; };
        var asetTtd = function (k, lbl) { return '<div class="unggah-aset"><span class="thumb" data-pratinjau="' + k + '">' + ik('gambar') + '</span><div style="flex:1"><b>' + lbl + '</b><br><small class="teks-2">' + (c[k] ? 'Tersimpan (privat)' : 'Belum diunggah') + ' · PNG transparan</small></div><button type="button" class="btn btn-garis btn-kecil" data-ttd="' + k + '">' + ik('unggah') + 'Unggah</button></div>'; };
        ctx.el.innerHTML = '<div class="grid-2 rata">' +
          simpanKartu('spmb', 'Periode SPMB', 'Formulir publik hanya menerima kiriman saat BUKA dan dalam rentang tanggal', [{ k: 'tahun_ajaran', label: 'Tahun ajaran', ph: '2027/2028' }, { k: 'spmb_status', label: 'Status', tipe: 'select', opsi: ['BUKA', 'TUTUP'] }, { k: 'spmb_tgl_buka', label: 'Tanggal buka', tipe: 'date' }, { k: 'spmb_tgl_tutup', label: 'Tanggal tutup', tipe: 'date' }, { k: 'jalur_spmb', label: 'Jalur (pisah koma)', lebar: 'penuh', bantuan: 'Sesuaikan juknis daerah.' }, { k: 'jalur_keterangan', label: 'Keterangan jalur (Jalur|keterangan per baris)', tipe: 'textarea', baris: 3 }, { k: 'usia_min', label: 'Usia minimal (tahun)', tipe: 'number' }, { k: 'tgl_acuan_usia', label: 'Tanggal acuan usia', tipe: 'date' }, { k: 'spmb_kuota', label: 'Kuota (informasi)', tipe: 'number' }, { k: 'syarat_berkas', label: 'Persyaratan (satu per baris)', tipe: 'textarea', baris: 4 }, { k: 'spmb_jadwal', label: 'Jadwal (kegiatan|tanggal per baris)', tipe: 'textarea', baris: 4 }, { k: 'ketentuan_daftar_ulang', label: 'Ketentuan daftar ulang (satu per baris)', tipe: 'textarea', baris: 4 }]) +
          simpanKartu('identitas', 'Identitas Sekolah', 'Tampil di top bar, footer, dan kop', [{ k: 'nama_sekolah', label: 'Nama sekolah' }, { k: 'npsn', label: 'NPSN' }, { k: 'akreditasi', label: 'Akreditasi' }, { k: 'telepon', label: 'Telepon' }, { k: 'alamat', label: 'Alamat', tipe: 'textarea', baris: 2 }, { k: 'email', label: 'Email resmi', tipe: 'email' }, { k: 'kontak_panitia_wa', label: 'WhatsApp panitia', tipe: 'tel' }, { k: 'url_portal', label: 'URL portal (GitHub Pages)', lebar: 'penuh', ph: 'https://akun.github.io/portal-rawa-gempol/', bantuan: 'Dipakai pada QR verifikasi & tautan cek status.' }, { k: 'sosmed_instagram', label: 'Instagram' }, { k: 'sosmed_facebook', label: 'Facebook' }, { k: 'sosmed_youtube', label: 'YouTube' }]) +
          simpanKartu('ttd', 'Kepala Sekolah, TTD & Stempel', 'Untuk blok tanda tangan semua dokumen resmi', [{ k: 'kepsek_nama', label: 'Nama Kepala Sekolah' }, { k: 'kepsek_nip', label: 'NIP' }, { k: 'kota_penetapan', label: 'Tempat penetapan' }, { k: 'stempel_mode', label: 'Mode stempel', tipe: 'select', opsi: [['DIGITAL', 'DIGITAL — gambar stempel menumpuk TTD'], ['MANUAL', 'MANUAL — sisakan ruang stempel basah']] }], '<div class="tumpuk" style="margin-top:14px">' + asetTtd('ttd_kepsek_file_id', 'Gambar tanda tangan') + asetTtd('stempel_file_id', 'Gambar stempel sekolah') + asetTtd('ttd_komposit_file_id', 'Gabungan TTD + stempel (otomatis)') + '</div>') +
          simpanKartu('dokumen', 'Dokumen & Masa Simpan', 'Penomoran dokumen resmi dan retensi berkas', [{ k: 'format_nomor_dokumen', label: 'Format nomor dokumen', lebar: 'penuh', bantuan: 'Variabel: {urut} {bulan_romawi} {bulan} {tahun}' }, { k: 'retensi_berkas_bulan', label: 'Masa simpan berkas tidak diterima', tipe: 'select', opsi: [['2', '2 bulan sejak tanggal buka'], ['1', '1 bulan sejak tanggal buka']] }, { k: 'email_notif_aktif', label: 'Email bukti & pemberitahuan', tipe: 'select', opsi: [['YA', 'Aktif'], ['TIDAK', 'Nonaktif']] }]) +
          '<div class="kartu kartu-pad" id="bag-retensi"><div class="kartu-judul"><div><h3>Hapus Berkas Kedaluwarsa</h3><small>KK, akta, pasfoto pendaftar Tidak Diterima & Cadangan</small></div>' + ik('hapus') + '</div><dl class="dl-rapi" style="margin-top:0"><dt>Masa simpan</dt><dd>' + R.bulan + ' bulan (berakhir ' + I.tgl(R.batas) + ')</dd><dt>Hasil seleksi</dt><dd>' + (R.terbit ? 'Sudah terbit' : 'Belum terbit') + '</dd><dt>Siap dihapus</dt><dd>' + R.jumlah + ' pendaftar</dd></dl>' +
          (R.alasan ? '<div class="kotak-catatan">' + esc(R.alasan) + '</div>' : '') + '<p class="teks-2 kecil" style="margin-top:10px">Berkas masuk Sampah Google Drive (dapat dipulihkan 30 hari). Baris data pendaftar tetap ada; berkas pendaftar Diterima tidak tersentuh.</p><button class="btn btn-bahaya btn-kecil" id="hapus-retensi"' + (R.jumlah ? '' : ' disabled') + '>' + ik('hapus') + 'Hapus Berkas Kedaluwarsa (' + R.jumlah + ')</button></div>' +
          '<div class="kartu kartu-pad" id="bag-sistem"><div class="kartu-judul"><div><h3>Sistem & Performa</h3><small>Versi ' + esc(S.versi) + ' · kuota email tersisa hari ini: ' + (S.kuotaEmail == null ? '-' : S.kuotaEmail) + '</small></div>' + ik('gear') + '</div><div class="tumpuk"><div class="baris"><a class="btn btn-garis btn-kecil" href="' + esc(S.spreadsheetUrl) + '" target="_blank" rel="noopener">' + ik('grid') + 'Buka Spreadsheet</a><a class="btn btn-garis btn-kecil" href="' + esc(S.folderUrl) + '" target="_blank" rel="noopener">' + ik('berkas') + 'Buka Folder Drive</a></div>' +
          '<label class="saklar"><input type="checkbox" id="keep-warm"' + (S.keepWarm !== 'off' ? ' checked' : '') + '><span class="saklar-jalur"></span><span><b>Jaga cache tetap hangat</b><small>Pemicu 1 menit memanaskan cache beranda (memakai kuota pemicu ±90 menit/hari akun gratis).</small></span></label>' +
          '<button class="btn btn-garis btn-kecil" id="segar-cache">' + ik('segar') + 'Segarkan Cache Server</button><small class="teks-2">Gunakan setelah mengedit data langsung di Google Sheets (perubahan langsung baru terlihat ≤ 1 jam tanpa ini).</small></div></div>' +
          '<div class="kartu kartu-pad" id="bag-migrasi"><div class="kartu-judul"><div><h3>Impor dari Spreadsheet Lama</h3><small>Spreadsheet lama hanya dibaca · pencocokan nama kolom · aman diulang</small></div>' + ik('lapisan') + '</div><div class="field"><label for="mg-src">ID atau URL spreadsheet lama</label><input id="mg-src" placeholder="https://docs.google.com/spreadsheets/d/…"></div><button class="btn btn-garis btn-kecil" id="mg-pindai" style="margin-top:10px">' + ik('cari') + 'Pindai</button><div id="mg-hasil" style="margin-top:12px"></div></div>' +
          '<div class="kartu kartu-pad zona-bahaya" id="bag-arsip"><div class="kartu-judul"><div><h3>Arsipkan Periode</h3><small>Mengunci data periode ' + esc(c.tahun_ajaran) + ' dan memulai penomoran baru</small></div>' + ik('awas') + '</div><p class="teks-2 kecil">Data pendaftar periode berjalan dipindah ke sheet <code>Arsip_SPMB_' + esc(String(c.tahun_ajaran).slice(0, 4)) + '</code>, SPMB ditutup, dan pengumuman hasil disembunyikan. Tindakan ini tidak dapat dibatalkan dari panel.</p><button class="btn btn-bahaya btn-kecil" id="arsip-periode">' + ik('lapisan') + 'Arsipkan Periode…</button></div></div>';
        ctx.el.addEventListener('submit', function (e) {
          e.preventDefault(); var f = e.target, v = Form.baca(f), b = $('button:last-of-type', f); UI.sibuk(b, true, 'Menyimpan…');
          tulis('pengaturan.simpan', { kv: v }, { sesudah: [['pengaturan.get', {}], ['retensi.info', {}], ['auth.boot', {}]] }).then(function (r) { UI.toast(r.diubah.length ? r.diubah.length + ' pengaturan disimpan.' : 'Tidak ada perubahan.'); return API.panggil('auth.boot', {}, { diam: true }).then(function (bb) { Sesi.terapkanBoot(bb); A.gambarMenu(); }); }).catch(function (er) { UI.sibuk(b, false); galatForm(f, er); });
        });
        $$('[data-pratinjau]', ctx.el).forEach(function (t) { var id = c[t.dataset.pratinjau]; if (id) Q('file.get', { id: id }, { ttl: 6e5 }).then(function (f) { t.innerHTML = '<img src="' + f.dataUrl + '" alt="">'; }).catch(function () { }); });
        ctx.el.addEventListener('click', function (e) {
          var b = e.target.closest('[data-ttd]'); if (!b) return;
          var kunci = b.dataset.ttd;
          pilihBerkas('image/png').then(function (fs) {
            if (!fs[0]) return; UI.sibuk(b, true, 'Mengunggah…'); var kv = {};
            return unggahAset(fs[0], 'ttd', 900, 'image/png').then(function (x) {
              kv[kunci] = x.fileId;
              var lain = kunci === 'ttd_kepsek_file_id' ? 'stempel_file_id' : kunci === 'stempel_file_id' ? 'ttd_kepsek_file_id' : null;
              if (!lain || !c[lain]) return;
              return Q('file.get', { id: c[lain] }).then(function (f2) {
                var urlBaru = URL.createObjectURL(fs[0]), ttdU = kunci === 'ttd_kepsek_file_id' ? urlBaru : f2.dataUrl, stpU = kunci === 'stempel_file_id' ? urlBaru : f2.dataUrl;
                return gabungTtd(ttdU, stpU).then(function (blob) { return I.Berkas.keBase64(blob).then(function (b64) { return T('file.unggah', { tujuan: 'ttd', mime: 'image/png', base64: b64, nama: 'ttd_stempel_gabungan.png' }, { tanpaEpoch: true }); }); }).then(function (g) { kv.ttd_komposit_file_id = g.fileId; });
              });
            }).then(function () { return tulis('pengaturan.simpan', { kv: kv }); }).then(function () { UI.toast('Aset tanda tangan diperbarui' + (kv.ttd_komposit_file_id ? ' (gabungan TTD + stempel dibuat otomatis).' : '.')); });
          }).catch(function (er) { UI.sibuk(b, false); UI.galat(er); });
        });
        $('#hapus-retensi', ctx.el).onclick = function () {
          var b = this;
          UI.konfirmasi({ judul: 'Hapus berkas kedaluwarsa?', bahaya: true, ya: 'Ya, pindahkan ke Sampah', pesan: '<b>' + R.jumlah + ' pendaftar</b> (Tidak Diterima & Cadangan) akan dikosongkan kolom berkasnya. Berkas KK, akta, dan pasfoto dipindah ke Sampah Google Drive dan masih dapat dipulihkan selama 30 hari.', isiTambahan: '<div style="max-height:160px;overflow:auto;margin-top:10px;font-size:13px">' + (R.daftar || []).map(function (x) { return '<div>' + esc(x.no) + ' · ' + esc(x.nama) + ' · ' + esc(x.status) + '</div>'; }).join('') + '</div>' })
            .then(function (y) { if (!y) return; UI.sibuk(b, true, 'Menghapus…'); return tulis('retensi.hapus', { konfirmasi: true }).then(function (r) { UI.toast(r.berkas + ' berkas dari ' + r.pendaftar + ' pendaftar dipindah ke Sampah.'); }); }).catch(function (er) { UI.sibuk(b, false); UI.galat(er); });
        };
        $('#keep-warm', ctx.el).onchange = function () { T('sistem.cache', { keepWarm: this.checked ? 'on' : 'off' }).then(function () { UI.toast('Pengaturan cache disimpan.'); }).catch(UI.galat); };
        $('#segar-cache', ctx.el).onclick = function () { var b = this; UI.sibuk(b, true); T('sistem.cache', {}).then(function () { Data.hapusSemua(); UI.toast('Cache server dibersihkan.'); Router.muatUlang(); }).catch(UI.galat).finally(function () { UI.sibuk(b, false); }); };
        $('#mg-pindai', ctx.el).onclick = function () {
          var b = this, src = $('#mg-src', ctx.el).value.trim(), out = $('#mg-hasil', ctx.el); if (!src) return UI.toast('Tempel ID/URL spreadsheet lama.', 'info');
          UI.sibuk(b, true, 'Memindai…');
          Q('migrasi.pindai', { sumber: src }, { ttl: 0 }).then(function (r) {
            out.innerHTML = '<p class="kecil"><b>' + esc(r.nama) + '</b> — pilih sheet sumber & target:</p><div class="form-grid"><div class="field"><label>Sheet sumber</label><select id="mg-sheet">' + r.sheet.map(function (s) { return '<option value="' + esc(s.nama) + '"' + (s.cocok ? ' selected' : '') + '>' + esc(s.nama) + ' (' + s.baris + ' baris)</option>'; }).join('') + '</select></div><div class="field"><label>Target</label><select id="mg-target">' + r.target.map(function (t) { return '<option>' + t + '</option>'; }).join('') + '</select></div></div>' +
              '<div class="baris" style="margin-top:10px"><button class="btn btn-garis btn-kecil" id="mg-dry">Uji coba (dry-run)</button><button class="btn btn-primer btn-kecil" id="mg-go">Impor</button></div><div id="mg-lap" class="kotak-catatan kecil" hidden></div>';
            var jalan = function (dry, bt) { UI.sibuk(bt, true); var p = { sumber: src, sheet: $('#mg-sheet', out).value, target: $('#mg-target', out).value, dryRun: dry }; (dry ? T('migrasi.impor', p, { tanpaEpoch: true }) : tulis('migrasi.impor', p, { segarkan: false })).then(function (x) { var l = $('#mg-lap', out); l.hidden = false; l.innerHTML = (dry ? '<b>Uji coba:</b> ' : '<b>Selesai:</b> ') + x.tambah + ' tambah, ' + x.ubah + ' ubah, ' + x.lewati + ' dilewati dari ' + x.total + ' baris.' + (x.contoh && x.contoh.length ? '<br>Contoh: ' + esc(x.contoh.join(', ')) : ''); if (!dry) UI.toast('Impor selesai.'); }).catch(UI.galat).finally(function () { UI.sibuk(bt, false); }); };
            $('#mg-dry', out).onclick = function () { jalan(true, this); }; $('#mg-go', out).onclick = function () { var bt = this; UI.konfirmasi({ judul: 'Impor data?', pesan: 'Data baru ditambahkan, data yang ada hanya diperbarui pada kolom yang diizinkan. Aman diulang.', ya: 'Impor' }).then(function (y) { if (y) jalan(false, bt); }); };
          }).catch(UI.galat).finally(function () { UI.sibuk(b, false); });
        };
        $('#arsip-periode', ctx.el).onclick = function () {
          var th = Number(String(c.tahun_ajaran).slice(0, 4)) + 1;
          modalForm({ judul: 'Arsipkan Periode ' + c.tahun_ajaran, tombolSimpan: 'Arsipkan', lebar: 480, nilai: { tahunBaru: th + '/' + (th + 1) }, spec: [{ k: 'tahunBaru', label: 'Tahun ajaran baru', lebar: 'penuh' }, { k: 'konfirmasi', label: 'Ketik ARSIPKAN untuk konfirmasi', lebar: 'penuh' }],
            simpan: function (v) { return tulis('periode.arsipkan', v, { segarkan: false }).then(function (r) { UI.toast(r.diarsipkan + ' pendaftar diarsipkan. Periode baru: ' + r.tahunBaru); Data.hapusSemua(); return API.panggil('auth.boot', {}, {}).then(function (bb) { Sesi.terapkanBoot(bb); A.gambarMenu(); Router.muatUlang(); }); }); }, pesan: 'Periode diarsipkan.' });
        };
        if (ctx.q.bagian) ctx.nanti(function () { var t = D.getElementById('bag-' + ctx.q.bagian); if (t) { t.scrollIntoView({ behavior: 'smooth', block: 'start' }); t.style.boxShadow = '0 0 0 3px var(--emas)'; setTimeout(function () { t.style.boxShadow = ''; }, 2200); } });
      });
    }
  });

  /* ============================ AKUN & AUDIT ============================ */
  var MODUL_AUDIT = ['Keamanan', 'Verifikasi', 'SPMB', 'Laporan', 'Konten', 'Portal Resmi', 'Kop Surat', 'Pengaturan', 'Akun', 'Retensi', 'Notifikasi', 'CRM', 'Surat', 'Studio', 'Migrasi'];
  Router.daftar('akun', {
    judul: 'Akun & Audit', kerangka: 'tabel',
    muat: function (q) { var st = A.HST().akun || {}, tab = st.tab || (Sesi.sa() ? 'akun' : 'audit'); return tab === 'akun' && Sesi.sa() ? [['akun.list', {}]] : tab === 'audit' ? [['audit.list', st.f || {}]] : []; },
    render: function (ctx) {
      var st = ctx.st; st.tab = st.tab || (Sesi.sa() ? 'akun' : 'audit'); st.f = st.f || {};
      var self = this;
      return muatData(this, ctx).then(function (h) {
        var daftarTab = (Sesi.sa() ? [['akun', 'Akun Admin', 'users']] : []).concat([['audit', 'Audit Log', 'shield'], ['sandi', 'Sandi Saya', 'kunci']]);
        ctx.el.innerHTML = tabs(st, daftarTab) + '<div id="isi-akun"></div>'; pasangTab(ctx);
        var el = $('#isi-akun', ctx.el);
        if (st.tab === 'akun') {
          var rows = h[0];
          el.innerHTML = '<div class="baris antara" style="margin-bottom:12px"><p class="teks-2 kecil" style="margin:0">Peran: <b>Superadmin</b> (Kepala Sekolah) dan <b>Admin SPMB</b> (panitia).</p><button class="btn btn-primer btn-kecil" data-tambah>' + ik('tambah') + 'Tambah Akun</button></div><div class="kartu" style="overflow:auto"><table class="tabel-admin"><thead><tr><th>Nama</th><th>Username</th><th>Peran</th><th>Status</th><th>Login terakhir</th><th></th></tr></thead><tbody>' +
            rows.map(function (u) { return '<tr style="cursor:default"><td><b>' + esc(u.nama) + '</b><br><small class="teks-2">' + esc(u.email || '') + '</small></td><td class="mono">' + esc(u.username) + '</td><td>' + (u.role === 'superadmin' ? '<span class="lencana lencana-kuning">Superadmin</span>' : '<span class="lencana lencana-biru">Admin SPMB</span>') + (u.wajibGanti ? ' <span class="lencana lencana-abu">sandi sementara</span>' : '') + '</td><td>' + UI.lencana(u.status) + '</td><td class="teks-2">' + (u.last_login ? I.tgl(u.last_login, true) : '—') + '</td>' +
              '<td><div class="sel-aksi"><button class="btn-mini" data-ubah="' + u.id + '" title="Ubah" aria-label="Ubah">' + ik('ubah') + '</button><button class="btn-mini" data-reset="' + u.id + '" title="Setel ulang sandi" aria-label="Setel ulang sandi">' + ik('kunci') + '</button>' + (u.id !== Sesi.me.id ? '<button class="btn-mini bahaya" data-status="' + u.id + '" data-ke="' + (u.status === 'AKTIF' ? 'NONAKTIF' : 'AKTIF') + '" title="' + (u.status === 'AKTIF' ? 'Nonaktifkan' : 'Aktifkan') + '" aria-label="Ubah status">' + ik(u.status === 'AKTIF' ? 'x' : 'centang') + '</button>' : '') + '</div></td></tr>'; }).join('') + '</tbody></table></div>';
          var tampilSandi = function (judul, un, s) { UI.modal({ judul: judul, lebar: 460, isi: '<p class="teks-2">Berikan sandi sementara ini kepada <b>' + esc(un) + '</b>. Sandi hanya tampil sekali dan wajib diganti saat login pertama.</p><div class="nomor-besar" style="font-family:ui-monospace,monospace;font-size:26px">' + esc(s) + '</div>', tombol: [{ label: 'Salin', kelas: 'btn-garis', aksi: function () { if (navigator.clipboard) navigator.clipboard.writeText(s).then(function () { UI.toast('Disalin.'); }); } }, { label: 'Selesai', kelas: 'btn-primer', aksi: function (e2, t) { t(); } }] }); };
          var form = function (u) { modalForm({ judul: u ? 'Ubah Akun' : 'Tambah Akun', nilai: u || { role: 'admin_spmb' }, spec: [{ k: 'nama', label: 'Nama lengkap', wajib: true, lebar: 'penuh' }, { k: 'username', label: 'Username', wajib: true, attr: ' autocapitalize="none"' }, { k: 'email', label: 'Email', tipe: 'email' }, { k: 'role', label: 'Peran', tipe: 'select', opsi: [['admin_spmb', 'Admin SPMB'], ['superadmin', 'Superadmin']] }].concat(u ? [] : [{ k: 'sandi', label: 'Sandi awal (kosongkan = dibuat otomatis)', tipe: 'password', bantuan: 'Minimal 8 karakter.' }]),
            simpan: function (v) { if (u) v.id = u.id; return tulis('akun.simpan', v).then(function (r) { if (r.sandiSementara) setTimeout(function () { tampilSandi('Akun dibuat', r.akun.username, r.sandiSementara); }, 250); }); } }); };
          el.addEventListener('click', function (e) {
            var b; if (e.target.closest('[data-tambah]')) return form(null);
            if ((b = e.target.closest('[data-ubah]'))) return form(rows.filter(function (u) { return u.id === b.dataset.ubah; })[0]);
            if ((b = e.target.closest('[data-reset]'))) return UI.konfirmasi({ judul: 'Setel ulang sandi?', pesan: 'Sandi sementara baru akan dibuat dan sesi akun tersebut diakhiri.', ya: 'Setel ulang' }).then(function (y) { if (y) return tulis('akun.resetSandi', { id: b.dataset.reset }).then(function (r) { tampilSandi('Sandi disetel ulang', r.username, r.sandiSementara); }); }).catch(UI.galat);
            if ((b = e.target.closest('[data-status]'))) return UI.konfirmasi({ judul: (b.dataset.ke === 'AKTIF' ? 'Aktifkan' : 'Nonaktifkan') + ' akun?', pesan: b.dataset.ke === 'NONAKTIF' ? 'Akun tidak dapat login dan sesi aktifnya diakhiri.' : 'Akun dapat login kembali.', ya: 'Lanjutkan', bahaya: b.dataset.ke === 'NONAKTIF' }).then(function (y) { if (y) return tulis('akun.status', { id: b.dataset.status, status: b.dataset.ke }); }).catch(UI.galat);
          });
        } else if (st.tab === 'audit') {
          var A2 = h[0];
          el.innerHTML = '<div class="kartu" style="margin-bottom:12px"><div class="bilah-alat"><label class="kotak-cari field" style="max-width:none;margin:0;flex:2 1 220px">' + ik('cari') + '<input type="search" id="au-q" placeholder="Cari aktor, aksi, detail…" value="' + esc(st.f.q || '') + '"></label><select id="au-modul"><option value="">Modul: Semua</option>' + MODUL_AUDIT.map(function (m) { return '<option' + (st.f.modul === m ? ' selected' : '') + '>' + m + '</option>'; }).join('') + '</select><input class="input" type="date" id="au-dari" value="' + esc(st.f.dari || '') + '" aria-label="Dari"><input class="input" type="date" id="au-sampai" value="' + esc(st.f.sampai || '') + '" aria-label="Sampai"></div></div>' +
            (A2.hanyaSendiri ? '<p class="teks-2 kecil">Menampilkan aksi Anda sendiri. Superadmin dapat melihat semua aktivitas.</p>' : '') +
            '<div class="kartu" style="overflow:auto"><table class="tabel-admin"><thead><tr><th>Waktu</th><th>Aktor</th><th>Aksi</th><th>Modul</th><th>Detail</th></tr></thead><tbody>' + (A2.rows.length ? A2.rows.map(function (r) { return '<tr style="cursor:default"><td class="teks-2" style="white-space:nowrap">' + I.tgl(r.timestamp, true) + '</td><td class="mono">' + esc(r.actor) + '</td><td><b>' + esc(r.aksi) + '</b></td><td>' + esc(r.modul) + '</td><td class="teks-2 kecil" style="max-width:420px;word-break:break-word">' + esc(r.detail) + '</td></tr>'; }).join('') : '<tr><td colspan="5"><div class="kosong">' + ik('shield') + 'Tidak ada catatan.</div></td></tr>') + '</tbody></table></div><p class="teks-2 kecil" style="margin-top:8px">' + A2.rows.length + ' catatan ditampilkan (maks. 400 terbaru) dari ' + A2.total + ' total.</p>';
          var terap = I.debounce(function () { st.f = { q: $('#au-q', el).value, modul: $('#au-modul', el).value, dari: $('#au-dari', el).value, sampai: $('#au-sampai', el).value }; Object.keys(st.f).forEach(function (k) { if (!st.f[k]) delete st.f[k]; }); Router.segarkanDiam(); }, 350);
          ['au-q', 'au-modul', 'au-dari', 'au-sampai'].forEach(function (id) { $('#' + id, el).addEventListener(id === 'au-q' ? 'input' : 'change', terap); });
        } else {
          el.innerHTML = kartu('Ganti Kata Sandi', 'Sandi minimal 8 karakter, gabungan huruf dan angka', '<p class="teks-2">Masuk sebagai <b>' + esc(Sesi.me.nama || Sesi.me.username) + '</b> (' + esc(Sesi.me.username) + ').</p><button class="btn btn-primer" id="ganti-sandi">' + ik('kunci') + 'Ganti Sandi</button>');
          $('#ganti-sandi', el).onclick = function () { A.gantiSandi(false); };
        }
      });
    }
  });

  /* ============================ WHATSAPP & CRM ============================ */
  Router.daftar('notifikasi', {
    judul: 'WhatsApp & CRM', kerangka: 'tabel',
    muat: function () { var t = (A.HST().notifikasi || {}).tab || 'kontak'; return t === 'kontak' ? [['crm.list', {}], ['notif.pengaturan', {}]] : t === 'blast' ? [['blast.list', {}], ['notif.pengaturan', {}], ['crm.list', {}]] : t === 'antrean' ? [['antrian.list', {}]] : [['notif.pengaturan', {}]]; },
    render: function (ctx) {
      var st = ctx.st; st.tab = st.tab || 'kontak';
      return muatData(this, ctx).then(function (h) {
        ctx.el.innerHTML = tabs(st, [['kontak', 'Kontak CRM', 'users'], ['blast', 'Blast WA', 'kirim'], ['antrean', 'Antrean', 'daftar'], ['atur', 'Pengaturan', 'gear']]) + '<div id="isi-notif"></div>'; pasangTab(ctx);
        var el = $('#isi-notif', ctx.el);
        ({ kontak: notifKontak, blast: notifBlast, antrean: notifAntrean, atur: notifAtur })[st.tab](ctx, h, el);
      });
    }
  });
  function statusWaTeks(N) { return !N.token.ada ? '<span class="lencana lencana-merah">Token Fonnte belum diisi</span>' : N.waAktif ? '<span class="lencana lencana-hijau">WA aktif</span>' : '<span class="lencana lencana-kuning">WA nonaktif</span>'; }
  function notifKontak(ctx, h, el) {
    var rows = h[0], N = h[1], st = ctx.st, q = String(st.q || '').toLowerCase();
    var seg = []; rows.forEach(function (k) { if (k.segmen && seg.indexOf(k.segmen) < 0) seg.push(k.segmen); });
    var tampil = rows.filter(function (k) { return (!st.seg || k.segmen === st.seg) && (!q || (k.nama + ' ' + k.no_wa + ' ' + k.email + ' ' + k.tag + ' ' + k.info).toLowerCase().indexOf(q) > -1); });
    el.innerHTML = '<div class="kartu" style="margin-bottom:12px"><div class="bilah-alat"><label class="kotak-cari field" style="max-width:none;margin:0;flex:2 1 220px">' + ik('cari') + '<input type="search" id="k-q" placeholder="Cari nama, nomor, tag…" value="' + esc(st.q || '') + '"></label><select id="k-seg"><option value="">Segmen: Semua</option>' + seg.map(function (s) { return '<option' + (st.seg === s ? ' selected' : '') + '>' + esc(s) + '</option>'; }).join('') + '</select>' +
      '<button class="btn btn-garis btn-kecil" data-k="sync">' + ik('segar') + 'Sinkron dari Pendaftar</button><button class="btn btn-garis btn-kecil" data-k="cek"' + (N.token.ada ? '' : ' disabled') + '>' + ik('wa') + 'Cek Nomor WA</button><button class="btn btn-primer btn-kecil" data-k="tambah">' + ik('tambah') + 'Kontak</button><span class="dorong">' + statusWaTeks(N) + '</span></div></div>' +
      '<div class="kartu" style="overflow:auto"><table class="tabel-admin"><thead><tr><th>Nama</th><th>WhatsApp</th><th>Segmen / Tag</th><th>Info</th><th>Status WA</th><th>Pesan</th><th></th></tr></thead><tbody>' +
      (tampil.length ? tampil.slice(0, 300).map(function (k) { return '<tr data-id="' + k.id + '"><td><b>' + esc(k.nama) + '</b>' + (k.opt_out === 'YA' ? ' <span class="lencana lencana-merah">opt-out</span>' : '') + '<br><small class="teks-2">' + esc(k.email || '') + '</small></td><td class="mono">' + esc(k.no_wa) + '</td><td>' + esc(k.segmen) + '<br><small class="teks-2">' + esc(k.tag || '') + '</small></td><td class="teks-2 kecil" style="max-width:280px">' + esc(k.info || k.catatan || '') + (k.status_spmb ? '<br>' + UI.lencana(k.status_spmb) : '') + '</td><td>' + (k.status_wa ? UI.lencana(k.status_wa === 'Terdaftar' ? 'Terkirim' : 'Gagal').replace(/Terkirim|Gagal/, esc(k.status_wa)) : '<span class="teks-2 kecil">belum dicek</span>') + '</td><td>' + (k.jumlah_pesan || 0) + '<br><small class="teks-2">' + (k.terakhir_dihubungi ? I.tglPendek(k.terakhir_dihubungi) : '') + '</small></td><td><div class="sel-aksi"><a class="btn-mini" href="https://wa.me/' + esc(String(k.no_wa).replace(/^0/, '62')) + '" target="_blank" rel="noopener" aria-label="Chat WhatsApp">' + ik('wa') + '</a><button class="btn-mini" data-ubah="' + k.id + '" aria-label="Ubah">' + ik('ubah') + '</button></div></td></tr>'; }).join('')
        : '<tr><td colspan="7"><div class="kosong">' + ik('users') + (rows.length ? 'Tidak ada kontak yang cocok.' : 'Belum ada kontak. Klik "Sinkron dari Pendaftar" untuk mengisi kontak orang tua otomatis.') + '</div></td></tr>') + '</tbody></table></div><p class="teks-2 kecil" style="margin-top:8px">' + tampil.length + ' kontak. Kontak opt-out otomatis dikecualikan dari blast.</p>';
    $('#k-q', el).oninput = I.debounce(function () { st.q = this.value; Router.segarkanDiam(); }.bind($('#k-q', el)), 200);
    $('#k-seg', el).onchange = function () { st.seg = this.value; Router.segarkanDiam(); };
    var form = function (k) {
      modalForm({ judul: k ? 'Kontak: ' + k.nama : 'Tambah Kontak', lebar: 640, nilai: k || { segmen: 'Umum' }, spec: [{ k: 'nama', label: 'Nama', wajib: true }, { k: 'no_wa', label: 'Nomor WhatsApp', tipe: 'tel' }, { k: 'email', label: 'Email', tipe: 'email' }, { k: 'segmen', label: 'Segmen' }, { k: 'tag', label: 'Tag (pisah koma)', lebar: 'penuh' }, { k: 'catatan', label: 'Catatan', tipe: 'textarea', baris: 2 }, { k: 'opt_out', label: 'Opt-out (tidak menerima blast)', tipe: 'switch' }],
        isiTambahan: k ? '<div style="margin-top:16px"><div class="baris antara"><b>Riwayat interaksi</b><button type="button" class="btn btn-garis btn-kecil" id="catat-int">' + ik('tambah') + 'Catat interaksi</button></div><div id="riw-int" class="kecil teks-2" style="margin-top:8px"><div class="kerangka" style="height:60px"></div></div></div>' : '',
        ekstra: function (mel) {
          if (!k) return;
          var muatInt = function () { Q('crm.interaksi', { id: k.id }, { ttl: 0 }).then(function (r) { $('#riw-int', mel).innerHTML = r.length ? r.map(function (x) { return '<div style="padding:6px 0;border-bottom:1px dashed var(--garis)"><b>' + esc(x.kanal) + '</b> · ' + esc(x.arah) + ' · ' + I.tgl(x.tanggal, true) + ' · ' + esc(x.oleh) + '<br>' + esc(x.ringkasan) + '</div>'; }).join('') : 'Belum ada interaksi.'; }).catch(function () { }); };
          muatInt();
          $('#catat-int', mel).onclick = function () { UI.konfirmasi({ judul: 'Catat interaksi', ya: 'Simpan', isiTambahan: Form.render([{ k: 'kanal', label: 'Kanal', tipe: 'select', opsi: ['Telepon', 'WhatsApp', 'Kunjungan', 'Email'] }, { k: 'arah', label: 'Arah', tipe: 'select', opsi: ['Keluar', 'Masuk'] }, { k: 'ringkasan', label: 'Ringkasan', tipe: 'textarea', baris: 2 }]), ambil: function (e2) { return Form.baca(e2); } }).then(function (v) { if (!v) return; return T('crm.catat', Object.assign({ id: k.id }, v), { tanpaEpoch: true }).then(function () { UI.toast('Interaksi dicatat.'); muatInt(); }); }).catch(UI.galat); };
        },
        simpan: function (v) { v.opt_out = v.opt_out ? 'YA' : ''; if (k) v.id = k.id; return tulis('crm.simpan', v); } });
    };
    el.addEventListener('click', function (e) {
      var b = e.target.closest('[data-k]'), u = e.target.closest('[data-ubah]'), tr = e.target.closest('tr[data-id]');
      if (b && b.dataset.k === 'sync') { UI.sibuk(b, true, 'Menyinkronkan…'); return tulis('crm.sync', {}).then(function (r) { UI.toast(r.tambah + ' kontak baru, ' + r.ubah + ' diperbarui.'); }).catch(function (er) { UI.sibuk(b, false); UI.galat(er); }); }
      if (b && b.dataset.k === 'cek') { UI.sibuk(b, true, 'Memeriksa…'); return tulis('crm.cekWA', {}).then(function (r) { UI.toast(r.dicek + ' nomor diperiksa (maks. 50 per kali).'); }).catch(function (er) { UI.sibuk(b, false); UI.galat(er); }); }
      if (b && b.dataset.k === 'tambah') return form(null);
      if (u || (tr && !e.target.closest('a'))) { var id = u ? u.dataset.ubah : tr.dataset.id; return form(rows.filter(function (k) { return k.id === id; })[0]); }
    });
  }
  function notifBlast(ctx, h, el) {
    var rows = h[0], N = h[1], kontak = h[2], seg = [], STS = ['Menunggu', 'Perlu Revisi', 'Terverifikasi', 'Diterima', 'Cadangan', 'Tidak Diterima'];
    kontak.forEach(function (k) { if (k.segmen && seg.indexOf(k.segmen) < 0) seg.push(k.segmen); });
    el.innerHTML = '<div class="grid-2"><div>' + kartu('Riwayat Blast', 'Dikirim bertahap per batch dengan jeda acak (anti-blokir)', rows.length ? '<div class="daftar-item">' + rows.map(function (b) { var p = Math.round(((Number(b.terkirim) || 0) + (Number(b.gagal) || 0)) / Math.max(1, Number(b.total)) * 100); return '<div class="kartu item-baris" style="box-shadow:none;flex-wrap:wrap"><div class="tengah-isi"><b>' + esc(b.judul) + '</b><small>' + I.tgl(b.tanggal, true) + ' · ' + esc(b.dibuat_oleh) + ' · batch ' + esc(b.ukuran_batch) + ', jeda ' + esc(b.jeda_detik) + ' dtk</small><div class="batang" style="margin:8px 0 0"><div class="trek"><div class="isi-b" style="width:' + p + '%;background:var(--emas)"></div></div></div><small>' + (b.terkirim || 0) + ' terkirim · ' + (b.gagal || 0) + ' gagal · dari ' + b.total + '</small></div>' + UI.lencana(b.status) + (b.status === 'Berjalan' ? '<button class="btn btn-garis btn-kecil" data-henti="' + b.id + '">Hentikan</button>' : '') + '</div>'; }).join('') + '</div>' : '<div class="kosong">' + ik('kirim') + 'Belum ada blast.</div>') + '</div>' +
      '<div>' + kartu('Buat Blast WhatsApp', statusWaTeks(N), '<form id="f-blast">' + Form.render([{ k: 'judul', label: 'Judul (internal)', wajib: true, lebar: 'penuh', ph: 'Info daftar ulang' }, { k: 'pesan', label: 'Pesan', tipe: 'textarea', baris: 6, bantuan: 'Variabel: {nama} (nama kontak), {sekolah}.', bawaan: 'Assalamu\'alaikum Bapak/Ibu {nama},\n\n— Panitia SPMB {sekolah}' }, { k: 'segmen', label: 'Sasaran segmen', tipe: 'select', opsi: [['', 'Semua segmen']].concat(seg.map(function (s) { return [s, s]; })) }, { k: 'status', label: 'Status pendaftaran', tipe: 'select', opsi: [['', 'Semua status']].concat(STS.map(function (s) { return [s, s]; })) }, { k: 'tag', label: 'Mengandung tag', ph: 'SPMB 2027' }, { k: 'ukuran_batch', label: 'Ukuran batch', tipe: 'select', opsi: [['10', '10 pesan'], ['20', '20 pesan'], ['50', '50 pesan']], bawaan: '20' }, { k: 'jeda_detik', label: 'Jeda antar batch (detik)', tipe: 'number', bawaan: '5', bantuan: '3–30 detik (+ acak 0–2 dtk).' }]) +
        '<div class="kotak-catatan kecil" id="blast-hitung" style="margin-top:12px"></div><button class="btn btn-emas btn-blok" style="margin-top:12px"' + (N.waAktif && N.token.ada ? '' : ' disabled') + '>' + ik('kirim') + 'Kirim Blast</button></form>') + '</div></div>';
    var f = $('#f-blast', el), hitung = function () { var v = Form.baca(f), n = kontak.filter(function (k) { return k.opt_out !== 'YA' && k.no_wa && k.status_wa !== 'Tidak Terdaftar' && (!v.segmen || k.segmen === v.segmen) && (!v.status || k.status_spmb === v.status) && (!v.tag || String(k.tag).toLowerCase().indexOf(v.tag.toLowerCase()) > -1); }).length; $('#blast-hitung', el).innerHTML = '≈ <b>' + n + '</b> kontak sesuai sasaran (opt-out & nomor tidak terdaftar dikecualikan). Perkiraan waktu kirim ±' + Math.ceil(n / Number(v.ukuran_batch || 20)) * (Number(v.jeda_detik || 5) + 3) + ' detik.'; };
    f.oninput = I.debounce(hitung, 150); hitung();
    f.onsubmit = function (e) {
      e.preventDefault(); var v = Form.baca(f), b = $('button', f);
      UI.konfirmasi({ judul: 'Kirim blast sekarang?', pesan: 'Pesan dimasukkan ke antrean dan dikirim bertahap oleh pemicu server (tidak perlu membiarkan halaman terbuka).', ya: 'Kirim' }).then(function (y) {
        if (!y) return; UI.sibuk(b, true, 'Mengantre…');
        return tulis('blast.buat', { judul: v.judul, pesan: v.pesan, ukuran_batch: Number(v.ukuran_batch), jeda_detik: Number(v.jeda_detik), sasaran: { segmen: v.segmen, status: v.status, tag: v.tag } }).then(function (r) { UI.toast(r.total + ' pesan masuk antrean.'); });
      }).catch(function (er) { UI.sibuk(b, false); galatForm(f, er); });
    };
    el.addEventListener('click', function (e) { var b = e.target.closest('[data-henti]'); if (b) UI.konfirmasi({ judul: 'Hentikan blast?', pesan: 'Pesan yang belum terkirim dibatalkan.', ya: 'Hentikan', bahaya: true }).then(function (y) { if (y) return tulis('blast.hentikan', { id: b.dataset.henti }); }).catch(UI.galat); });
  }
  function notifAntrean(ctx, h, el) {
    var d = h[0], r = d.ringkasan;
    el.innerHTML = '<div class="grid-kpi" style="margin-bottom:14px">' + ['Antri', 'Proses', 'Terkirim', 'Gagal', 'Batal'].map(function (s) { return '<div class="kartu kpi" style="cursor:default"><div class="atas">' + UI.lencana(s) + '</div><b>' + (r[s] || 0) + '</b></div>'; }).join('') + '</div>' +
      '<div class="baris antara" style="margin-bottom:10px"><p class="teks-2 kecil" style="margin:0">Antrean diproses tiap 1 menit oleh pemicu server, dan seketika setelah transaksi (kuras otomatis).</p><div class="baris"><button class="btn btn-garis btn-kecil" id="kuras">' + ik('kirim') + 'Proses sekarang</button><button class="btn btn-garis btn-kecil" id="ulang">' + ik('segar') + 'Ulangi yang gagal</button></div></div>' +
      '<div class="kartu" style="overflow:auto"><table class="tabel-admin"><thead><tr><th>Dibuat</th><th>Kanal</th><th>Tujuan</th><th>Kejadian</th><th>Status</th><th>Respon</th></tr></thead><tbody>' + (d.rows.length ? d.rows.map(function (q) { return '<tr style="cursor:default"><td class="teks-2" style="white-space:nowrap">' + I.tgl(q.dibuat, true) + '</td><td>' + esc(q.kanal) + '</td><td class="mono">' + esc(q.tujuan) + '</td><td>' + esc(q.event) + '</td><td>' + UI.lencana(q.status) + (q.percobaan > 1 ? ' <small class="teks-2">×' + q.percobaan + '</small>' : '') + '</td><td class="teks-2 kecil">' + esc(q.respon) + '</td></tr>'; }).join('') : '<tr><td colspan="6"><div class="kosong">' + ik('daftar') + 'Antrean kosong.</div></td></tr>') + '</tbody></table></div>';
    $('#kuras', el).onclick = function () { var b = this; UI.sibuk(b, true, 'Memproses…'); T('notif.kuras', {}, {}).then(function (x) { UI.toast(x.lewati ? 'Antrean sedang diproses.' : (x.diproses || 0) + ' item diproses.'); Router.segarkanDiam(); }).catch(UI.galat).finally(function () { UI.sibuk(b, false); }); };
    $('#ulang', el).onclick = function () { tulis('antrian.ulang', {}).then(function (x) { UI.toast(x.n + ' item diantrekan ulang.'); }).catch(UI.galat); };
  }
  function notifAtur(ctx, h, el) {
    var N = h[0], sa = N.bolehUbah;
    el.innerHTML = '<div class="grid-2"><div class="tumpuk">' + kartu('Token Fonnte', 'Disimpan di Script Properties server — tidak pernah tampil utuh', sa ? '<p>Status: ' + (N.token.ada ? '<span class="lencana lencana-hijau">Tersimpan</span> <code>' + esc(N.token.samar) + '</code>' : '<span class="lencana lencana-merah">Belum diisi</span>') + '</p><div class="field"><label for="tok">Token baru</label><input id="tok" type="password" autocomplete="off" placeholder="Tempel token dari dashboard Fonnte"><small class="bantuan">Kosongkan bila tidak diubah. Ketik __HAPUS__ untuk menghapus.</small></div><div class="baris" style="margin-top:10px"><button class="btn btn-primer btn-kecil" id="simpan-tok">Simpan token</button><button class="btn btn-garis btn-kecil" id="cek-dev"' + (N.token.ada ? '' : ' disabled') + '>' + ik('ponsel') + 'Status perangkat</button></div><div id="dev" class="kecil teks-2" style="margin-top:8px"></div>' : '<p class="teks-2">Hanya Superadmin yang dapat mengubah token.</p>') +
      kartu('Tes Kirim WhatsApp', '', '<div class="baris"><input class="input" id="tes-hp" type="tel" placeholder="08xxxxxxxxxx" style="flex:1;min-height:42px;padding:8px 12px;border:1.5px solid var(--garis);border-radius:10px;background:var(--kartu)"><button class="btn btn-garis btn-kecil" id="tes-kirim"' + (sa && N.token.ada ? '' : ' disabled') + '>' + ik('kirim') + 'Kirim tes</button></div>') + '</div>' +
      kartu('Saklar & Template per Kejadian', 'Lapis 1: saklar kanal · Lapis 2: matriks per kejadian', '<form id="f-notif"><div class="tumpuk" style="margin-bottom:12px"><label class="saklar"><input type="checkbox" name="waAktif"' + (N.waAktif ? ' checked' : '') + (sa ? '' : ' disabled') + '><span class="saklar-jalur"></span><span><b>WhatsApp (Fonnte)</b><small>Butuh token terisi</small></span></label><label class="saklar"><input type="checkbox" name="emailAktif"' + (N.emailAktif ? ' checked' : '') + (sa ? '' : ' disabled') + '><span class="saklar-jalur"></span><span><b>Email (Gmail akun sekolah)</b><small>Kuota akun gratis 100 penerima/hari</small></span></label></div>' +
        N.matriks.map(function (m, i) { return '<details style="border:1px solid var(--garis);border-radius:10px;padding:10px 12px;margin-bottom:8px"><summary style="cursor:pointer;display:flex;gap:10px;align-items:center;flex-wrap:wrap"><b style="flex:1">' + esc(m.label) + '</b><label class="cek"><input type="checkbox" name="wa_' + i + '"' + (m.wa ? ' checked' : '') + (sa ? '' : ' disabled') + '>WA</label><label class="cek"><input type="checkbox" name="em_' + i + '"' + (m.email ? ' checked' : '') + (sa ? '' : ' disabled') + '>Email</label></summary><div class="field" style="margin-top:10px"><label>Subjek email</label><input name="sj_' + i + '" value="' + esc(m.subjek) + '"' + (sa ? '' : ' disabled') + '></div><div class="field" style="margin-top:8px"><label>Pesan</label><textarea name="ps_' + i + '" rows="4"' + (sa ? '' : ' disabled') + '>' + esc(m.pesan) + '</textarea><small class="bantuan">Variabel: {nama} {calon} {no} {jalur} {catatan} {link} {sekolah}</small></div></details>'; }).join('') +
        (sa ? '<button class="btn btn-primer btn-kecil" style="margin-top:8px">' + ik('centang') + 'Simpan pengaturan</button>' : '') + '</form>') + '</div>';
    var f = $('#f-notif', el);
    f.onsubmit = function (e) { e.preventDefault(); var v = Form.baca(f), b = $('button', f); UI.sibuk(b, true, 'Menyimpan…'); tulis('notif.simpan', { waAktif: v.waAktif, emailAktif: v.emailAktif, matriks: N.matriks.map(function (m, i) { return { event: m.event, wa: v['wa_' + i], email: v['em_' + i], subjek: v['sj_' + i], pesan: v['ps_' + i] }; }) }).then(function () { UI.toast('Pengaturan notifikasi disimpan.'); }).catch(function (er) { UI.sibuk(b, false); UI.galat(er); }); };
    var st = $('#simpan-tok', el); if (st) st.onclick = function () { var b = this, v = $('#tok', el).value.trim(); if (!v) return UI.toast('Isi token terlebih dahulu.', 'info'); UI.sibuk(b, true); tulis('pengaturan.rahasia', { kunci: 'FONNTE_TOKEN', nilai: v }).then(function (r) { UI.toast(r.ada ? 'Token tersimpan: ' + r.samar : 'Token dihapus.'); }).catch(function (er) { UI.sibuk(b, false); UI.galat(er); }); };
    var cd = $('#cek-dev', el); if (cd) cd.onclick = function () { var b = this; UI.sibuk(b, true); Q('notif.device', {}, { ttl: 0 }).then(function (d) { $('#dev', el).innerHTML = d.ok ? 'Perangkat <b>' + esc(d.device) + '</b> · ' + esc(d.status) + ' · paket ' + esc(d.paket) + ' · kuota ' + esc(d.kuota) : 'Gagal: ' + esc(d.status); }).catch(UI.galat).finally(function () { UI.sibuk(b, false); }); };
    $('#tes-kirim', el).onclick = function () { var b = this; UI.sibuk(b, true); T('notif.tes', { hp: $('#tes-hp', el).value }, { tanpaEpoch: true }).then(function () { UI.toast('Pesan tes terkirim.'); }).catch(UI.galat).finally(function () { UI.sibuk(b, false); }); };
  }

  /* ============================ SURAT TEMPLATE (Doc Engine) ============================ */
  Router.daftar('surat', {
    judul: 'Surat Template', kerangka: 'tabel',
    muat: function () { var t = (A.HST().surat || {}).tab || 'surat'; return t === 'surat' ? [['de.dokumen.list', {}], ['de.template.list', {}]] : t === 'template' ? [['de.template.list', {}], ['de.kunci', {}]] : []; },
    render: function (ctx) {
      var st = ctx.st; st.tab = st.tab || 'surat';
      return muatData(this, ctx).then(function (h) {
        ctx.el.innerHTML = tabs(st, [['surat', 'Surat', 'mail'], ['template', 'Template Google Docs', 'berkas']].concat(Sesi.sa() ? [['pin', 'PIN Pengesahan', 'kunci']] : [])) + '<div id="isi-surat"></div>'; pasangTab(ctx);
        var el = $('#isi-surat', ctx.el);
        if (st.tab === 'surat') suratDaftar(ctx, h, el); else if (st.tab === 'template') suratTemplate(ctx, h, el); else suratPin(el);
      });
    }
  });
  function suratDaftar(ctx, h, el) {
    var docs = h[0], tpls = h[1].filter(function (t) { return t.aktif !== 'TIDAK'; }), st = ctx.st; st.pilih = st.pilih || {}; st.fst = st.fst || '';
    var tampil = docs.filter(function (d) { return !st.fst || d.status === st.fst; }), nMenunggu = docs.filter(function (d) { return d.status === 'MENUNGGU_TTD'; }).length, pilih = st.pilih;
    var nP = Object.keys(pilih).filter(function (id) { return docs.some(function (d) { return d.id === id && d.status === 'MENUNGGU_TTD'; }); }).length;
    el.innerHTML = '<div class="baris antara" style="margin-bottom:12px"><div class="saringan" style="margin:0">' + [['', 'Semua'], ['MENUNGGU_TTD', 'Menunggu TTD'], ['PROSES', 'Diproses'], ['TERBIT', 'Terbit'], ['DITARIK', 'Ditarik']].map(function (s) { return '<button class="chip' + (st.fst === s[0] ? ' aktif' : '') + '" data-fst="' + s[0] + '">' + s[1] + (s[0] === 'MENUNGGU_TTD' && nMenunggu ? ' <span class="hitung">' + nMenunggu + '</span>' : '') + '</button>'; }).join('') + '</div><button class="btn btn-primer btn-kecil" data-buat' + (tpls.length ? '' : ' disabled title="Tambahkan template terlebih dahulu"') + '>' + ik('tambah') + 'Buat Surat</button></div>' +
      '<div class="kartu" style="overflow:auto"><table class="tabel-admin"><thead><tr><th style="width:36px"></th><th>Perihal</th><th>Nomor</th><th>Status</th><th>Dibuat</th><th>Disahkan</th><th></th></tr></thead><tbody>' +
      (tampil.length ? tampil.map(function (d) { return '<tr style="cursor:default"><td>' + (d.status === 'MENUNGGU_TTD' && Sesi.sa() ? '<input type="checkbox" data-p="' + d.id + '"' + (pilih[d.id] ? ' checked' : '') + ' aria-label="Pilih">' : '') + '</td><td><b>' + esc(d.judul) + '</b>' + (d.catatan ? '<br><small class="teks-2">' + esc(d.catatan) + '</small>' : '') + '</td><td class="mono">' + esc(d.nomor || '—') + '</td><td>' + UI.lencana(d.status) + '</td><td class="teks-2">' + I.tglPendek(d.dibuat) + '<br><small>' + esc(d.dibuat_oleh) + '</small></td><td class="teks-2">' + (d.terbit ? I.tglPendek(d.terbit) + '<br><small>' + esc(d.metode) + '</small>' : '—') + '</td>' +
        '<td><div class="sel-aksi">' + (d.status === 'TERBIT' ? '<button class="btn-mini" data-unduh="' + d.id + '" aria-label="Unduh PDF" title="Unduh PDF">' + ik('unduh') + '</button><a class="btn-mini" href="./index.html?verifikasi=' + esc(d.kode_verifikasi) + '" target="_blank" rel="noopener" aria-label="Verifikasi" title="Halaman verifikasi">' + ik('qr') + '</a>' : '') + (Sesi.sa() && d.status === 'TERBIT' ? '<button class="btn-mini bahaya" data-tarik="' + d.id + '" aria-label="Tarik" title="Tarik">' + ik('x') + '</button>' : '') + (Sesi.sa() && d.status === 'MENUNGGU_TTD' ? '<button class="btn-mini bahaya" data-tolak="' + d.id + '" aria-label="Tolak" title="Tolak">' + ik('x') + '</button>' : '') + (['MENUNGGU_TTD', 'DITOLAK'].indexOf(d.status) > -1 ? '<button class="btn-mini bahaya" data-hapus="' + d.id + '" aria-label="Hapus" title="Hapus">' + ik('hapus') + '</button>' : '') + '</div></td></tr>'; }).join('')
        : '<tr><td colspan="7"><div class="kosong">' + ik('mail') + 'Belum ada surat. Klik "Buat Surat" untuk membuat dari template.</div></td></tr>') + '</tbody></table></div>' +
      (Sesi.sa() && nMenunggu ? '<div class="bilah-massal"><b>' + nP + ' dipilih</b><button class="btn btn-garis-terang btn-kecil" data-semua>Pilih semua menunggu</button><button class="btn btn-emas btn-kecil" data-sahkan' + (nP ? '' : ' disabled') + '>' + ik('pena') + 'Sahkan dengan PIN</button></div>' : '') +
      (docs.some(function (d) { return d.status === 'PROSES'; }) ? '<p class="teks-2 kecil" style="margin-top:8px">' + ik('jam') + ' Surat berstatus Diproses sedang dirender ke PDF di antrean server (± beberapa detik per surat).</p>' : '');
    if (docs.some(function (d) { return d.status === 'PROSES'; })) setTimeout(function () { if (Router.saatIni === 'surat') Q('de.dokumen.list', {}, { paksa: true }).then(function () { Router.segarkanDiam(); }).catch(function () { }); }, 8000);
    el.addEventListener('click', function (e) {
      var b;
      if ((b = e.target.closest('[data-fst]'))) { st.fst = b.dataset.fst; return Router.segarkanDiam(); }
      if ((b = e.target.closest('[data-p]'))) { if (b.checked) pilih[b.dataset.p] = 1; else delete pilih[b.dataset.p]; return Router.segarkanDiam(); }
      if (e.target.closest('[data-semua]')) { docs.forEach(function (d) { if (d.status === 'MENUNGGU_TTD') pilih[d.id] = 1; }); return Router.segarkanDiam(); }
      if (e.target.closest('[data-buat]')) return buatSurat(tpls);
      if (e.target.closest('[data-sahkan]')) {
        var ids = Object.keys(pilih);
        return UI.konfirmasi({ judul: 'Sahkan ' + ids.length + ' surat', ya: 'Sahkan', pesan: 'Masukkan PIN pengesahan Kepala Sekolah (6 digit). Surat diberi nomor, kode verifikasi QR, dan dirender ke PDF di antrean.', isiTambahan: '<div class="field" style="margin-top:12px"><label for="pin-sah">PIN</label><input id="pin-sah" type="password" inputmode="numeric" maxlength="6" autocomplete="one-time-code" style="letter-spacing:8px;font-size:22px;text-align:center"><small class="pesan-galat"></small></div>', ambil: function (m) { var v = $('#pin-sah', m).value; if (!/^\d{6}$/.test(v)) { $('#pin-sah', m).closest('.field').classList.add('salah'); $('#pin-sah', m).nextElementSibling.textContent = 'PIN 6 digit.'; return null; } return v; } })
          .then(function (pin) { if (!pin) return; return tulis('de.dokumen.sahkan', { ids: ids, pin: pin }).then(function (r) { st.pilih = {}; UI.toast(r.disahkan + ' surat disahkan — sedang dirender ke PDF.'); }); }).catch(UI.galat);
      }
      if ((b = e.target.closest('[data-unduh]'))) { UI.sibuk(b, true); return Q('de.dokumen.unduh', { id: b.dataset.unduh }, { ttl: 0 }).then(function (f) { I.Berkas.unduhBase64(f.base64, f.mime, f.nama); }).catch(UI.galat).finally(function () { UI.sibuk(b, false); }); }
      if ((b = e.target.closest('[data-hapus]'))) return UI.konfirmasi({ judul: 'Hapus surat?', ya: 'Hapus', bahaya: true }).then(function (y) { if (y) return tulis('de.dokumen.hapus', { id: b.dataset.hapus }); }).catch(UI.galat);
      if ((b = e.target.closest('[data-tolak]'))) return UI.konfirmasi({ judul: 'Tolak surat?', ya: 'Tolak', bahaya: true, isiTambahan: '<div class="field" style="margin-top:10px"><label for="cat-tolak">Catatan</label><input id="cat-tolak"></div>', ambil: function (m) { return { c: $('#cat-tolak', m).value }; } }).then(function (o) { if (o) return tulis('de.dokumen.tolak', { id: b.dataset.tolak, catatan: o.c }); }).catch(UI.galat);
      if ((b = e.target.closest('[data-tarik]'))) return UI.konfirmasi({ judul: 'Tarik surat?', ya: 'Tarik', bahaya: true, pesan: 'QR verifikasi akan menampilkan "telah ditarik".', isiTambahan: '<div class="field" style="margin-top:10px"><label for="al-tarik">Alasan <span class="wajib">*</span></label><input id="al-tarik"></div>', ambil: function (m) { var a = $('#al-tarik', m).value.trim(); return a ? { a: a } : null; } }).then(function (o) { if (o) return tulis('de.dokumen.tarik', { id: b.dataset.tarik, alasan: o.a }); }).catch(UI.galat);
    });
  }
  function buatSurat(tpls) {
    var m = UI.modal({ judul: 'Buat Surat dari Template', lebar: 760, isi: '<div class="field"><label for="pilih-tpl">Template</label><select id="pilih-tpl">' + tpls.map(function (t) { return '<option value="' + t.id + '">' + esc(t.nama) + ' (' + (t.sumber === 'pendaftar' ? 'per pendaftar' : 'surat bebas') + ')</option>'; }).join('') + '</select></div><div id="isi-buat" style="margin-top:14px"></div>',
      tombol: [{ label: 'Batal', aksi: function (el, t) { t(); } }, { label: 'Buat & Ajukan TTD', kelas: 'btn-primer', aksi: function (el, t, b) {
        var tp = tpls.filter(function (x) { return x.id === $('#pilih-tpl', el).value; })[0], isian = {};
        $$('[data-kustom]', el).forEach(function (i) { isian[i.dataset.kustom] = i.value; });
        var refIds = $$('[data-ref]:checked', el).map(function (c) { return c.dataset.ref; });
        UI.sibuk(b, true, 'Membuat…');
        tulis('de.dokumen.buat', { templateId: tp.id, refIds: refIds, isian: isian, judul: ($('#judul-surat', el) || {}).value, abaikanKosong: true }).then(function (r) { t(); UI.toast(r.dibuat + ' surat dibuat — menunggu pengesahan Kepala Sekolah.'); }).catch(function (e) { UI.sibuk(b, false); UI.galat(e); });
      } }] });
    var gambar = function () {
      var tp = tpls.filter(function (x) { return x.id === $('#pilih-tpl', m.el).value; })[0], kus = tp.bidang.filter(function (b) { return b.kategori === 'kustom'; }), wadah = $('#isi-buat', m.el);
      var h1 = '<div class="kotak-catatan kecil">Penanda otomatis: ' + tp.bidang.filter(function (b) { return b.kategori !== 'kustom'; }).map(function (b) { return '<code>{{' + esc(b.kunci) + '}}</code>'; }).join(' ') + '</div>' +
        (tp.sumber === 'bebas' ? '<div class="field" style="margin-top:12px"><label for="judul-surat">Perihal / judul</label><input id="judul-surat" value="' + esc(tp.nama) + '"></div>' : '') +
        (kus.length ? '<h4 style="margin:14px 0 8px">Isian tambahan</h4><div class="form-grid">' + kus.map(function (b) { return '<div class="field' + (b.tipe === 'textarea' ? ' penuh' : '') + '"><label>' + esc(b.label) + (b.pengubah.indexOf('bawaan') > -1 ? ' <small class="teks-2">(opsional)</small>' : '') + '</label>' + (b.tipe === 'textarea' ? '<textarea data-kustom="' + esc(b.kunci) + '" rows="3"></textarea>' : '<input data-kustom="' + esc(b.kunci) + '" type="' + (b.tipe === 'date' ? 'date' : b.tipe === 'number' ? 'number' : 'text') + '">') + '</div>'; }).join('') + '</div>' : '');
      wadah.innerHTML = h1 + (tp.sumber === 'pendaftar' ? '<h4 style="margin:16px 0 8px">Pilih pendaftar</h4><div class="kerangka" style="height:160px"></div>' : '');
      if (tp.sumber === 'pendaftar') Q('pendaftar.list', {}).then(function (rows) {
        var sts = ['Diterima', 'Cadangan', 'Terverifikasi', 'Semua'], f = 'Diterima';
        var daftar = function () { var r = rows.filter(function (x) { return f === 'Semua' || x.status === f; }); return '<div class="baris" style="margin-bottom:8px">' + sts.map(function (s) { return '<button type="button" class="chip' + (s === f ? ' aktif' : '') + '" data-fs="' + s + '">' + s + '</button>'; }).join('') + '<label class="cek dorong"><input type="checkbox" id="semua-ref">Pilih semua (' + r.length + ')</label></div><div style="max-height:260px;overflow:auto;border:1px solid var(--garis);border-radius:10px">' + (r.length ? r.map(function (x) { return '<label class="cek" style="padding:8px 12px;border-bottom:1px solid var(--garis)"><input type="checkbox" data-ref="' + x.id + '"><span><b>' + esc(x.nama_calon) + '</b> <small class="teks-2">' + esc(x.no_registrasi) + ' · ' + esc(x.status) + '</small></span></label>'; }).join('') : '<div class="kosong">Tidak ada pendaftar dengan status ini.</div>') + '</div>'; };
        var box = D.createElement('div'); box.innerHTML = daftar(); wadah.replaceChild(box, $('.kerangka', wadah));
        box.addEventListener('click', function (e) { var b = e.target.closest('[data-fs]'); if (b) { f = b.dataset.fs; box.innerHTML = daftar(); } });
        box.addEventListener('change', function (e) { if (e.target.id === 'semua-ref') $$('[data-ref]', box).forEach(function (c) { c.checked = e.target.checked; }); });
      }).catch(UI.galat);
    };
    $('#pilih-tpl', m.el).onchange = gambar; gambar();
  }
  function suratTemplate(ctx, h, el) {
    var tpls = h[0], K = h[1];
    el.innerHTML = '<div class="grid-2"><div>' + kartu('Template Terdaftar', 'Master template tidak pernah diubah — sistem selalu menyalin sebelum mengisi', tpls.length ? '<div class="daftar-item">' + tpls.map(function (t) { return '<div class="kartu item-baris" style="box-shadow:none;flex-wrap:wrap"><span class="thumb">' + ik('berkas') + '</span><div class="tengah-isi"><b>' + esc(t.nama) + ' <span class="lencana lencana-abu">' + esc(t.kode) + '</span></b><small>' + (t.sumber === 'pendaftar' ? 'Per pendaftar' : 'Surat bebas') + ' · ' + t.bidang.length + ' penanda · versi ' + esc(t.versi) + (t.aktif === 'TIDAK' ? ' · nonaktif' : '') + '</small></div><div class="sel-aksi"><a class="btn-mini" href="' + esc(t.url) + '" target="_blank" rel="noopener" title="Buka di Google Docs" aria-label="Buka">' + ik('luar') + '</a><button class="btn-mini" data-pindai="' + t.id + '" title="Pindai ulang" aria-label="Pindai ulang">' + ik('segar') + '</button><button class="btn-mini bahaya" data-hapus="' + t.id + '" aria-label="Hapus">' + ik('hapus') + '</button></div></div>'; }).join('') + '</div>' : '<div class="kosong">Belum ada template.</div>', '<button class="btn btn-primer btn-kecil" data-tambah>' + ik('tambah') + 'Tambah</button>') + '</div>' +
      '<div>' + kartu('Panduan Penanda', 'Klik untuk menyalin. Tulis di Google Docs: {{KUNCI}} atau {{KUNCI|pengubah}}', '<p class="kecil tebal">Sistem (diisi saat disahkan)</p>' + K.sistem.concat(K.gambar).map(function (k) { return '<span class="chip-kunci" data-salin="{{' + k + '}}">{{' + k + '}}</span>'; }).join('') + '<p class="kecil tebal" style="margin-top:10px">Institusi</p>' + K.institusi.map(function (k) { return '<span class="chip-kunci" data-salin="{{' + k + '}}">{{' + k + '}}</span>'; }).join('') +
        '<p class="kecil tebal" style="margin-top:10px">Pendaftar</p>' + K.pendaftar.map(function (k) { return '<span class="chip-kunci" data-salin="{{' + k + '}}">{{' + k + '}}</span>'; }).join('') + '<p class="kecil tebal" style="margin-top:10px">Pengubah</p>' + K.pengubah.map(function (k) { return '<span class="chip-kunci">|' + k + '</span>'; }).join('') +
        '<div class="kotak-catatan kecil" style="margin-top:12px">Penanda lain (mis. <code>{{TANGGAL_DAFTAR_ULANG}}</code>) otomatis menjadi isian form. <code>{{QR}}</code> dan <code>{{TTD}}</code> diganti gambar.</div>') + '</div></div>';
    var form = function (t) { modalForm({ judul: t ? 'Pindai Ulang Template' : 'Tambah Template', tombolSimpan: 'Pindai & Simpan', nilai: t ? { url: t.url, nama: t.nama, kode: t.kode, sumber: t.sumber } : { sumber: 'pendaftar' }, spec: [{ k: 'url', label: 'URL Google Docs template', wajib: true, lebar: 'penuh', bantuan: 'Dokumen harus milik akun sekolah (bukan .docx). Simpan di folder 07_Template_Dokumen.' }, { k: 'nama', label: 'Nama template' }, { k: 'kode', label: 'Kode singkat', ph: 'SKD' }, { k: 'sumber', label: 'Sumber data', tipe: 'select', opsi: [['pendaftar', 'Per pendaftar SPMB'], ['bebas', 'Surat bebas (isian manual)']] }],
      simpan: function (v) { if (t) v.id = t.id; return tulis('de.template.pindai', v).then(function (r) { UI.toast(r.bidang.length + ' penanda ditemukan di "' + r.nama + '".'); return false; }); } }); };
    el.addEventListener('click', function (e) {
      var b; if (e.target.closest('[data-tambah]')) return form(null);
      if ((b = e.target.closest('[data-pindai]'))) return form(tpls.filter(function (t) { return t.id === b.dataset.pindai; })[0]);
      if ((b = e.target.closest('[data-hapus]'))) return UI.konfirmasi({ judul: 'Hapus template?', pesan: 'Template yang sudah dipakai akan dinonaktifkan (riwayat surat tetap ada).', ya: 'Hapus', bahaya: true }).then(function (y) { if (y) return tulis('de.template.hapus', { id: b.dataset.hapus }); }).catch(UI.galat);
      if ((b = e.target.closest('[data-salin]')) && navigator.clipboard) navigator.clipboard.writeText(b.dataset.salin).then(function () { UI.toast(b.dataset.salin + ' disalin.'); });
    });
  }
  function suratPin(el) {
    el.innerHTML = '<div style="max-width:520px">' + kartu('PIN Pengesahan Kepala Sekolah', 'Dipakai untuk mengesahkan surat template. Terkunci 15 menit setelah 5 kali salah.', '<form id="f-pin">' + Form.render([{ k: 'pinLama', label: 'PIN saat ini', tipe: 'password', lebar: 'penuh', attr: ' inputmode="numeric" maxlength="6"', bantuan: 'PIN awal tercatat di log editor saat setup.' }, { k: 'pinBaru', label: 'PIN baru (6 digit)', tipe: 'password', lebar: 'penuh', attr: ' inputmode="numeric" maxlength="6"' }]) + '<button class="btn btn-primer" style="margin-top:14px">' + ik('kunci') + 'Ganti PIN</button></form>') + '</div>';
    var f = $('#f-pin', el); f.onsubmit = function (e) { e.preventDefault(); var b = $('button', f); UI.sibuk(b, true); T('de.pin.ganti', Form.baca(f), { tanpaEpoch: true }).then(function () { f.reset(); UI.toast('PIN pengesahan diganti.'); }).catch(function (er) { galatForm(f, er); }).finally(function () { UI.sibuk(b, false); }); };
  }

  W.AdminModul = { unggahAset: unggahAset, pilihBerkas: pilihBerkas, thumb: thumb, kartu: kartu, tabs: tabs, pasangTab: pasangTab, modalForm: modalForm };
})(window, document);
