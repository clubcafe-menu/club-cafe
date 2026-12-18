/**
 * Club Café — réception des messages clients.
 * @OnlyCurrentDoc
 * À installer dans le Google Sheet privé dédié aux messages.
 */
const SHEET_NAME = 'Messages';
const MAX_PER_MINUTE = 10;

function doPost(e) {
  const p = (e && e.parameter) || {};
  if (p.website) return response_('invalid');
  const message = clean_(p.message, 1000);
  if (message.length < 3) return response_('invalid');
  if (p.type !== 'Suggestion' && p.type !== 'Réclamation') return response_('invalid');
  const name = clean_(p.name, 80);
  const visit = clean_(p.visit, 80);
  const lock = LockService.getScriptLock();
  try {
    if (!lock.tryLock(5000)) return response_('busy');
    const props = PropertiesService.getScriptProperties();
    const minute = String(Math.floor(Date.now() / 60000));
    const previous = props.getProperty('feedback_rate_minute');
    const count = previous === minute ? Number(props.getProperty('feedback_rate_count') || 0) : 0;
    if (count >= MAX_PER_MINUTE) return response_('rate_limited');
    props.setProperties({feedback_rate_minute: minute, feedback_rate_count: String(count + 1)});
    const ss = SpreadsheetApp.getActiveSpreadsheet();
    if (!ss) return response_('error');
    const sh = ss.getSheetByName(SHEET_NAME) || ss.insertSheet(SHEET_NAME);
    if (sh.getLastRow() === 0) {
      sh.appendRow(['Date', 'Type', 'Message', 'Nom', 'Visite', 'Statut']);
      sh.setFrozenRows(1);
    }
    sh.appendRow([new Date(), p.type, cell_(message), cell_(name), cell_(visit), 'Nouveau']);
    SpreadsheetApp.flush();
    return response_('ok');
  } catch (err) {
    return response_('error');
  } finally {
    if (lock.hasLock()) lock.releaseLock();
  }
}

function doGet() {
  return response_('Club Café — messages : service actif');
}

function clean_(v, max) {
  return String(v || '').replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '').trim().slice(0, max);
}
function cell_(s) {
  return /^[\s\u200B-\u200F\uFEFF]*[=+\-@]/.test(s) ? "'" + s : s;
}
function response_(status) {
  return ContentService.createTextOutput(status).setMimeType(ContentService.MimeType.TEXT);
}
