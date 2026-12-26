/* isi-panggung.js — teks, warna, dan urutan panggung 3D beranda SD N Rawa Gempol. Boleh diubah tanpa merakit ulang apa pun.
 * Angka (jumlah siswa, kuota, rombel, ekskul) TIDAK ditulis di sini: dikirim dari database lewat Panggung.isi({...}) di publik-tambahan.js. */
window.PANGGUNG = {
  awal: 'Sekolah',                              // pilihan yang pertama tampil
  merek: 'SD N Rawa Gempol',                    // cadangan bila data belum tiba; tercetak di papan nama gedung & label tas
  font: "700 60px 'Playfair Display'",          // font judul portal
  fontBerkas: 'font/judul.woff2',               // hanya dipakai saat membuat gambar pengganti (3d/poster.js)
  tujuan: '#profil',
  tujuanSemua: '#profil',
  rupiah: function (n) { return Number(n).toLocaleString('id-ID'); },   // angka biasa (bukan rupiah) — panggung ini tidak menjual
  teks: { mulai: 'Saat ini', harga: 'Saat ini', panel: '{nama}', pilih: 'Lihat', semua: 'Lihat semua {n}', lain: 'Selengkapnya' },
  daftar: {
    // Nama harus sama dengan `grup` data dan kunci MODEL di 3d/model.js. `bagian` harus sama dengan label model.
    'Sekolah': { latar: '#123A7A', teks: '#FFFFFF', kalimat: 'Sekolah dasar negeri di Desa Gempol Sari, Sepatan Timur, dengan ruang kelas yang aman dan ramah anak.', bagian: ['Atap', 'Tiang bendera', 'Papan nama', 'Ruang kelas'], poin: ['Profil, visi, dan misi sekolah', 'Guru & tenaga kependidikan', 'Data peserta didik per rombel'] },
    'SPMB': { latar: '#F2B233', teks: '#0B1F4B', kalimat: 'Daftar murid baru secara daring, unggah berkas dari HP, lalu pantau statusnya dengan nomor registrasi.', bagian: ['Buku tulis', 'Kotak pensil', 'Botol minum', 'Tas'], poin: ['Formulir pendaftaran daring', 'Cek status dengan nomor registrasi', 'Pengumuman hasil seleksi'] },
    'Akademik': { latar: '#1F6F5C', teks: '#FFFFFF', kalimat: 'Pembelajaran Kurikulum Merdeka dengan jadwal pelajaran per kelas yang bisa dilihat dan dicetak orang tua.', bagian: ['Bola dunia', 'Buku cerita', 'Buku pelajaran', 'Rak'], poin: ['Jadwal pelajaran per kelas', 'Rombongan belajar kelas 1–6'] },
    'Ekskul': { latar: '#8E2430', teks: '#FFFFFF', kalimat: 'Kegiatan ekstrakurikuler untuk menyalurkan minat dan bakat siswa di luar jam pelajaran.', bagian: ['Piala juara', 'Medali', 'Bola', 'Podium'], poin: ['Jadwal latihan & pembina', 'Dokumentasi kegiatan'] }
  }
};
