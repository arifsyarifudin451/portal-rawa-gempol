/* ==========================================================================
   publik-tambahan.js (v1.1) — beranda: data panggung 3D dari database,
   rekap Peserta Didik per rombel (tanpa data pribadi), Cek Penerima PIP
   (NISN + NIK + captcha), dan wallpaper beranda dengan opacity dari Admin.
   Dipanggil publik.js lewat window.BerandaV11(d) setiap data beranda tiba.
   ========================================================================== */
(function (W, D) {
  'use strict';
  var I, esc, ik, API, pip = null, cpt = null, cptDiminta = false;
  var TUJUAN = { Sekolah: '#profil', SPMB: '#spmb', Akademik: '#jadwal', Ekskul: '#ekskul' };
  function $(s, r) { return (r || D).querySelector(s); }
  function gulir(sel) { var el = $(sel); if (el && !el.hidden) el.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'start' }); }
  function angka(n) { return Number(n || 0).toLocaleString('id-ID'); }
  function rp(n) { return n ? 'Rp ' + angka(n) : '-'; }

  /* ---------------------------------------------------------------- panggung 3D: data dari app */
  function itemPanggung(d) {
    var s = d.sekolah || {}, st = (d.profil || {}).statistik || {}, pd = d.pesertaDidik, sp = d.spmb || {}, it = [];
    var total = pd ? pd.total.jumlah : Number(st.siswa) || 0, nGuru = (d.ptk || []).length, nRombel = pd ? pd.rombel.length : Number(st.rombel) || 0;
    if (total) it.push({ id: 'sk-siswa', grup: 'Sekolah', nama: 'Peserta didik aktif', ket: pd ? angka(pd.total.L) + ' laki-laki · ' + angka(pd.total.P) + ' perempuan' : '', harga: total, satuan: 'peserta didik aktif' });
    if (nGuru) it.push({ id: 'sk-guru', grup: 'Sekolah', nama: 'Guru & tenaga kependidikan', ket: nGuru + ' orang pendidik dan tendik', harga: total ? 0 : nGuru, satuan: 'guru & tendik' });
    if (nRombel) it.push({ id: 'sk-rombel', grup: 'Sekolah', nama: 'Rombongan belajar', ket: nRombel + ' rombel kelas 1–6' });
    it.push({ id: 'sk-profil', grup: 'Sekolah', nama: 'Akreditasi ' + (s.akreditasi || '-'), ket: 'NPSN ' + (s.npsn || '-') });
    it.push({ id: 'spmb-kuota', grup: 'SPMB', nama: 'Daftar murid baru ' + (sp.tahunAjaran || ''), ket: sp.buka ? 'Pendaftaran dibuka sampai ' + I.tgl(sp.tglTutup) : sp.tglBuka ? 'Jadwal pembukaan ' + I.tgl(sp.tglBuka) : 'Pendaftaran sedang ditutup', harga: Number(sp.kuota) || 0, satuan: 'kursi tersedia' });
    (sp.jalur || []).forEach(function (j, i) { it.push({ id: 'spmb-jalur-' + i, grup: 'SPMB', nama: 'Jalur ' + j.nama, ket: j.ket }); });
    if (pd && pd.rombel.length) {
      it.push({ id: 'ak-rombel', grup: 'Akademik', nama: 'Rombongan belajar', ket: 'Jadwal pelajaran tersedia per kelas', harga: pd.rombel.length, satuan: 'rombel' });
      var per = {}; pd.rombel.forEach(function (r) { var t = r.tingkat || 0; (per[t] = per[t] || { r: [], n: 0 }).r.push(r.rombel); per[t].n += r.jumlah; });
      Object.keys(per).sort().forEach(function (t) { it.push({ id: 'ak-' + t, grup: 'Akademik', nama: t > 0 ? 'Kelas ' + t : 'Rombel lain', ket: per[t].r.join(', ') + ' · ' + angka(per[t].n) + ' siswa' }); });
    } else {
      var kelas = []; (d.jadwal || []).forEach(function (j) { if (kelas.indexOf(j[0]) < 0) kelas.push(j[0]); });
      kelas.forEach(function (k, i) { it.push({ id: 'ak-j' + i, grup: 'Akademik', nama: (/^\d/.test(k) ? 'Kelas ' : '') + k, ket: 'Jadwal pelajaran mingguan', harga: i ? 0 : kelas.length, satuan: 'kelas' }); });
    }
    var ek = d.ekskul || [];
    if (ek.length) it.push({ id: 'ek-jml', grup: 'Ekskul', nama: 'Pilihan ekstrakurikuler', ket: ek.map(function (e) { return e.nama; }).slice(0, 4).join(', '), harga: ek.length, satuan: 'kegiatan' });
    ek.forEach(function (e) { it.push({ id: 'ek-' + e.id, grup: 'Ekskul', nama: e.nama, ket: [e.kategori, e.jadwal].filter(Boolean).join(' · ') }); });
    return { merek: s.nama || 'SD N Rawa Gempol', item: it };
  }
  D.addEventListener('panggung:pilih', function (e) {
    e.preventDefault(); var id = e.detail.id || '';
    if (id === 'spmb-kuota') { var b = $('.hero-cta [data-aksi="daftar"]') || $('[data-aksi="daftar"]'); if (b) b.click(); return; }
    if (/^ek-/.test(id) && id !== 'ek-jml') { gulir('#ekskul'); var k = $('[data-aksi="ekskul"][data-id="' + id.slice(3).replace(/"/g, '') + '"]'); if (k) setTimeout(function () { k.click(); }, 450); return; }
    gulir(id === 'sk-guru' ? '#guru' : id === 'sk-profil' ? '#profil' : /^(sk-siswa|sk-rombel|ak-rombel)$/.test(id) && !$('#peserta-didik').hidden ? '#peserta-didik' : TUJUAN[e.detail.grup] || '#profil');
  });
  D.addEventListener('panggung:semua', function (e) { e.preventDefault(); gulir(TUJUAN[e.detail.grup] || '#profil'); });

  /* ---------------------------------------------------------------- Peserta Didik (rekap publik) */
  function renderPesertaDidik(pd) {
    var sek = $('#peserta-didik'); if (!sek) return; sek.hidden = !pd; if (!pd) return;
    var t = pd.total, pL = t.jumlah ? Math.round(t.L / t.jumlah * 100) : 0, maks = Math.max.apply(null, pd.rombel.map(function (r) { return r.jumlah; }).concat([1]));
    var grup = {}; pd.rombel.forEach(function (r) { (grup[r.tingkat || 0] = grup[r.tingkat || 0] || []).push(r); });
    var baris = Object.keys(grup).sort(function (a, b) { return (Number(a) || 99) - (Number(b) || 99); }).map(function (k) {
      var g = grup[k], sL = 0, sP = 0, sJ = 0; g.forEach(function (r) { sL += r.L; sP += r.P; sJ += r.jumlah; });
      return '<tr class="pd-tingkat"><th scope="rowgroup" colspan="4">' + (Number(k) ? 'Kelas ' + k : 'Rombel lain') + '<span>' + g.length + ' rombel · ' + angka(sJ) + ' siswa</span></th></tr>' +
        g.map(function (r) { return '<tr><td><b>' + esc(r.rombel) + '</b></td><td>' + angka(r.L) + '</td><td>' + angka(r.P) + '</td><td><div class="pd-bar"><i style="width:' + Math.round(r.jumlah / maks * 100) + '%"></i><b>' + angka(r.jumlah) + '</b></div></td></tr>'; }).join('') +
        (g.length > 1 ? '<tr class="pd-sub"><td>Jumlah kelas ' + k + '</td><td>' + angka(sL) + '</td><td>' + angka(sP) + '</td><td><b>' + angka(sJ) + '</b></td></tr>' : '');
    }).join('');
    $('#isi-peserta-didik').innerHTML =
      '<div class="pd-ringkas kartu"><div class="pd-total"><b data-angka="' + t.jumlah + '">' + angka(t.jumlah) + '</b><span>Peserta didik aktif</span></div>' +
      '<div class="pd-jk"><div class="pd-jk-baris"><span><i class="l"></i>Laki-laki</span><b>' + angka(t.L) + '</b></div><div class="pd-jk-baris"><span><i class="p"></i>Perempuan</span><b>' + angka(t.P) + '</b></div>' +
      '<div class="pd-jk-trek" role="img" aria-label="' + pL + '% laki-laki, ' + (100 - pL) + '% perempuan"><i class="l" style="width:' + pL + '%"></i><i class="p" style="width:' + (100 - pL) + '%"></i></div></div>' +
      '<div class="pd-mini"><div><b>' + pd.rombel.length + '</b><span>Rombel</span></div><div><b>' + Object.keys(grup).filter(Number).length + '</b><span>Tingkat kelas</span></div></div></div>' +
      '<div class="kartu pd-tabel-wadah"><table class="pd-tabel"><caption class="sr">Jumlah peserta didik per rombel</caption><thead><tr><th scope="col">Kelas / Rombel</th><th scope="col">L</th><th scope="col">P</th><th scope="col">Jumlah</th></tr></thead><tbody>' + baris +
      '</tbody><tfoot><tr><td>Total</td><td>' + angka(t.L) + '</td><td>' + angka(t.P) + '</td><td>' + angka(t.jumlah) + '</td></tr></tfoot></table></div>';
  }

  /* ---------------------------------------------------------------- Cek Penerima PIP */
  function muatCaptcha() {
    if (!pip || !pip.captcha) return Promise.resolve();
    var img = $('#pip-gambar'); img.classList.add('memuat');
    return API.panggil('pub.captcha', {}, { diam: true }).then(function (r) {
      cpt = r.aktif ? r : null; img.classList.remove('memuat');
      if (r.aktif) { img.src = r.gambar; $('#pip-petunjuk').textContent = r.petunjuk; $('#pip-kode').value = ''; }
      else $('.pip-captcha').hidden = true;
    }).catch(function () { img.classList.remove('memuat'); $('#pip-petunjuk').textContent = 'Kode gagal dimuat. Tekan tombol muat ulang.'; });
  }
  function siapkanCaptcha() { if (cptDiminta || !pip || !pip.captcha) return; cptDiminta = true; muatCaptcha(); }
  function galatField(nama, pesan) { var i = $('#f-pip [name="pip_' + nama + '"]') || $('#f-pip [name="' + nama + '"]'); if (!i) return; var f = i.closest('.field'); f.classList.toggle('salah', !!pesan); var p = f.querySelector('.pesan-galat'); if (p) p.textContent = pesan || ''; }
  function hasilPip(r) {
    var el = $('#hasil-pip'), resmi = '<a href="' + esc(r.situsResmi || 'https://pip.kemendikdasmen.go.id/') + '" target="_blank" rel="noopener">pip.kemendikdasmen.go.id</a>';
    if (!r.ditemukan) {
      el.innerHTML = '<div class="pip-hasil kosong"><span class="ikon-bulat">' + ik('info') + '</span><div><b>Data tidak ditemukan</b><p>Belum ada data penerima PIP untuk NISN dan NIK tersebut di sekolah ini. Periksa kembali angkanya, tanyakan ke operator sekolah, atau cek langsung di ' + resmi + '.</p></div></div>';
      return;
    }
    el.innerHTML = '<div class="pip-hasil ada"><div class="pip-hasil-kepala"><span class="ikon-bulat">' + ik('centangBulat') + '</span><div><small>Terdaftar sebagai penerima PIP</small><b>' + esc(r.siswa.nama) + '</b><span>' + esc([r.siswa.rombel ? 'Rombel ' + r.siswa.rombel : '', 'NISN ' + r.siswa.nisn].filter(Boolean).join(' · ')) + '</span></div></div>' +
      r.riwayat.map(function (x) {
        var cair = /sudah/i.test(x.pencairan) ? 'hijau' : /proses/i.test(x.pencairan) ? 'biru' : 'kuning';
        return '<div class="pip-riwayat"><div class="pip-riwayat-kepala"><b>' + esc(x.tahun) + (x.tahap ? ' · ' + esc(x.tahap) : '') + '</b><span class="lencana lencana-' + cair + '">' + esc(x.pencairan || 'Belum dicairkan') + '</span></div>' +
          '<dl>' + [['Nominal', rp(x.nominal)], ['Status SK', x.statusSk], ['Nomor SK', x.nomorSk], ['Tanggal cair', x.tanggalCair ? I.tgl(x.tanggalCair) : ''], ['Bank penyalur', x.bank], ['Keterangan', x.keterangan]].filter(function (y) { return y[1]; }).map(function (y) { return '<div><dt>' + y[0] + '</dt><dd>' + esc(y[1]) + '</dd></div>'; }).join('') + '</dl></div>';
      }).join('') + '<p class="pip-catatan">Data sekolah' + (r.diperbarui ? ' per ' + I.tgl(r.diperbarui) : '') + '. Untuk kepastian status terbaru, cocokkan di situs resmi ' + resmi + '.</p></div>';
  }
  function pasangPip() {
    var f = $('#f-pip'); if (!f || f.dataset.siap) return; f.dataset.siap = '1';
    ['pip-nisn', 'pip-nik'].forEach(function (id) { $('#' + id).addEventListener('input', function (e) { e.target.value = e.target.value.replace(/\D/g, ''); galatField(e.target.name, ''); }); });
    f.addEventListener('focusin', siapkanCaptcha);
    $('#pip-segar').addEventListener('click', function () { muatCaptcha(); });
    f.addEventListener('submit', function (e) {
      e.preventDefault(); var nisn = $('#pip-nisn').value, nik = $('#pip-nik').value, kode = $('#pip-kode').value.trim(), b = f.querySelector('button[type=submit]'), salah = false;
      galatField('nisn', nisn.length === 10 ? '' : (salah = true, 'NISN harus 10 digit.')); galatField('nik', nik.length === 16 ? '' : (salah = true, 'NIK harus 16 digit.'));
      if (pip.captcha && cpt) galatField('captcha', kode ? '' : (salah = true, 'Ketik kode pada gambar.'));
      if (salah) return;
      I.UI.sibuk(b, true, 'Mencari…'); $('#hasil-pip').innerHTML = '';
      API.panggil('pub.pip', { nisn: nisn, nik: nik, captcha: kode, token: cpt ? cpt.token : '' }).then(function (r) { hasilPip(r); $('#hasil-pip').scrollIntoView({ behavior: 'smooth', block: 'nearest' }); })
        .catch(function (er) {
          var fl = er.fields || {}; Object.keys(fl).forEach(function (k) { galatField(k, fl[k]); });
          if (!Object.keys(fl).length) $('#hasil-pip').innerHTML = '<div class="pip-hasil kosong"><span class="ikon-bulat">' + ik('awas') + '</span><div><b>Tidak dapat mencari</b><p>' + esc(er.message) + '</p></div></div>';
        })
        .finally(function () { I.UI.sibuk(b, false); if (pip.captcha) muatCaptcha(); });
    });
  }
  function renderPip(p) {
    pip = p; var sek = $('#cek-pip'); if (!sek) return; sek.hidden = !p || !p.aktif; if (sek.hidden) return;
    $('[data-isi="pip-info"]').textContent = p.info || '';
    $('.pip-captcha').hidden = !p.captcha; pasangPip();
    if (p.captcha && 'IntersectionObserver' in W && !cptDiminta) { var io = new IntersectionObserver(function (en) { if (en[0].isIntersecting) { io.disconnect(); siapkanCaptcha(); } }, { rootMargin: '200px' }); io.observe(sek); }
  }

  /* ---------------------------------------------------------------- Wallpaper (hanya beranda) */
  function renderWallpaper(w) {
    var el = $('.wallpaper-beranda'); if (!el) return;
    if (!w || !w.url) { D.body.classList.remove('ada-wallpaper'); return; }
    var img = new Image(); img.referrerPolicy = 'no-referrer';
    img.onload = function () { el.style.backgroundImage = 'url("' + String(w.url).replace(/["\\\n]/g, '') + '")'; el.style.setProperty('--wp-op', Math.min(100, Math.max(0, Number(w.opacity) || 0)) / 100); D.body.classList.add('ada-wallpaper'); };
    img.src = w.url;
  }

  W.BerandaV11 = function (d) {
    if (!I) { I = W.Inti; esc = I.esc; ik = I.ik; API = I.API; }
    var data = itemPanggung(d); if (W.Panggung) W.Panggung.isi(data); else W.PANGGUNG_DATA = data;
    renderPesertaDidik(d.pesertaDidik); renderPip(d.pip); renderWallpaper(d.wallpaper);
  };
})(window, document);
