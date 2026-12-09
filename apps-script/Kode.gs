/**
 * SIDIANRI · Penghubung Google Drive (dipasang di akun belajar.id SEKOLAH)
 *
 * Fungsi:
 *  - menyimpan foto murid, logo, dan dokumen ke folder Drive "SIDIANRI";
 *  - mengirim kembali berkas itu kepada aplikasi (hanya lewat server SIDIANRI);
 *  - menulis cadangan seluruh data ke spreadsheet "SIDIANRI · Cadangan Data"
 *    dan menyimpan salinan bertanggal setiap hari (30 hari terakhir);
 *  - mengirim email resmi sekolah (mis. tautan atur ulang kata sandi) dari akun ini.
 *
 * Skrip ini hanya menerima permintaan yang membawa KUNCI rahasia.
 * Kunci dibuat otomatis oleh fungsi siapkan() dan hanya disalin ke Supabase.
 */

var NAMA_FOLDER = 'SIDIANRI';
var SUBFOLDER = { logo: 'Logo', foto_murid: 'Foto murid', dokumen: 'Dokumen', cadangan: 'Cadangan harian' };
var SIMPAN_SALINAN_HARI = 30;

/** Jalankan SEKALI dari editor: membuat folder, spreadsheet, dan kunci rahasia. */
function siapkan() {
  var props = PropertiesService.getScriptProperties();
  var induk = folderInduk_();
  Object.keys(SUBFOLDER).forEach(function (k) { subfolder_(k); });
  spreadsheet_();
  if (!props.getProperty('KUNCI')) {
    props.setProperty('KUNCI', Utilities.getUuid().replace(/-/g, '') + Utilities.getUuid().replace(/-/g, ''));
  }
  Logger.log('Folder SIDIANRI: ' + induk.getUrl());
  Logger.log('Spreadsheet cadangan: ' + spreadsheet_().getUrl());
  Logger.log('KUNCI (salin ke Claude/Supabase, jangan dibagikan): ' + props.getProperty('KUNCI'));
}

function doGet() {
  return json_({ ok: true, aplikasi: 'SIDIANRI Drive', versi: 1 });
}

function doPost(e) {
  try {
    var isi = JSON.parse(e.postData.contents);
    var kunci = PropertiesService.getScriptProperties().getProperty('KUNCI');
    if (!kunci || isi.kunci !== kunci) return json_({ ok: false, error: 'Kunci tidak cocok' });

    switch (isi.aksi) {
      case 'unggah': return json_(unggah_(isi));
      case 'ambil': return json_(ambil_(isi.id));
      case 'hapus': DriveApp.getFileById(isi.id).setTrashed(true); return json_({ ok: true });
      case 'cadangan': return json_(cadangan_(isi.tabel, isi.waktu));
      case 'info': return json_({ ok: true, folder: folderInduk_().getUrl(), spreadsheet: spreadsheet_().getUrl() });
      case 'email': return json_(kirimEmail_(isi));
      default: return json_({ ok: false, error: 'Aksi tidak dikenal' });
    }
  } catch (err) {
    return json_({ ok: false, error: String(err) });
  }
}

/** Email dari akun belajar.id sekolah. Hanya dipanggil server SIDIANRI (membawa KUNCI). */
function kirimEmail_(isi) {
  if (!isi.ke || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(isi.ke)) return { ok: false, error: 'Alamat email tidak valid' };
  if (MailApp.getRemainingDailyQuota() < 1) return { ok: false, error: 'Kuota email harian habis' };
  MailApp.sendEmail({
    to: isi.ke,
    subject: String(isi.subjek || 'SIDIANRI').slice(0, 200),
    htmlBody: String(isi.html || ''),
    body: String(isi.teks || ''),
    name: String(isi.nama || 'SIDIANRI').slice(0, 100),
  });
  return { ok: true, sisaKuota: MailApp.getRemainingDailyQuota() };
}

/** Jalankan SEKALI dari editor setelah memperbarui skrip: memberi izin kirim email, lalu mengirim email uji ke akun ini. */
function ujiEmail() {
  var saya = Session.getActiveUser().getEmail();
  MailApp.sendEmail({ to: saya, subject: 'SIDIANRI · uji email', body: 'Email uji dari SIDIANRI berhasil. Fitur lupa kata sandi siap dipakai.', name: 'SIDIANRI' });
  Logger.log('Email uji dikirim ke ' + saya + '. Sisa kuota hari ini: ' + MailApp.getRemainingDailyQuota());
}

function unggah_(isi) {
  var folder = subfolder_(SUBFOLDER[isi.jenis] ? isi.jenis : 'dokumen');
  var blob = Utilities.newBlob(Utilities.base64Decode(isi.data), isi.mime || 'application/octet-stream', isi.nama || 'berkas');
  var f = folder.createFile(blob);
  if (isi.keterangan) f.setDescription(isi.keterangan);
  return { ok: true, id: f.getId(), nama: f.getName(), ukuran: f.getSize(), mime: f.getMimeType() };
}

function ambil_(id) {
  var f = DriveApp.getFileById(id);
  var induk = folderInduk_().getId();
  // hanya berkas di dalam folder SIDIANRI yang boleh dibaca
  var p = f.getParents();
  var diDalam = false;
  while (p.hasNext()) {
    var x = p.next();
    var q = x.getParents();
    if (x.getId() === induk || (q.hasNext() && q.next().getId() === induk)) diDalam = true;
  }
  if (!diDalam) return { ok: false, error: 'Berkas di luar folder SIDIANRI' };
  var b = f.getBlob();
  return { ok: true, mime: b.getContentType(), nama: f.getName(), data: Utilities.base64Encode(b.getBytes()) };
}

function cadangan_(tabel, waktu) {
  var ss = spreadsheet_();
  var nama = Object.keys(tabel || {});
  nama.forEach(function (n) {
    var baris = tabel[n] || [];
    var sh = ss.getSheetByName(n) || ss.insertSheet(n);
    sh.clear();
    if (!baris.length) { sh.getRange(1, 1).setValue('(kosong)'); return; }
    var kolom = Object.keys(baris[0]);
    var data = [kolom].concat(baris.map(function (r) {
      return kolom.map(function (k) {
        var v = r[k];
        if (v === null || v === undefined) return '';
        if (typeof v === 'object') return JSON.stringify(v);
        return v;
      });
    }));
    sh.getRange(1, 1, data.length, kolom.length).setNumberFormat('@').setValues(data);
    sh.getRange(1, 1, 1, kolom.length).setFontWeight('bold').setBackground('#1E5AA8').setFontColor('#FFFFFF');
    sh.setFrozenRows(1);
  });
  // lembar ringkasan
  var r = ss.getSheetByName('Ringkasan') || ss.insertSheet('Ringkasan', 0);
  r.clear();
  r.getRange(1, 1, 2, 2).setValues([['Cadangan terakhir', waktu || new Date().toISOString()], ['Jumlah tabel', nama.length]]);
  nama.forEach(function (n, i) { r.getRange(4 + i, 1, 1, 2).setValues([[n, (tabel[n] || []).length]]); });
  var bawaan = ss.getSheetByName('Sheet1') || ss.getSheetByName('Lembar1');
  if (bawaan && ss.getSheets().length > 1) ss.deleteSheet(bawaan);
  SpreadsheetApp.flush();

  // salinan bertanggal
  var folder = subfolder_('cadangan');
  var tgl = Utilities.formatDate(new Date(), 'Asia/Makassar', 'yyyy-MM-dd');
  var ada = folder.getFilesByName('SIDIANRI cadangan ' + tgl);
  while (ada.hasNext()) ada.next().setTrashed(true);
  DriveApp.getFileById(ss.getId()).makeCopy('SIDIANRI cadangan ' + tgl, folder);
  var batas = new Date(Date.now() - SIMPAN_SALINAN_HARI * 86400000);
  var semua = folder.getFiles();
  while (semua.hasNext()) { var f = semua.next(); if (f.getDateCreated() < batas) f.setTrashed(true); }
  return { ok: true, spreadsheet: ss.getUrl(), tabel: nama.length };
}

function folderInduk_() {
  var it = DriveApp.getFoldersByName(NAMA_FOLDER);
  return it.hasNext() ? it.next() : DriveApp.createFolder(NAMA_FOLDER);
}

function subfolder_(jenis) {
  var nama = SUBFOLDER[jenis] || jenis;
  var induk = folderInduk_();
  var it = induk.getFoldersByName(nama);
  return it.hasNext() ? it.next() : induk.createFolder(nama);
}

function spreadsheet_() {
  var props = PropertiesService.getScriptProperties();
  var id = props.getProperty('SPREADSHEET_ID');
  if (id) { try { return SpreadsheetApp.openById(id); } catch (e) { /* dibuat ulang */ } }
  var ss = SpreadsheetApp.create('SIDIANRI · Cadangan Data');
  DriveApp.getFileById(ss.getId()).moveTo(folderInduk_());
  props.setProperty('SPREADSHEET_ID', ss.getId());
  return ss;
}

function json_(o) {
  return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON);
}
