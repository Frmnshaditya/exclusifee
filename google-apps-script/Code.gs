/**
 * VOWSSS DIGITAL — Google Apps Script Backend untuk QR Check-In Tamu Undangan
 *
 * Mendukung API JSON:
 * 1) lookupGuest: { action: "lookupGuest", secret, token, event_id }
 * 2) checkIn:     { action: "checkIn", secret, passcode, token, event_id }
 * 3) list / create (manajemen daftar tamu & pembuatan token unik otomatis)
 */

var SHEET_NAME = 'DaftarTamu';
var COL_EVENT_ID = 1;   // A: event_id
var COL_NAME = 2;       // B: nama_tamu
var COL_TOKEN = 3;      // C: token
var COL_LINK = 4;       // D: link_undangan
var COL_CATEGORY = 5;   // E: kategori
var COL_QUOTA = 6;      // F: kuota_tamu
var COL_STATUS = 7;     // G: status_kehadiran (BELUM_HADIR | HADIR)
var COL_CHECKIN_AT = 8; // H: waktu_checkin
var COL_NOTE = 9;       // I: keterangan_petugas

function getBaseUrl_() {
  var props = PropertiesService.getScriptProperties();
  var configured = props.getProperty('INVITATION_BASE_URL');
  return configured && configured.trim()
    ? configured.trim().replace(/\/+$/, '') + '/'
    : 'https://vowsss.com/';
}

function generateSecureToken_() {
  var chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  var token = 'VWS-';
  for (var i = 0; i < 8; i++) {
    token += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return token;
}

function setupGuestSheet() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sheet = ss.getSheetByName(SHEET_NAME);
  if (!sheet) {
    sheet = ss.insertSheet(SHEET_NAME);
  }

  var headers = [
    'event_id',
    'nama_tamu',
    'token',
    'link_undangan',
    'kategori',
    'kuota_tamu',
    'status_kehadiran',
    'waktu_checkin',
    'keterangan_petugas'
  ];

  sheet.getRange(1, 1, 1, headers.length).setValues([headers]);
  sheet.setFrozenRows(1);

  if (sheet.getLastRow() < 2) {
    var baseUrl = getBaseUrl_();
    var sampleGuests = [
      ['EVENT001', 'Hadi', 'VWS-HADI84K2', '', 'VIP', 2, 'BELUM_HADIR', '', ''],
      ['EVENT001', 'Siti Rahma', 'VWS-SITI39P7', '', 'Keluarga', 2, 'BELUM_HADIR', '', ''],
      ['EVENT001', 'Dewi Lestari', 'VWS-DEWI51R8', '', 'Teman Kuliah', 1, 'BELUM_HADIR', '', '']
    ];
    for (var i = 0; i < sampleGuests.length; i++) {
      sampleGuests[i][3] =
        baseUrl +
        '?to=' +
        encodeURIComponent(sampleGuests[i][1]) +
        '&token=' +
        encodeURIComponent(sampleGuests[i][2]);
    }
    sheet.getRange(2, 1, sampleGuests.length, headers.length).setValues(sampleGuests);
  }
}

function generateMissingTokens() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sheet = ss.getSheetByName(SHEET_NAME);
  if (!sheet) throw new Error('Sheet ' + SHEET_NAME + ' tidak ditemukan.');

  var lastRow = sheet.getLastRow();
  if (lastRow < 2) return;

  var baseUrl = getBaseUrl_();
  var range = sheet.getRange(2, 1, lastRow - 1, 9);
  var values = range.getValues();
  var existingTokens = {};

  for (var i = 0; i < values.length; i++) {
    var existing = String(values[i][COL_TOKEN - 1] || '').trim();
    if (existing) existingTokens[existing] = true;
  }

  for (var r = 0; r < values.length; r++) {
    var name = String(values[r][COL_NAME - 1] || '').trim();
    if (!name) continue;

    if (!values[r][COL_EVENT_ID - 1]) {
      values[r][COL_EVENT_ID - 1] = 'EVENT001';
    }

    var token = String(values[r][COL_TOKEN - 1] || '').trim();
    if (!token) {
      do {
        token = generateSecureToken_();
      } while (existingTokens[token]);
      existingTokens[token] = true;
      values[r][COL_TOKEN - 1] = token;
    }

    values[r][COL_LINK - 1] =
      baseUrl + '?to=' + encodeURIComponent(name) + '&token=' + encodeURIComponent(token);

    if (!values[r][COL_STATUS - 1]) {
      values[r][COL_STATUS - 1] = 'BELUM_HADIR';
    }
    if (!values[r][COL_QUOTA - 1]) {
      values[r][COL_QUOTA - 1] = 1;
    }
  }

  range.setValues(values);
}

function jsonResponse_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(
    ContentService.MimeType.JSON
  );
}

function verifySecret_(payloadSecret) {
  var configuredSecret = PropertiesService.getScriptProperties().getProperty('APPS_SCRIPT_SECRET');
  if (!configuredSecret) return true;
  return String(payloadSecret || '') === String(configuredSecret);
}

function verifyStaffPasscode_(payloadPasscode) {
  var configuredPasscode = PropertiesService.getScriptProperties().getProperty('STAFF_PASSCODE');
  if (!configuredPasscode) return true;
  return String(payloadPasscode || '') === String(configuredPasscode);
}

function findGuestByToken_(sheet, token, eventId) {
  var lastRow = sheet.getLastRow();
  if (lastRow < 2) return null;

  var rows = sheet.getRange(2, 1, lastRow - 1, 9).getValues();
  var cleanToken = String(token || '').trim();
  var cleanEventId = String(eventId || '').trim();

  for (var i = 0; i < rows.length; i++) {
    var rowToken = String(rows[i][COL_TOKEN - 1] || '').trim();
    var rowEventId = String(rows[i][COL_EVENT_ID - 1] || '').trim();
    var eventMatches = !cleanEventId || !rowEventId || rowEventId === cleanEventId;

    if (rowToken && rowToken === cleanToken && eventMatches) {
      return {
        rowIndex: i + 2,
        event_id: rowEventId || cleanEventId || 'EVENT001',
        guestName: String(rows[i][COL_NAME - 1] || '').trim(),
        token: rowToken,
        category: String(rows[i][COL_CATEGORY - 1] || 'Tamu Undangan'),
        quota: Number(rows[i][COL_QUOTA - 1] || 1),
        status: String(rows[i][COL_STATUS - 1] || 'BELUM_HADIR').toUpperCase(),
        checkedInAt: String(rows[i][COL_CHECKIN_AT - 1] || ''),
        note: String(rows[i][COL_NOTE - 1] || '')
      };
    }
  }
  return null;
}

function doPost(e) {
  var lock = LockService.getScriptLock();
  lock.waitLock(10000);

  try {
    var body = JSON.parse((e && e.postData && e.postData.contents) || '{}');
    if (!verifySecret_(body.secret)) {
      return jsonResponse_({ ok: false, error: 'Unauthorized secret.' });
    }

    var action = String(body.action || 'lookupGuest');
    var eventId = String(body.event_id || 'EVENT001').trim();
    var ss = SpreadsheetApp.getActiveSpreadsheet();
    var sheet = ss.getSheetByName(SHEET_NAME);
    if (!sheet) {
      return jsonResponse_({ ok: false, error: 'Sheet DaftarTamu belum dibuat.' });
    }

    if (action === 'list') {
      var lastRow = sheet.getLastRow();
      var guests = [];
      if (lastRow >= 2) {
        var data = sheet.getRange(2, 1, lastRow - 1, 9).getValues();
        for (var i = 0; i < data.length; i++) {
          if (!data[i][COL_NAME - 1]) continue;
          var rEvent = String(data[i][COL_EVENT_ID - 1] || 'EVENT001').trim();
          if (eventId && rEvent && rEvent !== eventId) continue;
          guests.push({
            event_id: rEvent,
            guestName: String(data[i][COL_NAME - 1] || ''),
            token: String(data[i][COL_TOKEN - 1] || ''),
            invitationUrl: String(data[i][COL_LINK - 1] || ''),
            category: String(data[i][COL_CATEGORY - 1] || 'Tamu Undangan'),
            quota: Number(data[i][COL_QUOTA - 1] || 1),
            status: String(data[i][COL_STATUS - 1] || 'BELUM_HADIR').toUpperCase(),
            checkedInAt: String(data[i][COL_CHECKIN_AT - 1] || ''),
            note: String(data[i][COL_NOTE - 1] || '')
          });
        }
      }
      return jsonResponse_({ ok: true, guests: guests });
    }

    if (action === 'create') {
      var newName = String(body.guestName || '').trim();
      if (!newName) {
        return jsonResponse_({ ok: false, error: 'Nama tamu wajib diisi.' });
      }
      var newToken = String(body.token || '').trim() || generateSecureToken_();
      var newCategory = String(body.category || 'Tamu Undangan').trim();
      var newQuota = Math.max(1, Number(body.quota || 1));
      var baseUrl = String(body.baseUrl || '').trim() || getBaseUrl_();
      var newLink =
        baseUrl.replace(/\/+$/, '') +
        '/?to=' +
        encodeURIComponent(newName) +
        '&token=' +
        encodeURIComponent(newToken);

      sheet.appendRow([
        eventId,
        newName,
        newToken,
        newLink,
        newCategory,
        newQuota,
        'BELUM_HADIR',
        '',
        ''
      ]);
      return jsonResponse_({
        ok: true,
        guest: {
          event_id: eventId,
          guestName: newName,
          token: newToken,
          invitationUrl: newLink,
          category: newCategory,
          quota: newQuota,
          status: 'BELUM_HADIR',
          checkedInAt: '',
          note: ''
        }
      });
    }

    var token = String(body.token || '').trim();
    if (!token) {
      return jsonResponse_({
        ok: false,
        valid: false,
        error: 'Token undangan tidak ditemukan.'
      });
    }

    var found = findGuestByToken_(sheet, token, eventId);
    if (!found) {
      return jsonResponse_({
        ok: false,
        valid: false,
        error: 'Token undangan tidak terdaftar untuk event ' + eventId + '.'
      });
    }

    var alreadyCheckedIn = found.status === 'HADIR' || Boolean(found.checkedInAt);

    if (action === 'lookupGuest' || action === 'validate') {
      return jsonResponse_({
        ok: true,
        valid: true,
        alreadyCheckedIn: alreadyCheckedIn,
        guest: {
          event_id: found.event_id,
          guestName: found.guestName,
          token: found.token,
          category: found.category,
          quota: found.quota,
          status: alreadyCheckedIn ? 'HADIR' : 'BELUM_HADIR',
          checkedInAt: found.checkedInAt,
          note: found.note
        }
      });
    }

    if (action === 'checkIn' || action === 'confirm') {
      if (!verifyStaffPasscode_(body.passcode)) {
        return jsonResponse_({
          ok: false,
          valid: true,
          alreadyCheckedIn: alreadyCheckedIn,
          error: 'Passcode petugas tidak sesuai.'
        });
      }

      if (alreadyCheckedIn) {
        return jsonResponse_({
          ok: false,
          valid: true,
          alreadyCheckedIn: true,
          error: 'Token sudah digunakan untuk check-in pada ' + found.checkedInAt,
          guest: {
            event_id: found.event_id,
            guestName: found.guestName,
            token: found.token,
            category: found.category,
            quota: found.quota,
            status: 'HADIR',
            checkedInAt: found.checkedInAt,
            note: found.note
          }
        });
      }

      var nowFormatted = Utilities.formatDate(new Date(), 'Asia/Jakarta', 'yyyy-MM-dd HH:mm:ss') + ' WIB';
      var staffNote = String(body.note || '').trim();

      sheet.getRange(found.rowIndex, COL_STATUS).setValue('HADIR');
      sheet.getRange(found.rowIndex, COL_CHECKIN_AT).setValue(nowFormatted);
      if (staffNote) {
        sheet.getRange(found.rowIndex, COL_NOTE).setValue(staffNote);
      }
      SpreadsheetApp.flush();

      return jsonResponse_({
        ok: true,
        valid: true,
        alreadyCheckedIn: false,
        checkedInAt: nowFormatted,
        guest: {
          event_id: found.event_id,
          guestName: found.guestName,
          token: found.token,
          category: found.category,
          quota: found.quota,
          status: 'HADIR',
          checkedInAt: nowFormatted,
          note: staffNote
        }
      });
    }

    return jsonResponse_({ ok: false, error: 'Action tidak dikenal.' });
  } catch (err) {
    return jsonResponse_({ ok: false, error: String(err && err.message ? err.message : err) });
  } finally {
    lock.releaseLock();
  }
}
