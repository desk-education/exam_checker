const STORE = 'examAnalyzerV1';
const COOKIE_CONSENT_KEY = 'examAnalyzerCookieConsent';
const AI_DISCLOSURE_ACCESS_SHA256 = '3887230d107ee3d644920f4ec84a9ad6a20b043899601dda14abe57831ec75f9';
const AI_DISCLOSURE_AUTHOR_SHA256 = 'B37664BA454848B3B5F79F56DBFE59CE3BC042C2471FBC1FB44DE66C5F2C9BE3';
const DEFAULT_GOOGLE_APPS_SCRIPT_URL = 'https://script.google.com/macros/s/AKfycbwMB0Mxfu44ToV-rvRSlaGQrKeP3FwjeogCeT72PkRc6boGXtRd58W5V_tHygX4JECeig/exec';
let data, charts = {};
const defaultThresholds = { high: 90, mastered: 75, nearly: 50, low: 30 };
const PRESET_TEST_ITEM_COUNTS = [15, 20, 30, 45, 60, 80];
const DEFAULT_LETTERHEAD = {
  docPreset: 'EXAMINATION ANSWER SHEET',
  docType: 'EXAMINATION ANSWER SHEET',
  line1: 'Republic of the Philippines • Department of Education',
  schoolName: 'NATIONAL HIGH SCHOOL OF EXCELLENCE',
  address: 'Academic Avenue, Cebu City • School ID: 302415',
  subtext: 'School Year 2026–2027 • Senior High School Department',
  logoLeftUrl: '',
  logoRightUrl: '',
  logoSize: 72
};

function defaultData() {
  const comps = [
    'Digital Citizenship and Online Safety',
    'ICT Trends and Web Concepts',
    'Online Platforms and Collaboration',
    'Basic HTML Structure',
    'Web Design and Multimedia'
  ];
  const key = Array.from({ length: 30 }, (_, i) => ({
    q: i + 1,
    answer: ['A', 'B', 'C', 'D'][i % 4],
    competency: comps[Math.floor(i / 6)],
    text: `Question ${i + 1}`
  }));
  const names = [
    'Alvarez, Mika', 'Bautista, John', 'Cruz, Angel', 'Dela Rosa, Nicole',
    'Espino, Mark', 'Flores, Jessa', 'Garcia, Luis', 'Hernandez, Anne',
    'Ibarra, Carlo', 'Jimenez, Faith', 'Lopez, Daniel', 'Mendoza, Grace'
  ];
  const today = new Date().toISOString().slice(0, 10);
  const students = names.map((name, i) => {
    let answers = {};
    key.forEach(k => {
      answers['Q' + k.q] = ((i * 3 + k.q * 2) % 7 < 4) ? k.answer : ['A', 'B', 'C', 'D'][(i + k.q) % 4];
    });
    return {
      studentNumber: '2026-' + String(1001 + i),
      name,
      grade: '12',
      section: ['STEM 1', 'STEM 2', 'ABM 1'][i % 3],
      subject: 'Entrepreneurship',
      examDate: today,
      answers
    };
  });
  return {
    students,
    key,
    competencies: comps,
    exam: {
      title: 'Term Examination - Sample',
      subject: 'Entrepreneurship',
      date: today,
      passing: 75,
      grade: '12',
      section: 'All Sections',
      itemCount: 30
    },
    thresholds: { ...defaultThresholds },
    letterhead: { ...DEFAULT_LETTERHEAD }
  };
}

function load() {
  try {
    data = JSON.parse(localStorage.getItem(STORE)) || defaultData();
  } catch (e) {
    data = defaultData();
  }
  normalize();
  save();
}

function defaultExpiryISO(daysFromNow = 14) {
  const d = new Date();
  d.setDate(d.getDate() + daysFromNow);
  return d.toISOString().slice(0, 10);
}

function normalize() {
  data.students ||= [];
  data.key ||= [];
  data.competencies ||= [];
  data.exam ||= { title: 'Examination', subject: '', date: '', passing: 75, itemCount: data.key.length || 30 };
  data.thresholds ||= { ...defaultThresholds };
  data.letterhead = { ...DEFAULT_LETTERHEAD, ...(data.letterhead || {}) };
  data.license = {
    expiryDate: defaultExpiryISO(14),
    requiredAmount: 198,
    merchantGcash: '0968-704-2059',
    merchantName: 'Exam Analyzer Academic Solutions',
    adminSecret: 'EXAMPRO2026',
    isActivated: false,
    gcashRefNo: '',
    activatedAt: '',
    rawHardwareId: '',
    deviceHash: '',
    platformLabel: '',
    ...(data.license || {})
  };
  data.googleSync = {
    webAppUrl: DEFAULT_GOOGLE_APPS_SCRIPT_URL,
    userAccount: '',
    sheetName: 'UserConfigs',
    lastSync: '',
    ...(data.googleSync || {})
  };
  if (!data.googleSync.webAppUrl) {
    data.googleSync.webAppUrl = DEFAULT_GOOGLE_APPS_SCRIPT_URL;
  }
  data.key.forEach((k, i) => {
    k.q = i + 1;
    k.competency ||= data.competencies[0] || 'Unassigned';
    k.answer = (k.answer || '').toUpperCase().trim();
    k.text = k.text || '';
  });
  data.exam.itemCount = data.key.length;
}

function save() {
  if (getCookieConsentPreference() === 'declined') return;
  try {
    localStorage.setItem(STORE, JSON.stringify(data));
  } catch (e) {}
}

/* =========================================================================
   FIRST-VISIT COOKIE & LOCAL STORAGE CONSENT NOTIFICATION
   ========================================================================= */
function getCookieConsentPreference() {
  try {
    const stored = localStorage.getItem(COOKIE_CONSENT_KEY);
    if (stored) return stored;
  } catch (e) {}
  const match = document.cookie.match(/(?:^|;\s*)examAnalyzerCookieConsent=(accepted|declined)/);
  return match ? match[1] : '';
}

function initCookieConsentPrompt() {
  if (getCookieConsentPreference()) return;
  setTimeout(() => {
    if (getCookieConsentPreference()) return;
    const banner = document.getElementById('cookieConsentBanner');
    if (banner) banner.classList.add('show');
  }, 3500);
}

function handleCookieConsent(choice) {
  const banner = document.getElementById('cookieConsentBanner');
  if (banner) banner.classList.remove('show');
  try {
    localStorage.setItem(COOKIE_CONSENT_KEY, choice);
  } catch (e) {}
  document.cookie = `${COOKIE_CONSENT_KEY}=${choice}; path=/; max-age=31536000; SameSite=Lax`;

  if (choice === 'accepted') {
    save();
    toast('Cookies accepted. Data will be saved locally for faster performance.');
  } else {
    try {
      localStorage.removeItem(STORE);
    } catch (e) {}
    toast('Cookies declined. Changes will remain in memory for this session only.');
  }
}

async function verifyAuthorDisclosureCredentials(accessCode, authorName) {
  const [codeHash, authorHash] = await Promise.all([
    sha256Hex(String(accessCode || '').trim()),
    sha256Hex(String(authorName || '').trim())
  ]);
  return codeHash === AI_DISCLOSURE_ACCESS_SHA256 && authorHash === AI_DISCLOSURE_AUTHOR_SHA256;
}

function toast(msg) {
  let t = document.getElementById('toast');
  t.textContent = msg;
  t.style.display = 'block';
  clearTimeout(t._timer);
  t._timer = setTimeout(() => { t.style.display = 'none'; }, 2800);
}

function toggleSidebar() {
  document.getElementById('sidebar').classList.toggle('open');
}

function goToPage(pageId) {
  const btn = document.querySelector(`.nav button[data-page="${pageId}"]`);
  if (btn) btn.click();
}

document.querySelectorAll('.nav button').forEach(b => b.addEventListener('click', () => {
  document.querySelectorAll('.nav button').forEach(x => x.classList.remove('active'));
  b.classList.add('active');
  document.querySelectorAll('.section').forEach(x => x.classList.remove('active'));
  document.getElementById(b.dataset.page).classList.add('active');
  document.getElementById('pageTitle').textContent = b.textContent.replace(/^[^\w]+/, '').trim();
  if (b.dataset.page !== 'scanner' && cameraStream) stopBackCamera();
  if (innerWidth < 760) document.getElementById('sidebar').classList.remove('open');
}));

/* =========================================================================
   EDITABLE SCHOOL LETTERHEAD & DUAL IMAGE-LINK LOGOS
   ========================================================================= */
function loadLetterheadForm() {
  const lh = data.letterhead || { ...DEFAULT_LETTERHEAD };
  const setVal = (id, val) => { const el = document.getElementById(id); if (el) el.value = val ?? ''; };
  setVal('letterheadDocPreset', lh.docPreset || 'EXAMINATION ANSWER SHEET');
  setVal('lhDocType', lh.docType || 'EXAMINATION ANSWER SHEET');
  setVal('lhLine1', lh.line1);
  setVal('lhSchoolName', lh.schoolName);
  setVal('lhAddress', lh.address);
  setVal('lhSubtext', lh.subtext);
  setVal('lhLogoLeftUrl', lh.logoLeftUrl);
  setVal('lhLogoRightUrl', lh.logoRightUrl);
  setVal('lhLogoSize', lh.logoSize || 72);
  renderLetterheadPreview();
}

function applyLetterheadPreset(presetValue) {
  data.letterhead.docPreset = presetValue;
  if (presetValue !== 'CUSTOM') {
    data.letterhead.docType = presetValue;
    const docInp = document.getElementById('lhDocType');
    if (docInp) docInp.value = presetValue;
  }
  renderLetterheadPreview();
  save();
}

function syncLetterheadFromInputs() {
  data.letterhead.docType = document.getElementById('lhDocType')?.value || '';
  data.letterhead.line1 = document.getElementById('lhLine1')?.value || '';
  data.letterhead.schoolName = document.getElementById('lhSchoolName')?.value || '';
  data.letterhead.address = document.getElementById('lhAddress')?.value || '';
  data.letterhead.subtext = document.getElementById('lhSubtext')?.value || '';
  data.letterhead.logoLeftUrl = (document.getElementById('lhLogoLeftUrl')?.value || '').trim();
  data.letterhead.logoRightUrl = (document.getElementById('lhLogoRightUrl')?.value || '').trim();
  const sz = parseInt(document.getElementById('lhLogoSize')?.value, 10);
  data.letterhead.logoSize = (Number.isFinite(sz) && sz >= 40 && sz <= 140) ? sz : 72;

  const presetSel = document.getElementById('letterheadDocPreset');
  if (presetSel) {
    const known = ['EXAMINATION ANSWER SHEET', 'OFFICIAL GRADE RECORD', 'STUDENT ATTENDANCE LOG', 'CERTIFICATE OF ACHIEVEMENT'];
    const upperDoc = data.letterhead.docType.trim().toUpperCase();
    presetSel.value = known.includes(upperDoc) ? upperDoc : 'CUSTOM';
    data.letterhead.docPreset = presetSel.value;
  }
  renderLetterheadPreview();
}

function syncLetterheadFromEditable() {
  const getText = id => document.getElementById(id)?.innerText.trim() || '';
  data.letterhead.line1 = getText('lhEditableLine1');
  data.letterhead.schoolName = getText('lhEditableSchool');
  data.letterhead.address = getText('lhEditableAddress');
  data.letterhead.subtext = getText('lhEditableSubtext');
  data.letterhead.docType = getText('lhEditableDocType');

  const setVal = (id, val) => { const el = document.getElementById(id); if (el) el.value = val; };
  setVal('lhLine1', data.letterhead.line1);
  setVal('lhSchoolName', data.letterhead.schoolName);
  setVal('lhAddress', data.letterhead.address);
  setVal('lhSubtext', data.letterhead.subtext);
  setVal('lhDocType', data.letterhead.docType);
  save();
}

function renderLogoSlotHTML(url, altText, sizePx, placeholderLabel) {
  const cleanUrl = String(url || '').trim();
  if (!cleanUrl) {
    return `<span class="small muted" style="text-align:center;font-size:10px">${esc(placeholderLabel)}</span>`;
  }
  return `<img src="${escAttr(cleanUrl)}" alt="${escAttr(altText)}" style="width:${sizePx}px;height:${sizePx}px;object-fit:contain" onerror="this.style.display='none';this.parentElement.innerHTML='<span style=&quot;font-size:10px;color:#b91c1c;text-align:center&quot;>Invalid Image URL</span>';">`;
}

function renderLetterheadPreview() {
  const lh = data.letterhead || { ...DEFAULT_LETTERHEAD };
  const sz = lh.logoSize || 72;

  const leftSlot = document.getElementById('lhPreviewLeftSlot');
  const rightSlot = document.getElementById('lhPreviewRightSlot');
  if (leftSlot) {
    leftSlot.style.width = (sz + 6) + 'px';
    leftSlot.style.height = (sz + 6) + 'px';
    leftSlot.innerHTML = renderLogoSlotHTML(lh.logoLeftUrl, 'Left School Logo', sz, 'Left Logo');
  }
  if (rightSlot) {
    rightSlot.style.width = (sz + 6) + 'px';
    rightSlot.style.height = (sz + 6) + 'px';
    rightSlot.innerHTML = renderLogoSlotHTML(lh.logoRightUrl, 'Right School Logo', sz, 'Right Logo');
  }

  const setEditableText = (id, val) => {
    const el = document.getElementById(id);
    if (el && document.activeElement !== el) el.textContent = val || '';
  };
  setEditableText('lhEditableLine1', lh.line1);
  setEditableText('lhEditableSchool', lh.schoolName);
  setEditableText('lhEditableAddress', lh.address);
  setEditableText('lhEditableSubtext', lh.subtext);
  setEditableText('lhEditableDocType', lh.docType || 'EXAMINATION ANSWER SHEET');
}

function saveLetterheadSettings() {
  syncLetterheadFromInputs();
  save();
  scheduleAutoCloudSync();
  toast('School letterhead and logo settings saved');
}

function resetLetterheadDefaults() {
  data.letterhead = { ...DEFAULT_LETTERHEAD };
  save();
  loadLetterheadForm();
  toast('Letterhead reset to default');
}

function buildPrintableLetterheadHTML(overrideDocType = '') {
  const lh = data.letterhead || { ...DEFAULT_LETTERHEAD };
  const sz = lh.logoSize || 72;
  const docTitle = overrideDocType || lh.docType || 'EXAMINATION ANSWER SHEET';
  const leftImg = lh.logoLeftUrl
    ? `<img src="${escAttr(lh.logoLeftUrl)}" alt="Left School Logo" style="width:${sz}px;height:${sz}px;object-fit:contain">`
    : `<div style="width:${sz}px"></div>`;
  const rightImg = lh.logoRightUrl
    ? `<img src="${escAttr(lh.logoRightUrl)}" alt="Right School Logo" style="width:${sz}px;height:${sz}px;object-fit:contain">`
    : `<div style="width:${sz}px"></div>`;

  return `
    <div class="school-letterhead">
      <div class="lh-logo">${leftImg}</div>
      <div class="lh-text">
        ${lh.line1 ? `<div class="lh-line1">${esc(lh.line1)}</div>` : ''}
        ${lh.schoolName ? `<div class="lh-school">${esc(lh.schoolName)}</div>` : ''}
        ${lh.address ? `<div class="lh-address">${esc(lh.address)}</div>` : ''}
        ${lh.subtext ? `<div class="lh-subtext">${esc(lh.subtext)}</div>` : ''}
        ${docTitle ? `<div class="lh-doc-title">${esc(docTitle)}</div>` : ''}
      </div>
      <div class="lh-logo">${rightImg}</div>
    </div>
  `;
}

// Prints a formatted standalone document (Grade Record, Attendance Log, Certificate, or Custom Header) using the configured school letterhead
function printStandaloneDocument() {
  const lh = data.letterhead || { ...DEFAULT_LETTERHEAD };
  const docType = (lh.docType || 'EXAMINATION ANSWER SHEET').toUpperCase();
  const st = classStats();
  let bodyContent = '';

  if (docType.includes('ATTENDANCE')) {
    const rows = data.students.map((s, idx) => `
      <tr>
        <td style="text-align:center">${idx + 1}</td>
        <td>${esc(s.studentNumber)}</td>
        <td>${esc(s.name)}</td>
        <td>${esc(s.grade)} - ${esc(s.section)}</td>
        <td></td>
        <td></td>
        <td></td>
      </tr>
    `).join('');
    bodyContent = `
      <div style="margin:10px 0 14px;font-size:13px;display:flex;justify-content:space-between;flex-wrap:wrap;gap:10px">
        <span><b>Subject:</b> ${esc(data.exam.subject || '________________')}</span>
        <span><b>Grade &amp; Section:</b> ${esc(data.exam.grade || '____')} - ${esc(data.exam.section || '________')}</span>
        <span><b>Date:</b> ${esc(data.exam.date || '________________')}</span>
      </div>
      <table class="doc-table">
        <thead>
          <tr>
            <th style="width:45px;text-align:center">#</th>
            <th style="width:130px">Student No.</th>
            <th>Student Name</th>
            <th style="width:130px">Grade &amp; Section</th>
            <th style="width:90px">Time In</th>
            <th style="width:90px">Status</th>
            <th style="width:150px">Signature</th>
          </tr>
        </thead>
        <tbody>${rows || '<tr><td colspan="7" style="text-align:center">No student records available.</td></tr>'}</tbody>
      </table>
    `;
  } else if (docType.includes('GRADE')) {
    const rows = st.ss.map((r, idx) => `
      <tr>
        <td style="text-align:center">${idx + 1}</td>
        <td>${esc(r.student.studentNumber)}</td>
        <td>${esc(r.student.name)}</td>
        <td>${esc(r.student.section)}</td>
        <td style="text-align:center">${r.correct} / ${r.total}</td>
        <td style="text-align:center"><b>${r.pct.toFixed(1)}%</b></td>
        <td>${esc(r.level)}</td>
        <td style="text-align:center"><b>${r.passed ? 'PASSED' : 'FAILED'}</b></td>
      </tr>
    `).join('');
    bodyContent = `
      <div style="margin:10px 0 14px;font-size:13px;display:flex;justify-content:space-between;flex-wrap:wrap;gap:10px">
        <span><b>Examination:</b> ${esc(data.exam.title || '________________')}</span>
        <span><b>Subject:</b> ${esc(data.exam.subject || '________________')}</span>
        <span><b>Date:</b> ${esc(data.exam.date || '________________')}</span>
        <span><b>Class Mean:</b> ${st.avg.toFixed(1)}%</span>
      </div>
      <table class="doc-table">
        <thead>
          <tr>
            <th style="width:45px;text-align:center">#</th>
            <th style="width:120px">Student No.</th>
            <th>Student Name</th>
            <th style="width:100px">Section</th>
            <th style="width:85px;text-align:center">Score</th>
            <th style="width:85px;text-align:center">Rating</th>
            <th style="width:140px">Descriptor</th>
            <th style="width:85px;text-align:center">Remarks</th>
          </tr>
        </thead>
        <tbody>${rows || '<tr><td colspan="8" style="text-align:center">No student records available.</td></tr>'}</tbody>
      </table>
    `;
  } else if (docType.includes('CERTIFICATE')) {
    const targetId = document.getElementById('scanStudentSelect')?.value || data.students[0]?.studentNumber || '';
    const s = data.students.find(x => x.studentNumber === targetId);
    const r = s ? scoreStudent(s) : null;
    bodyContent = `
      <div style="text-align:center;padding:32px 24px;border:3px double #0f172a;margin-top:16px">
        <p style="font-size:15px;margin:0 0 14px">This certifies that</p>
        <div style="font-size:28px;font-weight:800;border-bottom:1.5px solid #0f172a;display:inline-block;padding:0 32px 4px;margin-bottom:14px">
          ${s ? esc(s.name) : '____________________________________'}
        </div>
        <p style="font-size:15px;line-height:1.7;max-width:620px;margin:0 auto 24px">
          of <b>Grade ${esc(s?.grade || data.exam.grade || '___')} – ${esc(s?.section || data.exam.section || '______')}</b>
          has successfully completed the <b>${esc(data.exam.title || 'Examination')}</b> in
          <b>${esc(s?.subject || data.exam.subject || '________________')}</b>
          ${r ? `with a rating of <b>${r.pct.toFixed(1)}% (${esc(r.level)})</b>` : ''}
          given on <b>${esc(s?.examDate || data.exam.date || '________________')}</b>.
        </p>
        <div style="display:flex;justify-content:space-around;margin-top:46px;font-size:13px">
          <div>
            <div style="border-top:1.5px solid #000;width:210px;padding-top:5px;font-weight:bold">Subject Teacher / Examiner</div>
          </div>
          <div>
            <div style="border-top:1.5px solid #000;width:210px;padding-top:5px;font-weight:bold">School Principal / Department Head</div>
          </div>
        </div>
      </div>
    `;
  } else {
    printBlankOMRSheet();
    return;
  }

  openPrintableWindow(`${esc(docType)} — ${esc(lh.schoolName || 'School Document')}`, `
    ${buildPrintableLetterheadHTML(docType)}
    ${bodyContent}
  `, `
    <button onclick="window.print()">🖨 Print ${esc(docType)}</button>
    <button class="sec" onclick="window.close()">Close</button>
  `);
}

/* =========================================================================
   TEST ITEM COUNT CUSTOMIZER (15, 20, 30, 45, 60, 80 & CUSTOM)
   ========================================================================= */
function resizeTestItems(targetCount, silent = false) {
  const count = parseInt(targetCount, 10);
  if (!Number.isFinite(count) || count < 1 || count > 200) {
    if (!silent) toast('Please enter a valid number of test items (1–200)');
    return false;
  }

  const comps = data.competencies.length ? data.competencies : ['Unassigned'];
  const choices = ['A', 'B', 'C', 'D'];

  while (data.key.length < count) {
    const nextQ = data.key.length + 1;
    const compIdx = Math.min(comps.length - 1, Math.floor(((nextQ - 1) / count) * comps.length));
    data.key.push({
      q: nextQ,
      answer: choices[(nextQ - 1) % 4],
      competency: comps[compIdx],
      text: `Question ${nextQ}`
    });
  }

  while (data.key.length > count) {
    data.key.pop();
  }

  data.exam.itemCount = data.key.length;

  // Automatically suggest optimal OMR column layout for larger item counts
  const omrColSel = document.getElementById('omrColumns');
  if (omrColSel) {
    if (count <= 20) omrColSel.value = '1';
    else if (count <= 45) omrColSel.value = '2';
    else if (count <= 60) omrColSel.value = '3';
    else omrColSel.value = '4';
  }

  syncTestItemCountControls();
  refreshAll();
  if (omrImageLoaded) analyzeOMR();
  if (!silent) toast(`Test questionnaire updated to ${count} items`);
  return true;
}

function syncTestItemCountControls() {
  const sel = document.getElementById('testItemCountSelect');
  const customWrap = document.getElementById('customItemCountWrap');
  const customInp = document.getElementById('customTestItemCount');
  if (!sel) return;

  const currentCount = data.key.length;
  if (customInp) customInp.value = currentCount;

  if (PRESET_TEST_ITEM_COUNTS.includes(currentCount)) {
    sel.value = String(currentCount);
    if (customWrap) customWrap.style.display = 'none';
  } else {
    sel.value = 'custom';
    if (customWrap) customWrap.style.display = 'flex';
  }
}

function handleTestItemPresetChange(val) {
  const customWrap = document.getElementById('customItemCountWrap');
  const customInp = document.getElementById('customTestItemCount');
  if (val === 'custom') {
    if (customWrap) customWrap.style.display = 'flex';
    if (customInp) {
      customInp.value = data.key.length;
      customInp.focus();
    }
    return;
  }
  if (customWrap) customWrap.style.display = 'none';
  resizeTestItems(Number(val));
}

function applyCustomTestItemCount() {
  const customInp = document.getElementById('customTestItemCount');
  if (!customInp) return;
  resizeTestItems(Number(customInp.value));
}

function normalizeAnswer(v) {
  return String(v ?? '').trim().toUpperCase().replace(/\s+/g, '');
}

function performanceLevel(p) {
  if (p >= 90) return 'Outstanding';
  if (p >= 85) return 'Very Satisfactory';
  if (p >= 80) return 'Satisfactory';
  if (p >= 75) return 'Fairly Satisfactory';
  return 'Needs Improvement';
}

function scoreStudent(s) {
  let total = data.key.length, correct = 0, incorrect = 0;
  data.key.forEach(k => {
    let v = normalizeAnswer(s.answers?.['Q' + k.q] ?? s.answers?.[k.q] ?? '');
    if (v && v === normalizeAnswer(k.answer)) correct++;
    else incorrect++;
  });
  let pct = total ? (correct / total) * 100 : 0;
  return {
    correct,
    incorrect,
    total,
    pct,
    passed: pct >= Number(data.exam.passing ?? 75),
    level: performanceLevel(pct)
  };
}

function scores() {
  return data.students.map(s => ({ student: s, ...scoreStudent(s) }));
}

function classifyMastery(p) {
  let t = data.thresholds;
  return p >= t.high ? 'Highly Mastered'
    : p >= t.mastered ? 'Mastered'
    : p >= t.nearly ? 'Nearly Mastered'
    : p >= t.low ? 'Low Mastery'
    : 'Not Mastered';
}

function competencyStats() {
  return data.competencies.map(c => {
    let items = data.key.filter(k => k.competency === c);
    let correct = 0, incorrect = 0;
    data.students.forEach(s => items.forEach(k => {
      let a = normalizeAnswer(s.answers?.['Q' + k.q] ?? s.answers?.[k.q] ?? '');
      if (a && a === normalizeAnswer(k.answer)) correct++;
      else incorrect++;
    }));
    let responses = correct + incorrect;
    let pct = responses ? (correct / responses) * 100 : 0;
    return {
      name: c,
      items: items.length,
      correct,
      incorrect,
      responses,
      pct,
      classification: classifyMastery(pct)
    };
  });
}

function classStats() {
  let ss = scores(), n = ss.length, items = data.key.length;
  let avg = n && items ? ss.reduce((a, s) => a + s.pct, 0) / n : 0;
  let passed = ss.filter(s => s.passed).length;
  let sorted = ss.slice().sort((a, b) => b.pct - a.pct);
  let median = 0;
  if (n) {
    const mid = Math.floor(n / 2);
    median = n % 2 ? sorted[mid].pct : (sorted[mid - 1].pct + sorted[mid].pct) / 2;
  }
  return {
    ss, n, items, avg, median, passed,
    failed: n - passed,
    passPct: n ? (passed / n) * 100 : 0,
    highest: sorted[0]?.pct || 0,
    lowest: sorted.at(-1)?.pct || 0,
    sorted
  };
}

function refreshAll() {
  save();
  syncTestItemCountControls();
  renderDashboard();
  renderStudents();
  renderCompetencies();
  renderAnalysis();
  renderExamSummary();
  renderItemAnalysis();
  populateReportSelect();
  populateScannerStudents();
  renderReportPreview();
}

function makeChart(id, type, dat, opts = {}) {
  if (charts[id]) charts[id].destroy();
  let ctx = document.getElementById(id);
  if (!ctx) return;
  charts[id] = new Chart(ctx, {
    type,
    data: dat,
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: { legend: { display: type === 'doughnut' } },
      ...opts
    }
  });
}

function renderDashboard() {
  let st = classStats();
  document.getElementById('dashboardCards').innerHTML = [
    ['Students', st.n, 'Records included'],
    ['Passed', st.passed, st.n ? `${(st.passed / st.n * 100).toFixed(1)}% of class` : 'No records'],
    ['Failed', st.failed, st.n ? `${(st.failed / st.n * 100).toFixed(1)}% of class` : 'No records'],
    ['Class Mean', st.avg.toFixed(1) + '%', `Median: ${st.median.toFixed(1)}%`],
    ['Highest', st.highest.toFixed(1) + '%', 'Top performance'],
    ['Lowest', st.lowest.toFixed(1) + '%', 'Lowest performance'],
    ['Passing Rate', st.passPct.toFixed(1) + '%', `Threshold: ${data.exam.passing}%`],
    ['Exam Items', st.items, `${data.competencies.length} competencies`]
  ].map(x => `<div class="card"><div class="stat-label">${x[0]}</div><div class="stat-value">${x[1]}</div><div class="stat-foot">${x[2]}</div></div>`).join('');

  let top = competencyStats().sort((a, b) => b.pct - a.pct);
  document.getElementById('dashboardSummary').innerHTML = `
    <p><b>${st.n}</b> student records analyzed across <b>${data.key.length}</b> examination items.</p>
    <p>Class mean score is <b>${st.avg.toFixed(2)}%</b> (median <b>${st.median.toFixed(2)}%</b>); <b>${st.passed}</b> passed and <b>${st.failed}</b> fell below the ${data.exam.passing}% passing threshold.</p>
    <p>Strongest competency: <b>${esc(top[0]?.name || 'N/A')}</b> (${(top[0]?.pct || 0).toFixed(1)}%).<br>Focus competency for remediation: <b>${esc(top.at(-1)?.name || 'N/A')}</b> (${(top.at(-1)?.pct || 0).toFixed(1)}%).</p>
  `;

  makeChart('scoreChart', 'bar', {
    labels: st.ss.map(s => s.student.name.split(',')[0]),
    datasets: [{
      label: 'Score (%)',
      data: st.ss.map(s => Number(s.pct.toFixed(1))),
      backgroundColor: st.ss.map(s => s.passed ? '#2c80d3' : '#e26b70')
    }]
  }, { scales: { y: { beginAtZero: true, max: 100 } } });

  makeChart('passChart', 'doughnut', {
    labels: ['Passed', 'Failed'],
    datasets: [{ data: [st.passed, st.failed], backgroundColor: ['#28a66a', '#e15c66'] }]
  }, { plugins: { legend: { position: 'bottom' } } });

  makeChart('masteryChart', 'bar', {
    labels: top.map(c => c.name),
    datasets: [{ label: 'Mastery (%)', data: top.map(c => Number(c.pct.toFixed(1))), backgroundColor: '#2c80d3' }]
  }, { indexAxis: 'y', scales: { x: { beginAtZero: true, max: 100 } } });
}

/* =========================================================================
   ANDROID BACK-CAMERA OMR SCANNER & PERSPECTIVE CROPPER ENGINE
   ========================================================================= */
let cameraStream = null;
let torchOn = false;
let omrSourceImg = null;
let omrImageLoaded = false;
let omrCorners = []; // [{x,y}, {x,y}, {x,y}, {x,y}] normalized 0..1: TL, TR, BR, BL
let draggingCornerIdx = -1;
let detectedOMRAnswers = {};

function populateScannerStudents() {
  const sel = document.getElementById('scanStudentSelect');
  if (!sel) return;
  const prev = sel.value;
  sel.innerHTML = data.students.map(s => {
    const hasAns = s.answers && Object.keys(s.answers).length > 0;
    return `<option value="${escAttr(s.studentNumber)}">${hasAns ? '✅' : '⏳'} ${esc(s.name)} (${esc(s.studentNumber)})</option>`;
  }).join('') || '<option value="">-- Add or Import Students First --</option>';

  if (data.students.some(s => s.studentNumber === prev)) {
    sel.value = prev;
  } else {
    const firstUnscanned = data.students.find(s => !s.answers || Object.keys(s.answers).length === 0);
    if (firstUnscanned) sel.value = firstUnscanned.studentNumber;
  }
  updateScannerStudentBadge();
}

function updateScannerStudentBadge() {
  const badge = document.getElementById('scannerProgressBadge');
  if (!badge) return;
  const scannedCount = data.students.filter(s => s.answers && Object.keys(s.answers).length > 0).length;
  badge.textContent = `${scannedCount}/${data.students.length} scanned`;
}

async function startBackCamera() {
  if (!enforceActiveLicense('OMR Camera Scanning')) return;
  try {
    if (cameraStream) stopBackCamera();
    const constraints = {
      audio: false,
      video: {
        facingMode: { ideal: 'environment' },
        width: { ideal: 1920 },
        height: { ideal: 1080 }
      }
    };
    cameraStream = await navigator.mediaDevices.getUserMedia(constraints);
    const video = document.getElementById('omrVideo');
    video.srcObject = cameraStream;
    await video.play();

    document.getElementById('cameraPlaceholder').style.display = 'none';
    document.getElementById('cropCanvasWrap').style.display = 'none';
    document.getElementById('cropToolbar').style.display = 'none';
    video.style.display = 'block';
    document.getElementById('cameraGuide').style.display = 'flex';
    document.getElementById('btnCaptureCam').disabled = false;
    document.getElementById('btnStopCam').style.display = 'inline-block';

    // Check if Android device supports flashlight torch
    const track = cameraStream.getVideoTracks()[0];
    const caps = track.getCapabilities ? track.getCapabilities() : {};
    document.getElementById('btnTorch').style.display = caps.torch ? 'inline-block' : 'none';
    toast('Android back camera active');
  } catch (err) {
    console.error(err);
    toast('Camera access unavailable. Use "Native Camera / Photo" button instead.');
  }
}

async function toggleTorch() {
  if (!cameraStream) return;
  const track = cameraStream.getVideoTracks()[0];
  torchOn = !torchOn;
  try {
    await track.applyConstraints({ advanced: [{ torch: torchOn }] });
    document.getElementById('btnTorch').textContent = torchOn ? '🔦 Flashlight ON' : '🔦 Flashlight';
  } catch (e) {
    toast('Flashlight control not supported on this browser');
  }
}

function stopBackCamera() {
  if (cameraStream) {
    cameraStream.getTracks().forEach(t => t.stop());
    cameraStream = null;
  }
  torchOn = false;
  const video = document.getElementById('omrVideo');
  video.style.display = 'none';
  document.getElementById('cameraGuide').style.display = 'none';
  document.getElementById('btnCaptureCam').disabled = true;
  document.getElementById('btnStopCam').style.display = 'none';
  document.getElementById('btnTorch').style.display = 'none';
  if (!omrImageLoaded) {
    document.getElementById('cameraPlaceholder').style.display = 'block';
  }
}

function captureCameraFrame() {
  const video = document.getElementById('omrVideo');
  if (!video.videoWidth) return;
  const off = document.createElement('canvas');
  off.width = video.videoWidth;
  off.height = video.videoHeight;
  off.getContext('2d').drawImage(video, 0, 0, off.width, off.height);

  const img = new Image();
  img.onload = () => {
    stopBackCamera();
    loadImageIntoCropper(img);
  };
  img.src = off.toDataURL('image/jpeg', 0.95);
}

function retakeCamera() {
  omrImageLoaded = false;
  document.getElementById('cropCanvasWrap').style.display = 'none';
  document.getElementById('cropToolbar').style.display = 'none';
  startBackCamera();
}

function handleNativeCameraFile(input) {
  if (!enforceActiveLicense('OMR Photo Scanning')) { input.value = ''; return; }
  const file = input.files && input.files[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = e => {
    const img = new Image();
    img.onload = () => {
      if (cameraStream) stopBackCamera();
      loadImageIntoCropper(img);
    };
    img.src = e.target.result;
  };
  reader.readAsDataURL(file);
  input.value = '';
}

function loadImageIntoCropper(img) {
  omrSourceImg = img;
  omrImageLoaded = true;
  document.getElementById('cameraPlaceholder').style.display = 'none';
  document.getElementById('omrVideo').style.display = 'none';
  document.getElementById('cameraGuide').style.display = 'none';
  document.getElementById('cropCanvasWrap').style.display = 'inline-block';
  document.getElementById('cropToolbar').style.display = 'flex';

  resetCropCorners();
  analyzeOMR();
}

function resetCropCorners() {
  // Default crop inset 8% from edges where anchor markers sit
  omrCorners = [
    { x: 0.08, y: 0.08 }, // Top-Left
    { x: 0.92, y: 0.08 }, // Top-Right
    { x: 0.92, y: 0.92 }, // Bottom-Right
    { x: 0.08, y: 0.92 }  // Bottom-Left
  ];
  drawCropperCanvas();
}

function drawCropperCanvas() {
  if (!omrSourceImg) return;
  const canvas = document.getElementById('omrCropCanvas');
  const maxW = 640;
  const scale = Math.min(1, maxW / omrSourceImg.width);
  canvas.width = Math.round(omrSourceImg.width * scale);
  canvas.height = Math.round(omrSourceImg.height * scale);

  const ctx = canvas.getContext('2d');
  ctx.drawImage(omrSourceImg, 0, 0, canvas.width, canvas.height);

  // Darken area outside quadrilateral
  ctx.save();
  ctx.fillStyle = 'rgba(10, 22, 38, 0.45)';
  ctx.beginPath();
  ctx.rect(0, 0, canvas.width, canvas.height);
  ctx.moveTo(omrCorners[0].x * canvas.width, omrCorners[0].y * canvas.height);
  for (let i = 3; i >= 0; i--) {
    ctx.lineTo(omrCorners[i].x * canvas.width, omrCorners[i].y * canvas.height);
  }
  ctx.closePath();
  ctx.fill('evenodd');
  ctx.restore();

  // Draw quadrilateral border
  ctx.strokeStyle = '#38bdf8';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  omrCorners.forEach((pt, idx) => {
    const px = pt.x * canvas.width, py = pt.y * canvas.height;
    if (idx === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  });
  ctx.closePath();
  ctx.stroke();

  // Draw 4 draggable corner handles
  const labels = ['TL', 'TR', 'BR', 'BL'];
  omrCorners.forEach((pt, idx) => {
    const px = pt.x * canvas.width, py = pt.y * canvas.height;
    ctx.beginPath();
    ctx.arc(px, py, 14, 0, Math.PI * 2);
    ctx.fillStyle = draggingCornerIdx === idx ? '#f59e0b' : '#1759a8';
    ctx.fill();
    ctx.lineWidth = 2.5;
    ctx.strokeStyle = '#ffffff';
    ctx.stroke();

    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 10px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(labels[idx], px, py);
  });
}

// Pointer / Touch events for dragging the 4 crop corners on Android screens
(function bindCropperPointerEvents() {
  const canvas = document.getElementById('omrCropCanvas');
  function getPos(e) {
    const rect = canvas.getBoundingClientRect();
    const clientX = e.touches ? e.touches[0].clientX : e.clientX;
    const clientY = e.touches ? e.touches[0].clientY : e.clientY;
    return {
      x: Math.max(0, Math.min(1, (clientX - rect.left) / rect.width)),
      y: Math.max(0, Math.min(1, (clientY - rect.top) / rect.height))
    };
  }
  function onDown(e) {
    if (!omrImageLoaded) return;
    const pos = getPos(e);
    let bestIdx = -1, bestDist = 0.09;
    omrCorners.forEach((c, idx) => {
      const d = Math.hypot(c.x - pos.x, c.y - pos.y);
      if (d < bestDist) { bestDist = d; bestIdx = idx; }
    });
    if (bestIdx !== -1) {
      draggingCornerIdx = bestIdx;
      e.preventDefault();
      drawCropperCanvas();
    }
  }
  function onMove(e) {
    if (draggingCornerIdx === -1) return;
    e.preventDefault();
    omrCorners[draggingCornerIdx] = getPos(e);
    drawCropperCanvas();
  }
  function onUp() {
    if (draggingCornerIdx !== -1) {
      draggingCornerIdx = -1;
      drawCropperCanvas();
      analyzeOMR();
    }
  }
  canvas.addEventListener('mousedown', onDown);
  window.addEventListener('mousemove', onMove);
  window.addEventListener('mouseup', onUp);
  canvas.addEventListener('touchstart', onDown, { passive: false });
  window.addEventListener('touchmove', onMove, { passive: false });
  window.addEventListener('touchend', onUp);
})();

// Homography (Projective Perspective Transform) Solver
function computeHomography(srcPts, dstPts) {
  // Solves 8x8 linear system for projective transform from dst -> src
  const A = [];
  const B = [];
  for (let i = 0; i < 4; i++) {
    const x = dstPts[i].x, y = dstPts[i].y;
    const u = srcPts[i].x, v = srcPts[i].y;
    A.push([x, y, 1, 0, 0, 0, -u * x, -u * y]);
    B.push(u);
    A.push([0, 0, 0, x, y, 1, -v * x, -v * y]);
    B.push(v);
  }
  // Gaussian elimination
  const n = 8;
  for (let i = 0; i < n; i++) {
    let maxRow = i;
    for (let k = i + 1; k < n; k++) {
      if (Math.abs(A[k][i]) > Math.abs(A[maxRow][i])) maxRow = k;
    }
    [A[i], A[maxRow]] = [A[maxRow], A[i]];
    [B[i], B[maxRow]] = [B[maxRow], B[i]];
    for (let k = i + 1; k < n; k++) {
      const c = A[k][i] / (A[i][i] || 1e-9);
      for (let j = i; j < n; j++) A[k][j] -= c * A[i][j];
      B[k] -= c * B[i];
    }
  }
  const h = new Array(8);
  for (let i = n - 1; i >= 0; i--) {
    let sum = B[i];
    for (let j = i + 1; j < n; j++) sum -= A[i][j] * h[j];
    h[i] = sum / (A[i][i] || 1e-9);
  }
  return [...h, 1];
}

function analyzeOMR() {
  if (!omrSourceImg) return;
  const totalItems = data.key.length;
  const cols = Number(document.getElementById('omrColumns').value) || 2;
  const sensitivity = Number(document.getElementById('omrSensitivity').value) || 68;
  const rowsPerCol = Math.ceil(totalItems / cols);

  // Draw source image onto full-resolution offscreen canvas to sample pixels
  const srcCanvas = document.createElement('canvas');
  srcCanvas.width = omrSourceImg.width;
  srcCanvas.height = omrSourceImg.height;
  const srcCtx = srcCanvas.getContext('2d');
  srcCtx.drawImage(omrSourceImg, 0, 0);
  const srcData = srcCtx.getImageData(0, 0, srcCanvas.width, srcCanvas.height).data;

  // Destination warped canvas dimensions
  const dstW = cols * 260;
  const dstH = Math.max(240, rowsPerCol * 28 + 36);
  const warpedCanvas = document.getElementById('omrWarpedCanvas');
  warpedCanvas.width = dstW;
  warpedCanvas.height = dstH;
  const wCtx = warpedCanvas.getContext('2d');
  const dstImgData = wCtx.createImageData(dstW, dstH);

  const srcPts = omrCorners.map(c => ({ x: c.x * srcCanvas.width, y: c.y * srcCanvas.height }));
  const dstPts = [
    { x: 0, y: 0 },
    { x: dstW, y: 0 },
    { x: dstW, y: dstH },
    { x: 0, y: dstH }
  ];
  const H = computeHomography(srcPts, dstPts);

  // Grayscale array for fast bubble darkness analysis
  const gray = new Float32Array(dstW * dstH);
  for (let y = 0; y < dstH; y++) {
    for (let x = 0; x < dstW; x++) {
      const denom = H[6] * x + H[7] * y + 1;
      const sx = Math.round((H[0] * x + H[1] * y + H[2]) / denom);
      const sy = Math.round((H[3] * x + H[4] * y + H[5]) / denom);
      const dIdx = (y * dstW + x) * 4;
      if (sx >= 0 && sx < srcCanvas.width && sy >= 0 && sy < srcCanvas.height) {
        const sIdx = (sy * srcCanvas.width + sx) * 4;
        const r = srcData[sIdx], g = srcData[sIdx + 1], b = srcData[sIdx + 2];
        dstImgData.data[dIdx] = r;
        dstImgData.data[dIdx + 1] = g;
        dstImgData.data[dIdx + 2] = b;
        dstImgData.data[dIdx + 3] = 255;
        gray[y * dstW + x] = 0.299 * r + 0.587 * g + 0.114 * b;
      } else {
        dstImgData.data[dIdx + 3] = 255;
        gray[y * dstW + x] = 255;
      }
    }
  }
  wCtx.putImageData(dstImgData, 0, 0);

  // Measure bubble fill darkness across grid (A, B, C, D)
  const choices = ['A', 'B', 'C', 'D'];
  const colWidth = dstW / cols;
  const topMargin = 22;
  const rowHeight = (dstH - topMargin - 12) / rowsPerCol;
  const bubbleRadius = Math.max(5, Math.min(9, rowHeight * 0.32));

  detectedOMRAnswers = {};
  const rawReadings = [];

  for (let qIdx = 0; qIdx < totalItems; qIdx++) {
    const colIdx = Math.floor(qIdx / rowsPerCol);
    const rowIdx = qIdx % rowsPerCol;
    const cy = topMargin + (rowIdx + 0.5) * rowHeight;
    const colStartX = colIdx * colWidth;

    const scoresABCD = choices.map((opt, optIdx) => {
      // A, B, C, D sit at 34%, 51%, 68%, 85% across each column width
      const cx = colStartX + colWidth * (0.34 + optIdx * 0.17);
      let sumDarkness = 0, count = 0;
      const rSq = bubbleRadius * bubbleRadius;
      for (let dy = -Math.ceil(bubbleRadius); dy <= Math.ceil(bubbleRadius); dy++) {
        for (let dx = -Math.ceil(bubbleRadius); dx <= Math.ceil(bubbleRadius); dx++) {
          if (dx * dx + dy * dy <= rSq) {
            const px = Math.round(cx + dx), py = Math.round(cy + dy);
            if (px >= 0 && px < dstW && py >= 0 && py < dstH) {
              // Invert brightness: 255 = pure black, 0 = pure white
              sumDarkness += (255 - gray[py * dstW + px]);
              count++;
            }
          }
        }
      }
      return { opt, cx, cy, darkness: count ? sumDarkness / count : 0 };
    });

    rawReadings.push({ q: qIdx + 1, scoresABCD });
  }

  // Adaptive thresholding relative to sheet lighting
  const allDark = rawReadings.flatMap(r => r.scoresABCD.map(s => s.darkness)).sort((a, b) => a - b);
  const paperWhite = allDark[Math.floor(allDark.length * 0.25)] || 40;
  const darkInk = allDark[Math.floor(allDark.length * 0.92)] || 180;
  const cutoff = paperWhite + (darkInk - paperWhite) * ((100 - sensitivity) / 100 + 0.18);

  rawReadings.forEach(item => {
    const sorted = item.scoresABCD.slice().sort((a, b) => b.darkness - a.darkness);
    const darkest = sorted[0];
    const second = sorted[1];

    let chosen = '';
    if (darkest.darkness > cutoff && (darkest.darkness - second.darkness) > 10) {
      chosen = darkest.opt;
    }
    detectedOMRAnswers['Q' + item.q] = chosen;

    // Draw visual verification rings on warped preview
    item.scoresABCD.forEach(b => {
      const isSelected = b.opt === chosen;
      wCtx.beginPath();
      wCtx.arc(b.cx, b.cy, bubbleRadius + 1.5, 0, Math.PI * 2);
      wCtx.lineWidth = isSelected ? 2.4 : 1;
      wCtx.strokeStyle = isSelected ? '#16a34a' : 'rgba(37, 99, 235, 0.45)';
      wCtx.stroke();
    });
  });

  renderDetectedBubblesUI();
  document.getElementById('btnSaveOMR').disabled = false;
}

function renderDetectedBubblesUI() {
  const container = document.getElementById('omrDetectedList');
  let correct = 0;
  container.innerHTML = data.key.map(k => {
    const qKey = 'Q' + k.q;
    const val = detectedOMRAnswers[qKey] || '';
    const isCorrect = val && val === normalizeAnswer(k.answer);
    if (isCorrect) correct++;
    const statusClass = !val ? 'blank' : (isCorrect ? 'correct' : 'wrong');
    return `
      <div class="bubble-item-card ${statusClass}">
        <div>
          <b>Q${k.q}</b> <span class="small muted">(Key: ${esc(k.answer)})</span>
        </div>
        <select onchange="overrideOMRAnswer('${qKey}', this.value)">
          <option value="" ${val === '' ? 'selected' : ''}>—</option>
          <option value="A" ${val === 'A' ? 'selected' : ''}>A</option>
          <option value="B" ${val === 'B' ? 'selected' : ''}>B</option>
          <option value="C" ${val === 'C' ? 'selected' : ''}>C</option>
          <option value="D" ${val === 'D' ? 'selected' : ''}>D</option>
        </select>
      </div>
    `;
  }).join('');

  const pct = data.key.length ? (correct / data.key.length * 100).toFixed(1) : '0.0';
  document.getElementById('omrLiveScore').textContent = `${correct}/${data.key.length} (${pct}%)`;
}

function overrideOMRAnswer(qKey, newVal) {
  detectedOMRAnswers[qKey] = newVal;
  renderDetectedBubblesUI();
}

function saveScannedAnswers() {
  const sel = document.getElementById('scanStudentSelect');
  const sn = sel.value;
  if (!sn) {
    toast('Please select a student first');
    return;
  }
  const student = data.students.find(s => s.studentNumber === sn);
  if (!student) return;

  student.answers = { ...detectedOMRAnswers };
  const res = scoreStudent(student);
  refreshAll();
  toast(`Saved ${student.name}: ${res.correct}/${res.total} (${res.pct.toFixed(1)}%)`);

  if (document.getElementById('autoAdvanceStudent').checked) {
    const idx = data.students.findIndex(s => s.studentNumber === sn);
    if (idx >= 0 && idx + 1 < data.students.length) {
      sel.value = data.students[idx + 1].studentNumber;
      updateScannerStudentBadge();
    }
  }
}

// Generate a synthetic filled OMR sheet so teachers can immediately test the scanner
function loadDemoOMRImage() {
  const cols = Number(document.getElementById('omrColumns').value) || 2;
  const totalItems = data.key.length;
  const rowsPerCol = Math.ceil(totalItems / cols);
  const w = cols * 300 + 80;
  const h = Math.max(320, rowsPerCol * 32 + 90);

  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d');

  // Off-white paper background
  ctx.fillStyle = '#f8fafc';
  ctx.fillRect(0, 0, w, h);

  // 4 Black Corner Anchor Squares
  const pad = 26, sq = 22;
  ctx.fillStyle = '#0f172a';
  ctx.fillRect(pad, pad, sq, sq);
  ctx.fillRect(w - pad - sq, pad, sq, sq);
  ctx.fillRect(w - pad - sq, h - pad - sq, sq, sq);
  ctx.fillRect(pad, h - pad - sq, sq, sq);

  // Outer alignment border connecting anchor centers
  const bx = pad + sq / 2, by = pad + sq / 2, bw = w - 2 * bx, bh = h - 2 * by;
  ctx.strokeStyle = '#94a3b8';
  ctx.lineWidth = 1.5;
  ctx.strokeRect(bx, by, bw, bh);

  const choices = ['A', 'B', 'C', 'D'];
  const colW = bw / cols;
  const topM = 22;
  const rowH = (bh - topM - 12) / rowsPerCol;

  ctx.font = 'bold 12px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  for (let i = 0; i < totalItems; i++) {
    const colIdx = Math.floor(i / rowsPerCol);
    const rowIdx = i % rowsPerCol;
    const cy = by + topM + (rowIdx + 0.5) * rowH;
    const colStart = bx + colIdx * colW;

    ctx.fillStyle = '#1e293b';
    ctx.fillText(`${i + 1}.`, colStart + colW * 0.14, cy);

    // Simulate mostly right answers with a few misses
    const simAns = (i % 5 === 0) ? ['B', 'C', 'D', 'A'][i % 4] : data.key[i].answer;

    choices.forEach((opt, optIdx) => {
      const cx = colStart + colW * (0.34 + optIdx * 0.17);
      ctx.beginPath();
      ctx.arc(cx, cy, 8.5, 0, Math.PI * 2);
      if (opt === simAns) {
        ctx.fillStyle = '#111827';
        ctx.fill();
      } else {
        ctx.strokeStyle = '#475569';
        ctx.lineWidth = 1.4;
        ctx.stroke();
        ctx.fillStyle = '#64748b';
        ctx.font = '9px sans-serif';
        ctx.fillText(opt, cx, cy);
        ctx.font = 'bold 12px sans-serif';
      }
    });
  }

  const img = new Image();
  img.onload = () => {
    if (cameraStream) stopBackCamera();
    loadImageIntoCropper(img);
    // Align corners straight onto anchor centers for demo
    omrCorners = [
      { x: bx / w, y: by / h },
      { x: (bx + bw) / w, y: by / h },
      { x: (bx + bw) / w, y: (by + bh) / h },
      { x: bx / w, y: (by + bh) / h }
    ];
    drawCropperCanvas();
    analyzeOMR();
    toast('Loaded sample shaded answer sheet');
  };
  img.src = c.toDataURL('image/png');
}

/* =========================================================================
   ENHANCED PRINTING ENGINE (BLANK OMR SHEETS, STUDENT SHEETS & FULL REPORTS)
   ========================================================================= */
function openPrintableWindow(title, bodyInnerHTML, controlsHTML = '') {
  const win = window.open('', '_blank');
  if (!win) {
    toast('Pop-up blocked. Please allow pop-ups in your browser to print.');
    return null;
  }
  win.document.write(`
    <!DOCTYPE html>
    <html>
    <head>
      <meta charset="UTF-8">
      <title>${esc(title)}</title>
      <style>${getPrintableOMRDocumentStyles()}</style>
    </head>
    <body>
      <div class="print-controls">
        ${controlsHTML || `<button onclick="window.print()">🖨 Print Document</button><button class="sec" onclick="window.close()">Close</button>`}
      </div>
      ${bodyInnerHTML}
    </body>
    </html>
  `);
  win.document.close();
  return win;
}

// Builds HTML for a single printable OMR Bubble Sheet with empty A, B, C, D headers and completely empty circles below (no student answers shaded)
function buildSingleOMRSheetHTML(student = null, isBatch = false, options = {}) {
  const forceBlank = Boolean(options.forceBlank);
  const hideStudentInfo = Boolean(options.hideStudentInfo);
  const includeAnswerKeyBoxes = Boolean(options.includeAnswerKeyBoxes);
  const totalItems = data.key.length;
  const cols = Number(options.columns || document.getElementById('omrColumns')?.value) || 2;
  const rowsPerCol = Math.ceil(totalItems / cols);

  const activeStudent = hideStudentInfo ? null : student;
  const studentName = activeStudent ? esc(activeStudent.name) : '';
  const studentNumber = activeStudent ? esc(activeStudent.studentNumber) : '';
  const gradeLevel = activeStudent ? esc(activeStudent.grade || data.exam.grade || '') : esc(data.exam.grade || '');
  const section = activeStudent ? esc(activeStudent.section || data.exam.section || '') : esc(data.exam.section || '');
  const examDate = activeStudent ? esc(activeStudent.examDate || data.exam.date || '') : esc(data.exam.date || '');
  const subjectName = activeStudent ? esc(activeStudent.subject || data.exam.subject || '') : esc(data.exam.subject || '');

  // Always keep Score line blank when printing blank answer sheets (no answers from students yet)
  const scoreDisplay = '';

  let gridHtml = '';
  for (let c = 0; c < cols; c++) {
    let rowsHtml = `
      <div class="omr-col-header">
        <span class="qnum-head">#</span>
        <span class="opt-label">A</span>
        <span class="opt-label">B</span>
        <span class="opt-label">C</span>
        <span class="opt-label">D</span>
      </div>`;

    for (let r = 0; r < rowsPerCol; r++) {
      const qNum = c * rowsPerCol + r + 1;
      if (qNum > totalItems) {
        rowsHtml += `
          <div class="omr-row" style="visibility:hidden">
            <span class="qnum">00.</span>
            <span class="bubble"></span>
            <span class="bubble"></span>
            <span class="bubble"></span>
            <span class="bubble"></span>
          </div>`;
      } else {
        rowsHtml += `
          <div class="omr-row">
            <span class="qnum">${qNum}.</span>
            <span class="bubble" aria-label="Option A"></span>
            <span class="bubble" aria-label="Option B"></span>
            <span class="bubble" aria-label="Option C"></span>
            <span class="bubble" aria-label="Option D"></span>
          </div>`;
      }
    }
    gridHtml += `<div class="omr-col">${rowsHtml}</div>`;
  }

  return `
    <div class="sheet-page ${isBatch ? 'page-break' : ''}">
      ${buildPrintableLetterheadHTML('EXAMINATION ANSWER SHEET')}
      <div class="header">
        <div class="header-top">
          <h2>${esc(data.exam.title || 'EXAMINATION ANSWER SHEET')}</h2>
          <div class="subject-tag">${subjectName ? 'Subject: ' + subjectName : 'Subject: ____________________'}</div>
        </div>
        <div class="meta-grid">
          <div class="meta-item wide-name">
            <b>Student Name:</b>
            <span class="line">${studentName}</span>
          </div>
          <div class="meta-item">
            <b>Student / ID No.:</b>
            <span class="line">${studentNumber}</span>
          </div>
          <div class="meta-item">
            <b>Grade Level:</b>
            <span class="line">${gradeLevel}</span>
          </div>
          <div class="meta-item">
            <b>Section:</b>
            <span class="line">${section}</span>
          </div>
          <div class="meta-item">
            <b>Date:</b>
            <span class="line">${examDate}</span>
          </div>
          <div class="meta-item">
            <b>Score / Total:</b>
            <span class="line">${scoreDisplay ? scoreDisplay : `&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp; / ${totalItems}`}</span>
          </div>
        </div>
        ${includeAnswerKeyBoxes ? `
        <div class="id-bubble-strip">
          <span><b>Student Signature:</b> _______________________________</span>
          <span><b>Proctor / Examiner Initials:</b> _______________</span>
        </div>` : ''}
      </div>
      <div class="instr">
        <b>SHADING INSTRUCTIONS:</b> Use a No. 2 pencil or dark black/blue ballpoint pen. Shade the circle completely inside the border beneath your chosen letter (<b>A</b>, <b>B</b>, <b>C</b>, or <b>D</b>). Erase cleanly if changing an answer. Do <b>NOT</b> fold, staple, or mark over the 4 black corner alignment squares.
      </div>
      <div class="scan-box">
        <div class="anchor tl"></div><div class="anchor tr"></div>
        <div class="anchor bl"></div><div class="anchor br"></div>
        <div class="cols" style="grid-template-columns: repeat(${cols}, 1fr);">${gridHtml}</div>
      </div>
      <div class="sheet-footer">
        <span>Items: <b>1–${totalItems}</b> (${cols}-Column OMR Layout)</span>
        <span>${forceBlank || !activeStudent ? 'BLANK ANSWER SHEET — NO STUDENT ANSWERS RECORDED' : 'PRE-LABELED STUDENT OMR SHEET'}</span>
      </div>
    </div>
  `;
}

function getPrintableOMRDocumentStyles() {
  return `
    * { box-sizing: border-box; }
    body { font-family: Arial, sans-serif; margin: 18px; color: #000; background: #fff; }
    .print-controls { display: flex; gap: 10px; align-items: center; margin-bottom: 16px; padding: 10px 14px; background: #f1f5f9; border: 1px solid #cbd5e1; border-radius: 8px; flex-wrap: wrap; }
    .print-controls button { padding: 9px 15px; font-weight: bold; border: 0; border-radius: 6px; background: #1759a8; color: #fff; cursor: pointer; }
    .print-controls button.sec { background: #e2e8f0; color: #1e293b; }
    .sheet-page { max-width: 820px; margin: 0 auto 24px; }
    .report-page { max-width: 960px; margin: 0 auto 24px; }
    .page-break { page-break-after: always; break-after: page; }
    .page-break:last-child { page-break-after: auto; break-after: auto; }
    .school-letterhead { display: flex; align-items: center; justify-content: space-between; gap: 14px; border-bottom: 2.5px solid #000; padding-bottom: 10px; margin-bottom: 10px; }
    .lh-logo { flex-shrink: 0; display: flex; align-items: center; justify-content: center; }
    .lh-text { flex: 1; text-align: center; line-height: 1.3; }
    .lh-line1 { font-size: 11.5px; }
    .lh-school { font-size: 17px; font-weight: 800; letter-spacing: 0.4px; margin: 2px 0; text-transform: uppercase; }
    .lh-address { font-size: 11.5px; }
    .lh-subtext { font-size: 11px; font-weight: 600; margin-top: 2px; }
    .lh-doc-title { display: inline-block; margin-top: 6px; padding: 3px 14px; border: 1.5px solid #000; font-size: 12.5px; font-weight: 800; letter-spacing: 0.5px; text-transform: uppercase; }
    .header { border: 2px solid #000; padding: 11px 15px; margin-bottom: 10px; }
    .header-top { display: flex; justify-content: space-between; align-items: baseline; border-bottom: 1.5px solid #000; padding-bottom: 6px; margin-bottom: 9px; gap: 12px; flex-wrap: wrap; }
    .header h2 { margin: 0; font-size: 16.5px; text-transform: uppercase; letter-spacing: 0.3px; }
    .subject-tag { font-size: 13px; font-weight: bold; }
    .meta-grid { display: grid; grid-template-columns: 2fr 1.25fr; gap: 8px 16px; font-size: 12.5px; }
    .meta-item { display: flex; align-items: flex-end; gap: 6px; }
    .meta-item b { white-space: nowrap; }
    .line { border-bottom: 1.2px solid #000; flex: 1; min-height: 17px; padding: 0 4px 1px; font-weight: 600; }
    .id-bubble-strip { display: flex; justify-content: space-between; gap: 12px; flex-wrap: wrap; margin-top: 10px; padding-top: 8px; border-top: 1px dashed #64748b; font-size: 11.5px; }
    .instr { font-size: 11.5px; margin-bottom: 12px; line-height: 1.4; background: #f8fafc; border: 1px solid #cbd5e1; padding: 7px 10px; border-radius: 4px; }
    .scan-box { position: relative; border: 2px solid #000; padding: 20px 16px 16px; }
    .anchor { position: absolute; width: 18px; height: 18px; background: #000; }
    .tl { top: -9px; left: -9px; } .tr { top: -9px; right: -9px; }
    .bl { bottom: -9px; left: -9px; } .br { bottom: -9px; right: -9px; }
    .cols { display: grid; gap: 16px; }
    .omr-col { border: 1px solid #cbd5e1; padding: 4px 6px; }
    .omr-col-header { display: flex; align-items: center; justify-content: space-between; padding: 4px 6px 6px; border-bottom: 1.5px solid #000; margin-bottom: 4px; font-weight: bold; font-size: 12px; background: #f8fafc; }
    .qnum-head { width: 28px; text-align: left; }
    .opt-label { width: 22px; text-align: center; display: inline-block; }
    .omr-row { display: flex; align-items: center; justify-content: space-between; padding: 3.5px 6px; border-bottom: 1px dotted #ccc; }
    .omr-row:last-child { border-bottom: 0; }
    .qnum { font-weight: bold; width: 28px; font-size: 12.5px; }
    .bubble { width: 20px; height: 20px; border: 1.8px solid #000; border-radius: 50%; display: inline-block; background: #fff; }
    .sheet-footer { display: flex; justify-content: space-between; font-size: 10.5px; color: #334155; margin-top: 8px; }
    .doc-table { width: 100%; border-collapse: collapse; font-size: 12px; margin-top: 10px; }
    .doc-table th, .doc-table td { border: 1px solid #000; padding: 6px 8px; text-align: left; vertical-align: middle; }
    .doc-table th { background: #f1f5f9; font-weight: bold; }
    .kpi-strip { display: grid; grid-template-columns: repeat(4, 1fr); gap: 8px; margin: 12px 0; }
    .kpi-box { border: 1.5px solid #0f172a; padding: 8px 10px; border-radius: 4px; }
    .kpi-box .lbl { font-size: 10.5px; text-transform: uppercase; color: #475569; font-weight: bold; }
    .kpi-box .val { font-size: 18px; font-weight: 800; margin-top: 2px; }
    .report-narrative { font-size: 12.5px; line-height: 1.55; border: 1px solid #cbd5e1; padding: 12px 14px; border-radius: 6px; margin-top: 10px; }
    .report-narrative h4 { margin: 10px 0 4px; font-size: 13.5px; border-bottom: 1px solid #e2e8f0; padding-bottom: 2px; }
    .report-narrative h4:first-child { margin-top: 0; }
    .sig-row { display: flex; justify-content: space-between; margin-top: 34px; gap: 24px; font-size: 12px; }
    .sig-box { flex: 1; text-align: center; }
    .sig-line { border-top: 1.5px solid #000; margin-top: 32px; padding-top: 4px; font-weight: bold; }
    @media print {
      body { margin: 8mm; }
      .print-controls { display: none !important; }
      .sheet-page, .report-page { margin: 0 auto; }
    }
  `;
}

// Prints a completely blank OMR Bubble Sheet (no student name, no student ID, and zero shaded answers)
function printBlankOMRSheet(copies = 1, customCols = null) {
  const count = Math.max(1, Math.min(100, parseInt(copies, 10) || 1));
  const cols = customCols || Number(document.getElementById('omrColumns')?.value) || 2;
  const pages = Array.from({ length: count }, (_, idx) =>
    buildSingleOMRSheetHTML(null, idx < count - 1, {
      forceBlank: true,
      hideStudentInfo: true,
      includeAnswerKeyBoxes: true,
      columns: cols
    })
  ).join('');

  openPrintableWindow(
    `Blank OMR Answer Sheet (${data.key.length} Items) — ${esc(data.exam.title || 'Examination')}`,
    pages,
    `
      <button onclick="window.print()">🖨 Print Blank Answer Sheet${count > 1 ? ` (${count} Copies)` : ''}</button>
      <button class="sec" onclick="window.close()">Close</button>
      <span style="font-size:12px;color:#475569">
        <b>Blank Template (No Student Answers)</b> · ${data.key.length} Items · ${cols} Column(s) · ${count} Copy/Copies
      </span>
    `
  );
}

// Opens a clean, printable OMR Bubble Sheet with empty circles (no student answers shaded) for a selected/specific student or blank template
function printOMRSheet(studentNumber = '') {
  const targetId = studentNumber || document.getElementById('scanStudentSelect')?.value || '';
  const student = data.students.find(s => s.studentNumber === targetId) || null;
  const sheetHtml = buildSingleOMRSheetHTML(student, false, {
    forceBlank: true,
    hideStudentInfo: !student,
    includeAnswerKeyBoxes: true
  });

  openPrintableWindow(
    `OMR Answer Sheet — ${student ? esc(student.name) : 'Blank Template'}`,
    sheetHtml,
    `
      <button onclick="window.print()">🖨 Print Answer Sheet</button>
      <button class="sec" onclick="printBlankOMRSheet(1)">📄 Switch to Unassigned Blank Sheet</button>
      <button class="sec" onclick="window.close()">Close</button>
      <span style="font-size:12px;color:#475569">
        ${student ? `Pre-labeled Student: <b>${esc(student.name)}</b> (${esc(student.studentNumber)}) — Bubbles Blank` : 'Blank Student Template'} · ${data.key.length} Items
      </span>
    `
  );
}

// Prints individualized OMR answer sheets (all bubbles empty/blank) for every registered student in the HTML system
function printAllOMRSheets() {
  if (!data.students.length) {
    printBlankOMRSheet(1);
    return;
  }
  const allSheetsHtml = data.students.map((s, idx) =>
    buildSingleOMRSheetHTML(s, idx < data.students.length - 1, {
      forceBlank: true,
      hideStudentInfo: false,
      includeAnswerKeyBoxes: true
    })
  ).join('');

  openPrintableWindow(
    `Class OMR Answer Sheets (${data.students.length} Students) — ${esc(data.exam.title || 'Examination')}`,
    allSheetsHtml,
    `
      <button onclick="window.print()">🖨 Print All ${data.students.length} Student Answer Sheets</button>
      <button class="sec" onclick="window.close()">Close</button>
      <span style="font-size:12px;color:#475569">1 blank-bubble page per registered student · ${data.key.length} Items</span>
    `
  );
}

// Prints the complete Class Results Roster & Scores Table with School Letterhead
function printClassResultsReport() {
  const st = classStats();
  const rowsHtml = st.ss.map((r, idx) => `
    <tr>
      <td style="text-align:center">${idx + 1}</td>
      <td>${esc(r.student.studentNumber)}</td>
      <td><b>${esc(r.student.name)}</b></td>
      <td>${esc(r.student.grade)}</td>
      <td>${esc(r.student.section)}</td>
      <td style="text-align:center">${r.correct} / ${r.total}</td>
      <td style="text-align:center">${r.incorrect}</td>
      <td style="text-align:center"><b>${r.pct.toFixed(1)}%</b></td>
      <td>${esc(r.level)}</td>
      <td style="text-align:center"><b>${r.passed ? 'PASSED' : 'FAILED'}</b></td>
    </tr>
  `).join('');

  const body = `
    <div class="report-page">
      ${buildPrintableLetterheadHTML('OFFICIAL CLASS EXAMINATION RESULTS')}
      <div style="display:flex;justify-content:space-between;flex-wrap:wrap;gap:10px;font-size:12.5px;margin:8px 0">
        <span><b>Examination:</b> ${esc(data.exam.title || 'Examination')}</span>
        <span><b>Subject:</b> ${esc(data.exam.subject || 'N/A')}</span>
        <span><b>Grade/Section:</b> ${esc(data.exam.grade || 'All')} - ${esc(data.exam.section || 'All')}</span>
        <span><b>Date:</b> ${esc(data.exam.date || 'N/A')}</span>
      </div>
      <div class="kpi-strip">
        <div class="kpi-box"><div class="lbl">Total Students</div><div class="val">${st.n}</div></div>
        <div class="kpi-box"><div class="lbl">Class Mean / Median</div><div class="val">${st.avg.toFixed(1)}% / ${st.median.toFixed(1)}%</div></div>
        <div class="kpi-box"><div class="lbl">Passed (${data.exam.passing}%+)</div><div class="val">${st.passed} (${st.passPct.toFixed(1)}%)</div></div>
        <div class="kpi-box"><div class="lbl">Failed</div><div class="val">${st.failed}</div></div>
      </div>
      <table class="doc-table">
        <thead>
          <tr>
            <th style="width:40px;text-align:center">#</th>
            <th style="width:110px">Student No.</th>
            <th>Full Name</th>
            <th style="width:65px">Grade</th>
            <th style="width:95px">Section</th>
            <th style="width:80px;text-align:center">Score</th>
            <th style="width:75px;text-align:center">Missed</th>
            <th style="width:75px;text-align:center">Rating</th>
            <th style="width:135px">Descriptor</th>
            <th style="width:80px;text-align:center">Remarks</th>
          </tr>
        </thead>
        <tbody>${rowsHtml || '<tr><td colspan="10" style="text-align:center">No student records available.</td></tr>'}</tbody>
      </table>
      <div class="sig-row">
        <div class="sig-box"><div class="sig-line">Prepared &amp; Checked By (Teacher)</div></div>
        <div class="sig-box"><div class="sig-line">Verified By (Department Head / Principal)</div></div>
      </div>
    </div>
  `;
  openPrintableWindow(`Class Examination Results — ${esc(data.exam.title || 'Report')}`, body);
}

// Prints Automatic Class Performance Interpretation + Student Ranking Table
function printClassAnalysisReport() {
  const st = classStats();
  const narrativeHtml = document.getElementById('classAnalysis')?.innerHTML || '';
  const rankRows = st.sorted.map((s, i) => `
    <tr>
      <td style="text-align:center"><b>${i + 1}</b></td>
      <td>${esc(s.student.studentNumber)}</td>
      <td>${esc(s.student.name)}</td>
      <td>${esc(s.student.section)}</td>
      <td style="text-align:center">${s.correct} / ${s.total}</td>
      <td style="text-align:center"><b>${s.pct.toFixed(1)}%</b></td>
      <td>${esc(s.level)}</td>
      <td style="text-align:center"><b>${s.passed ? 'PASS' : 'FAIL'}</b></td>
    </tr>
  `).join('');

  const body = `
    <div class="report-page">
      ${buildPrintableLetterheadHTML('CLASS PERFORMANCE ANALYSIS & STUDENT RANKING')}
      <div style="display:flex;justify-content:space-between;flex-wrap:wrap;gap:10px;font-size:12.5px;margin:8px 0">
        <span><b>Examination:</b> ${esc(data.exam.title || 'Examination')}</span>
        <span><b>Subject:</b> ${esc(data.exam.subject || 'N/A')}</span>
        <span><b>Date:</b> ${esc(data.exam.date || 'N/A')}</span>
        <span><b>Passing Threshold:</b> ${data.exam.passing}%</span>
      </div>
      <div class="report-narrative">${narrativeHtml}</div>
      <h3 style="margin:16px 0 6px;font-size:14.5px">Student Merit Ranking</h3>
      <table class="doc-table">
        <thead>
          <tr>
            <th style="width:50px;text-align:center">Rank</th>
            <th style="width:115px">Student No.</th>
            <th>Student Name</th>
            <th style="width:100px">Section</th>
            <th style="width:80px;text-align:center">Score</th>
            <th style="width:80px;text-align:center">%</th>
            <th style="width:135px">Level</th>
            <th style="width:75px;text-align:center">Status</th>
          </tr>
        </thead>
        <tbody>${rankRows || '<tr><td colspan="8" style="text-align:center">No records available.</td></tr>'}</tbody>
      </table>
      <div class="sig-row">
        <div class="sig-box"><div class="sig-line">Subject Teacher / Analyst</div></div>
        <div class="sig-box"><div class="sig-line">School Principal / Academic Coordinator</div></div>
      </div>
    </div>
  `;
  openPrintableWindow(`Class Analysis & Ranking — ${esc(data.exam.title || 'Report')}`, body);
}

// Prints Competency Mastery Summary (Most Learned, Least Learned, and All Competencies Table)
function printCompetencyReport() {
  const cs = competencyStats();
  const sorted = cs.slice().sort((a, b) => b.pct - a.pct);
  const rowsHtml = sorted.map((c, idx) => `
    <tr>
      <td style="text-align:center">${idx + 1}</td>
      <td><b>${esc(c.name)}</b></td>
      <td style="text-align:center">${c.items}</td>
      <td style="text-align:center">${c.correct}</td>
      <td style="text-align:center">${c.incorrect}</td>
      <td style="text-align:center">${c.responses}</td>
      <td style="text-align:center"><b>${c.pct.toFixed(1)}%</b></td>
      <td>${esc(c.classification)}</td>
    </tr>
  `).join('');

  const body = `
    <div class="report-page">
      ${buildPrintableLetterheadHTML('COMPETENCY MASTERY & REMEDIATION REPORT')}
      <div style="display:flex;justify-content:space-between;flex-wrap:wrap;gap:10px;font-size:12.5px;margin:8px 0">
        <span><b>Examination:</b> ${esc(data.exam.title || 'Examination')}</span>
        <span><b>Subject:</b> ${esc(data.exam.subject || 'N/A')}</span>
        <span><b>Date:</b> ${esc(data.exam.date || 'N/A')}</span>
        <span><b>Total Items:</b> ${data.key.length}</span>
      </div>
      <table class="doc-table">
        <thead>
          <tr>
            <th style="width:45px;text-align:center">Rank</th>
            <th>Learning Competency</th>
            <th style="width:65px;text-align:center">Items</th>
            <th style="width:85px;text-align:center">Correct</th>
            <th style="width:85px;text-align:center">Incorrect</th>
            <th style="width:90px;text-align:center">Responses</th>
            <th style="width:85px;text-align:center">Mastery %</th>
            <th style="width:140px">Classification</th>
          </tr>
        </thead>
        <tbody>${rowsHtml || '<tr><td colspan="8" style="text-align:center">No competencies configured.</td></tr>'}</tbody>
      </table>
      <div class="sig-row">
        <div class="sig-box"><div class="sig-line">Prepared By (Teacher)</div></div>
        <div class="sig-box"><div class="sig-line">Noted By (Curriculum / Department Head)</div></div>
      </div>
    </div>
  `;
  openPrintableWindow(`Competency Mastery Report — ${esc(data.exam.title || 'Report')}`, body);
}

// Prints Question-Level Item Analysis (Facility & Discrimination Index)
function printItemAnalysisReport() {
  const rows = getItemAnalysis();
  const rowsHtml = rows.map(r => `
    <tr>
      <td style="text-align:center"><b>Q${r.question}</b></td>
      <td>${esc(r.competency)}</td>
      <td style="text-align:center"><b>${esc(r.answer)}</b></td>
      <td style="text-align:center">${r.answered}</td>
      <td style="text-align:center">${r.correct}</td>
      <td style="text-align:center">${r.incorrect}</td>
      <td style="text-align:center"><b>${r.facility.toFixed(1)}%</b></td>
      <td style="text-align:center">${r.discrimination === null ? 'N/A' : r.discrimination.toFixed(2)}</td>
      <td>${esc(r.interpretation)}</td>
    </tr>
  `).join('');

  const body = `
    <div class="report-page">
      ${buildPrintableLetterheadHTML('ITEM ANALYSIS — DIFFICULTY & DISCRIMINATION REPORT')}
      <div style="display:flex;justify-content:space-between;flex-wrap:wrap;gap:10px;font-size:12.5px;margin:8px 0">
        <span><b>Examination:</b> ${esc(data.exam.title || 'Examination')}</span>
        <span><b>Subject:</b> ${esc(data.exam.subject || 'N/A')}</span>
        <span><b>Students Processed:</b> ${data.students.length}</span>
        <span><b>Total Items:</b> ${data.key.length}</span>
      </div>
      <table class="doc-table">
        <thead>
          <tr>
            <th style="width:55px;text-align:center">Item</th>
            <th>Competency</th>
            <th style="width:55px;text-align:center">Key</th>
            <th style="width:75px;text-align:center">Answered</th>
            <th style="width:70px;text-align:center">Correct</th>
            <th style="width:75px;text-align:center">Missed</th>
            <th style="width:85px;text-align:center">Facility (p)</th>
            <th style="width:85px;text-align:center">Discrim. (D)</th>
            <th>Interpretation</th>
          </tr>
        </thead>
        <tbody>${rowsHtml || '<tr><td colspan="9" style="text-align:center">No items available.</td></tr>'}</tbody>
      </table>
    </div>
  `;
  openPrintableWindow(`Item Analysis Report — ${esc(data.exam.title || 'Report')}`, body);
}

// Prints an Individual Student Performance & Item-by-Item Breakdown Report
function printIndividualStudentReport(studentNumber = '') {
  const id = studentNumber || document.getElementById('reportStudent')?.value || document.getElementById('scanStudentSelect')?.value || '';
  const s = data.students.find(x => x.studentNumber === id);
  if (!s) {
    toast('Please select a student first');
    return;
  }
  const r = scoreStudent(s);
  const compRows = data.competencies.map(c => {
    const items = data.key.filter(k => k.competency === c);
    const correct = items.filter(k => normalizeAnswer(s.answers?.['Q' + k.q]) === normalizeAnswer(k.answer)).length;
    const p = items.length ? (correct / items.length) * 100 : 0;
    return `
      <tr>
        <td>${esc(c)}</td>
        <td style="text-align:center">${correct} / ${items.length}</td>
        <td style="text-align:center"><b>${p.toFixed(1)}%</b></td>
        <td>${esc(classifyMastery(p))}</td>
      </tr>
    `;
  }).join('');

  const itemCells = data.key.map(k => {
    const ans = normalizeAnswer(s.answers?.['Q' + k.q] ?? '');
    const ok = ans && ans === normalizeAnswer(k.answer);
    return `<div style="border:1px solid #94a3b8;padding:4px 6px;font-size:11px;border-radius:3px;background:${!ans ? '#fffbeb' : (ok ? '#f0fdf4' : '#fef2f2')}">
      <b>Q${k.q}:</b> ${ans || '—'} <span style="color:#475569">(Key: ${esc(k.answer)})</span> <b>${!ans ? '•' : (ok ? '✓' : '✗')}</b>
    </div>`;
  }).join('');

  const body = `
    <div class="report-page">
      ${buildPrintableLetterheadHTML('INDIVIDUAL STUDENT EXAMINATION REPORT')}
      <div class="header" style="margin-top:8px">
        <div class="meta-grid">
          <div class="meta-item"><b>Student Name:</b><span class="line">${esc(s.name)}</span></div>
          <div class="meta-item"><b>Student No.:</b><span class="line">${esc(s.studentNumber)}</span></div>
          <div class="meta-item"><b>Grade &amp; Section:</b><span class="line">${esc(s.grade)} - ${esc(s.section)}</span></div>
          <div class="meta-item"><b>Subject / Date:</b><span class="line">${esc(s.subject || data.exam.subject)} (${esc(s.examDate || data.exam.date)})</span></div>
        </div>
      </div>
      <div class="kpi-strip">
        <div class="kpi-box"><div class="lbl">Raw Score</div><div class="val">${r.correct} / ${r.total}</div></div>
        <div class="kpi-box"><div class="lbl">Percentage</div><div class="val">${r.pct.toFixed(1)}%</div></div>
        <div class="kpi-box"><div class="lbl">Descriptor</div><div class="val" style="font-size:14px">${esc(r.level)}</div></div>
        <div class="kpi-box"><div class="lbl">Remarks</div><div class="val">${r.passed ? 'PASSED' : 'FAILED'}</div></div>
      </div>
      <h3 style="margin:12px 0 6px;font-size:14px">Competency Mastery Breakdown</h3>
      <table class="doc-table">
        <thead>
          <tr>
            <th>Competency</th>
            <th style="width:95px;text-align:center">Score</th>
            <th style="width:85px;text-align:center">Mastery</th>
            <th style="width:140px">Classification</th>
          </tr>
        </thead>
        <tbody>${compRows}</tbody>
      </table>
      <h3 style="margin:14px 0 6px;font-size:14px">Item-by-Item Response Summary</h3>
      <div style="display:grid;grid-template-columns:repeat(auto-fill, minmax(115px, 1fr));gap:5px">${itemCells}</div>
      <div class="sig-row">
        <div class="sig-box"><div class="sig-line">Subject Teacher</div></div>
        <div class="sig-box"><div class="sig-line">Parent / Guardian Signature</div></div>
      </div>
    </div>
  `;
  openPrintableWindow(`Individual Report — ${esc(s.name)}`, body);
}

// Comprehensive Print Center Modal for Blank OMR Sheets, Batch Student Sheets & All Reports
function openPrintCenterModal() {
  const defaultCols = Number(document.getElementById('omrColumns')?.value) || 2;
  openModal('🖨 Comprehensive Print Center & Blank OMR Generator', `
    <p class="small muted">Print blank OMR answer sheets (with zero student answers), pre-labeled student OMR sheets, or official examination reports formatted with your custom school letterhead.</p>

    <div class="card" style="padding:14px;margin-bottom:14px;background:#f8fbff">
      <h4 style="margin:0 0 8px">1. Blank OMR Answer Sheet (No Student Answers Yet)</h4>
      <p class="small muted" style="margin:0 0 10px">Generates clean bubble sheets with empty <b>A, B, C, D</b> circles, blank Student Name / ID lines, and corner alignment anchors ready for photocopying or classroom distribution.</p>
      <div class="formgrid" style="grid-template-columns:1fr 1fr">
        <div class="field">
          <label>Number of Blank Copies to Print</label>
          <input id="printBlankCopies" type="number" min="1" max="100" value="1">
        </div>
        <div class="field">
          <label>Bubble Grid Column Layout</label>
          <select id="printBlankCols">
            <option value="1" ${defaultCols === 1 ? 'selected' : ''}>1 Column</option>
            <option value="2" ${defaultCols === 2 ? 'selected' : ''}>2 Columns</option>
            <option value="3" ${defaultCols === 3 ? 'selected' : ''}>3 Columns</option>
            <option value="4" ${defaultCols === 4 ? 'selected' : ''}>4 Columns</option>
          </select>
        </div>
      </div>
      <div class="toolbar" style="margin-top:10px;margin-bottom:0">
        <button class="success" onclick="closeModal(); printBlankOMRSheet(document.getElementById('printBlankCopies').value, document.getElementById('printBlankCols').value)">🖨 Print Blank OMR Sheet(s)</button>
        <button class="secondary" onclick="closeModal(); printAllOMRSheets()">🖨 Print All ${data.students.length} Pre-Labeled Student Sheets (Blank Bubbles)</button>
      </div>
    </div>

    <div class="card" style="padding:14px">
      <h4 style="margin:0 0 8px">2. Official Examination &amp; Analysis Reports</h4>
      <div class="toolbar" style="margin-bottom:0">
        <button class="secondary" onclick="closeModal(); printClassResultsReport()">🖨 Class Results Table</button>
        <button class="secondary" onclick="closeModal(); printClassAnalysisReport()">🖨 Class Analysis &amp; Ranking</button>
        <button class="secondary" onclick="closeModal(); printCompetencyReport()">🖨 Competency Mastery</button>
        <button class="secondary" onclick="closeModal(); printItemAnalysisReport()">🖨 Item Analysis</button>
        <button class="secondary" onclick="closeModal(); printIndividualStudentReport()">🖨 Selected Student Report</button>
        <button class="secondary" onclick="closeModal(); printStandaloneDocument()">🖨 Letterhead Document (Grade/Attendance/Cert)</button>
      </div>
    </div>
  `);
}

/* =========================================================================
   STUDENT RECORDS, ITEM ANALYSIS, COMPETENCIES & ROBUST IMPORT / EXPORT
   ========================================================================= */
function refreshFilters() {
  const grades = [...new Set(data.students.map(s => s.grade).filter(Boolean))].sort();
  const sections = [...new Set(data.students.map(s => s.section).filter(Boolean))].sort();
  const subjects = [...new Set(data.students.map(s => s.subject || data.exam.subject).filter(Boolean))].sort();
  const dates = [...new Set(data.students.map(s => s.examDate).filter(Boolean))].sort().reverse();

  [
    ['gradeFilter', grades, 'All Grade Levels'],
    ['sectionFilter', sections, 'All Sections'],
    ['subjectFilter', subjects, 'All Subjects'],
    ['dateFilter', dates, 'All Examination Dates']
  ].forEach(([id, values, label]) => {
    const el = document.getElementById(id);
    if (!el) return;
    const prior = el.value;
    el.innerHTML = `<option value="">${label}</option>` + values.map(v => `<option value="${escAttr(v)}">${esc(v)}</option>`).join('');
    if (values.includes(prior)) el.value = prior;
  });
}

function resetStudentFilters() {
  ['studentSearch', 'gradeFilter', 'sectionFilter', 'subjectFilter', 'dateFilter', 'performanceFilter', 'statusFilter'].forEach(id => {
    const el = document.getElementById(id);
    if (el) el.value = '';
  });
  renderStudents();
}

function renderStudents() {
  refreshFilters();
  const q = (document.getElementById('studentSearch')?.value || '').toLowerCase().trim();
  const grade = document.getElementById('gradeFilter')?.value || '';
  const section = document.getElementById('sectionFilter')?.value || '';
  const subject = document.getElementById('subjectFilter')?.value || '';
  const date = document.getElementById('dateFilter')?.value || '';
  const level = document.getElementById('performanceFilter')?.value || '';
  const status = document.getElementById('statusFilter')?.value || '';

  const allScored = scores();
  const list = allScored.filter(r => {
    const s = r.student;
    const searchable = (s.name + ' ' + s.studentNumber).toLowerCase().includes(q);
    return searchable &&
      (!grade || s.grade === grade) &&
      (!section || s.section === section) &&
      (!subject || (s.subject || data.exam.subject) === subject) &&
      (!date || s.examDate === date) &&
      (!level || r.level === level) &&
      (!status || (status === 'pass' ? r.passed : !r.passed));
  });

  const note = document.getElementById('filterCountNote');
  if (note) note.textContent = `Showing ${list.length} of ${allScored.length} student record(s)`;

  document.getElementById('studentTable').innerHTML = list.map(r => `
    <tr>
      <td>${esc(r.student.studentNumber)}</td>
      <td><a class="enhanced-student-result" href="#" onclick="studentDetails('${escAttr(r.student.studentNumber)}');return false">${esc(r.student.name)}</a></td>
      <td>${esc(r.student.grade)}</td>
      <td>${esc(r.student.section)}</td>
      <td>${esc(r.student.subject || data.exam.subject)}</td>
      <td>${r.correct}/${r.total}</td>
      <td>${r.pct.toFixed(1)}%</td>
      <td><span class="badge level">${esc(r.level)}</span></td>
      <td><span class="badge ${r.passed ? 'pass' : 'fail'}">${r.passed ? 'PASS' : 'FAIL'}</span></td>
      <td class="tableactions">
        <button class="secondary" onclick="printOMRSheet('${escAttr(r.student.studentNumber)}')" title="Print Blank OMR Sheet for Student">OMR</button>
        <button class="secondary" onclick="printIndividualStudentReport('${escAttr(r.student.studentNumber)}')" title="Print Student Score Report">Report</button>
        <button class="secondary" onclick="scanForStudent('${escAttr(r.student.studentNumber)}')">Scan</button>
        <button class="secondary" onclick="openStudentModal('${escAttr(r.student.studentNumber)}')">Edit</button>
        <button class="danger" onclick="deleteStudent('${escAttr(r.student.studentNumber)}')">Del</button>
      </td>
    </tr>
  `).join('') || '<tr><td colspan="10" class="empty">No student records match the selected search and filters.</td></tr>';
}

function scanForStudent(studentNumber) {
  goToPage('scanner');
  const sel = document.getElementById('scanStudentSelect');
  if (sel) {
    sel.value = studentNumber;
    updateScannerStudentBadge();
  }
}

function getItemAnalysis() {
  const scoredStudents = scores().sort((a, b) => b.pct - a.pct);
  const n = scoredStudents.length;
  const groupSize = Math.max(1, Math.round(n * 0.27));
  const upperGroup = n >= 4 ? scoredStudents.slice(0, groupSize) : [];
  const lowerGroup = n >= 4 ? scoredStudents.slice(-groupSize) : [];

  return data.key.map(k => {
    let answered = 0, correct = 0, incorrect = 0;
    data.students.forEach(s => {
      const answer = normalizeAnswer(s.answers?.['Q' + k.q] ?? s.answers?.[k.q] ?? '');
      if (answer) answered++;
      if (answer && answer === normalizeAnswer(k.answer)) correct++;
      else incorrect++;
    });

    const facility = n ? (correct / n) * 100 : 0;

    let discrimination = null;
    if (upperGroup.length && lowerGroup.length) {
      const upperCorrect = upperGroup.filter(r => normalizeAnswer(r.student.answers?.['Q' + k.q] ?? r.student.answers?.[k.q] ?? '') === normalizeAnswer(k.answer)).length;
      const lowerCorrect = lowerGroup.filter(r => normalizeAnswer(r.student.answers?.['Q' + k.q] ?? r.student.answers?.[k.q] ?? '') === normalizeAnswer(k.answer)).length;
      discrimination = (upperCorrect / upperGroup.length) - (lowerCorrect / lowerGroup.length);
    }

    let interpretation = facility >= 80 ? 'Easy / High facility'
      : facility >= 50 ? 'Moderate facility'
      : 'Difficult / Review recommended';

    if (discrimination !== null && discrimination < 0.15) {
      interpretation += ' (Low discrimination)';
    }

    return {
      question: k.q,
      text: k.text || '',
      competency: k.competency || 'Unassigned',
      answer: k.answer || '',
      answered,
      correct,
      incorrect,
      facility,
      discrimination,
      interpretation
    };
  });
}

function renderItemAnalysis() {
  const body = document.getElementById('itemAnalysisTable');
  if (!body) return;
  const rows = getItemAnalysis();
  body.innerHTML = rows.map(r => {
    const lowDisc = r.discrimination !== null && r.discrimination < 0.15;
    const rowClass = (r.facility < 50 || lowDisc) ? 'needs-review' : (r.facility >= 85 ? 'too-easy' : '');
    const discText = r.discrimination === null ? 'N/A (n<4)' : r.discrimination.toFixed(2);
    return `
      <tr class="${rowClass}">
        <td><b>Q${r.question}</b></td>
        <td>${esc(r.competency)}</td>
        <td><span class="tag">${esc(r.answer)}</span></td>
        <td>${r.answered}</td>
        <td>${r.correct}</td>
        <td>${r.incorrect}</td>
        <td>
          <div style="display:flex;align-items:center;gap:8px">
            <div class="item-mastery-bar"><span style="width:${Math.max(0, Math.min(100, r.facility))}%"></span></div>
            <b>${r.facility.toFixed(1)}%</b>
          </div>
        </td>
        <td><b>${discText}</b></td>
        <td>${esc(r.interpretation)}</td>
      </tr>
    `;
  }).join('') || '<tr><td colspan="9" class="empty">No question items configured.</td></tr>';
}

function exportItemAnalysisCSV() {
  const rows = getItemAnalysis().map(r => ({
    Question: 'Q' + r.question,
    Competency: r.competency,
    CorrectAnswer: r.answer,
    StudentsAnswered: r.answered,
    Correct: r.correct,
    IncorrectOrBlank: r.incorrect,
    FacilityPercent: r.facility.toFixed(2),
    DiscriminationIndex: r.discrimination === null ? 'N/A' : r.discrimination.toFixed(2),
    Interpretation: r.interpretation
  }));
  if (!rows.length) { toast('No item-analysis data available'); return; }
  const ws = XLSX.utils.json_to_sheet(rows);
  downloadBlob(new Blob([XLSX.utils.sheet_to_csv(ws)], { type: 'text/csv;charset=utf-8' }), 'item_analysis.csv');
}

function exportItemAnalysisExcel() {
  const rows = getItemAnalysis().map(r => ({
    Question: 'Q' + r.question,
    Competency: r.competency,
    CorrectAnswer: r.answer,
    StudentsAnswered: r.answered,
    Correct: r.correct,
    IncorrectOrBlank: r.incorrect,
    FacilityPercent: Number(r.facility.toFixed(2)),
    DiscriminationIndex: r.discrimination === null ? 'N/A' : Number(r.discrimination.toFixed(2)),
    Interpretation: r.interpretation
  }));
  if (!rows.length) { toast('No item-analysis data available'); return; }
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(rows), 'Item Analysis');
  XLSX.writeFile(wb, 'item_analysis_report.xlsx');
}

function renderCompetencies() {
  let cs = competencyStats();
  let sorted = cs.slice().sort((a, b) => b.pct - a.pct);
  let low = cs.slice().sort((a, b) => a.pct - b.pct);

  function mini(list) {
    return list.map(c => `
      <div style="margin:10px 0">
        <div style="display:flex;justify-content:space-between;gap:8px"><b>${esc(c.name)}</b><span>${c.pct.toFixed(1)}%</span></div>
        <div class="progress"><span style="width:${c.pct}%"></span></div>
        <div class="small muted">${c.correct} correct of ${c.responses} responses · ${c.classification}</div>
      </div>
    `).join('') || '<p class="empty">No competency data.</p>';
  }

  document.getElementById('mostLearned').innerHTML = mini(sorted.slice(0, 5));
  document.getElementById('leastLearned').innerHTML = mini(low.slice(0, 5));
  document.getElementById('competencyTable').innerHTML = cs.map(c => `
    <tr>
      <td>${esc(c.name)}</td>
      <td>${c.items}</td>
      <td>${c.correct}</td>
      <td>${c.incorrect}</td>
      <td>${c.responses}</td>
      <td>${c.pct.toFixed(1)}%</td>
      <td><span class="badge level">${c.classification}</span></td>
    </tr>
  `).join('');
}

function renderAnalysis() {
  let st = classStats();
  let cs = competencyStats().sort((a, b) => a.pct - b.pct);
  let needs = st.sorted.filter(s => s.pct < data.exam.passing);
  let least = cs.filter(c => c.responses).slice(0, 3);
  let most = cs.slice().sort((a, b) => b.pct - a.pct).slice(0, 3);

  let interp = `
    <h4>Class Examination Interpretation</h4>
    <p>The class obtained a mean score of <b>${st.avg.toFixed(2)}%</b> (median <b>${st.median.toFixed(2)}%</b>) across ${st.n} student record(s) on a ${data.key.length}-item examination. <b>${st.passPct.toFixed(1)}%</b> of students passed the configured threshold of ${data.exam.passing}% (${st.passed} passers and ${st.failed} non-passers).</p>
    <p>${st.avg >= 85 ? 'Overall performance is strong, indicating solid mastery across most tested competencies.' : st.avg >= 75 ? 'Overall performance is satisfactory, though targeted reinforcement on weaker topics is recommended.' : 'Overall performance indicates that structured reteaching, guided practice, and formative checks are needed.'}</p>
    <h4>Competency Strengths</h4>
    <ul>${most.map(c => `<li><b>${esc(c.name)}</b> — ${c.pct.toFixed(1)}% mastery (${c.correct}/${c.responses} correct responses)</li>`).join('')}</ul>
    <h4>Priority Competencies for Reteaching</h4>
    <ul>${least.map(c => `<li><b>${esc(c.name)}</b> — ${c.pct.toFixed(1)}% mastery; ${c.incorrect} incorrect responses. ${c.pct < 50 ? 'Priority intervention recommended.' : 'Provide targeted practice and clarification.'}</li>`).join('')}</ul>
    <h4>Students for Follow-Up</h4>
    <p>${needs.length ? needs.map(s => `${esc(s.student.name)} (${s.pct.toFixed(1)}%)`).join(', ') : 'No students scored below the passing threshold.'}</p>
    <h4>Suggested Instructional Actions</h4>
    <ol>
      <li>Revisit low-mastery competencies and flagged exam items through explicit explanation and worked examples.</li>
      <li>Organize small-group remediation targeted to specific missed competencies.</li>
      <li>Provide enrichment tasks to students scoring 90% or higher.</li>
      <li>Conduct a brief formative reassessment after intervention to measure mastery gains.</li>
    </ol>
  `;

  document.getElementById('classAnalysis').innerHTML = interp;
  document.getElementById('rankingTable').innerHTML = st.sorted.map((s, i) => `
    <tr>
      <td><b>${i + 1}</b></td>
      <td>${esc(s.student.name)}</td>
      <td>${esc(s.student.studentNumber)}</td>
      <td>${esc(s.student.section)}</td>
      <td>${s.correct}/${s.total}</td>
      <td>${s.pct.toFixed(1)}%</td>
      <td><span class="badge ${s.passed ? 'pass' : 'fail'}">${s.passed ? 'PASS' : 'FAIL'}</span></td>
    </tr>
  `).join('');

  makeChart('lineChart', 'line', {
    labels: st.sorted.map(s => s.student.name.split(',')[0]),
    datasets: [{
      label: 'Percentage Score (%)',
      data: st.sorted.map(s => Number(s.pct.toFixed(1))),
      borderColor: '#2376c7',
      backgroundColor: '#2376c7',
      tension: 0.25
    }]
  }, { scales: { y: { beginAtZero: true, max: 100 } } });
}

function renderExamSummary() {
  let st = classStats();
  document.getElementById('examSummary').innerHTML = `
    <p><b>${esc(data.exam.title || 'Examination')}</b> · ${esc(data.exam.subject || 'Subject not set')} · ${esc(data.exam.date || 'Date not set')}</p>
    <p><b>${data.key.length}</b> test questionnaire items · ${data.competencies.length} competencies · ${st.n} students processed</p>
    <p>Mean: <b>${st.avg.toFixed(2)}%</b> | Median: <b>${st.median.toFixed(2)}%</b> | Passed: <b>${st.passed}</b> | Failed: <b>${st.failed}</b> | Passing threshold: <b>${data.exam.passing}%</b></p>
  `;
}

function populateReportSelect() {
  let sel = document.getElementById('reportStudent'), prev = sel.value;
  sel.innerHTML = '<option value="">-- Select student --</option>' + data.students.map(s => `<option value="${escAttr(s.studentNumber)}">${esc(s.name)} (${esc(s.studentNumber)})</option>`).join('');
  if (data.students.some(s => s.studentNumber === prev)) sel.value = prev;
}

function renderReportPreview() {
  document.getElementById('reportPreview').innerHTML = 'Select a report button above to preview and download exports.';
}

function openModal(title, html) {
  document.getElementById('modalTitle').textContent = title;
  document.getElementById('modalContent').innerHTML = html;
  document.getElementById('modal').classList.add('show');
}

function closeModal() {
  document.getElementById('modal').classList.remove('show');
}

function openStudentModal(id = '') {
  let s = data.students.find(x => x.studentNumber === id) || {
    studentNumber: '',
    name: '',
    grade: data.exam.grade || '',
    section: data.exam.section || '',
    subject: data.exam.subject || '',
    examDate: data.exam.date || '',
    answers: {}
  };
  openModal(id ? 'Edit Student' : 'Add Student', `
    <div class="formgrid">
      <div class="field"><label>Student Number</label><input id="mNum" value="${escAttr(s.studentNumber)}"></div>
      <div class="field"><label>Full Name</label><input id="mName" value="${escAttr(s.name)}"></div>
      <div class="field"><label>Grade Level</label><input id="mGrade" value="${escAttr(s.grade)}"></div>
      <div class="field"><label>Section</label><input id="mSection" value="${escAttr(s.section)}"></div>
      <div class="field"><label>Subject</label><input id="mSubject" value="${escAttr(s.subject)}"></div>
      <div class="field"><label>Examination Date</label><input id="mDate" type="date" value="${escAttr(s.examDate)}"></div>
    </div>
    <div class="toolbar"><button onclick="saveStudent('${escAttr(id)}')">Save Student</button></div>
  `);
}

function saveStudent(oldId) {
  let obj = {
    studentNumber: document.getElementById('mNum').value.trim(),
    name: document.getElementById('mName').value.trim(),
    grade: document.getElementById('mGrade').value.trim(),
    section: document.getElementById('mSection').value.trim(),
    subject: document.getElementById('mSubject').value.trim(),
    examDate: document.getElementById('mDate').value,
    answers: {}
  };
  let old = data.students.find(s => s.studentNumber === oldId);
  if (!obj.studentNumber || !obj.name) { toast('Student number and name are required'); return; }
  if (data.students.some(s => s.studentNumber === obj.studentNumber && s.studentNumber !== oldId)) { toast('Student number already exists'); return; }
  if (old) obj.answers = old.answers || {};
  if (old) {
    let i = data.students.indexOf(old);
    data.students[i] = obj;
  } else {
    data.students.push(obj);
  }
  closeModal();
  refreshAll();
  toast('Student record saved');
}

function deleteStudent(id) {
  if (!confirm('Delete this student record?')) return;
  data.students = data.students.filter(s => s.studentNumber !== id);
  refreshAll();
  toast('Student record deleted');
}

function studentDetails(id) {
  let s = data.students.find(x => x.studentNumber === id);
  if (!s) return;
  let r = scoreStudent(s);
  let studentComp = data.competencies.map(c => {
    let items = data.key.filter(k => k.competency === c);
    let correct = items.filter(k => normalizeAnswer(s.answers?.['Q' + k.q]) === normalizeAnswer(k.answer)).length;
    let p = items.length ? (correct / items.length) * 100 : 0;
    return { name: c, correct, total: items.length, pct: p };
  }).sort((a, b) => b.pct - a.pct);

  openModal('Individual Student Result', `
    <h2>${esc(s.name)}</h2>
    <p>${esc(s.studentNumber)} · Grade ${esc(s.grade)} / ${esc(s.section)} · ${esc(s.subject || data.exam.subject)}</p>
    <div class="cards" style="grid-template-columns:repeat(3,1fr)">
      <div class="card"><div class="stat-label">Score</div><div class="stat-value">${r.correct}/${r.total}</div></div>
      <div class="card"><div class="stat-label">Percentage</div><div class="stat-value">${r.pct.toFixed(1)}%</div></div>
      <div class="card"><div class="stat-label">Status</div><div class="stat-value">${r.passed ? 'PASS' : 'FAIL'}</div></div>
    </div>
    <div class="progress"><span style="width:${r.pct}%"></span></div>
    <p>Performance Classification: <b>${r.level}</b></p>
    <h3>Competency Breakdown</h3>
    ${studentComp.map(c => `<p><b>${esc(c.name)}</b> — ${c.correct}/${c.total} (${c.pct.toFixed(1)}%)</p>`).join('')}
    <h3>Recommended Intervention</h3>
    <p>${studentComp.at(-1)?.pct < 75 ? 'Provide focused reteaching, guided examples, and a short practice set on the weakest competency.' : 'Provide enrichment and application tasks while reviewing any missed questions.'}</p>
    <div class="toolbar">
      <button onclick="printIndividualStudentReport('${escAttr(id)}')">🖨 Print Student Report</button>
      <button class="secondary" onclick="exportPDF('individual','${escAttr(id)}')">Download Student PDF</button>
      <button class="secondary" onclick="exportExcelReport('individual','${escAttr(id)}')">Download Student Excel</button>
      <button class="secondary" onclick="printOMRSheet('${escAttr(id)}')">🖨 Print Student Blank OMR Sheet</button>
    </div>
  `);
}

function openAnswerKeyModal() {
  let items = data.key.map(k => `
    <div class="qrow">
      <div class="tag">Q${k.q}</div>
      <input id="qans${k.q}" maxlength="5" value="${escAttr(k.answer)}" placeholder="Key (A-D)">
      <select id="qcomp${k.q}">${data.competencies.map(c => `<option ${c === k.competency ? 'selected' : ''}>${esc(c)}</option>`).join('')}</select>
      <input class="qtext-inp" id="qtxt${k.q}" value="${escAttr(k.text || '')}" placeholder="Optional question label/topic">
    </div>
  `).join('');

  const presetButtons = PRESET_TEST_ITEM_COUNTS.map(n =>
    `<button type="button" class="${data.key.length === n ? '' : 'secondary'}" onclick="applyModalItemPreset(${n})">${n} Items</button>`
  ).join('');

  openModal('Answer Key & Competency Mapping', `
    <p class="muted small">Configure each item's answer key and competency mapping. Select a test questionnaire preset or customize the exact number of items below.</p>
    <div class="field">
      <label>Quick Test Questionnaire Presets (Current: ${data.key.length} items)</label>
      <div class="toolbar" style="margin-top:4px">
        ${presetButtons}
        <button type="button" class="secondary" onclick="setTotalQuestionsPrompt()">Custom Count...</button>
      </div>
    </div>
    <div class="field">
      <label>Competencies (one per line)</label>
      <textarea id="compList">${esc(data.competencies.join('\n'))}</textarea>
    </div>
    <div class="toolbar">
      <button class="secondary" onclick="addQuestion()">+ Add Question</button>
      <button class="danger" onclick="removeQuestion()">− Remove Last Question</button>
      <button class="secondary" onclick="exportAnswerKeyExcel()">Export Answer Key (Excel)</button>
      <button class="secondary" onclick="openImportModal('answerkey')">Import Answer Key</button>
    </div>
    <div id="qEditor">${items}</div>
    <div class="toolbar"><button onclick="saveAnswerKey()">Save Answer Key &amp; Mapping</button></div>
  `);
}

function applyModalItemPreset(count) {
  resizeTestItems(count, true);
  openAnswerKeyModal();
  toast(`Questionnaire set to ${count} items`);
}

function setTotalQuestionsPrompt() {
  const val = prompt('Enter total number of examination items (e.g. 15, 20, 30, 45, 60, 80):', String(data.key.length));
  const target = parseInt(val, 10);
  if (!Number.isFinite(target) || target < 1 || target > 200) {
    toast('Enter a valid number between 1 and 200');
    return;
  }
  resizeTestItems(target, true);
  openAnswerKeyModal();
  toast(`Questionnaire set to ${target} items`);
}

function addQuestion() {
  resizeTestItems(data.key.length + 1, true);
  openAnswerKeyModal();
}

function removeQuestion() {
  if (data.key.length > 1) {
    resizeTestItems(data.key.length - 1, true);
  }
  openAnswerKeyModal();
}

function saveAnswerKey() {
  let comps = document.getElementById('compList').value.split('\n').map(x => x.trim()).filter(Boolean);
  if (!comps.length) { toast('Add at least one competency'); return; }
  data.competencies = [...new Set(comps)];
  data.key.forEach(k => {
    let a = document.getElementById('qans' + k.q);
    let c = document.getElementById('qcomp' + k.q);
    let t = document.getElementById('qtxt' + k.q);
    k.answer = (a?.value || '').trim().toUpperCase();
    k.competency = c?.value || data.competencies[0];
    k.text = (t?.value || '').trim();
  });
  if (data.key.some(k => !k.answer || !k.competency)) {
    toast('Every item needs an answer and competency');
    return;
  }
  closeModal();
  refreshAll();
  scheduleAutoCloudSync();
  toast('Answer key and competency mapping saved');
}

function saveExamConfig() {
  const presetVal = document.getElementById('testItemCountSelect')?.value;
  let desiredCount = data.key.length;
  if (presetVal === 'custom') {
    desiredCount = parseInt(document.getElementById('customTestItemCount')?.value, 10);
  } else if (presetVal) {
    desiredCount = parseInt(presetVal, 10);
  }

  if (!Number.isFinite(desiredCount) || desiredCount < 1 || desiredCount > 200) {
    toast('Number of test items must be between 1 and 200');
    return;
  }

  const passingVal = Number(document.getElementById('passingScore').value);
  if (passingVal < 0 || passingVal > 100) {
    toast('Passing score must be 0–100');
    return;
  }

  data.exam = {
    title: document.getElementById('examTitle').value.trim(),
    subject: document.getElementById('examSubject').value.trim(),
    date: document.getElementById('examDate').value,
    passing: passingVal,
    grade: document.getElementById('examGrade').value.trim(),
    section: document.getElementById('examSection').value.trim(),
    itemCount: desiredCount
  };

  if (desiredCount !== data.key.length) {
    resizeTestItems(desiredCount, true);
  } else {
    refreshAll();
  }
  scheduleAutoCloudSync();
  toast(`Exam settings saved (${data.key.length} test items)`);
}

/* =========================================================================
   ROBUST MULTI-FORMAT IMPORT & EXPORT ENGINE
   ========================================================================= */
function normalizeHeaderKey(k) {
  return String(k || '').toLowerCase().replace(/[^a-z0-9]/g, '');
}

function getRowField(row, candidates) {
  const keys = Object.keys(row || {});
  for (const cand of candidates) {
    if (row[cand] !== undefined && row[cand] !== '') return row[cand];
  }
  const normalizedMap = {};
  keys.forEach(k => { normalizedMap[normalizeHeaderKey(k)] = row[k]; });
  for (const cand of candidates) {
    const val = normalizedMap[normalizeHeaderKey(cand)];
    if (val !== undefined && val !== '') return val;
  }
  return '';
}

function formatImportedDate(val) {
  if (val === undefined || val === null || val === '') return '';
  if (typeof val === 'number' && val > 20000 && val < 90000) {
    const utcDays = Math.floor(val - 25569);
    const d = new Date(utcDays * 86400 * 1000);
    if (!Number.isNaN(d.getTime())) return d.toISOString().slice(0, 10);
  }
  const str = String(val).trim();
  const parsed = new Date(str);
  if (!Number.isNaN(parsed.getTime()) && /^\d{4}[-/]\d{1,2}[-/]\d{1,2}/.test(str)) {
    return parsed.toISOString().slice(0, 10);
  }
  return str;
}

function extractAnswersFromRow(row, maxItemsHint = 200) {
  const answers = {};
  let maxQFound = 0;
  Object.keys(row || {}).forEach(rawKey => {
    const cleanKey = String(rawKey).trim();
    const m = cleanKey.match(/^(?:q|item|question|#)?\s*(\d+)$/i);
    if (m) {
      const qNum = parseInt(m[1], 10);
      if (qNum >= 1 && qNum <= maxItemsHint) {
        const ansVal = normalizeAnswer(row[rawKey]);
        if (ansVal) {
          answers['Q' + qNum] = ansVal;
          if (qNum > maxQFound) maxQFound = qNum;
        }
      }
    }
  });
  return { answers, maxQFound };
}

function openImportModal(type = 'students') {
  openModal('Robust Data Import Center (Excel / CSV)', `
    <p class="small muted">Choose a CSV or Excel workbook (<code>.csv</code>, <code>.xlsx</code>, <code>.xls</code>). Flexible header names (e.g., <i>Student Number / ID / LRN</i>, <i>Full Name / Student Name</i>, or <i>Last Name + First Name</i>) are automatically recognized.</p>
    <div class="field">
      <label>Import Mode</label>
      <select id="importType" onchange="updateImportModeHint(this.value)">
        <option value="students" ${type === 'students' ? 'selected' : ''}>Student Roster List (Names, IDs, Grade, Section)</option>
        <option value="answers" ${type === 'answers' ? 'selected' : ''}>Student Answers Only (Matched by Student Number or Name)</option>
        <option value="combined" ${type === 'combined' ? 'selected' : ''}>Combined Student Roster + Answers (One-Step Full Import)</option>
        <option value="answerkey" ${type === 'answerkey' ? 'selected' : ''}>Answer Key &amp; Competency Mapping</option>
      </select>
    </div>
    <div class="field" style="margin-top:10px">
      <label>If Student Record Already Exists</label>
      <select id="importDuplicatePolicy">
        <option value="merge" selected>Update / Merge with Existing Student Record</option>
        <option value="skip">Skip Duplicate Student Numbers</option>
      </select>
    </div>
    <div class="field" style="margin-top:10px">
      <label>Select Spreadsheet File</label>
      <input id="importFile" type="file" accept=".csv,.xlsx,.xls">
    </div>
    <div class="filehint" id="importModeHintBox"></div>
    <div class="toolbar" style="margin-top:14px">
      <button onclick="processImport()">📥 Import File Now</button>
      <button type="button" class="secondary" onclick="downloadStudentTemplate()">Template: Students</button>
      <button type="button" class="secondary" onclick="downloadAnswerTemplate()">Template: Answers</button>
      <button type="button" class="secondary" onclick="downloadCombinedTemplate()">Template: Combined</button>
      <button type="button" class="secondary" onclick="downloadAnswerKeyTemplate()">Template: Answer Key</button>
    </div>
  `);
  updateImportModeHint(type);
}

function updateImportModeHint(mode) {
  const box = document.getElementById('importModeHintBox');
  if (!box) return;
  if (mode === 'students') {
    box.innerHTML = '<b>Accepted Student Roster Headers:</b> <code>StudentNumber</code> (or <code>ID</code>, <code>LRN</code>), <code>Name</code> (or <code>FullName</code>, or separate <code>LastName</code> &amp; <code>FirstName</code>), <code>Grade</code>, <code>Section</code>, <code>Subject</code>, <code>ExamDate</code>.';
  } else if (mode === 'answers') {
    box.innerHTML = '<b>Accepted Answer Headers:</b> <code>StudentNumber</code> (or <code>Name</code> fallback), followed by <code>Q1, Q2, Q3...</code> (or <code>1, 2, 3...</code>).';
  } else if (mode === 'combined') {
    box.innerHTML = '<b>Accepted Combined Headers:</b> <code>StudentNumber</code>, <code>Name</code>, <code>Grade</code>, <code>Section</code>, <code>Subject</code>, <code>ExamDate</code>, AND <code>Q1, Q2, Q3...</code> in the same table. Automatically creates/updates students and grades their answers.';
  } else {
    box.innerHTML = '<b>Accepted Answer Key Headers:</b> <code>Question</code> (or <code>Item</code>, <code>Q</code>), <code>Answer</code> (or <code>Key</code>), <code>Competency</code>, and optional <code>Text</code> / <code>Topic</code>.';
  }
}

function processImport() {
  const file = document.getElementById('importFile')?.files[0];
  const type = document.getElementById('importType')?.value || 'students';
  const dupPolicy = document.getElementById('importDuplicatePolicy')?.value || 'merge';
  if (!file) { toast('Select a file first'); return; }

  const reader = new FileReader();
  reader.onload = e => {
    try {
      const wb = XLSX.read(e.target.result, { type: 'array' });
      const sheetName = wb.SheetNames[0];
      const rows = XLSX.utils.sheet_to_json(wb.Sheets[sheetName], { defval: '' });
      if (!rows.length) { toast('No data rows found in the uploaded file'); return; }

      if (type === 'students' || type === 'combined') {
        let added = 0, updated = 0, skipped = 0, answersLoaded = 0, maxItemSeen = 0;

        rows.forEach((r, idx) => {
          let sn = String(getRowField(r, ['StudentNumber', 'Student Number', 'StudentNo', 'Student ID', 'ID', 'LRN'])).trim();
          let fullName = String(getRowField(r, ['Name', 'FullName', 'Full Name', 'StudentName', 'Student Name'])).trim();
          if (!fullName) {
            const last = String(getRowField(r, ['LastName', 'Last Name', 'Surname'])).trim();
            const first = String(getRowField(r, ['FirstName', 'First Name', 'GivenName'])).trim();
            if (last || first) fullName = [last, first].filter(Boolean).join(', ');
          }
          if (!fullName && !sn) return;
          if (!sn) sn = `IMP-${new Date().getFullYear()}-${String(1001 + data.students.length + idx)}`;
          if (!fullName) fullName = `Student ${sn}`;

          const existing = data.students.find(s => s.studentNumber === sn);
          if (existing && dupPolicy === 'skip') {
            skipped++;
            return;
          }

          const gradeVal = String(getRowField(r, ['Grade', 'GradeLevel', 'Grade Level', 'YearLevel']) || existing?.grade || data.exam.grade || '').trim();
          const secVal = String(getRowField(r, ['Section', 'Class', 'Block']) || existing?.section || data.exam.section || '').trim();
          const subjVal = String(getRowField(r, ['Subject', 'Course']) || existing?.subject || data.exam.subject || '').trim();
          const dateVal = formatImportedDate(getRowField(r, ['ExamDate', 'Examination Date', 'Date'])) || existing?.examDate || data.exam.date || '';

          const extracted = extractAnswersFromRow(r, 200);
          const hasExtractedAnswers = Object.keys(extracted.answers).length > 0;
          if (extracted.maxQFound > maxItemSeen) maxItemSeen = extracted.maxQFound;

          const obj = {
            studentNumber: sn,
            name: fullName,
            grade: gradeVal,
            section: secVal,
            subject: subjVal,
            examDate: dateVal,
            answers: hasExtractedAnswers ? extracted.answers : (existing?.answers || {})
          };

          if (hasExtractedAnswers) answersLoaded++;
          if (existing) {
            Object.assign(existing, obj);
            updated++;
          } else {
            data.students.push(obj);
            added++;
          }
        });

        if (type === 'combined' && maxItemSeen > data.key.length && maxItemSeen <= 200) {
          resizeTestItems(maxItemSeen, true);
        }
        toast(`Imported: ${added} added, ${updated} updated${skipped ? `, ${skipped} skipped` : ''}${answersLoaded ? ` (${answersLoaded} with answers)` : ''}`);
      } else if (type === 'answers') {
        let matched = 0, unmatched = 0;
        rows.forEach(r => {
          const sn = String(getRowField(r, ['StudentNumber', 'Student Number', 'StudentNo', 'Student ID', 'ID', 'LRN'])).trim();
          const name = String(getRowField(r, ['Name', 'FullName', 'Full Name', 'StudentName', 'Student Name'])).trim().toLowerCase();
          let s = sn ? data.students.find(x => x.studentNumber === sn) : null;
          if (!s && name) s = data.students.find(x => x.name.toLowerCase() === name);
          if (!s) { unmatched++; return; }

          const extracted = extractAnswersFromRow(r, Math.max(200, data.key.length));
          s.answers = { ...(s.answers || {}), ...extracted.answers };
          matched++;
        });
        toast(`Answers imported for ${matched} student(s)${unmatched ? ` (${unmatched} unmatched row(s))` : ''}`);
      } else if (type === 'answerkey') {
        const newKey = [];
        const compSet = new Set(data.competencies);
        rows.forEach((r, idx) => {
          const qRaw = String(getRowField(r, ['Question', 'Item', 'Q', 'Number', 'No'])).replace(/[^\d]/g, '');
          const qNum = qRaw ? parseInt(qRaw, 10) : (idx + 1);
          const ans = normalizeAnswer(getRowField(r, ['Answer', 'Key', 'CorrectAnswer', 'Correct Answer']));
          const comp = String(getRowField(r, ['Competency', 'Topic', 'LearningCompetency', 'Domain']) || data.competencies[0] || 'General Competency').trim();
          const txt = String(getRowField(r, ['Text', 'QuestionText', 'Description', 'Label']) || `Question ${qNum}`).trim();
          if (!ans) return;
          compSet.add(comp);
          newKey.push({ q: qNum, answer: ans, competency: comp, text: txt });
        });
        if (!newKey.length) {
          toast('No valid answer key rows found. Check Answer/Key column.');
          return;
        }
        newKey.sort((a, b) => a.q - b.q);
        data.competencies = [...compSet];
        data.key = newKey;
        normalize();
        scheduleAutoCloudSync();
        toast(`Answer key imported (${data.key.length} items across ${data.competencies.length} competencies)`);
      }

      closeModal();
      refreshAll();
    } catch (err) {
      console.error(err);
      toast('Import failed. Please verify the spreadsheet format and column headers.');
    }
  };
  reader.readAsArrayBuffer(file);
}

function downloadCombinedTemplate() {
  const sampleAns = Object.fromEntries(data.key.map(k => ['Q' + k.q, k.answer]));
  const rows = [
    {
      StudentNumber: '2026-1001',
      Name: 'Dela Cruz, Juan',
      Grade: data.exam.grade || '12',
      Section: 'STEM 1',
      Subject: data.exam.subject || 'Subject',
      ExamDate: data.exam.date || new Date().toISOString().slice(0, 10),
      ...sampleAns
    }
  ];
  const ws = XLSX.utils.json_to_sheet(rows);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'Roster and Answers');
  XLSX.writeFile(wb, 'combined_roster_and_answers_template.xlsx');
}

function downloadAnswerKeyTemplate() {
  const rows = data.key.map(k => ({
    Question: k.q,
    Answer: k.answer,
    Competency: k.competency,
    Text: k.text || `Question ${k.q}`
  }));
  const ws = XLSX.utils.json_to_sheet(rows);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'Answer Key');
  XLSX.writeFile(wb, 'answer_key_template.xlsx');
}

function exportAnswerKeyExcel() {
  const rows = data.key.map(k => ({
    Question: k.q,
    ItemCode: 'Q' + k.q,
    CorrectAnswer: k.answer,
    Competency: k.competency,
    QuestionLabel: k.text || ''
  }));
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(rows), 'Answer Key');
  XLSX.writeFile(wb, 'examination_answer_key.xlsx');
}

function exportStudentResultsWithAnswersExcel() {
  if (!enforceActiveLicense('Detailed Student Answers Excel Export')) return;
  const rows = scores().map((r, idx) => {
    const itemCols = {};
    data.key.forEach(k => {
      itemCols['Q' + k.q] = normalizeAnswer(r.student.answers?.['Q' + k.q] ?? '');
    });
    return {
      No: idx + 1,
      StudentNumber: r.student.studentNumber,
      Name: r.student.name,
      Grade: r.student.grade,
      Section: r.student.section,
      Subject: r.student.subject || data.exam.subject,
      ExamDate: r.student.examDate || data.exam.date,
      Correct: r.correct,
      Incorrect: r.incorrect,
      TotalItems: r.total,
      Percentage: Number(r.pct.toFixed(2)),
      PerformanceLevel: r.level,
      Status: r.passed ? 'PASS' : 'FAIL',
      ...itemCols
    };
  });
  if (!rows.length) { toast('No student records to export'); return; }
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(rows), 'Student Results & Answers');
  XLSX.writeFile(wb, 'student_results_and_answers.xlsx');
}

function downloadAnswerTemplate() {
  let rows = data.students.length
    ? data.students.map(s => ({ StudentNumber: s.studentNumber, Name: s.name, ...Object.fromEntries(data.key.map(k => ['Q' + k.q, ''])) }))
    : [{ StudentNumber: '2026-1001', Name: 'Sample Student', ...Object.fromEntries(data.key.map(k => ['Q' + k.q, ''])) }];
  let ws = XLSX.utils.json_to_sheet(rows);
  let wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'Answer Template');
  XLSX.writeFile(wb, 'student_answers_template.xlsx');
}

function downloadStudentTemplate() {
  let rows = [{
    StudentNumber: '2026-1001',
    Name: 'Dela Cruz, Juan',
    Grade: data.exam.grade || '12',
    Section: 'STEM 1',
    Subject: data.exam.subject || 'Subject',
    ExamDate: data.exam.date || new Date().toISOString().slice(0, 10)
  }];
  let ws = XLSX.utils.json_to_sheet(rows);
  let wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'Students Template');
  XLSX.writeFile(wb, 'student_list_template.xlsx');
}

function saveThresholds() {
  const ids = ['thresholdHigh', 'thresholdMastered', 'thresholdNearly', 'thresholdLow'];
  const values = ids.map(id => Number(document.getElementById(id)?.value));
  if (values.some(v => !Number.isFinite(v) || v < 0 || v > 100)) {
    toast('Threshold values must be between 0 and 100');
    return;
  }
  let vals = { high: values[0], mastered: values[1], nearly: values[2], low: values[3] };
  if (!(vals.high > vals.mastered && vals.mastered > vals.nearly && vals.nearly > vals.low && vals.low >= 0)) {
    toast('Thresholds must be in strictly descending order');
    return;
  }
  data.thresholds = vals;
  refreshAll();
  scheduleAutoCloudSync();
  toast('Mastery thresholds updated');
}

function backupJSON() {
  let blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
  downloadBlob(blob, 'exam_analyzer_backup.json');
}

function restoreJSON() {
  let inp = document.createElement('input');
  inp.type = 'file';
  inp.accept = '.json';
  inp.onchange = () => {
    let f = inp.files[0];
    if (!f) return;
    let r = new FileReader();
    r.onload = () => {
      try {
        data = JSON.parse(r.result);
        normalize();
        loadExamForm();
        loadLetterheadForm();
        refreshAll();
        toast('Backup restored successfully');
      } catch (e) {
        toast('Invalid backup file');
      }
    };
    r.readAsText(f);
  };
  inp.click();
}

function resetData() {
  if (!confirm('Clear all records and restore the sample dataset?')) return;
  data = defaultData();
  loadExamForm();
  loadLetterheadForm();
  refreshAll();
  toast('Sample data restored');
}

function reportRows(type, id) {
  let st = classStats(), cs = competencyStats();
  if (type === 'class') return st.ss.map(s => ({
    StudentNumber: s.student.studentNumber,
    Name: s.student.name,
    Grade: s.student.grade,
    Section: s.student.section,
    Subject: s.student.subject,
    Correct: s.correct,
    Incorrect: s.incorrect,
    Items: s.total,
    Percentage: s.pct.toFixed(2),
    Level: s.level,
    Status: s.passed ? 'PASS' : 'FAIL'
  }));
  if (type === 'ranking') return st.sorted.map((s, i) => ({
    Rank: i + 1,
    Name: s.student.name,
    StudentNumber: s.student.studentNumber,
    Section: s.student.section,
    Score: `${s.correct}/${s.total}`,
    Percentage: s.pct.toFixed(2),
    Status: s.passed ? 'PASS' : 'FAIL'
  }));
  if (type === 'most' || type === 'least' || type === 'mastery') {
    let sort = cs.slice().sort((a, b) => type === 'least' ? a.pct - b.pct : b.pct - a.pct);
    return sort.map(c => ({
      Competency: c.name,
      Items: c.items,
      CorrectResponses: c.correct,
      IncorrectResponses: c.incorrect,
      TotalResponses: c.responses,
      MasteryPercent: c.pct.toFixed(2),
      Classification: c.classification
    }));
  }
  if (type === 'individual') {
    let s = st.ss.find(x => x.student.studentNumber === id);
    return s ? [{
      Student: s.student.name,
      StudentNumber: s.student.studentNumber,
      Grade: s.student.grade,
      Section: s.student.section,
      Subject: s.student.subject,
      ExamDate: s.student.examDate,
      Correct: s.correct,
      Incorrect: s.incorrect,
      TotalItems: s.total,
      Percentage: s.pct.toFixed(2),
      Performance: s.level,
      Status: s.passed ? 'PASS' : 'FAIL'
    }] : [];
  }
  return [];
}

function reportTitle(type) {
  return ({
    class: 'Class Examination Results',
    ranking: 'Student Ranking Report',
    most: 'Most Learned Competencies',
    least: 'Least Learned Competencies',
    mastery: 'Competency Mastery Report',
    analysis: 'Class Performance Analysis',
    individual: 'Individual Student Report'
  })[type] || 'Report';
}

function downloadReport(type, id) {
  if (type === 'individual' && !id) {
    id = document.getElementById('reportStudent').value;
    if (!id) { toast('Select a student for the individual report'); return; }
  }
  let rows = reportRows(type, id);
  if (type === 'analysis') {
    document.getElementById('reportPreview').innerHTML = '<h3>Class Performance Analysis</h3>' + document.getElementById('classAnalysis').innerHTML;
    exportPDF(type);
    return;
  }
  document.getElementById('reportPreview').innerHTML = `
    <h3>${reportTitle(type)}</h3>
    <p>${rows.length} record(s) ready. Choose your preferred export or print format:</p>
    <div class="toolbar">
      <button onclick="exportExcelReport('${type}','${escAttr(id || '')}')">Download Excel</button>
      <button class="secondary" onclick="exportCSVReport('${type}','${escAttr(id || '')}')">Download CSV</button>
      <button class="secondary" onclick="exportPDF('${type}','${escAttr(id || '')}')">Download PDF</button>
      <button class="secondary" onclick="${type === 'individual' ? `printIndividualStudentReport('${escAttr(id || '')}')` : (type === 'ranking' ? 'printClassAnalysisReport()' : (type === 'most' || type === 'least' || type === 'mastery' ? 'printCompetencyReport()' : 'printClassResultsReport()'))}">🖨 Print Report</button>
    </div>
  `;
  exportExcelReport(type, id);
}

function exportExcelReport(type, id) {
  let rows = reportRows(type, id);
  if (!rows.length) { toast('No report data'); return; }
  let wb = XLSX.utils.book_new(), ws = XLSX.utils.json_to_sheet(rows);
  XLSX.utils.book_append_sheet(wb, ws, reportTitle(type).slice(0, 31));
  XLSX.writeFile(wb, slug(reportTitle(type)) + '.xlsx');
}

function exportCSVReport(type, id) {
  let rows = reportRows(type, id);
  if (!rows.length) { toast('No report data'); return; }
  let ws = XLSX.utils.json_to_sheet(rows);
  downloadBlob(new Blob([XLSX.utils.sheet_to_csv(ws)], { type: 'text/csv;charset=utf-8' }), slug(reportTitle(type)) + '.csv');
}

function exportPDF(type, id) {
  if (!enforceActiveLicense('PDF Report Export')) return;
  if (type === 'individual' && !id) {
    id = document.getElementById('reportStudent').value;
    if (!id) { toast('Select a student first'); return; }
  }
  const { jsPDF } = window.jspdf;
  let doc = new jsPDF({ orientation: 'landscape' });
  const lh = data.letterhead || { ...DEFAULT_LETTERHEAD };
  let startY = 16;
  if (lh.schoolName) {
    doc.setFontSize(13);
    doc.text(lh.schoolName, 14, startY);
    startY += 6;
  }
  if (lh.address || lh.subtext) {
    doc.setFontSize(8.5);
    doc.text([lh.address, lh.subtext].filter(Boolean).join(' | '), 14, startY);
    startY += 7;
  }
  doc.setFontSize(15);
  doc.text(reportTitle(type), 14, startY);
  startY += 6;
  doc.setFontSize(9);
  doc.text(`${data.exam.title || 'Examination'} | ${data.exam.subject || ''} | ${data.exam.date || ''}`, 14, startY);
  startY += 7;

  let rows = reportRows(type, id);
  if (type === 'analysis') {
    let txt = document.getElementById('classAnalysis').innerText.split('\n').filter(Boolean);
    let y = startY + 3;
    doc.setFontSize(10);
    txt.forEach(line => {
      let wrapped = doc.splitTextToSize(line, 260);
      if (y + wrapped.length * 5 > 190) { doc.addPage(); y = 15; }
      doc.text(wrapped, 14, y);
      y += wrapped.length * 5 + 2;
    });
  } else if (rows.length) {
    let headers = Object.keys(rows[0]), body = rows.map(r => headers.map(h => r[h]));
    doc.autoTable({ head: [headers], body, startY, styles: { fontSize: 8 }, headStyles: { fillColor: [23, 89, 168] } });
  }
  doc.save(slug(reportTitle(type)) + '.pdf');
}

function exportExcel() {
  if (!enforceActiveLicense('Full Excel Workbook Export')) return;
  let wb = XLSX.utils.book_new();
  const detailedMatrix = scores().map((r, idx) => {
    const ansCols = {};
    data.key.forEach(k => { ansCols['Q' + k.q] = normalizeAnswer(r.student.answers?.['Q' + k.q] ?? ''); });
    return {
      No: idx + 1,
      StudentNumber: r.student.studentNumber,
      Name: r.student.name,
      Grade: r.student.grade,
      Section: r.student.section,
      Correct: r.correct,
      Total: r.total,
      Percentage: Number(r.pct.toFixed(2)),
      Status: r.passed ? 'PASS' : 'FAIL',
      ...ansCols
    };
  });
  [
    ['Class Results', reportRows('class')],
    ['Ranking', reportRows('ranking')],
    ['Competency Mastery', reportRows('mastery')],
    ['Most Learned', reportRows('most')],
    ['Least Learned', reportRows('least')],
    ['Item Analysis', getItemAnalysis().map(r => ({
      Question: 'Q' + r.question,
      Competency: r.competency,
      Key: r.answer,
      Answered: r.answered,
      Correct: r.correct,
      Incorrect: r.incorrect,
      FacilityPercent: Number(r.facility.toFixed(2)),
      Discrimination: r.discrimination === null ? 'N/A' : Number(r.discrimination.toFixed(2)),
      Interpretation: r.interpretation
    }))],
    ['Student Response Matrix', detailedMatrix]
  ].forEach(([name, rows]) => XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(rows), name));
  XLSX.writeFile(wb, 'examination_analysis_workbook.xlsx');
}

function exportAllCSV() {
  exportCSVReport('class');
}

function exportStudentsCSV() {
  let rows = scores().map(r => ({
    StudentNumber: r.student.studentNumber,
    Name: r.student.name,
    Grade: r.student.grade,
    Section: r.student.section,
    Subject: r.student.subject || data.exam.subject,
    ExamDate: r.student.examDate || data.exam.date,
    Score: r.correct,
    TotalItems: r.total,
    Percentage: r.pct.toFixed(2),
    Level: r.level,
    Status: r.passed ? 'PASS' : 'FAIL'
  }));
  let ws = XLSX.utils.json_to_sheet(rows);
  downloadBlob(new Blob([XLSX.utils.sheet_to_csv(ws)], { type: 'text/csv;charset=utf-8' }), 'student_records.csv');
}

function downloadBlob(blob, name) {
  let a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

function slug(s) {
  return s.toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g);
}

function esc(s) {
  return String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

function escAttr(s) {
  return esc(s).replace(/`/g, '&#96;');
}

function loadExamForm() {
  document.getElementById('examTitle').value = data.exam.title || '';
  document.getElementById('examSubject').value = data.exam.subject || '';
  document.getElementById('examDate').value = data.exam.date || '';
  document.getElementById('passingScore').value = data.exam.passing ?? 75;
  document.getElementById('examGrade').value = data.exam.grade || '';
  document.getElementById('examSection').value = data.exam.section || '';
  document.getElementById('thresholdHigh').value = data.thresholds.high;
  document.getElementById('thresholdMastered').value = data.thresholds.mastered;
  document.getElementById('thresholdNearly').value = data.thresholds.nearly;
  document.getElementById('thresholdLow').value = data.thresholds.low;
  syncTestItemCountControls();
}


/* =========================================================================
   DEVELOPER ACCESS GATE (SHA-256), MULTI-SIGNAL DEVICE ID & AUTOMATED SYNC
   ========================================================================= */
// One-way SHA-256 hash of Developer Access Code (plaintext password is never stored in code)
const DEVELOPER_ACCESS_CODE_SHA256 = '3887230D107EE3D644920F4EC84A9AD6A20B043899601DDA14ABE57831EC75F9';
let developerSectionUnlocked = false;
let autoSyncDebounceTimer = null;

async function verifyDeveloperAccessCode() {
  const inp = document.getElementById('devAccessCodeInput');
  const rawCode = (inp ? inp.value : '').trim();
  if (!rawCode) {
    toast('Please enter the Developer Access Code');
    return;
  }
  const enteredHash = await sha256Hex(rawCode);
  if (enteredHash === DEVELOPER_ACCESS_CODE_SHA256) {
    developerSectionUnlocked = true;
    if (inp) inp.value = '';
    applyDeveloperGateState();
    toast('Developer Access Code verified. Console unlocked.');
    // Automatically harvest device SHARON User ID, auto-register to DataBase, and refresh user count
    await recomputeDeviceHash(false);
    if (data.googleSync.webAppUrl) {
      await autoRegisterDeviceUserId();
      await fetchRegisteredDatabaseUserCount(false);
    }
  } else {
    toast('Access Denied: Invalid Developer Access Code');
    if (inp) inp.select();
  }
}

function lockDeveloperSection() {
  developerSectionUnlocked = false;
  applyDeveloperGateState();
  toast('Developer console locked');
}

function applyDeveloperGateState() {
  const gate = document.getElementById('developerLockGate');
  const content = document.getElementById('licenseProtectedContent');
  if (gate) gate.style.display = developerSectionUnlocked ? 'none' : 'block';
  if (content) content.style.display = developerSectionUnlocked ? 'block' : 'none';
}

// Multi-Signal Cross-Platform Device Hardware Collector (Android, Apple iOS/iPadOS, Windows/macOS/Linux PC)
async function collectCrossPlatformHardwareSignals() {
  const ua = navigator.userAgent || '';
  const maxTouch = navigator.maxTouchPoints || 0;
  let deviceType = 'PC / Desktop Workstation';
  let osDetail = navigator.platform || 'Unknown OS';
  let idCategory = 'PC Hardware & Network Fingerprint';

  // High-Entropy User-Agent Client Hints (available on Chrome/Edge/Android/Windows/macOS)
  let uaHints = {};
  if (navigator.userAgentData && navigator.userAgentData.getHighEntropyValues) {
    try {
      uaHints = await navigator.userAgentData.getHighEntropyValues([
        'architecture', 'bitness', 'model', 'platform', 'platformVersion', 'uaFullVersion'
      ]);
    } catch (e) {}
  }

  const hintPlatform = uaHints.platform || (navigator.userAgentData && navigator.userAgentData.platform) || navigator.platform || '';
  const modelStr = uaHints.model ? ` [${uaHints.model}]` : '';
  const archStr = uaHints.architecture ? ` (${uaHints.architecture}${uaHints.bitness ? ' ' + uaHints.bitness + '-bit' : ''})` : '';

  if (/Android/i.test(ua) || /Android/i.test(hintPlatform)) {
    const isMobile = /Mobile/i.test(ua) || (navigator.userAgentData && navigator.userAgentData.mobile);
    deviceType = isMobile ? `Android Smartphone${modelStr}` : `Android Tablet${modelStr}`;
    osDetail = `Android ${uaHints.platformVersion || ''}${archStr}`.trim();
    idCategory = 'Android Mobile Hardware / IMEI Fingerprint';
  } else if (/iPhone/i.test(ua)) {
    deviceType = 'Apple iPhone (iOS)';
    osDetail = `iOS${archStr}`;
    idCategory = 'Apple Mobile Hardware / IMEI Fingerprint';
  } else if (/iPad/i.test(ua) || (/Macintosh/i.test(ua) && maxTouch > 1)) {
    deviceType = 'Apple iPad (iPadOS)';
    osDetail = `iPadOS${archStr}`;
    idCategory = 'Apple Tablet Hardware / IMEI Fingerprint';
  } else if (/Macintosh|Mac OS X/i.test(ua) || /macOS/i.test(hintPlatform)) {
    deviceType = 'Apple Mac (macOS)';
    osDetail = `macOS ${uaHints.platformVersion || ''}${archStr}`.trim();
    idCategory = 'Mac Network / Hardware Fingerprint';
  } else if (/Windows/i.test(ua) || /Windows/i.test(hintPlatform)) {
    deviceType = 'Windows PC';
    osDetail = `Windows ${uaHints.platformVersion || ''}${archStr}`.trim();
    idCategory = 'PC Hardware / MAC Fingerprint';
  } else if (/Linux/i.test(ua) || /Linux/i.test(hintPlatform)) {
    deviceType = 'Linux PC';
    osDetail = `Linux${archStr}`;
    idCategory = 'PC Hardware / MAC Fingerprint';
  }

  // Persistent Device UUID stored across sessions
  let persistentUuid = null;
  try {
    persistentUuid = localStorage.getItem('examAnalyzerDeviceUUID');
  } catch (e) {}
  if (!persistentUuid) {
    if (window.crypto && window.crypto.randomUUID) {
      persistentUuid = window.crypto.randomUUID();
    } else {
      const arr = new Uint8Array(16);
      if (window.crypto && window.crypto.getRandomValues) window.crypto.getRandomValues(arr);
      persistentUuid = Array.from(arr, b => b.toString(16).padStart(2, '0')).join('');
    }
    if (getCookieConsentPreference() !== 'declined') {
      try {
        localStorage.setItem('examAnalyzerDeviceUUID', persistentUuid);
      } catch (e) {}
    }
  }

  // 1. WebGL GPU Vendor & Unmasked Renderer Hardware Signature
  let gpuSig = 'no-webgl';
  try {
    const c = document.createElement('canvas');
    const gl = c.getContext('webgl') || c.getContext('experimental-webgl');
    if (gl) {
      const dbg = gl.getExtension('WEBGL_debug_renderer_info');
      gpuSig = dbg
        ? `${gl.getParameter(dbg.UNMASKED_VENDOR_WEBGL)}|${gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL)}`
        : `${gl.getParameter(gl.VENDOR)}|${gl.getParameter(gl.RENDERER)}`;
    }
  } catch (e) {}

  // 2. Canvas 2D Hardware Rasterization Signature
  let canvasSig = 'no-canvas';
  try {
    const c2 = document.createElement('canvas');
    c2.width = 240;
    c2.height = 40;
    const ctx2 = c2.getContext('2d');
    ctx2.textBaseline = 'top';
    ctx2.font = '14px Arial';
    ctx2.fillStyle = '#1759a8';
    ctx2.fillRect(10, 4, 90, 22);
    ctx2.fillStyle = '#0f172a';
    ctx2.fillText('OMR-HW-ID-2026', 14, 8);
    canvasSig = c2.toDataURL().slice(-64);
  } catch (e) {}

  // 3. OfflineAudioContext Hardware DSP Signature
  let audioSig = 'no-audio';
  try {
    const AudioCtx = window.OfflineAudioContext || window.webkitOfflineAudioContext;
    if (AudioCtx) {
      const aCtx = new AudioCtx(1, 4410, 44100);
      const osc = aCtx.createOscillator();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(1000, aCtx.currentTime);
      osc.connect(aCtx.destination);
      osc.start(0);
      const rendered = await aCtx.startRendering();
      const ch = rendered.getChannelData(0);
      let acc = 0;
      for (let i = 1000; i < 1500; i++) acc += Math.abs(ch[i]);
      audioSig = acc.toFixed(6);
    }
  } catch (e) {}

  const signals = [
    `TYPE:${deviceType}`,
    `OS:${osDetail}`,
    `CORES:${navigator.hardwareConcurrency || 'na'}`,
    `MEM:${navigator.deviceMemory || 'na'}`,
    `TOUCH:${maxTouch}`,
    `SCR:${screen.width}x${screen.height}x${screen.colorDepth}@${window.devicePixelRatio || 1}`,
    `TZ:${Intl.DateTimeFormat().resolvedOptions().timeZone || 'na'}`,
    `LANG:${navigator.language || 'na'}`,
    `GPU:${gpuSig}`,
    `CVS:${canvasSig}`,
    `AUD:${audioSig}`,
    `UUID:${persistentUuid}`
  ];

  return {
    deviceType,
    osDetail,
    idCategory,
    signalCount: signals.length,
    combinedFingerprint: signals.join('||')
  };
}

async function sha256Hex(message) {
  const msgUint8 = new TextEncoder().encode(message);
  if (window.crypto && window.crypto.subtle) {
    const hashBuffer = await window.crypto.subtle.digest('SHA-256', msgUint8);
    const hashArray = Array.from(new Uint8Array(hashBuffer));
    return hashArray.map(b => b.toString(16).padStart(2, '0')).join('').toUpperCase();
  }
  return fallbackSha256(message).toUpperCase();
}

function fallbackSha256(ascii) {
  function rightRotate(value, amount) { return (value >>> amount) | (value << (32 - amount)); }
  const mathPow = Math.pow, maxWord = mathPow(2, 32);
  let result = '', words = [], asciiBitLength = ascii.length * 8;
  const hash = fallbackSha256.h = fallbackSha256.h || [];
  const k = fallbackSha256.k = fallbackSha256.k || [];
  let primeCounter = k.length, isComposite = {};
  for (let candidate = 2; primeCounter < 64; candidate++) {
    if (!isComposite[candidate]) {
      for (let i = 0; i < 313; i += candidate) isComposite[i] = candidate;
      hash[primeCounter] = (mathPow(candidate, 0.5) * maxWord) | 0;
      k[primeCounter++] = (mathPow(candidate, 1 / 3) * maxWord) | 0;
    }
  }
  ascii += '\x80';
  while (ascii.length % 64 - 56) ascii += '\x00';
  for (let i = 0; i < ascii.length; i++) {
    const j = ascii.charCodeAt(i);
    words[i >> 2] |= j << ((3 - i) % 4) * 8;
  }
  words[words.length] = ((asciiBitLength / maxWord) | 0);
  words[words.length] = (asciiBitLength);
  for (let j = 0; j < words.length;) {
    const w = words.slice(j, j += 16), oldHash = hash.slice(0);
    for (let i = 0; i < 64; i++) {
      const w15 = w[i - 15], w2 = w[i - 2];
      const a = hash[0], e = hash[4];
      const temp1 = hash[7] + (rightRotate(e, 6) ^ rightRotate(e, 11) ^ rightRotate(e, 25)) + ((e & hash[5]) ^ ((~e) & hash[6])) + k[i] +
        (w[i] = (i < 16) ? w[i] : (w[i - 16] + (rightRotate(w15, 7) ^ rightRotate(w15, 18) ^ (w15 >>> 3)) + w[i - 7] + (rightRotate(w2, 17) ^ rightRotate(w2, 19) ^ (w2 >>> 10))) | 0);
      const temp2 = (rightRotate(a, 2) ^ rightRotate(a, 13) ^ rightRotate(a, 22)) + ((a & hash[1]) ^ (a & hash[2]) ^ (hash[1] & hash[2]));
      hash.unshift((temp1 + temp2) | 0);
      hash.pop();
    }
    for (let i = 0; i < 8; i++) hash[i] = (hash[i] + oldHash[i]) | 0;
  }
  for (let i = 0; i < 8; i++) {
    for (let j = 3; j + 1; j--) {
      const b = (hash[i] >> (j * 8)) & 255;
      result += ((b < 16) ? 0 : '') + b.toString(16);
    }
  }
  return result;
}

async function recomputeDeviceHash(showToast = false) {
  const info = await collectCrossPlatformHardwareSignals();
  const rawInp = document.getElementById('devRawHardwareInput');
  const rawVal = rawInp ? rawInp.value.trim() : (data.license.rawHardwareId || '');
  data.license.rawHardwareId = rawVal;
  data.license.platformLabel = `${info.deviceType} — ${info.osDetail}`;

  const sourceString = rawVal
    ? `MANUAL_HW_ID::${info.deviceType}::${rawVal.toUpperCase()}||${info.combinedFingerprint}`
    : `AUTO_MULTI_HW_ID::${info.combinedFingerprint}`;

  const hashHex = await sha256Hex(sourceString);
  data.license.deviceHash = hashHex;
  save();

  const platEl = document.getElementById('devPlatformDisplay');
  const platCardEl = document.getElementById('devPlatformCardValue');
  const ufDeviceCard = document.getElementById('userFriendlyDeviceCard');
  const sigFootEl = document.getElementById('devHardwareSignalsFoot');
  const outEl = document.getElementById('devSha256Output');
  if (platEl) platEl.value = data.license.platformLabel;
  if (platCardEl) platCardEl.textContent = info.deviceType;
  if (ufDeviceCard) ufDeviceCard.textContent = info.deviceType;
  if (sigFootEl) sigFootEl.textContent = `${info.signalCount} hardware signals hashed (${info.idCategory})`;
  if (outEl) outEl.textContent = hashHex;
  if (showToast) toast('Device SHA-256 User ID re-harvested and updated');
  return hashHex;
}

function copyDeviceHash() {
  const hash = data.license.deviceHash || '';
  if (!hash) return;
  navigator.clipboard?.writeText(hash);
  toast('Device SHA-256 User ID copied to clipboard');
}

function copyShortDeviceHash() {
  const shortHash = (data.license.deviceHash || '').slice(0, 12);
  if (!shortHash) return;
  navigator.clipboard?.writeText(shortHash);
  toast('12-character Device SHA-256 User ID copied: ' + shortHash);
}

// Handles when a developer pastes or updates the Database Script Web App URL
async function handleWebAppUrlUpdated() {
  const url = (document.getElementById('gsWebAppUrl')?.value || '').trim();
  data.googleSync.webAppUrl = url || DEFAULT_GOOGLE_APPS_SCRIPT_URL;
  save();
  if (data.googleSync.webAppUrl) {
    toast('DataBase endpoint saved — starting automatic registration & sync...');
    await autoRegisterDeviceUserId();
    await checkRemoteLicenseAndAutoSync(false);
    await fetchRegisteredDatabaseUserCount(false);
  }
}

function toggleAutoCloudSyncMode(val) {
  data.googleSync.autoSyncEnabled = (val !== 'false');
  save();
  renderLicenseUI();
  toast(data.googleSync.autoSyncEnabled ? 'Automatic background cloud sync enabled' : 'Switched to manual cloud sync');
  if (data.googleSync.autoSyncEnabled && data.googleSync.webAppUrl) {
    scheduleAutoCloudSync();
  }
}

// Debounced automatic background sync triggered when exam settings, letterhead, thresholds, or license change
function scheduleAutoCloudSync() {
  if (!data || !data.googleSync) return;
  if (data.googleSync.autoSyncEnabled === false) return;
  if (!data.googleSync.webAppUrl) return;
  if (isLicenseExpired()) return;

  const syncCard = document.getElementById('userFriendlySyncCard');
  if (syncCard) syncCard.textContent = 'Auto-Sync Queued...';

  clearTimeout(autoSyncDebounceTimer);
  autoSyncDebounceTimer = setTimeout(() => {
    syncToGoogleSheets(true);
  }, 2200);
}

// Automatically sends the converted SHA-256 Device User ID directly to the DataBase server upon load/connection
async function autoRegisterDeviceUserId() {
  const url = (document.getElementById('gsWebAppUrl')?.value || data.googleSync.webAppUrl || DEFAULT_GOOGLE_APPS_SCRIPT_URL).trim();
  if (!url) return;
  const hash = data.license.deviceHash || await recomputeDeviceHash(false);
  const sheetName = (document.getElementById('gsSheetName')?.value || data.googleSync.sheetName || 'UserConfigs').trim();
  const userAcc = (document.getElementById('gsUserAccount')?.value || data.googleSync.userAccount || '').trim();
  const statusCard = document.getElementById('dbAutoRegStatusCard');

  try {
    if (statusCard) statusCard.textContent = 'Registering...';
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify({
        action: 'REGISTER_DEVICE_USER',
        timestamp: new Date().toISOString(),
        deviceSha256Hash: hash,
        devicePlatform: data.license.platformLabel,
        userAccount: userAcc,
        sheetName,
        licenseStatus: {
          isActivated: data.license.isActivated,
          expiryDate: data.license.expiryDate,
          requiredAmount: data.license.requiredAmount,
          gcashRefNo: data.license.gcashRefNo,
          activatedAt: data.license.activatedAt
        }
      })
    });
    const parsed = await res.json().catch(() => ({}));
    if (statusCard) statusCard.textContent = 'Registered in DataBase';
    if (typeof parsed.totalRegisteredUsers === 'number') {
      updateRegisteredUserCountUI(parsed.totalRegisteredUsers);
    }
  } catch (e) {
    if (statusCard) statusCard.textContent = 'Offline / Pending Sync';
  }
}

// Checks DataBase for remote GCash activation status and automatically synchronizes datasets
async function checkRemoteLicenseAndAutoSync(showToast = false) {
  const url = (document.getElementById('gsWebAppUrl')?.value || data.googleSync.webAppUrl || DEFAULT_GOOGLE_APPS_SCRIPT_URL).trim();
  if (!url) {
    if (showToast) toast('Cloud sync endpoint not yet configured by administrator');
    return;
  }
  const hash = data.license.deviceHash || await recomputeDeviceHash(false);
  const sheetName = (document.getElementById('gsSheetName')?.value || data.googleSync.sheetName || 'UserConfigs').trim();
  const syncCard = document.getElementById('userFriendlySyncCard');

  try {
    if (syncCard) syncCard.textContent = 'Checking DataBase...';
    const queryUrl = `${url}${url.includes('?') ? '&' : '?'}action=GET_USER_CONFIG&deviceSha256Hash=${encodeURIComponent(hash)}&sheetName=${encodeURIComponent(sheetName)}`;
    const res = await fetch(queryUrl);
    const json = await res.json();

    if (json.status === 'ok') {
      // Automatically unlock if DataBase shows administrator verified GCash payment
      if (json.licenseStatus && json.licenseStatus.isActivated && !data.license.isActivated) {
        data.license.isActivated = true;
        data.license.gcashRefNo = json.licenseStatus.gcashRefNo || data.license.gcashRefNo || 'CLOUD-VERIFIED';
        data.license.activatedAt = new Date().toISOString();
        save();
        renderLicenseUI();
        toast('🎉 Your GCash license activation was verified automatically from DataBase!');
      }
      if (typeof json.totalRegisteredUsers === 'number') {
        updateRegisteredUserCountUI(json.totalRegisteredUsers);
      }
    }

    // Automatically push local datasets if license is active
    if (!isLicenseExpired()) {
      await syncToGoogleSheets(true);
      if (showToast) toast('License verified and datasets automatically synchronized with DataBase!');
    } else if (showToast) {
      toast('Trial/Subscription expired. Please complete GCash activation to resume cloud sync.');
    }
  } catch (err) {
    if (syncCard) syncCard.textContent = 'Offline (Local Saved)';
    if (showToast) toast('Unable to reach DataBase server right now. Local data remains safe.');
  }
}

function updateRegisteredUserCountUI(count) {
  const countEl = document.getElementById('dbRegisteredUserCount');
  const footEl = document.getElementById('dbUserCountFoot');
  if (countEl) countEl.textContent = String(count);
  if (footEl) footEl.textContent = `Unique SHA-256 User IDs registered in DataBase (${new Date().toLocaleTimeString()})`;
}

// Queries the DataBase backend to count total registered users based on unique SHA-256 User IDs
async function fetchRegisteredDatabaseUserCount(showToast = false) {
  const url = (document.getElementById('gsWebAppUrl')?.value || data.googleSync.webAppUrl || DEFAULT_GOOGLE_APPS_SCRIPT_URL).trim();
  const sheetName = (document.getElementById('gsSheetName')?.value || data.googleSync.sheetName || 'UserConfigs').trim();
  if (!url) {
    if (showToast) toast('Paste your Database Script Web App URL first');
    return;
  }
  try {
    const queryUrl = `${url}${url.includes('?') ? '&' : '?'}action=COUNT_USERS&sheetName=${encodeURIComponent(sheetName)}`;
    const res = await fetch(queryUrl);
    const json = await res.json();
    if (json.status === 'ok' && typeof json.totalRegisteredUsers === 'number') {
      updateRegisteredUserCountUI(json.totalRegisteredUsers);
      if (showToast) toast(`DataBase User Count updated: ${json.totalRegisteredUsers} registered user(s)`);
    } else if (showToast) {
      toast(json.message || 'Unable to count registered users in DataBase');
    }
  } catch (err) {
    console.error(err);
    if (showToast) toast('Failed to query registered user count from DataBase');
  }
}

function isLicenseExpired() {
  if (data.license.isActivated) return false;
  if (!data.license.expiryDate) return false;
  const today = new Date().toISOString().slice(0, 10);
  return today > data.license.expiryDate;
}

function renderLicenseUI() {
  applyDeveloperGateState();
  const expired = isLicenseExpired();
  const pro = Boolean(data.license.isActivated);
  const amt = Number(data.license.requiredAmount || 198).toFixed(2);
  const expDate = data.license.expiryDate || 'Not set';

  // Topbar badge
  const badge = document.getElementById('topbarLicenseBadge');
  if (badge) {
    badge.className = 'license-pill ' + (pro ? 'pro' : (expired ? 'expired' : ''));
    badge.textContent = pro
      ? '✅ FULL LICENSE ACTIVE'
      : (expired ? `⛔ EXPIRED (${expDate}) • PAY ₱${amt}` : `⏳ TRIAL ACTIVE UNTIL ${expDate}`);
  }

  // User-friendly status cards
  const ufLicCard = document.getElementById('userFriendlyLicCard');
  const ufLicFoot = document.getElementById('userFriendlyLicFoot');
  const ufSyncCard = document.getElementById('userFriendlySyncCard');
  const ufSyncFoot = document.getElementById('userFriendlySyncFoot');
  if (ufLicCard) {
    ufLicCard.textContent = pro ? '✅ Full Pro Active' : (expired ? '⛔ Renewal Needed' : `⏳ Trial (Until ${expDate})`);
    ufLicCard.style.color = pro ? 'var(--green)' : (expired ? 'var(--red)' : 'var(--blue)');
  }
  if (ufLicFoot) {
    ufLicFoot.textContent = pro
      ? `Activated via GCash Ref #${data.license.gcashRefNo || 'VERIFIED'}`
      : (expired ? `Pay ₱${amt} via GCash to unlock all features` : 'All OMR & Export features unlocked during trial');
  }
  if (ufSyncCard) {
    ufSyncCard.textContent = data.googleSync.webAppUrl
      ? (data.googleSync.autoSyncEnabled !== false ? '🟢 Auto-Sync Active' : '🟡 Manual Sync')
      : '⚪ Local Backup Only';
  }
  if (ufSyncFoot) {
    ufSyncFoot.textContent = data.googleSync.lastSync || 'Ready to synchronize with DataBase';
  }

  // Global Expiry Notification Banner
  const banner = document.getElementById('globalExpiryBanner');
  if (banner) {
    if (expired) {
      banner.style.display = 'flex';
      banner.className = 'license-banner';
      banner.innerHTML = `
        <div>
          <b>⚠️ Subscription / Trial Expired (${esc(expDate)}):</b>
          Important features (OMR Camera Scanner, Multi-Sheet Excel/PDF Exports, and DataBase Cloud Sync) are currently disabled.
          Please pay <b>₱${amt}</b> via <b>GCash (${esc(data.license.merchantGcash)})</b> to restore full functionality.
        </div>
        <div style="display:flex;gap:8px;flex-wrap:wrap">
          <button class="success" onclick="openGCashActivationModal()">💳 Pay via GCash &amp; Activate</button>
          
        </div>
      `;
    } else {
      banner.style.display = 'none';
    }
  }

  // Populate License & Sync Form fields
  const setVal = (id, v) => { const el = document.getElementById(id); if (el && document.activeElement !== el) el.value = v ?? ''; };
  setVal('devRawHardwareInput', data.license.rawHardwareId);
  setVal('licExpiryDate', data.license.expiryDate);
  setVal('licRequiredAmount', data.license.requiredAmount);
  setVal('licMerchantGcash', data.license.merchantGcash);
  setVal('licMerchantName', data.license.merchantName);
  setVal('licAdminSecret', data.license.adminSecret);
  setVal('licStatusDisplay', pro
    ? `ACTIVATED (GCash Ref: ${data.license.gcashRefNo || 'VERIFIED'})`
    : (expired ? `EXPIRED on ${expDate} — Payment Required (₱${amt})` : `Active Trial (Expires ${expDate})`));

  setVal('gsWebAppUrl', data.googleSync.webAppUrl || DEFAULT_GOOGLE_APPS_SCRIPT_URL);
  setVal('gsUserAccount', data.googleSync.userAccount);
  setVal('gsSheetName', data.googleSync.sheetName || 'UserConfigs');
  setVal('gsAutoSyncEnabled', data.googleSync.autoSyncEnabled === false ? 'false' : 'true');
  setVal('gsLastSyncStatus', data.googleSync.lastSync || 'Not yet synchronized');
}

function enforceActiveLicense(featureName) {
  if (!isLicenseExpired()) return true;
  const amt = Number(data.license.requiredAmount || 198).toFixed(2);
  toast(`Feature locked: ${featureName}. Please pay ₱${amt} via GCash to unlock.`);
  openGCashActivationModal(featureName);
  return false;
}

function updateLicenseExpiryDate() {
  data.license.expiryDate = document.getElementById('licExpiryDate')?.value || data.license.expiryDate;
  data.license.requiredAmount = Number(document.getElementById('licRequiredAmount')?.value || 198);
  data.license.merchantGcash = (document.getElementById('licMerchantGcash')?.value || '').trim();
  data.license.merchantName = (document.getElementById('licMerchantName')?.value || '').trim();
  data.license.adminSecret = (document.getElementById('licAdminSecret')?.value || 'EXAMPRO2026').trim();
  save();
  renderLicenseUI();
  scheduleAutoCloudSync();
  toast('License & GCash merchant settings saved');
}

function simulateExpiredLicense() {
  const yesterday = new Date();
  yesterday.setDate(yesterday.getDate() - 1);
  data.license.isActivated = false;
  data.license.expiryDate = yesterday.toISOString().slice(0, 10);
  save();
  renderLicenseUI();
  toast('Simulated expired state — premium features are now locked');
}

function extendTrial7Days() {
  data.license.expiryDate = defaultExpiryISO(7);
  save();
  renderLicenseUI();
  scheduleAutoCloudSync();
  toast('Trial extended by 7 days');
}

async function computeExpectedActivationKey(deviceHash, gcashRef) {
  const secret = (data.license.adminSecret || 'EXAMPRO2026').trim();
  const cleanRef = String(gcashRef || '').replace(/\s+/g, '').toUpperCase();
  const fullHash = await sha256Hex(`${deviceHash}::${cleanRef}::${secret}`);
  return fullHash.slice(0, 16).match(/.{1,4}/g).join('-');
}

function copyMerchantGCashNumber() {
  const num = (data.license.merchantGcash || '0968-704-2059').trim();
  navigator.clipboard?.writeText(num);
  toast('Merchant GCash Number copied: ' + num);
}

// Auto-formats 16-character activation key as XXXX-XXXX-XXXX-XXXX while typing or pasting
function formatActivationKeyInput(inp) {
  if (!inp) return;
  const cleaned = inp.value.toUpperCase().replace(/[^A-F0-9]/g, '').slice(0, 16);
  const parts = cleaned.match(/.{1,4}/g);
  inp.value = parts ? parts.join('-') : '';
}

async function openGCashActivationModal(blockedFeature = '') {
  const hash = await recomputeDeviceHash(false);
  const shortId = hash.slice(0, 12);
  const amt = Number(data.license.requiredAmount || 198).toFixed(2);
  const gcashNum = esc(data.license.merchantGcash || '0968-704-2059');
  const gcashName = esc(data.license.merchantName || 'Exam Analyzer Academic Solutions');

  openModal('Easy 3-Step GCash Payment & Instant Activation', `
    ${blockedFeature ? `<div class="data-safety-banner"><b>Action Required:</b> <b>${esc(blockedFeature)}</b> is currently paused because your trial/subscription ended on <b>${esc(data.license.expiryDate)}</b>. Complete the 3 quick steps below to unlock everything immediately.</div>` : ''}

    <div class="gcash-card">
      <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px">
        <div>
          <div style="font-size:11.5px;opacity:0.9;font-weight:700">STEP 1 • SEND PAYMENT VIA GCASH EXPRESS SEND</div>
          <div class="gcash-num">${gcashNum}</div>
          <div style="font-size:13px">${gcashName} • Amount: <b>PHP ₱${amt}</b></div>
        </div>
        <button type="button" style="background:#ffffff;color:#0055b8;font-weight:800" onclick="copyMerchantGCashNumber()">📋 Copy GCash #</button>
      </div>
      <div style="margin-top:8px;font-size:12px;background:rgba(255,255,255,0.16);padding:6px 10px;border-radius:6px">
        Optional GCash Note / Reference Tag: <b>${esc(shortId)}</b>
      </div>
    </div>

    <div class="field" style="margin-top:10px">
      <div style="display:flex;justify-content:space-between;align-items:center">
        <label>Your Device User ID</label>
        <button type="button" class="secondary" style="padding:4px 10px;font-size:11.5px" onclick="copyShortDeviceHash()">📋 Copy User ID</button>
      </div>
      <div class="hash-box">${esc(shortId)}</div>
    </div>

    <div class="formgrid" style="margin-top:12px;grid-template-columns:1fr 1fr">
      <div class="field">
        <label>Step 2 • Enter GCash 13-Digit Reference No.</label>
        <input id="actGcashRef" inputmode="numeric" placeholder="e.g. 9012345678901" value="${escAttr(data.license.gcashRefNo || '')}">
      </div>
      <div class="field">
        <label>Step 3 • Enter Activation Key (Auto-Formatted)</label>
        <input id="actLicenseKey" maxlength="19" placeholder="XXXX-XXXX-XXXX-XXXX" oninput="formatActivationKeyInput(this)">
      </div>
    </div>

    <div class="toolbar" style="margin-top:14px">
      <button class="success" onclick="verifyAndActivateGCash()">✅ Verify &amp; Activate Full Functions</button>
      ${developerSectionUnlocked ? `<button type="button" class="secondary" onclick="fillDemoActivationKey()">🔑 Generate Key (Developer)</button>` : ''}
      <button type="button" class="secondary" onclick="checkRemoteLicenseAndAutoSync(true)">🔄 Check Cloud Approval</button>
    </div>
    <p class="small muted">Once verified, all OMR scanning, multi-sheet Excel/PDF exports, and automated DataBase cloud backups unlock immediately.</p>

    <!-- SECTION 4: GCASH PAYMENT & ACTIVATION GUIDE -->
    <div class="gcash-guide-box" id="gcash-payment">
      <h4>How to Pay via GCash &amp; Activate Full Functionality</h4>
      <p style="margin:0 0 10px">When the configured <b>Feature Expiry Date</b> passes, the system displays a top notification banner and disables premium modules (<b>OMR Camera Scanning</b>, <b>Multi-Sheet Excel &amp; PDF Exports</b>, and <b>DataBase Cloud Sync</b>) until renewal payment is completed.</p>

      <h5><span class="gcash-step-badge">Step 1</span> Copy Your Device User ID</h5>
      <p style="margin:0 0 8px">In <b>ExamChecker Web App</b>, click <b>💳 Pay via GCash &amp; Activate</b> on the expiry alert banner and copy your <b>Device User ID</b>.</p>

      <h5><span class="gcash-step-badge">Step 2</span> Send Payment via GCash App</h5>
      <ol>
        <li>Open the <b>GCash</b> app on your smartphone and tap <b>Send &rarr; Express Send</b>.</li>
        <li>Enter the official <b>Merchant GCash Number</b> shown in the activation dialog (default: <code>0968-704-2059</code>) and verify the account name.</li>
        <li>Enter the exact <b>Required Renewal Fee</b> (default: <code>₱198.00</code>).</li>
        <li>In the optional <i>Message</i> field, paste the first 12 characters of your <b>Device User ID</b> so the administrator can match your payment.</li>
        <li>Confirm the transaction and note your <b>13-digit GCash Reference Number</b> from the digital receipt.</li>
      </ol>

      <h5><span class="gcash-step-badge green">Step 3</span> Enter Reference Number &amp; Activation Key</h5>
      <ol>
        <li>Return to the <b>GCash Payment &amp; Full-Function Activation</b> modal in the app.</li>
        <li>Type your <b>GCash 13-Digit Reference Number</b> into the Reference box.</li>
        <li>Enter the <b>16-character Activation Key</b> (<code>XXXX-XXXX-XXXX-XXXX</code>) issued for your Device User ID and GCash Reference (administrators testing locally can also click <i>🔑 Generate Key for Entered GCash Ref</i>).</li>
        <li>Click <b>✅ Verify Payment &amp; Activate Full Functions</b>. All OMR scanner, export, and DataBase sync features will unlock immediately.</li>
      </ol>

      <div class="gcash-guide-warn">
        <b>Important Tip:</b> After activating your license, click <b>☁️ Sync Device User ID &amp; Datasets to DataBase</b> once so your <code>ACTIVE</code> status and GCash Reference Number are permanently backed up in your <b>DataBase</b> server.
      </div>
    </div>
  `);
}

async function fillDemoActivationKey() {
  const ref = document.getElementById('actGcashRef')?.value.trim();
  if (!ref || ref.length < 6) {
    toast('Enter your GCash Reference Number first');
    return;
  }
  const hash = data.license.deviceHash || await recomputeDeviceHash(false);
  const key = await computeExpectedActivationKey(hash, ref);
  document.getElementById('actLicenseKey').value = key;
  toast('Activation key generated for Reference #' + ref);
}

async function verifyAndActivateGCash() {
  const ref = (document.getElementById('actGcashRef')?.value || '').trim();
  const enteredKey = (document.getElementById('actLicenseKey')?.value || '').trim().toUpperCase();
  if (!ref || ref.length < 6) {
    toast('Please enter a valid GCash Reference Number');
    return;
  }
  const hash = data.license.deviceHash || await recomputeDeviceHash(false);
  const expectedKey = await computeExpectedActivationKey(hash, ref);
  if (enteredKey !== expectedKey) {
    toast('Invalid Activation Key for this Device SHA-256 User ID and GCash Reference');
    return;
  }

  data.license.isActivated = true;
  data.license.gcashRefNo = ref;
  data.license.activatedAt = new Date().toISOString();
  save();
  closeModal();
  renderLicenseUI();
  toast('🎉 Full functionality activated! Thank you for your GCash payment.');
  if (data.googleSync.webAppUrl) {
    await syncToGoogleSheets(true);
  }
}

function buildGoogleSheetUserPayload() {
  return {
    action: 'UPSERT_USER_CONFIG',
    timestamp: new Date().toISOString(),
    deviceSha256Hash: data.license.deviceHash,
    devicePlatform: data.license.platformLabel,
    userAccount: (document.getElementById('gsUserAccount')?.value || data.googleSync.userAccount || '').trim(),
    sheetName: (document.getElementById('gsSheetName')?.value || data.googleSync.sheetName || 'UserConfigs').trim(),
    licenseStatus: {
      isActivated: data.license.isActivated,
      expiryDate: data.license.expiryDate,
      requiredAmount: data.license.requiredAmount,
      gcashRefNo: data.license.gcashRefNo,
      activatedAt: data.license.activatedAt
    },
    datasets: {
      answerKeyAndExamConfig: {
        exam: data.exam,
        competencies: data.competencies,
        answerKey: data.key
      },
      schoolLetterheadAndHeader: data.letterhead,
      masteryClassificationThresholds: data.thresholds
    }
  };
}

function previewGoogleSheetPayload() {
  const payload = buildGoogleSheetUserPayload();
  openModal('DataBase Sync JSON Payload (Device SHA-256 User ID & User Datasets)', `
    <p class="small muted">This exact JSON payload is transmitted directly to your DataBase backend endpoint, indexed by your <b>Device SHA-256 User ID</b> and <b>User Account</b>:</p>
    <pre style="background:#0f172a;color:#e2e8f0;padding:12px;border-radius:8px;max-height:420px;overflow:auto;font-size:12px">${esc(JSON.stringify(payload, null, 2))}</pre>
  `);
}

async function syncToGoogleSheets(silent = false) {
  if (!enforceActiveLicense('DataBase Cloud Sync')) return;
  await recomputeDeviceHash(false);

  const url = (document.getElementById('gsWebAppUrl')?.value || data.googleSync.webAppUrl || DEFAULT_GOOGLE_APPS_SCRIPT_URL).trim();
  const userAcc = (document.getElementById('gsUserAccount')?.value || data.googleSync.userAccount || '').trim();
  const sheetName = (document.getElementById('gsSheetName')?.value || data.googleSync.sheetName || 'UserConfigs').trim();

  data.googleSync.webAppUrl = url;
  data.googleSync.userAccount = userAcc;
  data.googleSync.sheetName = sheetName;
  save();

  if (!url) {
    if (!silent) toast('Paste your Database Script Web App URL first (see Guide)');
    return;
  }

  const syncCard = document.getElementById('userFriendlySyncCard');
  if (syncCard) syncCard.textContent = 'Syncing to DataBase...';

  const payload = buildGoogleSheetUserPayload();
  try {
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify(payload)
    });
    const text = await res.text();
    let parsed = {};
    try { parsed = JSON.parse(text); } catch (e) {}
    if (parsed.status === 'error') throw new Error(parsed.message || 'Database Script error');

    if (typeof parsed.totalRegisteredUsers === 'number') {
      updateRegisteredUserCountUI(parsed.totalRegisteredUsers);
    } else {
      fetchRegisteredDatabaseUserCount(false);
    }

    data.googleSync.lastSync = 'Synced on ' + new Date().toLocaleString();
    save();
    renderLicenseUI();
    if (!silent) toast('Device User ID & all 3 configuration datasets saved to DataBase!');
  } catch (err) {
    console.error(err);
    data.googleSync.lastSync = 'Sync failed: ' + err.message;
    save();
    renderLicenseUI();
    if (!silent) toast('DataBase sync failed. Check Database Script Web App URL & permissions.');
  }
}

async function loadFromGoogleSheets() {
  if (!enforceActiveLicense('DataBase Cloud Pull')) return;
  const hash = await recomputeDeviceHash(false);
  const url = (document.getElementById('gsWebAppUrl')?.value || data.googleSync.webAppUrl || DEFAULT_GOOGLE_APPS_SCRIPT_URL).trim();
  const sheetName = (document.getElementById('gsSheetName')?.value || data.googleSync.sheetName || 'UserConfigs').trim();
  if (!url) {
    toast('Paste your Database Script Web App URL first');
    return;
  }

  try {
    const queryUrl = `${url}${url.includes('?') ? '&' : '?'}action=GET_USER_CONFIG&deviceSha256Hash=${encodeURIComponent(hash)}&sheetName=${encodeURIComponent(sheetName)}`;
    const res = await fetch(queryUrl);
    const json = await res.json();
    if (json.status !== 'ok' || !json.datasets) {
      toast(json.message || 'No saved record found in DataBase for this Device SHA-256 User ID');
      return;
    }

    const ds = json.datasets;
    if (ds.answerKeyAndExamConfig) {
      if (ds.answerKeyAndExamConfig.exam) data.exam = ds.answerKeyAndExamConfig.exam;
      if (ds.answerKeyAndExamConfig.competencies) data.competencies = ds.answerKeyAndExamConfig.competencies;
      if (ds.answerKeyAndExamConfig.answerKey) data.key = ds.answerKeyAndExamConfig.answerKey;
    }
    if (ds.schoolLetterheadAndHeader) {
      data.letterhead = { ...DEFAULT_LETTERHEAD, ...ds.schoolLetterheadAndHeader };
    }
    if (ds.masteryClassificationThresholds) {
      data.thresholds = { ...defaultThresholds, ...ds.masteryClassificationThresholds };
    }
    if (json.licenseStatus && json.licenseStatus.isActivated) {
      data.license.isActivated = true;
      data.license.gcashRefNo = json.licenseStatus.gcashRefNo || data.license.gcashRefNo;
    }
    if (typeof json.totalRegisteredUsers === 'number') {
      updateRegisteredUserCountUI(json.totalRegisteredUsers);
    }

    normalize();
    loadExamForm();
    loadLetterheadForm();
    refreshAll();
    data.googleSync.lastSync = 'Pulled on ' + new Date().toLocaleString();
    save();
    renderLicenseUI();
    toast('Restored Answer Key, Letterhead, and Thresholds from DataBase!');
  } catch (err) {
    console.error(err);
    toast('Failed to fetch user datasets from DataBase');
  }
}

// Automatically re-sync with DataBase when internet connection is restored
window.addEventListener('online', () => {
  if (data && data.googleSync && data.googleSync.webAppUrl) {
    checkRemoteLicenseAndAutoSync(false);
  }
});

load();
loadExamForm();
loadLetterheadForm();
initCookieConsentPrompt();
recomputeDeviceHash(false).then(async () => {
  renderLicenseUI();
  if (data.googleSync.webAppUrl) {
    await autoRegisterDeviceUserId();
    await checkRemoteLicenseAndAutoSync(false);
    await fetchRegisteredDatabaseUserCount(false);
  }
});
refreshAll();
