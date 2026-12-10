/**
 * SIDIANRI · Penghubung Google Drive (dipasang di akun belajar.id SEKOLAH)
 *
 * Fungsi:
 *  - menyimpan foto murid, logo, dan dokumen ke folder Drive "SIDIANRI";
 *  - mengirim kembali berkas itu kepada aplikasi (hanya lewat server SIDIANRI);
 *  - menulis cadangan seluruh data ke spreadsheet di folder "Cadangan per semester":
 *    SATU file untuk SATU semester (mis. "SIDIANRI · Cadangan Semester 1 (Ganjil) TA 2026-2027"),
 *    ditimpa setiap hari selama semester itu aktif; semester baru otomatis membuat file baru;
 *  - mengirim email resmi sekolah (mis. tautan atur ulang kata sandi) dari akun ini.
 *
 * Skrip ini hanya menerima permintaan yang membawa KUNCI rahasia.
 * Kunci dibuat otomatis oleh fungsi siapkan() dan hanya disalin ke Supabase.
 */

var NAMA_FOLDER = 'SIDIANRI';
var SUBFOLDER = { logo: 'Logo', foto_murid: 'Foto murid', dokumen: 'Dokumen', cadangan: 'Cadangan per semester' };

/** Jalankan SEKALI dari editor: membuat folder, spreadsheet, dan kunci rahasia. */
function siapkan() {
  var props = PropertiesService.getScriptProperties();
  var induk = folderInduk_();
  Object.keys(SUBFOLDER).forEach(function (k) { subfolder_(k); });
  if (!props.getProperty('KUNCI')) {
    props.setProperty('KUNCI', Utilities.getUuid().replace(/-/g, '') + Utilities.getUuid().replace(/-/g, ''));
  }
  Logger.log('Folder SIDIANRI: ' + induk.getUrl());
  Logger.log('Folder cadangan per semester: ' + subfolder_('cadangan').getUrl());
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
      case 'cadangan': return json_(cadangan_(isi.tabel, isi.waktu, isi.periode));
      case 'info': return json_({ ok: true, folder: folderInduk_().getUrl(), spreadsheet: spreadsheet_(isi.periode).getUrl() });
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

function cadangan_(tabel, waktu, periode) {
  var ss = spreadsheet_(periode);
  var lock = LockService.getScriptLock();
  lock.waitLock(60000);
  try {
    var nama = Object.keys(tabel || {});
    nama.forEach(function (n) {
      var baris = tabel[n] || [];
      var sh = ss.getSheetByName(n) || ss.insertSheet(n);
      sh.clear();
      if (!baris.length) { sh.getRange(1, 1).setValue('(kosong)'); return; }
      // gabungan semua kolom (baris lama bisa tidak punya kolom baru)
      var kolom = [];
      baris.forEach(function (r) { Object.keys(r).forEach(function (k) { if (kolom.indexOf(k) < 0) kolom.push(k); }); });
      var data = [kolom].concat(baris.map(function (r) {
        return kolom.map(function (k) {
          var v = r[k];
          if (v === null || v === undefined) return '';
          if (typeof v === 'object') v = JSON.stringify(v);
          v = String(v);
          return v.length > 49000 ? v.slice(0, 49000) : v; // batas satu sel spreadsheet 50.000 karakter
        });
      }));
      if (sh.getMaxColumns() < kolom.length) sh.insertColumnsAfter(sh.getMaxColumns(), kolom.length - sh.getMaxColumns());
      sh.getRange(1, 1, data.length, kolom.length).setNumberFormat('@').setValues(data);
      sh.getRange(1, 1, 1, kolom.length).setFontWeight('bold').setBackground('#1E5AA8').setFontColor('#FFFFFF');
      sh.setFrozenRows(1);
    });
    // lembar ringkasan
    var r = ss.getSheetByName('Ringkasan') || ss.insertSheet('Ringkasan', 0);
    r.clear();
    r.getRange(1, 1, 3, 2).setValues([
      ['Periode', periode && periode.nama ? periode.nama : '-'],
      ['Cadangan terakhir', waktu || new Date().toISOString()],
      ['Jumlah tabel', nama.length],
    ]);
    nama.forEach(function (n, i) { r.getRange(5 + i, 1, 1, 2).setValues([[n, (tabel[n] || []).length]]); });
    var bawaan = ss.getSheetByName('Sheet1') || ss.getSheetByName('Lembar1');
    if (bawaan && ss.getSheets().length > 1) ss.deleteSheet(bawaan);
    SpreadsheetApp.flush();
    return { ok: true, spreadsheet: ss.getUrl(), periode: periode && periode.nama, tabel: nama.length };
  } finally {
    lock.releaseLock();
  }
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

/** Spreadsheet cadangan: satu file per semester (periode.id), selain itu file umum lama. */
function spreadsheet_(periode) {
  var props = PropertiesService.getScriptProperties();
  var kunci = periode && periode.id ? 'SS_' + periode.id : 'SPREADSHEET_ID';
  var id = props.getProperty(kunci);
  if (id) { try { return SpreadsheetApp.openById(id); } catch (e) { /* dibuat ulang */ } }
  var judul = periode && periode.nama ? 'SIDIANRI · Cadangan ' + periode.nama : 'SIDIANRI · Cadangan Data';
  var ss = SpreadsheetApp.create(judul);
  DriveApp.getFileById(ss.getId()).moveTo(periode && periode.id ? subfolder_('cadangan') : folderInduk_());
  props.setProperty(kunci, ss.getId());
  return ss;
}

function json_(o) {
  return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON);
}
