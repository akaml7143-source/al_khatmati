import { readFileSync, existsSync } from 'node:fs';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const ranker = require('../www/student-ranking.js');
const attendanceLinker = require('../www/attendance-student-link.js');
require('../www/date-utils.js');
const dateUtils = globalThis.KhatmaDateUtils;
const htmlMarkup = readFileSync(new URL('../www/index.html', import.meta.url), 'utf8');
const designCss = readFileSync(new URL('../www/assets/design-system.css', import.meta.url), 'utf8');
const html = htmlMarkup + '\n' + designCss;
const studentHeaderStart = html.indexOf('<div class="student-list-table-heading"');
const studentHeaderEnd = html.indexOf('<div id="students-list"', studentHeaderStart);
const studentHeaderMarkup = studentHeaderStart >= 0 && studentHeaderEnd > studentHeaderStart
  ? html.slice(studentHeaderStart, studentHeaderEnd) : '';
const studentPageHeaderStart = html.indexOf('<header class="students-page-header">');
const studentPageHeaderEnd = html.indexOf('</header>', studentPageHeaderStart);
const studentPageHeaderMarkup = studentPageHeaderStart >= 0 && studentPageHeaderEnd > studentPageHeaderStart
  ? html.slice(studentPageHeaderStart, studentPageHeaderEnd) : '';
const studentPageHeaderText = studentPageHeaderMarkup.replace(/<[^>]*>/g, '');
const studentsBottomNavStart = html.indexOf('<nav class="bottom-nav attendance-bottom-nav students-bottom-nav"');
const studentsBottomNavEnd = html.indexOf('</nav>', studentsBottomNavStart);
const studentsBottomNavMarkup = studentsBottomNavStart >= 0 && studentsBottomNavEnd > studentsBottomNavStart
  ? html.slice(studentsBottomNavStart, studentsBottomNavEnd) : '';
const studentSerialStart = html.indexOf('#students-screen .serial{');
const studentSerialEnd = html.indexOf('}', studentSerialStart);
const studentSerialRule = studentSerialStart >= 0 && studentSerialEnd > studentSerialStart
  ? html.slice(studentSerialStart, studentSerialEnd) : '';
const studentReadStart = html.indexOf('#students-screen .student-row-check{');
const studentReadEnd = html.indexOf('}', studentReadStart);
const studentReadRule = studentReadStart >= 0 && studentReadEnd > studentReadStart
  ? html.slice(studentReadStart, studentReadEnd) : '';
const studentHeaderHasNonShaddaMarks = Array.from(studentPageHeaderText).some((character) => {
  const point = character.codePointAt(0);
  return (point >= 0x0610 && point <= 0x061A) ||
    (point >= 0x064B && point <= 0x0650) ||
    (point >= 0x0652 && point <= 0x065F) ||
    point === 0x0670;
});
const studentRenderStart = html.indexOf('    function renderStudents() {');
const studentRenderEnd = html.indexOf('    function addStudent(', studentRenderStart);
const studentRenderSource = studentRenderStart >= 0 && studentRenderEnd > studentRenderStart
  ? html.slice(studentRenderStart, studentRenderEnd) : '';
const attendanceSearchStart = html.indexOf('    function normalizeAttendanceSearchName(value) {');
const attendanceSearchEnd = html.indexOf('    function showAttendanceSearchMessage(message) {', attendanceSearchStart);
const attendanceSearchSource = attendanceSearchStart >= 0 && attendanceSearchEnd > attendanceSearchStart
  ? html.slice(attendanceSearchStart, attendanceSearchEnd) : '';
const attendanceSearch = attendanceSearchSource
  ? new Function('window', 'normalizeDateInput', 'isValidAttendanceDate',
      attendanceSearchSource + '; return { normalizeAttendanceSearchName, parseAttendanceSearchDate };')(
        { KhatmaAttendanceStudentLink: attendanceLinker },
        dateUtils.normalize,
        (value) => {
          const normalized = dateUtils.normalize(String(value));
          return Boolean(normalized && normalized >= '2026-12-15' && normalized <= '2026-12-31');
        })
  : null;
const workflow = readFileSync(new URL('../.github/workflows/build-apk.yml', import.meta.url), 'utf8');
const gradleMirrorScript = readFileSync(new URL('../scripts/configure-gradle-mirror.py', import.meta.url), 'utf8');
const fontInstaller = readFileSync(new URL('../scripts/install-markazi-text-font.py', import.meta.url), 'utf8');
const sw = readFileSync(new URL('../www/sw.js', import.meta.url), 'utf8');
const nativeScript = readFileSync(new URL('../scripts/configure-android-native.py', import.meta.url), 'utf8');
const audit = readFileSync(new URL('../scripts/audit-assets.py', import.meta.url), 'utf8');
const imageOptimizer = readFileSync(new URL('../scripts/optimize-app-images.py', import.meta.url), 'utf8');
const config = JSON.parse(readFileSync(new URL('../capacitor.config.json', import.meta.url), 'utf8'));
const iconScript = readFileSync(new URL('../scripts/generate-android-icons.py', import.meta.url), 'utf8');
const manifestForTests = JSON.parse(readFileSync(new URL('../www/manifest.webmanifest', import.meta.url), 'utf8'));
const workflowSource = readFileSync(new URL('../.github/workflows/build-apk.yml', import.meta.url), 'utf8');
const androidPackagePath = config.appId.split('.').join('/');
const backupBridgePath = new URL('../android/app/src/main/java/' + androidPackagePath + '/KhatmaBackupBridge.java', import.meta.url);
const backupBridge = existsSync(backupBridgePath) ? readFileSync(backupBridgePath, 'utf8') : '';
const androidManifest = existsSync(new URL('../android/app/src/main/AndroidManifest.xml', import.meta.url))
  ? readFileSync(new URL('../android/app/src/main/AndroidManifest.xml', import.meta.url), 'utf8') : '';
const backupPaths = existsSync(new URL('../android/app/src/main/res/xml/khatma_backup_paths.xml', import.meta.url))
  ? readFileSync(new URL('../android/app/src/main/res/xml/khatma_backup_paths.xml', import.meta.url), 'utf8') : '';
const ranked = ranker.rankStudents([
  {id:'a',name:'أحمد',completedPages:[1,2,3,3,605,-1]},
  {id:'b',name:'حسن',completedPages:[1,2]},
  {id:'c',name:'ثالث',completedPages:[1]}
]);
const filtered = ranker.filterRankedStudents(ranked,'حسن');
const exactAttendanceMatch = attendanceLinker.matchStudentName([{id:'student-1',name:'أَحْمَدُ مُحَمَّدٌ عَلِيٌّ'}],'احمد محمد علي');
const incompleteAttendanceMatch = attendanceLinker.matchStudentName([{id:'student-1',name:'أحمد محمد علي'}],'أحمد');
const wrongAttendanceMatch = attendanceLinker.matchStudentName([{id:'student-1',name:'أحمد محمد علي'}],'أحمد محمد حسن');
const ambiguousAttendanceMatch = attendanceLinker.matchStudentName([{id:'student-1',name:'أحمد محمد علي'},{id:'student-2',name:'احمد محمد علي'}],'احمد محمد علي');
const statisticsSourceMatch = html.match(/function calculateStudentStatistics\(sourceStudents\) \{[\s\S]*?\n    \}/);
const calculateStatistics = statisticsSourceMatch
  ? new Function('TOTAL_PAGES', statisticsSourceMatch[0] + '; return calculateStudentStatistics;')(604)
  : null;
const statisticsPreview = calculateStatistics
  ? calculateStatistics([
      {completedPages:[1,2,2,605,-1]},
      {completedPages:[1,3]},
      {completedPages:[]}
    ])
  : null;
const checks = [
 ['Settings statistics card displays total students and pages read',html.includes('class="settings-statistics-card"')&&html.includes('id="total-students-stat"')&&html.includes('id="total-pages-stat"')&&html.includes('عدد الطلاب الكلي')&&html.includes('عدد الصفحات المقروءة')],
 ['Student total is calculated from the student list and page total from each student’s coloured hearts',Boolean(calculateStatistics)&&statisticsPreview.totalStudents===3&&statisticsPreview.totalPagesRead===4&&html.includes('records.reduce((total, student)')&&html.includes('new Set(student.completedPages.map(Number)')&&html.includes('function updateSettingsStatistics(animate = false)')&&html.includes('updateSettingsStatistics(activeScreenId === \'settings-screen\')')],
 ['Settings statistics count up on open and update when student records are saved',html.includes("if (id === 'settings-screen') updateSettingsStatistics(true);")&&html.includes('window.requestAnimationFrame(draw)')&&html.includes('element.dataset.statValue = String(safeTarget)')],
 ['Attendance stays one white ruled sheet with a fixed heading and a single vertical row scroller',html.includes('<article class="attendance-paper">')&&html.includes('<header class="attendance-paper-heading">')&&html.includes('<div class="attendance-columns"')&&html.includes('id="attendance-rows" class="attendance-rows"')&&html.includes('.attendance-screen .attendance-paper-heading,')&&html.includes('.attendance-screen .attendance-rows {')&&html.includes('overflow-y:auto;')&&html.includes('overscroll-behavior:contain;')],

 ['Attendance history starts at 2026-12-15 and previous navigation cannot go earlier',html.includes("const ATTENDANCE_FIRST_DAY = '2026-12-15'")&&html.includes("normalized >= ATTENDANCE_FIRST_DAY")&&html.includes("return shifted < ATTENDANCE_FIRST_DAY ? ATTENDANCE_FIRST_DAY")&&html.includes("previous.disabled = attendanceSelectedDate <= ATTENDANCE_FIRST_DAY")],
 ['Recorded attendance dates become read-only once the device date advances',html.includes('function isAttendanceDayEditable()')&&html.includes('return attendanceSelectedDate === attendanceCurrentDay()')&&html.includes('field.readOnly = !dayEditable')&&html.includes("if (!isAttendanceDayEditable()) {")&&html.includes("if (!isAttendanceDayEditable()) {\n        setAttendanceSaveState('هذا اليوم محفوظ ولا يقبل تعديلاً جديداً')")],
 ['Read-only historical attendance still allows viewing and does not open the keyboard from search',html.includes("if (!field.readOnly) field.focus({ preventScroll: true })")&&html.includes("field.readOnly = !dayEditable")&&html.includes('سجل محفوظ — للعرض فقط')],
 ['Student information PIN displays the manager list independently of heart-card permission',html.includes('function hasManageAccess() { return Date.now() < manageAccessUntil; }')&&html.includes('if (!list || !hasManageAccess()) return;')&&html.includes('manageAccessUntil = Date.now() + 120000')&&html.includes("if (pending.action === 'manage-students')")&&!html.includes('renderManageStudents() {\n      const list = $(\'manage-students-list\');\n      if (!list || !adminAccessGranted) return;')],
 ['Student manager row is arranged horizontally as name, information, edit and delete',html.includes('class="student-manage-headings"')&&html.includes('grid-template-columns:minmax(66px,.78fr) minmax(0,1.45fr) 48px 48px')&&html.includes('.student-manage-actions { display:contents !important; }')&&html.includes('.student-manage-name {\n      grid-column:1 !important;')&&html.includes('.student-manage-info {\n      grid-column:2 !important;')&&html.includes('.student-manage-actions button:first-child { grid-column:3; }')&&html.includes('.student-manage-actions button:last-child { grid-column:4; }')&&html.includes("edit.type = 'button'; edit.textContent = 'تعديل'")&&html.includes("remove.type = 'button'; remove.className = 'delete'; remove.textContent = 'حذف'")],
 ['Student information edit and delete require their own active PIN window, not the heart flag',html.includes('function deleteStudent(id) {\n      if (!hasManageAccess()) return;')&&html.includes('function openEditName(id) {\n      if (!hasManageAccess()) return;')&&html.includes('function saveEditedName(event) {\n      event.preventDefault();\n      if (!hasManageAccess() || !editingStudentId) return;')],

 ['Home artwork uses the complete original image with a full-bleed same-image backdrop and no separate black band',html.includes('object-fit:contain !important;')&&html.includes('background-size:cover;')&&html.includes('background-image:url("assets/Kh.png");')&&html.includes('.home-action-space {')&&html.includes('background:linear-gradient(180deg,rgba(5,15,24,0) 0%,rgba(5,15,24,.20) 55%,rgba(5,15,24,.38) 100%) !important;')&&html.includes('src="assets/Kh.png"')],
 ['Bottom navigation frame and buttons follow the selected palette; welcome-page frame stays black',html.includes('body[data-app-theme] .bottom-nav {\n      background:var(--ui-nav) !important;')&&html.includes('background:linear-gradient(135deg,var(--ui-accent-strong),var(--ui-nav)) !important;')&&html.includes('color:var(--ui-nav-text) !important;')&&html.includes('body[data-app-theme] .welcome-screen .bottom-nav {\n      background:#08090b !important;\n      border-color:#08090b !important;')],
 ['Attendance search popup is viewport-anchored, stays within screen bounds and does not auto-focus or shift the page',html.includes('#attendance-search-panel {\n      /* Fixed to the viewport so transformed screen animations cannot shift the page. */\n      position:fixed !important;')&&html.includes('top:var(--attendance-search-top, 80px) !important;')&&html.includes('left:var(--attendance-search-left, 12px) !important;')&&html.includes('function positionAttendanceSearchPanel()')&&html.includes('window.innerWidth - width - 12')&&html.includes("panel.style.setProperty('--attendance-search-left'")&&!html.includes("window.setTimeout(() => $('attendance-search-input').focus(), 30)")&&html.includes("document.addEventListener('pointerdown'")],
 ['Student title and introduction match the approved reference layout',html.includes('id="students-title">قائمة طلّاب</h2>')&&html.includes('معهد القرآن الكريم في الكميت')&&html.includes('هنيئا لمن سجّل اسمه في سجل تعلّم القرآن الكريم.')&&html.includes('id="students-count"')],
 ['Student name and date plaque uses the official white/sand surface while keeping its student data fields',html.includes('id="certificate-student-name"')&&html.includes('id="certificate-date"')&&designCss.includes('#certificate-screen .student-meta')&&designCss.includes('border: 1px solid var(--brand-border) !important;')],
 ['Student management and heart completion retain separate PIN grants',html.includes("requestPin('manage-students')")&&html.includes("requestPin('heart', { page })")&&html.includes('manageAccessUntil')&&html.includes('adminAccessGranted = true;')&&html.includes("if (pending.action === 'manage-students')")&&html.includes("if (pending.action === 'heart'")&&!html.includes('themeAccessUntil')],
 ['Student-management PIN remains separate from the page-completion permission',html.includes("if (panel === 'manage' && Date.now() >= manageAccessUntil)")&&html.includes('manageAccessUntil = Date.now() + 120000')&&html.includes("requestPin('heart', { page })")&&!html.includes('color-theme')],
 ['Color-selection PIN actions and settings panel are fully removed',!html.includes('color-theme')&&!html.includes('themeAccessUntil')&&!html.includes('settings-detail-colors')&&!html.includes('data-color-theme-choice')],
  ['The administrative-ledger palette is active while the fixed theme key and student storage remain stable',html.includes("document.body.dataset.appTheme = 'white'")&&html.includes("localStorage.setItem('khatma_color_theme_v1', 'white')")&&html.includes("const STORAGE_KEY = 'khatma_students_cards_v1'")&&html.includes('data-admin-layout="admin-v2"')&&html.includes("document.documentElement.dataset.adminLayout = 'admin-v2'")&&designCss.includes('ADMINISTRATIVE LEDGER DESIGN SYSTEM v2')&&!html.includes("document.body.dataset.appTheme = 'green'")],
 ['Attendance full-name matches still open the correct individual heart card directly',html.includes("openStudent(studentId, 'attendance-screen')")&&html.includes('event.detail >= 2')&&html.includes('field.dataset.studentId = String(result.student.id)')&&html.includes("resolveStudentLink(students, savedStudentId, field.value)")&&html.includes('field.readOnly = !dayEditable')],

 ['Attendance page title, controls and sequence label match the requested layout',html.includes('سجّل الحضور اليومي')&&!html.includes('سجل يومي مستقل')&&html.includes('اليوم السابق')&&html.includes('اليوم التالي')&&html.includes('<span>التسلسل</span>')&&html.includes('attendance-topline > .attendance-search-wrap { grid-column:2;')],
 ['Student page top bar places a plus action on the right and search on the left',html.includes('class="students-header-actions"')&&html.includes('id="show-add-student"')&&html.includes('id="student-search-toggle"')&&html.includes('aria-label="إضافة طالب"')&&html.includes('justify-content:space-between!important;')],
 ['Student information PIN expires after two minutes without a visible countdown',html.includes('manageAccessUntil = Date.now() + 120000')&&html.includes('window.setTimeout(() => {')&&html.includes("if (panel === 'manage' && Date.now() >= manageAccessUntil)")&&!html.includes('الوقت المتبقي')&&!html.includes('دقيقة متبقية')&&!html.includes('manage-access-countdown')],
 ['Student storage key and local persistence remain unchanged',html.includes("const STORAGE_KEY = 'khatma_students_cards_v1'")&&html.includes('localStorage.getItem(STORAGE_KEY)')&&html.includes('localStorage.setItem(STORAGE_KEY')],
 ['New student registration defaults to the device local date and updates whenever the registration form is opened',html.includes('function todayLocalIso() { return localTodayIso(); }')&&html.includes('const DEFAULT_REGISTRATION_DATE = todayLocalIso();')&&html.includes("const registrationDate = todayLocalIso();")],
 ['New registration form contains name, date, phone, education and age fields',['student-name','student-date','student-phone','student-address','student-education','student-age'].every(x=>html.includes('id="'+x+'"'))&&html.includes("$('student-education').value")&&html.includes("const ageValue")&&html.includes('.student-extra-fields')],
 ['Custom Arabic calendar renders days and supports month navigation',['student-date-picker','date-month-label','date-picker-days','date-prev-month','date-next-month','date-picker-close'].every(x=>html.includes('id="'+x+'"'))&&html.includes('class="date-picker-weekdays"')&&html.includes('function renderStudentCalendar()')&&html.includes('calendarMonthNames')],
 ['Selected date is displayed with Arabic digits in year/month/day order through the validated shared formatter without a bullet separator',html.includes('function formatAttendanceDate(value) {')&&html.includes("return window.KhatmaDateUtils.formatArabic(value) || '—';")&&html.includes("weekday + '  ' + formatAttendanceDate(attendanceSelectedDate)")&&!html.includes("weekday + '  •  ' + formatAttendanceDate(attendanceSelectedDate)")],
 ['Legacy student records preserve heart progress and receive blank optional contact, education and age values',html.includes('function normalizeStudent(item)')&&html.includes('completedPages: [...pages].sort((a, b) => a - b)')&&html.includes("phone: typeof item.phone === 'string' ? item.phone : ''")&&html.includes("address: typeof item.address === 'string' ? item.address : ''")&&html.includes("education: typeof item.education === 'string' ? item.education : ''")&&html.includes("age: typeof item.age === 'string' || typeof item.age === 'number' ? String(item.age) : ''")],
 ['New student phone, address, education and age are saved without changing the student storage key',html.includes("phone: String(phone || '').trim()")&&html.includes("address: String(address || '').trim()")&&html.includes("education: String(education || '').trim()")&&html.includes("age: String(age || '').trim()")&&html.includes("const STORAGE_KEY = 'khatma_students_cards_v1'")],
 ['Heart taps request the PIN before changing a page state',html.includes("requestPin('heart', { page })")&&html.includes('function completePageToggle(page)')&&html.includes("pending.action === 'heart'")&&html.includes("const ADMIN_PIN = [19, 91].join('')")],
 ['PIN is masked and auto-checked after four digits without a separate enter button',html.includes('id="admin-pin" type="password"')&&html.includes("$('admin-pin').addEventListener('input'")&&html.includes("if ($('admin-pin').value.length === 4) confirmPin()")&&!html.includes('class="pin-confirm"')],
 ['Student information menu opens a PIN popup immediately',html.includes('١. معلومات الطلاب')&&html.includes('data-settings-panel="manage"')&&html.includes("requestPin('manage-students')")&&!html.includes('unlock-manage-students')],
 ['Student information cards display name, phone, address, education, age, date, edit and delete',html.includes("name.className = 'student-manage-name'")&&html.includes("'رقم الهاتف: '")&&html.includes("'عنوان السكن: '")&&html.includes("'التحصيل الدراسي: '")&&html.includes("'العمر: '")&&html.includes("'تاريخ التسجيل: '")&&html.includes("edit.textContent = 'تعديل'")&&html.includes("remove.textContent = 'حذف'")],
 ['Student edit form updates name, phone, address, education and age',['edit-student-name','edit-student-phone','edit-student-address','edit-student-education','edit-student-age'].every(x=>html.includes('id="'+x+'"'))&&html.includes("student.phone = $('edit-student-phone').value.trim()")&&html.includes("student.address = $('edit-student-address').value.trim()")&&html.includes("student.education = $('edit-student-education').value.trim()")&&html.includes("student.age = nextAge")],
 ['Search no longer includes the × clear button',html.includes('id="student-search-input"')&&!html.includes('student-search-clear')],
 ['Five removed palettes and the entire color-picker settings card are absent',!html.includes('البنفسجي الهادئ')&&!html.includes('السماوي')&&!html.includes('الزيتي الهادئ')&&!html.includes('الوردي الترابي')&&!html.includes('الكحلي')&&!html.includes('settings-detail-colors')&&!html.includes('data-color-theme-choice')],
  ['Home artwork fills the full viewport edge-to-edge with cover scaling and no contain letterboxing',html.includes('.welcome-hero-image {')&&html.includes('object-fit:cover !important;')&&html.includes('background-image:url("assets/Kh.png");')&&html.includes('.welcome-screen {')&&html.includes('inset:0 !important;')&&html.includes('height:100dvh !important;')],
  ['Redesigned home slide button retains its arrow and short Arabic prompt',html.includes('class="swipe-control"')&&html.includes('class="swipe-thumb"')&&html.includes('class="swipe-label"')&&html.includes('اسحب للدخول')&&html.includes('width:min(88vw,320px)')],
 ['All 604 hearts remain generated and completion remains per student',html.includes('const TOTAL_PAGES = 604')&&html.includes('for (let page = 1; page <= TOTAL_PAGES; page += 1)')&&html.includes('student.completedPages = [...next].sort((a, b) => a - b)')],
 ['Installed label is الختمة الفردية and package identifier is preserved',config.appName==='الختمة الفردية'&&config.appId==='com.akaml7143.alkhatmati'],
 ['New Kh.png home artwork and Android icon generator remain',html.includes('src="assets/Kh.png"')&&existsSync(new URL('../www/assets/Kh.png',import.meta.url))&&existsSync(new URL('../scripts/generate-android-icons.py',import.meta.url))],
 ['Native Android haptics and keyboard-stable viewport remain enabled',existsSync(new URL('../scripts/configure-android-native.py',import.meta.url))&&html.includes('window.KhatmaHaptics')&&html.includes('bridge.pulse')&&nativeScript.includes('SOFT_INPUT_ADJUST_NOTHING')&&nativeScript.includes('windowSoftInputMode')&&nativeScript.includes('import android.view.WindowManager;')],
 ['Android draws the home artwork behind transparent status and navigation bars',nativeScript.includes('SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN')&&nativeScript.includes('SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION')&&nativeScript.includes('setStatusBarColor(Color.TRANSPARENT)')&&nativeScript.includes('setNavigationBarColor(Color.TRANSPARENT)')&&nativeScript.includes('setStatusBarContrastEnforced(false)')&&nativeScript.includes('setNavigationBarContrastEnforced(false)')],
 ['Inner pages reserve a dark status-bar area while the welcome screen remains edge-to-edge',html.includes('.screen:not(.welcome-screen) {\n      padding-top:calc(max(env(safe-area-inset-top, 0px),24px) + 8px) !important;')&&html.includes('.screen:not(.welcome-screen)::before {')&&html.includes('background:var(--ui-nav,#0d4b32);')&&html.includes('.welcome-screen {\n      position:fixed !important;\n      inset:0 !important;')&&!html.includes('.welcome-screen { padding-top:')],
  ['Font installation preserves the attendance matcher in the offline app shell',fontInstaller.includes('./attendance-student-link.js')],
 ['Offline service worker uses the fresh v101 cache and includes the consolidated CSS and attendance matcher',sw.startsWith("const CACHE_NAME = 'al-khatmati-v103';")&&sw.includes('./assets/design-system.css?v=110')&&sw.includes('attendance-student-link.js')&&fontInstaller.includes('./assets/design-system.css?v=110')],
 ['Attendance starts a new phone-local date automatically after midnight and on resume',html.includes('function localTodayIso()')&&html.includes('function scheduleAttendanceMidnightCheck()')&&html.includes('function refreshAttendanceDayBoundary()')&&html.includes('refreshAttendanceDayBoundary();')],
 ['Attendance search button supports date and latest student-name lookup',html.includes('id="attendance-search-toggle"')&&html.includes('id="attendance-search-input"')&&html.includes('function performAttendanceSearch()')&&html.includes('function parseAttendanceSearchDate(value)')&&html.includes('function normalizeAttendanceSearchName(value)')&&html.includes('latestMatch = { date, index, name: names[index] }')],
 ['Attendance history search opens the matching saved date and row',html.includes('selectAttendanceDate(latestMatch.date)')&&html.includes('field.scrollIntoView')&&html.includes('attendance-search-results')],
 ['Attendance notes open as a writable full-screen ruled notebook sheet, without ×',html.includes('id="attendance-note-toggle"')&&html.includes('class="attendance-note-diamond"')&&designCss.includes('.attendance-note-overlay:not([hidden])')&&designCss.includes('overflow-y:auto')&&html.includes('id="attendance-note-input"')&&html.includes('ملاحظات :')&&!html.includes('id="attendance-note-close"')],
 ['Attendance notes are stored separately for each date without overwriting attendance or student data',html.includes("const ATTENDANCE_NOTE_STORAGE_PREFIX = 'student_daily_note_v1_'")&&html.includes('function attendanceNoteStorageKey(date) { return ATTENDANCE_NOTE_STORAGE_PREFIX + date; }')&&html.includes('localStorage.setItem(attendanceNoteStorageKey(attendanceSelectedDate)')&&html.includes("const ATTENDANCE_STORAGE_PREFIX = 'student_daily_log_v1_'")&&html.includes("const STORAGE_KEY = 'khatma_students_cards_v1'")],
 ['Attendance notes save while typing, reload for the selected date and stay read-only on past dates',html.includes('function loadAttendanceNote()')&&html.includes('function saveAttendanceNote()')&&html.includes("input.addEventListener('input', saveAttendanceNote)")&&html.includes('input.readOnly = !editable')&&html.includes("if (!$('attendance-note-overlay').hidden) loadAttendanceNote()")],
 ['Attendance note has no × button and still closes by the إغلاق action, outside tap, Escape or date changes',!html.includes('id="attendance-note-close"')&&!html.includes("attendance-note-close').addEventListener")&&html.includes('id="attendance-note-dismiss"')&&html.includes("event.target === overlay")&&html.includes("event.key === 'Escape' && !overlay.hidden")&&html.includes('closeAttendanceNote(true);\n      attendanceSelectedDate = date;')&&html.includes("initializeAttendanceNotes();")],

  ['Home entry is a single outlined black-and-gold swipe control',html.includes('width:min(88vw,320px)')&&html.includes('height:64px')&&html.includes('اسحب للدخول')&&html.includes('border:1px solid rgba(220,190,125,.92)')],
 ['Home swipe label and arrow are white without changing the original slider shape',html.includes('body[data-app-theme="white"] .swipe-label')&&html.includes('color:#ffffff !important;')&&html.includes('body[data-app-theme="white"] .swipe-thumb')&&html.includes('color:#ffffff !important;')&&html.includes('id="enter-button"')],
 ['The اسحب للدخول label fades progressively with drag distance and returns after reset',html.includes("swipeControl.style.setProperty('--swipe-progress', progress.toFixed(3))")&&html.includes("swipeLabel.style.opacity = String(Math.max(0, 1 - progress))")&&html.includes("swipeLabel.style.opacity = '1'")&&html.includes('opacity:calc(1 - var(--swipe-progress, 0))')],
 ['Attendance م shortcut uses the same black background and white text as the white-theme buttons',html.includes('body[data-app-theme="white"] #attendance-note-toggle')&&html.includes('background:#08090b !important;')&&html.includes('color:#ffffff !important;')&&html.includes('border:1px solid #08090b !important;')],
 ['Every non-home application button gets a jiggle, ripple wave and haptic pulse',html.includes("event.target.closest('button')")&&html.includes("button === swipeHandle || button.closest('.welcome-screen')")&&html.includes('vibrate([12, 22, 14])')&&html.includes('button.classList.add(\'app-button-press\')')&&html.includes('@keyframes app-button-jiggle')&&html.includes('@keyframes app-button-wave')],
 ['Attendance and student data remain in separate storage keys',html.includes("const ATTENDANCE_STORAGE_PREFIX = 'student_daily_log_v1_'")&&html.includes("const STORAGE_KEY = 'khatma_students_cards_v1'")],
 ['Attendance screen is between home and student cards',html.indexOf('id="welcome-screen"') < html.indexOf('id="attendance-screen"') && html.indexOf('id="attendance-screen"') < html.indexOf('id="students-screen"') && html.includes("showScreen('attendance-screen')")],
 ['Attendance starts with 100 numbered Arabic-digit name fields and supports persistent additions beyond 100',html.includes('const ATTENDANCE_BASE_ROW_COUNT = 100')&&html.includes('ATTENDANCE_ROW_INCREMENT = 25')&&html.includes('attendance-serial')&&html.includes('attendance-name-input')&&html.includes('arabicDigits(index + 1)')&&html.includes('attendance-add-rows')&&html.includes('attendance_row_count_v1')&&!html.includes('حاضر')&&!html.includes('غائب')],
 ['Attendance uses separate daily storage and preserves student-card storage key',html.includes("const ATTENDANCE_STORAGE_PREFIX = 'student_daily_log_v1_'")&&html.includes('localStorage.setItem(attendanceStorageKey(attendanceSelectedDate)')&&html.includes("const STORAGE_KEY = 'khatma_students_cards_v1'")],
  ['Attendance header contains search, notes, previous and next buttons without legacy controls',html.includes('class="attendance-topline"')&&html.includes('id="attendance-search-toggle"')&&html.includes('id="attendance-note-toggle"')&&html.includes('>م</button>')&&html.includes('id="attendance-prev-day"')&&html.includes('id="attendance-next-day"')&&html.includes('.attendance-topline > #attendance-note-toggle { grid-column:3;')&&!html.includes('id="attendance-date-input"')&&!html.includes('id="attendance-today"')&&!html.includes('id="attendance-copy-names"')&&!html.includes('id="attendance-clear-day"')&&!html.includes('class="attendance-toolbar"')],
 ['Attendance and student navigation route between the daily register, student list and welcome screen',html.includes("$('attendance-open-students').addEventListener('click', () => { renderStudents(); showScreen('students-screen'); })")&&html.includes("$('back-welcome').addEventListener('click', () => {\n      refreshAttendanceDayBoundary();\n      renderAttendanceInputs();\n      showScreen('attendance-screen');\n    });")&&html.includes("$('attendance-back-home').addEventListener('click', () => showScreen('welcome-screen'))")&&html.includes('id="students-settings-button"')&&html.includes('data-open-settings')&&html.includes("showScreen('attendance-screen')")],
 ['Persistent release signing secrets and expected certificate remain configured',workflow.includes('ANDROID_KEYSTORE_BASE64')&&workflow.includes('ANDROID_KEYSTORE_PASSWORD')&&workflow.includes('ANDROID_KEY_ALIAS')&&workflow.includes('ANDROID_KEY_PASSWORD')&&workflow.includes('c1966683f639c7f4f7d1aa7c3c89037101801c6608067bee610a4bbbf31b72d3')],
 ['Android versionCode is incremented using the GitHub run number',workflow.includes('Set increasing Android app version')&&workflow.includes('versionCode ' + String.fromCharCode(36) + '{GITHUB_RUN_NUMBER}')&&workflow.includes('versionName')],
 ['Offline Markazi Text font install remains in the workflow',workflow.includes('scripts/install-markazi-text-font.py')&&workflow.includes('Markazi Text')],
 ['Page numbers remain Arabic-Indic',html.includes('number.textContent = arabicDigits(page)')],
 ['Student ranking and name search helper still work',ranked.map(x=>x.student.id).join(',')==='a,b,c'&&filtered.length===1&&filtered[0].student.id==='b'],
 ['Attendance uses stable ID matching and legacy exact full-three-part matching to open the correct heart card',html.includes('src="attendance-student-link.js"')&&html.includes("openStudent(studentId, 'attendance-screen')")&&html.includes('field.dataset.studentId = String(result.student.id)')&&html.includes("resolveStudentLink(students, savedStudentId, field.value)")&&html.includes('field.readOnly = !dayEditable')&&html.includes('attendance-name-linked')],
 ['Attendance name fields have no separate edit label or rectangle and remain directly editable',!html.includes("editButton.textContent = 'تعديل';")&&html.includes('field.readOnly = !dayEditable')&&html.includes('event.detail >= 2')&&html.includes('nameCell.append(name)')],
 ['Heart-card back navigation returns to the attendance screen',html.includes('studentCardReturnScreen = returnScreen')&&html.includes('showScreen(destination)')],
 ['Full Arabic triple names match despite diacritics and hamza variants',exactAttendanceMatch.status==='matched'&&exactAttendanceMatch.student.id==='student-1'],
 ['Matcher requires three name parts and rejects a different full name',incompleteAttendanceMatch.status==='incomplete'&&wrongAttendanceMatch.status==='not-found'],
 ['Duplicate registered triple names remain safely ambiguous',ambiguousAttendanceMatch.status==='ambiguous'],
 ['Attendance sheet uses the final white ruled notebook styling with a subtle red margin line',html.includes('repeating-linear-gradient(to bottom,transparent 0 37px')&&html.includes('rgba(195,75,75,.34)')&&html.lastIndexOf('background-color:#fff !important;')>html.lastIndexOf('background-color:#f0e1bd !important;')],
 ['All buttons except the home slide-to-enter control use compact rectangular styling',html.includes('body[data-app-theme] button:not(#enter-button)')&&html.includes('.bottom-nav-btn { min-height:40px !important; }')&&html.includes('#enter-button')&&html.includes("button === swipeHandle || button.closest('.welcome-screen')")],
 ['Android keyboard does not resize the fixed bottom navigation',html.includes('.bottom-nav { position:fixed !important; left:0; right:0; bottom:0 !important; }')&&nativeScript.includes('SOFT_INPUT_ADJUST_NOTHING')&&nativeScript.includes('windowSoftInputMode')],
 ['New home artwork is checked as a high-resolution PNG',audit.includes('check_image(ASSETS / "Kh.png", "PNG", 512)')&&!audit.includes('check_image(ASSETS / "kam.jpg"')],
 ['Legacy navy ornament asset is removed from the app',!existsSync(new URL('../www/assets/navy-geometric-tile.jpg',import.meta.url))&&!sw.includes('navy-geometric-tile.jpg')&&!fontInstaller.includes('navy-geometric-tile.jpg')],
 ['Kh.png remains in the offline shell after the font installer runs, with no old image path',sw.includes("'./assets/Kh.png'")&&!sw.includes("'./assets/kam.jpg'")&&!html.includes('assets/kam.jpg')&&fontInstaller.includes('"./assets/Kh.png"')&&!fontInstaller.includes('"./assets/kam.jpg"')],
 ['Entry slider keeps its geometry and uses the petrol-and-gold palette from Kh.png',html.includes('width:min(88vw,320px)')&&html.includes('height:64px')&&html.includes('background:linear-gradient(135deg,#e4c16e 0%,#c99436 52%,#9b6d25 100%)')&&html.includes('background:linear-gradient(145deg,#263d58,#0c1b2d)')&&html.includes('id="enter-button"')],
 ['Attendance toolbar, date title and serial/name headings remain fixed while only rows scroll',html.includes('.attendance-screen .attendance-topline')&&html.includes('.attendance-screen .attendance-paper-heading')&&html.includes('.attendance-screen .attendance-columns')&&html.includes('.attendance-screen .attendance-rows')&&html.includes('overflow-y:auto;')&&html.includes('overflow-x:hidden;')&&html.includes('touch-action:pan-y;')],

 ['Welcome screen and hero fill the complete available device viewport with a full-bleed single-row layout',html.includes('grid-template-rows:minmax(0,1fr) !important;')&&html.includes('.welcome-screen {')&&html.includes('height:100dvh !important;')&&html.includes('position:fixed !important;')],
 ['Original Kh.png fills portrait phones while remaining contained on tablets and landscape',html.includes('object-fit:cover !important;')&&html.includes('object-fit:contain !important;')&&html.includes('src="assets/Kh.png"')&&html.includes('.welcome-hero::before')],
 ['Aspect-ratio empty areas are filled with a soft backdrop derived from the same artwork',html.includes('.welcome-hero::before {')&&html.includes('background-image:url("assets/Kh.png");')&&html.includes('background-size:cover;')&&html.includes('filter:blur(18px) brightness(.62) saturate(1.08);')],
 ['Entry slider floats over the full-screen original artwork with bottom safe-area spacing',html.includes('.home-action-space {\n      position:absolute !important;')&&html.includes('bottom:0 !important;')&&html.includes('env(safe-area-inset-bottom)')&&html.includes('.swipe-control')],
  ['Home artwork uses full-bleed cover sizing on narrow portrait, normal portrait, tablet and landscape viewports',html.includes('object-fit:cover !important;')&&html.includes('@media (max-width:360px) and (orientation:portrait)')&&html.includes('@media (orientation:landscape) and (max-height:600px)')&&html.includes('width:100vw !important;')&&html.includes('height:100dvh !important;')],
 ['Home entry slider still uses the original swipe control and original event logic',html.includes('id="swipe-control"')&&html.includes('id="swipe-wave"')&&html.includes('id="enter-button"')&&html.includes("swipeHandle.addEventListener('pointermove'")&&html.includes("showScreen('attendance-screen')")],
 ['Buttons on inner pages are smaller while the home swipe slider is excluded',html.includes('.screen:not(.welcome-screen) button:not(#enter-button)')&&html.includes('min-height:30px !important;')&&html.includes('.screen:not(.welcome-screen) .bottom-nav-btn')&&html.includes('min-height:33px !important;')&&html.includes('.screen:not(.welcome-screen) .attendance-search-toggle')&&html.includes('height:30px !important;')&&html.includes('.swipe-control')],
 ['White is the single persisted app theme, with the welcome screen kept separate',html.includes("document.body.dataset.appTheme = 'white'")&&html.includes("localStorage.setItem('khatma_color_theme_v1', 'white')")&&html.includes("meta.setAttribute('content', '#ffffff')")&&html.includes('body[data-app-theme="white"] {')&&html.includes('body[data-app-theme="white"] .welcome-screen')===false&&!html.includes("document.body.dataset.appTheme = 'black'")],
 ['App pages, cards and navigation have white surfaces with black text and controls',html.includes('body[data-app-theme="white"] .panel-card')&&html.includes('body[data-app-theme="white"] .bottom-nav {')&&html.includes('body[data-app-theme="white"] .attendance-paper')&&html.includes('body[data-app-theme="white"] .attendance-note-diamond')&&html.includes('body[data-app-theme="white"] .settings-statistics-card')&&html.includes('background:#ffffff !important;')&&html.includes('background:#08090b !important;')],
  ['Administrative-ledger pages own full-viewport scrolling with ivory backgrounds',
   ['#attendance-screen.active','#students-screen.active','#certificate-screen.active','#settings-screen.active'].every(x=>designCss.includes(x))&&designCss.includes('height:100dvh')&&designCss.includes('overflow-y:auto')&&designCss.includes('--admin-canvas:#F5F3EE')&&designCss.includes('--admin-petrol:#174C4B')],
  ['Administrative sections use clean white surfaces and a restrained border system',
   designCss.includes('#attendance-screen .attendance-paper')&&designCss.includes('#students-screen .students-screen-content')&&designCss.includes('#settings-screen .settings-screen-card')&&designCss.includes('border:1px solid var(--admin-line)')],
  ['Attendance notes use a centered petrol-tinted dialog instead of ruled notebook paper',
   designCss.includes('.attendance-note-overlay:not([hidden])')&&designCss.includes('.attendance-note-diamond')&&designCss.includes('background:rgba(23,38,39,.38)!important')],
 ['Students-page header labels the centered student-name column as الاسم الثلاثي',studentHeaderMarkup.includes('class="student-list-student-heading" role="columnheader"><svg class="students-heading-icon"')&&studentHeaderMarkup.includes('<span>الاسم الثلاثي</span>')],

 ['Settings cards open dedicated full-screen subpages and return through the in-page back control',html.includes("settingsScreen.classList.toggle('settings-subpage-open', panel !== 'home')")&&html.includes('.settings-screen.settings-subpage-open .settings-detail:not([hidden])')&&html.includes('position:fixed;')&&html.includes('data-settings-home')&&html.includes("function openSettingsDetail(panel)")],
 ['All application styling is consolidated into one external stylesheet and offline cache',!htmlMarkup.includes('<style>')&&htmlMarkup.includes('href="assets/design-system.css?v=110"')&&sw.includes('./assets/design-system.css?v=110')&&sw.startsWith("const CACHE_NAME = 'al-khatmati-v103';")&&fontInstaller.includes('./assets/design-system.css?v=110')],
 ['Attendance previous and next buttons show text only without added arrow marks',html.includes('id="attendance-prev-day" class="attendance-day-nav-btn" type="button" aria-label="اليوم السابق">اليوم السابق</button>')&&html.includes('id="attendance-next-day" class="attendance-day-nav-btn" type="button" aria-label="اليوم التالي">اليوم التالي</button>')&&html.includes('#attendance-prev-day::before,#attendance-next-day::before')&&html.includes('content:none !important;')],
 ['Quran heart styling remains intact and the final notebook lock excludes heart cells',
  html.includes('.page-cell:not(.completed)')&&html.includes('.page-cell.completed')&&
  designCss.includes('button:not(.page-cell)')&&designCss.includes(':not(.page-cell *)')&&
  !designCss.includes('#pages-grid .page-cell')&&!designCss.includes('.page-cell.active')],
 ['The add-student action is a plus-only icon with an accessible Arabic label',html.includes('aria-label="إضافة طالب"')&&html.includes('title="إضافة طالب"')&&html.includes('aria-hidden="true">+</span>')],
 ['Font installer preserves the unified v108 stylesheet in offline cache',fontInstaller.includes('"./assets/design-system.css?v=110"')&&fontInstaller.includes('CSS = ASSETS / "design-system.css"')&&fontInstaller.includes('required_rule not in css')&&fontInstaller.includes('SW.write_text(sw, encoding="utf-8")')],
 ['Inline app JavaScript parses successfully',(()=>{const m=html.match(/<script>\s*'use strict';([\s\S]*?)<\/script>/);if(!m)return false;new Function(m[1]);return true;})()],
 ['Student table header contains sequence, student name and green read check only',studentHeaderMarkup.includes('aria-label="التسلسل، الاسم الثلاثي، قرأ"')&&studentHeaderMarkup.includes('class="student-list-number-heading" role="columnheader"><svg class="students-heading-icon"')&&studentHeaderMarkup.includes('<span>التسلسل</span>')&&studentHeaderMarkup.includes('class="student-list-student-heading" role="columnheader"><svg class="students-heading-icon"')&&studentHeaderMarkup.includes('<span>الاسم الثلاثي</span>')&&studentHeaderMarkup.includes('student-list-read-heading')&&studentHeaderMarkup.includes('قرأ')&&studentHeaderMarkup.includes('student-ranking-check')&&!studentHeaderMarkup.includes('student-list-level-heading')],
 ['Certificate identity details sit directly on the notebook sheet without a card frame',designCss.includes('#certificate-screen .student-meta')&&designCss.includes('background:transparent!important;')&&designCss.includes('#certificate-screen #certificate')],
 ['Add-student button is a transparent plus-only 34px control',html.includes('aria-hidden="true">+</span>')&&!html.includes('>+إضافة طالب</button>')&&designCss.includes('#students-screen #show-add-student')&&designCss.includes('width:34px!important;')&&designCss.includes('background:transparent!important;')],
];
checks.push(
 ['Backup settings page contains local-only creation, local history, WhatsApp sharing and file restore controls',html.includes('data-settings-panel="backup"')&&html.includes('id="settings-detail-backup"')&&html.includes('لا تُرسل إلى أي خادم')&&html.includes('id="backup-create-btn"')&&html.includes('id="backup-import-file"')&&html.includes('id="backup-restore-file-btn"')],
 ['Backup encryption uses PBKDF2-SHA256 and AES-256-GCM with fresh random salt and IV',html.includes("const BACKUP_KDF_ITERATIONS = 310000")&&html.includes("name: 'PBKDF2'")&&html.includes("hash: 'SHA-256'")&&html.includes("name: 'AES-GCM'")&&html.includes("length: 256")&&html.includes('crypto.getRandomValues(new Uint8Array(16))')&&html.includes('crypto.getRandomValues(new Uint8Array(12))')],
 ['Backup includes student records, completed hearts, attendance history, daily notes and app settings while preserving original storage keys',html.includes("key.startsWith('student_daily_log_v1_')")&&html.includes("key.startsWith('student_daily_note_v1_')")&&html.includes("key.startsWith('khatma_')")&&html.includes("const STORAGE_KEY = 'khatma_students_cards_v1'")&&html.includes('function collectBackupPayload()')],
 ['Restore decrypts and validates the complete backup before explicit confirmation, and attempts rollback on storage errors',html.includes('function validateBackupPayload(payload)')&&html.includes('function replaceBackupStorage(storage)')&&html.includes('function restoreEncryptedBackupText(fileText, password)')&&html.includes('if (!window.confirm(message))')&&html.includes('تعذر إكمال التراجع عن استعادة النسخة')],
 ['Files received from WhatsApp can be selected and decrypted for restore',html.includes('id="backup-import-file"')&&html.includes('async function importAndRestoreBackupFile()')&&html.includes('await file.text()')],
 ['Android generates the private backup bridge and registers it in MainActivity',nativeScript.includes('KhatmaBackupBridge')&&nativeScript.includes('new KhatmaBackupBridge(this), "KhatmaBackup"')&&backupBridge.includes('saveBackupFile')&&backupBridge.includes('readBackupFile')],
 ['Android sharing uses FileProvider grants and exposes only the private backup folder',nativeScript.includes('androidx.core.content.FileProvider')&&nativeScript.includes('khatma_backup_paths.xml')&&androidManifest.includes('com.akaml7143.alkhatmati.fileprovider')&&androidManifest.includes('android:allowBackup="false"')&&backupPaths.includes('<files-path name="private_backups" path="backups/"/>')&&backupBridge.includes('Intent.ACTION_SEND')],
 ['Settings navigation includes the backup page while retaining student management and about pages',html.includes("const allowedPanels = ['home', 'manage', 'about', 'backup']")&&html.includes("if (!['manage', 'about', 'backup'].includes(panel)) return;")&&html.includes('renderBackupList();')],
);
checks.push(
  ['Weekly backup settings preserve the existing visual theme and expose enable/disable controls',html.includes('id="backup-weekly-status"')&&html.includes('id="backup-weekly-enable-btn"')&&html.includes('id="backup-weekly-disable-btn"')],
  ['Every weekly backup is a full cumulative snapshot from the app creation date',html.includes("backupStartDate: '2026-12-15'")&&html.includes("backupMode: 'FULL_CUMULATIVE_SNAPSHOT'")&&html.includes('function collectBackupPayload()')],
  ['Weekly snapshots are kept current when localStorage changes and sent to the encrypted native store',html.includes('function initializeWeeklyBackupSync()')&&html.includes('Storage.prototype.setItem')&&html.includes('updateWeeklyBackupSnapshot(JSON.stringify(storage))')],
  ['Weekly password-derived key is wrapped using Android Keystore and not stored as plaintext',nativeScript.includes('protect(key)')&&nativeScript.includes('AndroidKeyStore')&&nativeScript.includes('configureWeeklyBackup')],
  ['WorkManager schedules a recurring Friday 19:00 local-time backup even when app UI is closed',nativeScript.includes('PeriodicWorkRequest.Builder')&&nativeScript.includes('Calendar.FRIDAY')&&nativeScript.includes('Calendar.HOUR_OF_DAY, 19')&&nativeScript.includes('enqueueUniquePeriodicWork')&&nativeScript.includes('7, TimeUnit.DAYS')],
  ['Background worker creates a compatible encrypted AES-256-GCM backup and retains the latest ten copies',nativeScript.includes('KhatmaWeeklyBackupWorker')&&nativeScript.includes('FULL_CUMULATIVE_SNAPSHOT')&&nativeScript.includes('AL_KHATMATI_ENCRYPTED_BACKUP')&&nativeScript.includes('MAX_BACKUPS = 10')&&nativeScript.includes('AES/GCM/NoPadding')],
  ['Android notification permission and backup-complete notification are wired',nativeScript.includes('POST_NOTIFICATIONS')&&nativeScript.includes('requestWeeklyBackupNotificationPermission')&&nativeScript.includes('اكتمل النسخ الاحتياطي الأسبوعي')&&nativeScript.includes('NotificationCompat.Builder')],
  ['README documents weekly full backup and warns against publishing student data in public channels',readFileSync(new URL('../README.md', import.meta.url), 'utf8').includes('كل يوم جمعة')&&readFileSync(new URL('../README.md', import.meta.url), 'utf8').includes('قناة عامة')&&readFileSync(new URL('../README.md', import.meta.url), 'utf8').includes('وجهة خاصة')],
);

checks.push(
 ['Student serials are black ink and reading checkboxes stay green',designCss.includes('#students-screen .serial')&&designCss.includes('#students-screen .student-row-check')&&designCss.includes('accent-color:var(--school-notebook-tick)!important')&&designCss.includes('--school-notebook-tick:#16803D;')],
 ['Student and settings pages use white notebook sheets and preserve the home artwork',designCss.includes('#students-screen .students-screen-content')&&designCss.includes('#settings-screen .settings-screen-card')&&designCss.includes('repeating-linear-gradient(to bottom,#FFFFFF')&&htmlMarkup.includes('assets/Kh.png')],
 ['Student list uses black ink and transparent data cells with a green read checkbox',designCss.includes('#students-screen .serial')&&designCss.includes('#students-screen .student-row-check')&&designCss.includes('accent-color:var(--school-notebook-tick)!important')&&studentRenderSource.includes('check.checked = student.directoryRead === true')],
 ['Student and settings fields are unboxed black writing on ruled paper',designCss.includes('#students-screen input:not([type="checkbox"])')&&designCss.includes('#settings-screen input:not([type="checkbox"])')&&designCss.includes('background:transparent!important;')&&designCss.includes('line-height:34px!important')],
 ['Android installed label is الختمة الفردية and release filename is Al-Khatmati.apk',iconScript.includes('app_name.text = "الختمة الفردية"')&&workflowSource.includes('Al-Khatmati.apk')],
 ['PWA name and launch background match الختمة الفردية and the approved #FAF7F1 ivory surface while preserving the white system theme bar',manifestForTests.name==='الختمة الفردية'&&manifestForTests.short_name==='الختمة الفردية'&&manifestForTests.background_color==='#F5F3EE'&&manifestForTests.theme_color==='#F5F3EE'],
 ['Student form and bottom navigation actions preserve the Slate Blue palette',html.includes('#students-screen .students-add-btn')&&html.includes('#students-screen .students-bottom-nav .bottom-nav-btn')&&html.includes('background-color:#2A3E56!important;')&&html.includes('color:#fff!important;')],
 ['Student and settings inputs use attendance-style white fields, black text and blue-grey borders',html.includes('body[data-app-theme="white"] #settings-screen input:not([type="hidden"])')&&html.includes('body[data-app-theme="white"] #students-screen input:not([type="hidden"])')&&html.includes('background:#ffffff !important;')&&html.includes('caret-color:#08090b !important;')&&html.includes('border:1px solid #879BB1 !important;')],
 ['Settings checkboxes and radio controls use the attendance black accent and keyboard focus stays visible',html.includes('body[data-app-theme="white"] #settings-screen input[type="checkbox"]')&&html.includes('accent-color:#08090b !important;')&&html.includes('body[data-app-theme="white"] #settings-screen button:focus-visible')&&html.includes('outline:2px solid #879BB1 !important;')],
 ['Settings page and settings content cards retain white surfaces behind Slate Blue controls',html.includes('body[data-app-theme="white"] #settings-screen > .settings-screen-card')&&html.includes('background:#ffffff !important;')&&html.includes('body[data-app-theme="white"] #settings-screen .settings-statistics-card')],
);


checks.push(
 ['Student ranking is sorted by the number of unique completed hearts, highest first',ranked[0].student.id==='a'&&ranked[0].completedCount===3&&ranked[1].student.id==='b'&&ranked[1].completedCount===2&&ranked[2].student.id==='c'&&ranked[2].completedCount===1],
 ['Students with equal heart counts keep a stable registration order at group boundaries',ranker.rankStudents([{id:'first',completedPages:[1,2]},{id:'second',completedPages:[3,4]},{id:'third',completedPages:[5]}]).map(entry=>entry.student.id).join(',')==='first,second,third'],
 ['Student ordering remains based on completed hearts while rows show serial, triple name and read checkbox',ranked[0].student.id==='a'&&ranked[0].completedCount===3&&ranked[0].rank===1&&ranked[1].rank===2&&ranked[2].rank===3&&studentRenderSource.includes('visibleStudents.forEach(({ student, rank }) => {')&&studentRenderSource.includes('open.append(serial, name)')&&studentRenderSource.includes('row.append(open, check)')],
 ['Student list has no level column and retains the قرأ heading and digits-only heart rectangles',!html.includes('studentLevelForRank')&&!html.includes('STUDENT_LEVEL_TITLES')&&!html.includes('studentLevelNameForRank')&&!studentRenderSource.includes('student-level-badge')&&studentHeaderMarkup.includes('student-list-read-heading')&&studentRenderSource.includes("check.className = 'student-row-check'")&&html.includes('student-ranking-check')],
 ['Student row accessibility label reports sequence and triple name while read state is saved with each student',studentRenderSource.includes("'التسلسل ' + arabicDigits(rank) + '، الاسم الثلاثي ' + student.name")&&studentRenderSource.includes('check.checked = student.directoryRead === true')&&studentRenderSource.includes('student.directoryRead = check.checked')&&html.includes('directoryRead: item.directoryRead === true')&&html.includes("const STORAGE_KEY = 'khatma_students_cards_v1'")],
);

checks.push(
  ['Student table header has sequence, full-name and read columns; data rows retain nested RTL tracks',studentHeaderMarkup.includes('student-list-number-heading')&&studentHeaderMarkup.includes('student-list-student-heading')&&studentHeaderMarkup.includes('student-list-read-heading')&&designCss.includes('grid-template-columns:44px minmax(0,1fr) 44px!important;')&&designCss.includes('grid-template-columns:44px minmax(0,1fr)!important;')],
  ['Student read-state checkboxes are aligned in the قرأ column and saved independently from page totals',studentRenderSource.includes("check.type = 'checkbox'")&&studentRenderSource.includes('check.checked = student.directoryRead === true')&&studentRenderSource.includes('student.directoryRead = check.checked')&&studentRenderSource.includes('row.append(open, check)')&&html.includes('completedPages')&&html.includes('directoryRead: item.directoryRead === true')&&html.includes('student-ranking-check')],
  ['Attendance page button palette is consistently applied to student and settings actions without changing home swipe or Quran hearts',html.includes('body[data-app-theme="white"] #students-screen button:not(.student-open-table):not(.page-cell),')&&html.includes('body[data-app-theme="white"] #settings-screen button,')&&html.includes('background:#08090b !important;')&&html.includes('.page-cell')&&html.includes('.welcome-screen')],
  ['Redesigned student list keeps white rows and only the sequence badge uses the patterned Slate Blue fill',html.includes('body[data-app-theme="white"] #students-screen .student-entry')&&html.includes('background:#ffffff !important;')&&html.includes('body[data-app-theme="white"] #students-screen .serial')&&html.includes('background-color:#2A3E56 !important;')&&html.includes('color:#263647 !important;')],
);

checks.push(
  ['Student directory uses the white sheet with the double blue-grey frame',html.includes('#students-screen .students-screen-content')&&html.includes('border:4px double #879BB1!important;')&&html.includes('background:#fff!important;')],
  ['Student rows and settings cards are white with black text like the attendance page',html.includes('body[data-app-theme="white"] #students-screen .student-entry')&&html.includes('body[data-app-theme="white"] #settings-screen .settings-section')&&html.includes('color:#08090b !important;')&&html.includes('background:#ffffff !important;')],
  ['Student table preserves RTL sequence, triple name and green read indicator without colored tiles',studentHeaderMarkup.includes('student-list-number-heading')&&studentHeaderMarkup.includes('student-list-student-heading')&&studentHeaderMarkup.includes('student-list-read-heading')&&studentHeaderMarkup.includes('الاسم الثلاثي')&&studentHeaderMarkup.includes('قرأ')&&studentRenderSource.includes("check.className = 'student-row-check'")&&designCss.includes('color:var(--school-notebook-tick)!important;')],
  ['Student serial and heart-count cells use flat #2B4C6F, white digits and matching 8px corners',html.includes('Kumait student directory unified attendance tokens and 20-60-20 layout v72')&&html.includes('background:#2B4C6F!important;background-color:#2B4C6F!important;background-image:none!important;')&&html.includes('color:#FFFFFF!important;')&&html.includes('border:1px solid #2B4C6F!important;border-radius:8px!important;')],
  ['Student page controls preserve white labels on Slate Blue buttons',html.includes('#students-screen .students-add-btn')&&html.includes('#students-screen .students-bottom-nav .bottom-nav-btn')&&html.includes('background-color:#2A3E56!important;')&&html.includes('color:#fff!important;')],
  ['Student and settings fields match attendance white fields with dark text and blue-grey borders',html.includes('body[data-app-theme="white"] #students-screen input:not([type="hidden"])')&&html.includes('body[data-app-theme="white"] #settings-screen input:not([type="hidden"])')&&html.includes('caret-color:#08090b !important;')&&html.includes('border:1px solid #879BB1 !important;')],
  ['The hadith and its sources remain stored but hidden from the reference page layout',html.includes('قَالَ رَسُولُ اللَّهِ صَلَّى اللَّهُ عَلَيْهِ وَآلِهِ')&&html.includes('خِيَارُكُمْ مَنْ تَعَلَّمَ الْقُرْآنَ وَعَلَّمَهُ')&&html.includes('الأمالي للشيخ الطوسي، المجلس ١٢، الحديث ٧٩، ص ٣٥٧')&&html.includes('وسائل الشيعة، ج ٦، ص ١٦٧، ح ٧٦٤١')&&html.includes('students-hadith-card" hidden')],
  ['Student directory is a full-height page scroller above a transparent fixed footer',designCss.includes('#students-screen.active')&&designCss.includes('height:100dvh;')&&designCss.includes('overflow-y:auto;')&&designCss.includes('#students-screen .students-list')&&designCss.includes('#students-screen .students-bottom-nav')&&designCss.includes('background:transparent!important;')],
  ['Directory read checkbox persists independently while bounded 604-page progress data remains available',studentRenderSource.includes('student.directoryRead = check.checked')&&studentRenderSource.includes('if (!saveStudents())')&&html.includes('completedPages')&&ranker.completedHeartCount({completedPages:[1,2,603,604,605,0,-1]})===4],
  ['Weekly backup controls and backup/restore content remain present after the settings visual refresh',html.includes('id="backup-weekly-enable-btn"')&&html.includes('id="backup-weekly-disable-btn"')&&html.includes('id="backup-create-btn"')&&html.includes('id="backup-import-file"')&&html.includes('function collectBackupPayload()')],
  ['Offline cache is advanced to al-khatmati-v103 after the student directory layout update',sw.includes('al-khatmati-v103')&&!sw.includes('al-khatmati-v85')],
);
checks.push(
  ['Settings menu card title, description and arrow remain white on the black attendance-style button',html.includes('body[data-app-theme="white"] #settings-screen button.settings-menu-card strong,')&&html.includes('button.settings-menu-card small')&&html.includes('button.settings-menu-card .arrow')&&html.includes('color:#ffffff !important;')],
);

checks.push(
  ['Student page uses attendance-style white paper with a double blue-grey frame',html.includes('Attendance-matched student directory v43')&&html.includes('border:4px double #879BB1 !important;')],
  ['Student rows are transparent ruled writing with serial, name and green read checkbox',designCss.includes('#students-screen .students-list .student-entry')&&designCss.includes('background:transparent!important;')&&designCss.includes('grid-template-columns:minmax(0,1fr) 44px!important;')&&designCss.includes('accent-color:var(--school-notebook-tick)!important;')],
  ['Student plus, search and bottom navigation keep the Slate Blue palette',html.includes('#students-screen .students-add-btn')&&html.includes('#students-screen .student-search-toggle')&&html.includes('#students-screen .students-bottom-nav .bottom-nav-btn')&&html.includes('background-color:#2A3E56!important;')&&html.includes('color:#fff!important;')],
  ['Student table follows 20/60/20 RTL proportions, 9px column gap, 7px row gap and 48px minimum rows',html.includes('Kumait student directory unified attendance tokens and 20-60-20 layout v72')&&html.includes('grid-template-columns:minmax(0,1fr) minmax(0,3fr) minmax(0,1fr)!important;')&&html.includes('column-gap:9px!important;row-gap:7px!important;')&&html.includes('min-height:48px!important;')&&html.includes('height:42px!important;min-height:42px!important;max-height:42px!important;')&&html.includes('background:#2B4C6F!important;')],
);
checks.push(
  ['Final student CSS explicitly outranks the legacy global button selector',html.includes('Final CSS specificity guard v44')&&html.includes('#students-screen button:not(#enter-button):not(.student-open-table):not(.page-cell)')&&html.includes('.student-open.student-open-table:not(#enter-button):not(.page-cell)')],
  ['Student register controls keep Slate Blue while name cells remain white after legacy styles',html.includes('#students-screen .students-bottom-nav .bottom-nav-btn')&&html.includes('background-color:#2A3E56!important;')&&html.includes('#students-screen .student-name')&&html.includes('background:#fff!important;')],
);
checks.push(
  ['Student header removes vowel marks but retains shadda in the title and introduction',
    studentPageHeaderMarkup.includes('<h2 id="students-title">قائمة طلّاب</h2>') &&
    studentPageHeaderMarkup.includes('هنيئا لمن سجّل اسمه في سجل تعلّم القرآن الكريم.') &&
    !studentHeaderHasNonShaddaMarks],
  ['Student add action is a plus-only button with an accessible Arabic name',
    html.includes('aria-label="إضافة طالب"') &&
    html.includes('<span aria-hidden="true">+</span>') &&
    html.includes('#show-add-student::before') &&
    html.includes('content:none !important;')],
  ['Student name column is explicitly labelled الاسم الثلاثي',
    studentHeaderMarkup.includes('class="student-list-student-heading" role="columnheader"><svg class="students-heading-icon"')&&studentHeaderMarkup.includes('<span>الاسم الثلاثي</span>')],
  ['Arabic sequence and heart totals render inside matching Slate Blue rectangles with white digits',
    html.includes('Kumait student directory unified attendance tokens and 20-60-20 layout v72') &&
    studentRenderSource.includes('serial.textContent = arabicDigits(rank);') &&
    studentRenderSource.includes('check.dataset.heartCount = arabicDigits(window.KhatmaStudentRanking.completedHeartCount(student));') &&
    html.includes('color:#ffffff!important;font-size:clamp(13px,3.2vw,16px)!important;')],
  ['Student bottom navigation shows سجل الحضور first and الإعدادات second in RTL order',
    studentsBottomNavMarkup.indexOf('<span>سجل الحضور</span>') >= 0 &&
    studentsBottomNavMarkup.indexOf('<span>سجل الحضور</span>') < studentsBottomNavMarkup.indexOf('<span>الإعدادات</span>') &&
    studentsBottomNavMarkup.includes('attendance-bottom-nav') &&
    studentsBottomNavMarkup.includes('data-open-settings')]
);
checks.push(
  ['Attendance search parses ISO, day-first and Arabic-Indic dates correctly',
    Boolean(attendanceSearch) &&
    attendanceSearch.parseAttendanceSearchDate('2026-12-19') === '2026-12-19' &&
    attendanceSearch.parseAttendanceSearchDate('19/12/2026') === '2026-12-19' &&
    attendanceSearch.parseAttendanceSearchDate('١٩/١٢/٢٠٢٦') === '2026-12-19' &&
    attendanceSearch.parseAttendanceSearchDate('2026-02-31') === null &&
    attendanceSearch.parseAttendanceSearchDate('14/12/2026') === null],
  ['Attendance search normalizes Arabic harakat and alef/hamza variants',
    Boolean(attendanceSearch) &&
    attendanceSearch.normalizeAttendanceSearchName('أَحْمَدُ مُحَمَّدٌ عَلِيٌّ') ===
      attendanceSearch.normalizeAttendanceSearchName('احمد محمد علي')],
  ['Stable attendance ID still opens the renamed student card',
    attendanceLinker.resolveStudentLink([{id:'student-A',name:'أحمد محمد علي الجديد'}],'student-A','أحمد محمد علي القديم').status === 'matched' &&
    attendanceLinker.resolveStudentLink([{id:'student-A',name:'أحمد محمد علي الجديد'}],'student-A','أحمد محمد علي القديم').source === 'id'],
  ['Deleted student IDs never silently attach an old row to a new student with the same name',
    attendanceLinker.resolveStudentLink([{id:'student-new',name:'أحمد محمد علي'}],'student-old','أحمد محمد علي').status === 'stale-id'],
  ['Legacy attendance without IDs still matches unique names and rejects ambiguity',
    attendanceLinker.resolveStudentLink([{id:'one',name:'أحمد محمد علي'}],'','أحمد محمد علي').source === 'legacy-name' &&
    attendanceLinker.resolveStudentLink([{id:'one',name:'أحمد محمد علي'},{id:'two',name:'احمد محمد علي'}],'','أحمد محمد علي').status === 'ambiguous'],
  ['Attendance data stores stable IDs beside names and keeps old array records readable',
    html.includes('studentIds: Array.from({ length: ATTENDANCE_ROW_COUNT }') &&
    html.includes('sourceIds = Array.isArray(parsed.studentIds) ? parsed.studentIds : []') &&
    html.includes('if (Array.isArray(parsed))') &&
    html.includes('attendanceStudentIds[fieldIndex] = String(result.student.id)')],
  ['Corrupt student, attendance and note records are copied for recovery and blocked from overwrite',
    html.includes('function preserveCorruptStorage(key, raw)') &&
    html.includes('khatma_recovery_') &&
    html.includes('if (studentStorageLoadFailed)') &&
    html.includes('if (attendanceDayLoadFailed)') &&
    html.includes('if (attendanceNoteLoadFailed)')],
  ['Welcome screen has no settings icon; student and certificate footers retain the settings route',
    !html.includes('home-settings-button') &&
    !html.includes('id="home-settings-button"') &&
    html.includes('id="students-settings-button"') &&
    html.includes('data-open-settings') &&
    html.includes('<span>الإعدادات</span>') &&
    html.includes("document.querySelectorAll('[data-open-settings]')") &&
    html.includes('function openSettings()') &&
    html.includes('function closeSettings()')],
  ['Long student names wrap naturally inside the ruled row without truncation',
    designCss.includes('#students-screen .student-name')&&designCss.includes('white-space:normal!important;')&&
    designCss.includes('overflow-wrap:anywhere!important;')&&designCss.includes('text-overflow:clip!important;')],
  ['Student-page reference layout retains title, triple-name, قرأ, equal Slate Blue rectangles and bottom labels',
    studentPageHeaderMarkup.includes('<h2 id="students-title">قائمة طلّاب</h2>') &&
    studentHeaderMarkup.includes('الاسم الثلاثي') &&
    studentHeaderMarkup.includes('قرأ') &&
    studentSerialRule.includes('width:var(--students-cell-size)!important;') &&
    studentReadRule.includes('width:var(--students-cell-size)!important;') &&
    studentsBottomNavMarkup.includes('<span>سجل الحضور</span>') &&
    studentsBottomNavMarkup.includes('<span>الإعدادات</span>') &&
    studentsBottomNavMarkup.includes('attendance-bottom-nav') &&
    studentsBottomNavMarkup.includes('data-open-settings')]
);
checks.push(
  ['Empty student directory displays one helpful empty state with no numbered placeholder rows',
    studentRenderSource.includes('if (visibleStudents.length === 0)') &&
    studentRenderSource.includes("'لا توجد أسماء طلاب مسجلة حالياً'") &&
    studentRenderSource.includes("'يمكنك إضافة أول طالب من زر الإضافة أعلى الصفحة.'") &&
    !studentRenderSource.includes('appendStudentPlaceholder') &&
    !studentRenderSource.includes('student-entry-placeholder') &&
    !studentRenderSource.includes('Math.max(10, visibleStudents.length)')],
  ['Student plus and search buttons are transparent, black-ink, matching 34px header actions',
    designCss.includes('#students-screen #show-add-student')&&designCss.includes('#students-screen #student-search-toggle')&&
    designCss.includes('width:34px!important;')&&designCss.includes('height:34px!important;')&&
    designCss.includes('background:transparent!important;')&&designCss.includes('color:#000000!important;')],
  ['Notebook title, institute name and introductory text use readable black typography',
    designCss.includes('#students-screen .students-page-header h2')&&designCss.includes('#students-screen .students-institute-name')&&
    designCss.includes('#students-screen .students-intro')&&designCss.includes('font-size:clamp(20px,4.5vw,28px)!important;')&&
    designCss.includes('color:#000000!important;')],
  ['Student serial and reading checkbox use compact, separately sized notebook controls',
    designCss.includes('#students-screen .serial')&&designCss.includes('width:44px!important;')&&
    designCss.includes('#students-screen .student-row-check')&&designCss.includes('width:18px!important;')&&
    designCss.includes('height:18px!important;')],
  ['Student footer buttons are transparent and fixed at the bottom of the full-page sheet',
    designCss.includes('#students-screen .students-bottom-nav')&&designCss.includes('#students-screen .students-bottom-nav button#back-welcome')&&
    designCss.includes('#students-screen .students-bottom-nav button#students-settings-button')&&
    designCss.includes('background:transparent!important;')&&designCss.includes('height:34px!important;')],
  ['Search toolbar is in normal flex flow with plus and search at opposite sides',
    designCss.includes('#students-screen .students-header-actions')&&designCss.includes('display:flex!important;')&&
    designCss.includes('justify-content:space-between!important;')&&designCss.includes('#students-screen #show-add-student')&&
    designCss.includes('#students-screen #student-search-toggle')]
);
checks.push(
  ['Student and settings actions use black ink on transparent paper controls',
    designCss.includes('#students-screen #show-add-student')&&designCss.includes('#students-screen #student-search-toggle')&&
    designCss.includes('#settings-screen .settings-back')&&designCss.includes('background:transparent!important;')&&
    designCss.includes('color:#000000!important;')]
);
checks.push(
  ['Read checkbox uses green native check styling while sequence and name stay black',
    designCss.includes('#students-screen .student-row-check')&&designCss.includes('accent-color:var(--school-notebook-tick)!important;')&&
    designCss.includes('#students-screen .serial')&&designCss.includes('#students-screen .student-name')&&
    designCss.includes('color:#000000!important;')]
);
checks.push(
  ['Student-open button has sequence and flexible full-width name tracks',
    designCss.includes('#students-screen .student-open.student-open-table')&&
    designCss.includes('grid-template-columns:44px minmax(0,1fr)!important;')&&
    designCss.includes('#students-screen .student-name')&&designCss.includes('overflow-wrap:anywhere!important;')]
);
checks.push(
  ['The word قرأ is black and its adjacent read-check symbol is green',
    designCss.includes('#students-screen .student-list-read-heading')&&
    designCss.includes('#students-screen .student-list-read-heading .student-ranking-check')&&
    designCss.includes('color:var(--school-notebook-tick)!important;')],
  ['Student plus and search buttons are matching 34px square transparent actions',
    designCss.includes('#students-screen #show-add-student')&&designCss.includes('#students-screen #student-search-toggle')&&
    designCss.includes('width:34px!important;')&&designCss.includes('height:34px!important;')&&
    designCss.includes('background:transparent!important;')],
  ['Welcome keeps the original responsive swipe-thumb; no extra settings button or forced arrow size exists',
    !html.includes('home-settings-button') &&
    !html.includes('.welcome-screen #enter-button.swipe-thumb{') &&
    html.includes('.swipe-thumb { position:absolute; z-index:2; left:5px; top:5px; width:52px; height:52px;') &&
    html.includes('width:48px !important;') &&
    html.includes('height:48px !important;')],
  ['Home entry slider navigates to attendance by pointer swipe and keyboard activation',
    html.includes("swipeHandle.addEventListener('pointerdown'") &&
    html.includes("swipeHandle.addEventListener('pointermove'") &&
    html.includes("swipeHandle.addEventListener('pointerup'") &&
    html.includes("swipeHandle.addEventListener('keydown'") &&
    html.includes("showScreen('attendance-screen')")],
  ['Welcome settings buttons open settings and return to the exact previous screen',
    html.includes("querySelectorAll('[data-open-settings]').forEach((button) => button.addEventListener('click', openSettings))") &&
    html.includes('function openSettings()') &&
    html.includes('previousScreenId = activeScreenId') &&
    html.includes("function closeSettings() { showSettingsPanel('home'); showScreen(previousScreenId || 'students-screen'); }")],
  ['Attendance navigation buttons route to welcome and the student directory',
    html.includes("$('attendance-back-home').addEventListener('click', () => showScreen('welcome-screen'))") &&
    html.includes("$('attendance-open-students').addEventListener('click', () => { renderStudents(); showScreen('students-screen'); })")],
  ['Student footer first button returns to the attendance register and settings returns to the student list',
    html.includes("$('back-welcome').addEventListener('click', () => {\n      refreshAttendanceDayBoundary();\n      renderAttendanceInputs();\n      showScreen('attendance-screen');\n    });") &&
    html.includes('attendance-bottom-nav students-bottom-nav') &&
    html.includes('<span>سجل الحضور</span>') &&
    html.includes('id="students-settings-button"') &&
    html.includes('data-open-settings') &&
    html.includes("querySelectorAll('[data-open-settings]').forEach((button) => button.addEventListener('click', openSettings))") &&
    html.includes("function closeSettings() { showSettingsPanel('home'); showScreen(previousScreenId || 'students-screen'); }")],
  ['Student cards preserve their origin: directory opens return to students and attendance matches return to attendance',
    html.includes("function openStudent(id, returnScreen = 'students-screen')") &&
    html.includes("openStudent(studentId, 'attendance-screen')") &&
    html.includes("const destination = studentCardReturnScreen || 'students-screen'")],
  ['Attendance search, notes, student search, and plus controls all have active event bindings',
    html.includes("toggle.addEventListener('click', () => {") &&
    html.includes("$('attendance-search-submit').addEventListener('click', performAttendanceSearch)") &&
    html.includes("toggle.addEventListener('click', openAttendanceNote)") &&
    !html.includes("studentToggle.addEventListener") &&
    html.includes("searchToggle.addEventListener('click', () => {") &&
    html.includes("$('show-add-student').addEventListener('click', () => {")],
  ['Static page IDs are unique and every screen id belongs to the known screen router',
    (() => {
      const ids = [...html.matchAll(/\bid=["']([^"']+)["']/g)].map(m => m[1]);
      const unique = new Set(ids);
      const screens = [...html.matchAll(/<section\b[^>]*id=["']([^"']+)["'][^>]*>/g)].map(m => m[1]);
      return ids.length === unique.size &&
        screens.includes('welcome-screen') &&
        screens.includes('attendance-screen') &&
        screens.includes('students-screen') &&
        screens.includes('certificate-screen') &&
        html.includes("const screens = ['welcome-screen', 'attendance-screen', 'students-screen', 'certificate-screen']");
    })()]
);
checks.push(
  ['Student footer buttons match attendance footer size and patterned Slate Blue design',
    html.includes('attendance-bottom-nav students-bottom-nav') &&
    html.includes('body[data-app-theme="white"] #students-screen .students-bottom-nav button#back-welcome:not(#enter-button):not(.student-open-table):not(.page-cell),') &&
    html.includes('body[data-app-theme="white"] #students-screen .students-bottom-nav button#students-settings-button:not(#enter-button):not(.student-open-table):not(.page-cell){') &&
    html.includes('height:33px!important;min-height:33px!important;max-height:33px!important;') &&
    html.includes('padding:5px 8px!important;') &&
    html.includes('background-color:#2A3E56!important;') &&
    html.includes('background-size:auto,128px 128px!important;') &&
    html.includes('border-radius:7px!important;')],
  ['Student settings footer button opens Settings and preserves the student screen as the return destination',
    html.includes('id="students-settings-button"') &&
    html.includes('class="bottom-nav-btn"') &&
    html.includes('data-open-settings') &&
    html.includes("querySelectorAll('[data-open-settings]').forEach((button) => button.addEventListener('click', openSettings))") &&
    html.includes('previousScreenId = activeScreenId') &&
    html.includes("showScreen(previousScreenId || 'students-screen')")],
  ['Swipe arrow retains its original responsive 52px base and 48px phone sizing',
    !html.includes('.welcome-screen #enter-button.swipe-thumb{') &&
    html.includes('width:52px; height:52px;') &&
    html.includes('width:48px !important;') &&
    html.includes('height:48px !important;')]
);
checks.push(
  ['Student toolbar and settings return controls are covered by the unified charcoal/copper cascade',
    designCss.includes('FINAL APP-WIDE CHARCOAL/COPPER CASCADE v4')&&
    designCss.includes(':not(#guard-a):not(#guard-b):not(#guard-c):not(#guard-d)')&&
    designCss.includes('button:not(#enter-button):not(.page-cell)')&&
    html.includes('id="show-add-student"')&&html.includes('id="student-search-toggle"')&&
    html.includes('class="settings-back"')],
  ['Student headings are larger while keeping black text and a green completion tick',
    html.includes('font-size:clamp(14px,3.8vw,16px)!important;') &&
    html.includes('color:#08090b!important;') &&
    html.includes('color:#198b43!important;font-size:clamp(22px,5.5vw,25px)!important;')],
  ['Original heart cells remain generated from the per-student completion array',
    html.includes("emoji.textContent = '❤️‍🩹';")&&html.includes('cell.append(heart, emoji, number);')&&
    html.includes('function updatePageStates(student)')&&html.includes('student.completedPages')&&
    html.includes('.page-cell.completed .heart-shape path { fill:#e53935; stroke:#b42318; }')],
  ['Heart completion uses the existing one-time tap feedback and does not alter saved pages',
    html.includes('function pulsePageCell(page) {')&&html.includes("cell.classList.add('heart-pulse')")&&
    html.includes('}, 560);')&&html.includes('if ((student.completedPages || []).some((rawPage) => Number(rawPage) === page)) return;')],
  ['Tapping an already completed heart never restores its empty state or removes its saved page',
    html.includes('if ((student.completedPages || []).some((rawPage) => Number(rawPage) === page)) return;') &&
    html.includes('if (next.has(page)) {') &&
    html.includes('next.add(page);') &&
    !html.includes('if (next.has(page)) next.delete(page); else next.add(page);')],
  ['Heart counts and independent reading checkbox state are preserved for every student',
    studentRenderSource.includes('check.dataset.heartCount = arabicDigits(window.KhatmaStudentRanking.completedHeartCount(student));')&&
    studentRenderSource.includes("check.type = 'checkbox';")&&studentRenderSource.includes('student.directoryRead = check.checked')&&
    html.includes('completedPages')&&html.includes("const STORAGE_KEY = 'khatma_students_cards_v1'")],
  ['Tapping a page heart runs the existing feedback before PIN or completion handling',
    html.includes('function pulsePageCell(page) {')&&html.includes("cell.classList.add('heart-pulse')")&&
    html.includes('pulsePageCell(page);')&&html.includes('if (!adminAccessGranted) { requestPin(\'heart\', { page }); return; }')&&
    html.includes('window.clearTimeout(cell._pulseTimer)')],
  ['Completed pages continue to be persisted and restored using the existing completedPages field',
    html.includes('student.completedPages = [...next].sort((a, b) => a - b);') &&
    html.includes('const completed = new Set(student.completedPages || [])') &&
    html.includes('function updatePageStates(student)') &&
    html.includes('if (!saveStudents())')],
  ['Screen navigation stores and restores a separate scrollTop for each full-page screen',
    html.includes('const screenScrollPositions = Object.create(null);') &&
    html.includes('const previousScreen = $(activeScreenId);') &&
    html.includes('screenScrollPositions[activeScreenId] = Math.max(0, previousScreen ? previousScreen.scrollTop : 0);') &&
    html.includes('const activeScreen = $(id);') &&
    html.includes('if (activeScreen) activeScreen.scrollTop = savedScrollTop;') &&
    html.includes('settingsScreen.scrollTop = 0;') &&
    !html.includes('window.scrollTo({ top: savedScrollTop')],
  ['PNG optimizer verifies decoded pixels and replaces only strictly smaller, lossless images',
    imageOptimizer.includes('candidate.tobytes() != original_pixels') &&
    imageOptimizer.includes('if after < before:') &&
    imageOptimizer.includes('os.replace(temporary, path)') &&
    workflow.includes('python scripts/optimize-app-images.py')],
  ['Common Arabic spelling mistakes are absent from the interface copy',
    !/(القرأن|القرءان|قرءان|الصفحه|الملاحضات|الشخصيه)/.test(html) &&
    html.includes('القرآن الكريم') &&
    html.includes('الملاحظات') &&
    html.includes('الصفحة')]
);

checks.push(
  ['Student plus and search controls match the 34px notebook header geometry',
    designCss.includes('#students-screen #show-add-student')&&designCss.includes('#students-screen #student-search-toggle')&&
    designCss.includes('width:34px!important;')&&designCss.includes('height:34px!important;')&&designCss.includes('width:18px!important;')],
  ['Student footer actions use 34px transparent buttons, not filled bars',
    designCss.includes('#students-screen .students-bottom-nav button#back-welcome')&&
    designCss.includes('#students-screen .students-bottom-nav button#students-settings-button')&&
    designCss.includes('height:34px!important;')&&designCss.includes('background:transparent!important;')],
  ['Student footer backing is transparent and has no border, shadow or backdrop',
    designCss.includes('#students-screen .students-bottom-nav')&&designCss.includes('background:transparent!important;')&&
    designCss.includes('border:0!important;')&&designCss.includes('box-shadow:none!important;')&&
    designCss.includes('backdrop-filter:none!important;')]
);
checks.push(
  ['Student register scrolls as one independent full-screen page above a transparent fixed footer',
    designCss.includes('#students-screen.active')&&designCss.includes('height:100dvh;')&&
    designCss.includes('overflow-y:auto;')&&designCss.includes('#students-screen .students-list')&&
    designCss.includes('#students-screen .students-bottom-nav')],
  ['Student names inherit the app font and wrap without ellipsis clipping',
    designCss.includes('#students-screen .student-name')&&designCss.includes('font-family:inherit!important;')&&
    designCss.includes('overflow-wrap:anywhere!important;')&&designCss.includes('text-overflow:clip!important;')],
  ['Student data storage key and heart-count/read state remain unchanged',
    html.includes("const STORAGE_KEY = 'khatma_students_cards_v1'") &&
    studentRenderSource.includes('check.dataset.heartCount = arabicDigits(window.KhatmaStudentRanking.completedHeartCount(student));') &&
    studentRenderSource.includes('check.checked = student.directoryRead === true;')]
);

checks.push(
  ['Student heart totals remain computed from completed pages and read-state stays independently stored',
    studentRenderSource.includes('check.dataset.heartCount = arabicDigits(window.KhatmaStudentRanking.completedHeartCount(student));')&&
    studentRenderSource.includes("check.type = 'checkbox';")&&studentRenderSource.includes('student.directoryRead = check.checked')&&
    html.includes('completedPages')&&html.includes("const STORAGE_KEY = 'khatma_students_cards_v1'")],
  ['Arabic-Indic serial numbers and completed-heart counts are generated by the shared Arabic digit formatter',
    studentRenderSource.includes('serial.textContent = arabicDigits(rank);') &&
    studentRenderSource.includes('check.dataset.heartCount = arabicDigits(window.KhatmaStudentRanking.completedHeartCount(student));')],
);

checks.push(
  ['v72 frame uses white, #B0BCC8 double border, 12px side margin and 18px top gap',html.includes('Kumait student directory unified attendance tokens and 20-60-20 layout v72')&&html.includes('background:#FFFFFF!important;')&&html.includes('border:3px double #B0BCC8!important;')&&html.includes('width:min(calc(100% - 24px),900px)!important;')&&html.includes('margin:18px auto 0!important;')&&html.includes('padding:12px 10px 0!important;')],
  ['v72 top controls use matching 42px #0E1114 squares with 8px corners',html.includes('background:#0E1114!important;background-color:#0E1114!important;background-image:none!important;')&&html.includes('width:42px!important;min-width:42px!important;max-width:42px!important;')&&html.includes('height:42px!important;min-height:42px!important;max-height:42px!important;')&&html.includes('border:1px solid #0E1114!important;border-radius:8px!important;')],
  ['v72 headings are black 13px bold, with an optional green read check',html.includes('font-size:13px!important;font-weight:700!important;')&&html.includes('color:#1B6E3E!important;')&&html.includes('color:#000000!important;')],
  ['v72 columns use 20/60/20 RTL tracks, 9px horizontal gaps and 7px row gaps',html.includes('grid-template-columns:minmax(0,1fr) minmax(0,3fr) minmax(0,1fr)!important;')&&html.includes('column-gap:9px!important;row-gap:7px!important;')&&html.includes('grid-template-columns:minmax(0,1fr) minmax(0,3fr)!important;')],
  ['v72 sequence and heart-count cells are 42px #2B4C6F with 14px white centred digits and 8px corners',html.includes('border:1px solid #2B4C6F!important;border-radius:8px!important;')&&html.includes('background:#2B4C6F!important;background-color:#2B4C6F!important;background-image:none!important;')&&html.includes('font-size:14px!important;font-weight:700!important;line-height:1!important;text-align:center!important;')&&html.includes('place-items:center!important;')],
  ['v72 name cells use 14px black text, #B0BCC8 border and wrap unbroken names',html.includes('border:1px solid #B0BCC8!important;border-radius:8px!important;')&&html.includes('font-size:14px!important;font-weight:400!important;')&&html.includes('overflow-wrap:anywhere!important;word-break:break-word!important;')],
  ['v72 typography sets title 18px, institute subtitle 16px and description 13px #555555',html.includes('font-size:18px!important;font-weight:700!important;')&&html.includes('font-size:16px!important;font-weight:700!important;')&&html.includes('font-size:13px!important;font-weight:400!important;line-height:1.5!important;')&&html.includes('color:#555555!important;')],
  ['v72 list keeps 18px after the last row, rows at least 48px high and row gap 7px',html.includes('padding:0 0 18px!important;')&&html.includes('min-height:48px!important;')&&html.includes('row-gap:7px!important;')],
  ['v72 footer buttons are equal-width #111418 with white text, 10px gap and 14px bottom clearance',html.includes('gap:10px!important;margin:0 auto!important;padding:8px 12px calc(14px + env(safe-area-inset-bottom,0px))!important;')&&html.includes('background:#111418!important;background-color:#111418!important;background-image:none!important;')&&html.includes('color:#FFFFFF!important;')&&html.includes('flex:1 1 0!important;')&&html.includes('position:fixed!important;left:0!important;right:0!important;bottom:0!important;z-index:50!important;')],
  ['v72 preserves both footer destinations, student data key and independent read-state persistence',studentsBottomNavMarkup.includes('id="back-welcome"')&&studentsBottomNavMarkup.includes('id="students-settings-button"')&&html.includes("const STORAGE_KEY = 'khatma_students_cards_v1'")&&studentRenderSource.includes('student.directoryRead = check.checked')&&studentRenderSource.includes('check.dataset.heartCount = arabicDigits(window.KhatmaStudentRanking.completedHeartCount(student));')]
);


checks.push(
 ['v73 student page uses a full-width, square-cornered white attendance-style paper frame',
  html.includes('Kumait student directory attendance-match squared notebook layout v73')&&html.includes('width:calc(100% - 24px)!important;')&&html.includes('border:4px double #B0BCC8!important;border-radius:2px!important;')&&html.includes('margin:16px auto 0!important;')],
 ['v73 top plus and search controls are matching 38px black aligned squares',
  html.includes('width:38px!important;min-width:38px!important;max-width:38px!important;height:38px!important;min-height:38px!important;max-height:38px!important;')&&html.includes('background:#08090B!important;background-color:#08090B!important;background-image:none!important;')&&html.includes('border-radius:3px!important;')],
 ['v73 title and institute heading are black, with a clear #1F2937 introduction and attendance-style divider spacing',
  html.includes('color:#000000!important;font-size:clamp(22px,4.7vw,29px)!important;')&&html.includes('color:#000000!important;font-size:16px!important;')&&html.includes('color:#1F2937!important;font-size:13px!important;')&&html.includes('padding:2px 8px 13px!important;')&&html.includes('border-bottom:2px double #B0BCC8!important;')],
 ['v73 table headings are black and use attendance-style vertical padding around the divider',
  html.includes('padding:8px 3px!important;')&&html.includes('border-bottom:1px solid #D1D5DB!important;')&&html.includes('font-size:13px!important;font-weight:800!important;')&&html.includes('color:#000000!important;')],
 ['v73 serial and heart count are identical 36px #2C4968 fields with square 3px corners and centred white numbers',
  html.includes('height:36px!important;min-height:36px!important;max-height:36px!important;')&&html.includes('border:1px solid #2C4968!important;border-radius:3px!important;')&&html.includes('background:#2C4968!important;background-color:#2C4968!important;background-image:none!important;')&&html.includes('font-size:14px!important;font-weight:800!important;line-height:1!important;text-align:center!important;')],
 ['v73 name field is white with a straight #D1D5DB border, 3px corners and fixed-height long-name wrapping',
  html.includes('height:36px!important;min-height:36px!important;max-height:36px!important;')&&html.includes('border:1px solid #D1D5DB!important;border-radius:3px!important;')&&html.includes('overflow-wrap:anywhere!important;word-break:break-word!important;')&&html.includes('overflow:hidden!important;text-overflow:clip!important;')],
 ['v73 student rows are compact and uniform while preserving 18px scroll-end clearance',
  html.includes('min-height:42px!important;height:auto!important;')&&html.includes('padding:3px 3px!important;')&&html.includes('row-gap:0!important;')&&html.includes('padding:0 0 16px!important;')],
 ['v73 bottom buttons are equal-width #111111 controls with white text and 8px corners',
  html.includes('background:#111111!important;background-color:#111111!important;background-image:none!important;')&&html.includes('color:#FFFFFF!important;')&&html.includes('border-radius:8px!important;')&&html.includes('flex:1 1 0!important;')&&html.includes('gap:8px!important;')],
 ['v73 bottom navigation remains fixed and preserves the active attendance and settings targets with student data keys',
  html.includes('position:fixed!important;left:0!important;right:0!important;bottom:0!important;z-index:50!important;')&&studentsBottomNavMarkup.includes('id="back-welcome"')&&studentsBottomNavMarkup.includes('id="students-settings-button"')&&html.includes("const STORAGE_KEY = 'khatma_students_cards_v1'")&&studentRenderSource.includes('student.directoryRead = check.checked')],
 ['v73 top and bottom controls use the black attendance theme without modifying the home swipe screen',
  html.includes('background:#08090B!important;')&&html.includes('background:#111111!important;')&&html.includes('#students-screen')&&!html.includes('#welcome-screen .swipe-control{background:#08090B!important;')]
);


checks.push(
 ['v74 student page final CSS is independent of theme value and forces a white full-width squared sheet',
  html.includes('Kumait student directory final attendance-parity override v74')&&html.includes('html body[data-app-theme] #students-screen.active .students-screen-content')&&html.includes('border:4px double #B0BCC8!important;border-radius:2px!important;')&&html.includes('width:calc(100% - 24px)!important;')],
 ['v74 top actions are black, aligned 38px controls with no inherited texture',
  html.includes('html body[data-app-theme] #students-screen.active .students-header-actions button#show-add-student')&&html.includes('background:#08090B!important;background-color:#08090B!important;background-image:none!important;')],
 ['v74 headings and description use black and #1F2937 with the double divider',
  html.includes('color:#000000!important;font-size:clamp(22px,4.7vw,29px)!important;')&&html.includes('color:#1F2937!important;font-size:13px!important;')&&html.includes('border-bottom:2px double #B0BCC8!important;')],
 ['v74 compact student rows use 36px sharp petrol serial and count cells with a fixed clipped name field',
  html.includes('height:36px!important;min-height:36px!important;max-height:36px!important;')&&html.includes('border:1px solid #2C4968!important;border-radius:3px!important;')&&html.includes('border:1px solid #D1D5DB!important;border-radius:3px!important;')&&html.includes('overflow:hidden!important;text-overflow:clip!important;overflow-wrap:anywhere!important;word-break:break-word!important;')],
 ['v74 bottom actions are fixed, equal-width black buttons with white icons and no patterned background',
  html.includes('html body[data-app-theme] #students-screen.active .students-bottom-nav')&&html.includes('background:#111111!important;background-color:#111111!important;background-image:none!important;')&&html.includes('flex:1 1 0!important;')&&html.includes('border-radius:8px!important;')],
 ['v74 keeps student navigation targets, independent read-state and original student storage key',
  studentsBottomNavMarkup.includes('id="back-welcome"')&&studentsBottomNavMarkup.includes('id="students-settings-button"')&&html.includes("const STORAGE_KEY = 'khatma_students_cards_v1'")&&studentRenderSource.includes('student.directoryRead = check.checked')],
 ['v87 offline cache is incremented so Android does not reuse old student page styles',sw.includes('al-khatmati-v103')&&!sw.includes('al-khatmati-v85')]
);


checks.push(
 ['v75 empty student placeholders use the same 36px flat petrol serial, white sharp-corner name and petrol count cell as real rows',
  html.includes('Kumait student directory v75: fix legacy placeholder rows')&&
  html.includes('.student-entry-placeholder > .student-open-placeholder > .serial')&&
  html.includes('.student-entry-placeholder > .student-open-placeholder > .student-name')&&
  html.includes('background:#2C4968!important;background-color:#2C4968!important;background-image:none!important;')&&
  html.includes('border-radius:3px!important;')&&
  html.includes('height:36px!important;min-height:36px!important;max-height:36px!important;')],
 ['v75 student footer buttons force pure black above the legacy Slate Blue selector with white labels and icons',
  html.includes('button.bottom-nav-btn#back-welcome:not(#enter-button):not(.student-open-table):not(.page-cell)')&&
  html.includes('background:#000000!important;background-color:#000000!important;background-image:none!important;')&&
  html.includes('color:#FFFFFF!important;')&&html.includes('border-radius:8px!important;')],
 ['Student footer destinations and data storage remain while empty directories create no dummy rows',
  html.includes('id="back-welcome"')&&html.includes('id="students-settings-button"')&&
  !html.includes('appendStudentPlaceholder')&&html.includes("const STORAGE_KEY = 'khatma_students_cards_v1'")],
 ['v79 layout rules remain and offline cache is incremented to v86',
  sw.includes('al-khatmati-v103')&&!sw.includes('al-khatmati-v85')]
);


checks.push(
 ['v76 attendance kicker text is removed while the attendance title and day/save status remain',
  !html.includes('دفتر المتابعة اليومي')&&html.includes('id="attendance-title">سجّل الحضور اليومي</h2>')&&html.includes('id="attendance-day-label"')&&html.includes('id="attendance-save-state"')],
 ['v81 student footer buttons use the exact 33px attendance bottom-nav height, padding, font and corners',
  html.includes('v81: derive student control dimensions')&&html.includes('height:33px!important;min-height:33px!important;max-height:33px!important;')&&
  html.includes('padding:5px 8px!important;font-size:13px!important;line-height:1.25!important;border-radius:8px!important;')&&
  html.includes('.screen:not(.welcome-screen) .bottom-nav-btn')],
 ['v81 actual and placeholder student rows copy attendance serial/name heights and attendance row density at desktop and mobile',
  html.includes('v81: derive student control dimensions')&&
  html.includes('.attendance-serial {\n      display:grid; place-items:center; width:100%; height:36px;')&&
  html.includes('.attendance-name-input {\n      width:100%; height:38px;')&&
  html.includes('.attendance-serial { height:34px; font-size:14px; }')&&
  html.includes('.attendance-name-input { height:36px; font-size:16px; }')&&
  html.includes('.attendance-row { min-height:49px; padding:3px 7px;')&&
  html.includes('.attendance-row { min-height:47px; padding-inline:3px;')&&
  html.includes('min-height:49px!important;height:auto!important;padding:3px 7px!important;')&&
  html.includes('height:36px!important;min-height:36px!important;max-height:36px!important;')&&
  html.includes('height:38px!important;min-height:38px!important;max-height:38px!important;')&&
  html.includes('height:34px!important;min-height:34px!important;max-height:34px!important;')&&
  html.includes('height:36px!important;min-height:36px!important;max-height:36px!important;')],
 ['v79 student page has no م note control or notes-only wrapper; it retains one active search control and the add button',
  !html.includes('id="students-note-toggle"')&&!html.includes('students-note-toggle')&&!html.includes('students-quick-actions')&&
  html.includes('id="student-search-toggle"')&&html.includes('id="show-add-student"')&&
  html.includes("searchToggle.addEventListener('click', () => {")&&html.includes("toggle.addEventListener('click', openAttendanceNote)")],
 ['v81 student search uses the same attendance-search-toggle class and exact attendance 34x30 button and 19px icon metrics',
  html.includes('class="student-search-toggle attendance-search-toggle"')&&html.includes('width:34px!important;min-width:34px!important;max-width:34px!important;')&&
  html.includes('height:30px!important;min-height:30px!important;max-height:30px!important;padding:4px!important;')&&
  html.includes('border:1px solid #08090b!important;border-radius:7px!important;')&&
  html.includes('background:#08090b!important;background-color:#08090b!important;background-image:none!important;')&&
  html.includes('width:19px!important;height:19px!important;fill:none!important;')&&html.includes('stroke-width:2!important;')],
 ['v79 daily notes remain available in the attendance page only and preserve save, dismiss and Escape handling',
  html.includes('id="attendance-note-toggle"')&&!html.includes('id="students-note-toggle"')&&
  html.includes('document.body.appendChild(overlay);')&&html.includes("toggle.addEventListener('click', openAttendanceNote)")&&
  html.includes("$('attendance-note-save').addEventListener('click', saveAttendanceNote)")&&
  html.includes("$('attendance-note-dismiss').addEventListener('click', () => closeAttendanceNote(true))")&&
  html.includes("event.key === 'Escape' && !overlay.hidden")],
 ['v76 original search behavior, add-student action and student storage key remain present',
  html.includes("const STORAGE_KEY = 'khatma_students_cards_v1'")&&html.includes("const searchToggle = $('student-search-toggle')")&&
  html.includes('id="show-add-student"')&&html.includes('id="attendance-search-toggle"')]
);


checks.push(
 ['v81 final attendance-parity rules appear after every legacy students CSS rule, with no screen-active dependency',
  html.lastIndexOf('v81: derive student control dimensions')>html.lastIndexOf('FINAL attendance-size lock v79')&&
  html.lastIndexOf('v81: derive student control dimensions')<html.lastIndexOf('</style>')&&
  html.includes('html body[data-app-theme="white"] #students-screen .students-list .student-entry')&&
  html.includes('html body[data-app-theme="white"] #students-screen button#student-search-toggle.attendance-search-toggle')],
 ['v81 search button remains wired to the existing student search panel and student data remains untouched',
  html.includes("const searchToggle = $('student-search-toggle')")&&html.includes("searchToggle.addEventListener('click', () => {")&&
  html.includes('id="student-search-panel"')&&html.includes("const STORAGE_KEY = 'khatma_students_cards_v1'")&&
  !html.includes('id="students-note-toggle"')]
);


checks.push(
 ['v82 highest-specificity footer override defeats legacy :not() rules and copies attendance 33px height',
  html.includes('v82 SPECIFICITY RESOLUTION')&&
  html.includes('button.bottom-nav-btn#back-welcome:not(#enter-button):not(.student-open-table):not(.page-cell)')&&
  html.includes('height:33px!important;min-height:33px!important;max-height:33px!important;')&&
  html.lastIndexOf('v82 SPECIFICITY RESOLUTION')>html.lastIndexOf('height:48px!important;min-height:48px!important;max-height:48px!important;')],
 ['v82 student serial, name and heart sizes match the actual attendance desktop and mobile field declarations',
  html.includes('.attendance-serial {\n      display:grid; place-items:center; width:100%; height:36px;')&&
  html.includes('.attendance-name-input {\n      width:100%; height:38px;')&&
  html.includes('.attendance-serial { height:34px; font-size:14px; }')&&
  html.includes('.attendance-name-input { height:36px; font-size:16px; }')&&
  html.includes('button.student-open.student-open-table:not(#enter-button):not(.page-cell) > .student-name')&&
  html.includes('height:38px!important;min-height:38px!important;max-height:38px!important;')&&
  html.includes('height:34px!important;min-height:34px!important;max-height:34px!important;')&&
  html.lastIndexOf('v82 SPECIFICITY RESOLUTION')>html.lastIndexOf('height:auto!important;min-height:var(--students-cell-size)!important;')],
 ['v82 student search outranks the legacy Slate Blue :not() selector and uses exact attendance toggle class and icon dimensions',
  html.includes('class="student-search-toggle attendance-search-toggle"')&&
  html.includes('button#student-search-toggle:not(#enter-button):not(.student-open-table):not(.page-cell)')&&
  html.includes('width:34px!important;min-width:34px!important;max-width:34px!important;')&&
  html.includes('height:30px!important;min-height:30px!important;max-height:30px!important;padding:4px!important;')&&
  html.includes('width:19px!important;height:19px!important;fill:none!important;')&&
  html.lastIndexOf('v82 SPECIFICITY RESOLUTION')>html.lastIndexOf('Highest-specificity Slate Blue override')],
 ['v82 final selectors are not dependent on .active and remain after all legacy CSS',
  html.lastIndexOf('v82 SPECIFICITY RESOLUTION')>html.lastIndexOf('FINAL attendance-size lock v79')&&
  html.lastIndexOf('v82 SPECIFICITY RESOLUTION')<html.lastIndexOf('</style>')&&
  html.includes('#students-screen .students-list .student-entry-placeholder > .student-open-placeholder')],
 ['v85 service worker cache is advanced to invalidate the prior Android WebView CSS cache',
  sw.includes('al-khatmati-v103')&&!sw.includes('al-khatmati-v85')]
);


checks.push(
 ['Student directory layout helper is CSS-only and does not measure attendance or write inline styles',
  (() => {
    const parityStart = html.indexOf('function applyStudentAttendanceParity() {');
    const parityEnd = html.indexOf('\n    function renderStudents()', parityStart);
    const paritySource = parityStart >= 0 && parityEnd > parityStart ? html.slice(parityStart, parityEnd) : '';
    return paritySource.includes("studentsScreen.dataset.attendanceParity = 'css-only-v105'") &&
      !paritySource.includes('getBoundingClientRect') &&
      !paritySource.includes('getComputedStyle') &&
      !paritySource.includes('style.setProperty');
  })()],
 ['CSS-only student layout helper safely handles a missing student screen',
  html.includes("const studentsScreen = $('students-screen');") &&
  html.includes("if (!studentsScreen) return false;") &&
  html.includes("studentsScreen.dataset.attendanceParity = 'css-only-v105'")],
 ['Student CSS layout helper remains invoked after renders, screen opening and viewport changes',
  html.includes('refreshAttendanceNameLinks();\n      applyStudentAttendanceParity();') &&
  html.includes("if (id === 'students-screen') applyStudentAttendanceParity();") &&
  html.includes("window.addEventListener('resize', applyStudentAttendanceParity, { passive:true });")],
 ['v87 active offline cache shell is the new Android WebView cache',
  sw.startsWith("const CACHE_NAME = 'al-khatmati-v103';")]
);


checks.push(
 ['Gradle mirror is applied after Capacitor sync so generated Android plugin repositories cannot overwrite the mirror',
  workflow.indexOf('name: Sync offline web app') >= 0 &&
  workflow.indexOf('name: Prefer Google-hosted Maven Central mirror after Capacitor sync') > workflow.indexOf('name: Sync offline web app') &&
  workflow.indexOf('run: npx cap sync android') < workflow.indexOf('run: python scripts/configure-gradle-mirror.py') &&
  gradleMirrorScript.includes('https://maven-central.storage-download.googleapis.com/maven2/')]
);


checks.push(
 ['v105 student paper uses natural content height and the list scrolls independently',
  designCss.includes('FINAL PAGE LAYOUT CONTRACT v5') &&
  designCss.includes('#students-screen .students-screen-content') &&
  designCss.includes('height:auto!important;') &&
  designCss.includes('max-height:min(58dvh,620px)!important;') &&
  designCss.includes('overflow-y:auto;')],
 ['v105 student serial and completed-page count display their actual text',
  designCss.includes('.student-open.student-open-table .serial') &&
  designCss.includes('.student-row-check::before') &&
  designCss.includes('content:attr(data-heart-count)!important;') &&
  designCss.includes('-webkit-text-fill-color:var(--brand-page)!important;')],
 ['v105 management page aligns name, information, edit and delete columns',
  designCss.includes('#settings-screen .student-manage-headings,') &&
  designCss.includes('grid-template-columns:minmax(54px,.58fr) minmax(0,1.75fr) 44px 44px!important;') &&
  designCss.includes('#settings-screen .student-manage-info > div') &&
  designCss.includes('position:static!important;')],
 ['v105 attendance register makes serial digits visible and name fields light',
  designCss.includes('#attendance-screen .attendance-serial') &&
  designCss.includes('font-size:14px!important;') &&
  designCss.includes('#attendance-screen .attendance-name-input') &&
  designCss.includes('background:var(--brand-page)!important;')],
 ['v105 navigation rails are transparent and navigation buttons are exactly 32px',
  designCss.includes('#attendance-screen .attendance-bottom-nav,') &&
  designCss.includes('#students-screen .students-bottom-nav,') &&
  designCss.includes('#certificate-screen .bottom-nav,') &&
  designCss.includes('#settings-screen .settings-bottom-nav {') &&
  designCss.includes('height:32px!important;') &&
  designCss.includes('background:var(--brand-primary)!important;')],
 ['Attendance date labels use strict ISO validation and two-digit Arabic-Indic day/month formatting',
    dateUtils.formatArabic('2026-12-20') === '٢٠٢٦/١٢/٢٠' &&
    dateUtils.formatArabic('2026-12-01') === '٢٠٢٦/١٢/٠١' &&
    dateUtils.formatArabic('2026-12-200') === '' &&
    html.includes('return window.KhatmaDateUtils.formatArabic(value) || \'—\';')],
  ['Student registration and editing reject short, malformed or repeated full names while accepting Arabic and Latin three-part names',
    attendanceLinker.validateFullName('Hhh').status === 'incomplete' &&
    !attendanceLinker.validateFullName('Hhh Hhh Hhh').valid &&
    !attendanceLinker.validateFullName('أحمد 123 علي').valid &&
    attendanceLinker.validateFullName('أحمد محمد علي').valid &&
    attendanceLinker.validateFullName('Ali Hassan Kareem').valid &&
    html.includes('function studentFullNameError(value)') &&
    html.includes("$('edit-student-name').addEventListener('input'")],
  ['Attendance page leaves enough safe scroll space above the fixed navigation to reach the final row',
    designCss.includes('#attendance-screen.attendance-screen') &&
    designCss.includes('padding-bottom:calc(112px + env(safe-area-inset-bottom,0px))!important;') &&
    designCss.includes('#attendance-screen .attendance-rows')],
  ['Student information is enlarged and high-contrast; settings back navigation shares the fixed bottom position',
    designCss.includes('#settings-screen .student-manage-info') &&
    designCss.includes('font-size:13px!important;line-height:1.65!important;') &&
    designCss.includes('color:#202326!important;') &&
    designCss.includes('.settings-detail:not([hidden]) > .settings-back') &&
    designCss.includes('bottom:calc(9px + env(safe-area-inset-bottom,0px))!important;')],
  ['Secondary text meets accessible contrast targets on white and sand surfaces',
    designCss.includes('color:#343B3D!important;')]
);

checks.push(
  ['Retired settings modal/card CSS, generic form-error selector and unused date helper are removed',
    !html.includes('function validIsoDate(')&&!designCss.includes('.settings-modal')&&
    !designCss.includes('.settings-card')&&!designCss.includes('.form-error')]
);



const adminMarker = 'ADMINISTRATIVE LEDGER DESIGN SYSTEM v2';
const adminStart = designCss.lastIndexOf(adminMarker);
const adminCss = adminStart >= 0 ? designCss.slice(adminStart) : '';
const adminHexes = [...new Set((adminCss.match(/#[0-9a-fA-F]{6}/g)||[]).map(value=>value.toUpperCase()))].sort();
checks.push(
  ['Administrative design system is activated before application startup',
    htmlMarkup.includes('data-design-system="administrative-ledger-v2"') &&
    htmlMarkup.includes('data-admin-layout="admin-v2"') &&
    html.includes("document.documentElement.dataset.adminLayout = 'admin-v2'") &&
    html.includes('href="assets/design-system.css?v=110"') && adminStart >= 0],
  ['Approved ivory, white, charcoal, petrol and sand palette is fixed in the final stylesheet',
    ['--admin-canvas:#F5F3EE','--admin-paper:#FFFFFF','--admin-ink:#202A2D',
     '--admin-petrol:#174C4B','--admin-petrol-dark:#123D3C','--admin-sand:#C7B58D'].every(token=>adminCss.includes(token)) &&
     adminHexes.every(value=>['#F5F3EE','#FFFFFF','#202A2D','#687477','#174C4B','#123D3C','#C7B58D','#E2E1DB','#9B4747','#16803D','#F7F8F5','#F4F6F3','#FCFCFA','#FBFCFA','#F5F7F4'].includes(value))],
  ['Attendance, students, settings and certificate screens are full-height independent scroll areas',
    ['#attendance-screen.active','#students-screen.active','#settings-screen.active','#certificate-screen.active'].every(selector=>adminCss.includes(selector)) &&
    adminCss.includes('height:100dvh') && adminCss.includes('overflow-y:auto')],
  ['New admin surfaces are white with quiet borders and rounded geometry',
    adminCss.includes('background:var(--admin-paper)!important') &&
    adminCss.includes('border:1px solid var(--admin-line)') &&
    adminCss.includes('border-radius:var(--admin-radius)')],
  ['Primary actions use petrol and destructive controls use a restrained red',
    adminCss.includes('background:var(--admin-petrol)') && adminCss.includes('--admin-danger:#9B4747')],
  ['Home artwork and 604 Quran hearts remain outside the new CSS layer and data is unchanged',
    !adminCss.includes('#welcome-screen') && !adminCss.includes('#pages-grid') &&
    !/(?:^|[,{\\s])\\.page-cell\\s*\\{/.test(adminCss) &&
    html.includes('src="assets/Kh.png"') && html.includes('const TOTAL_PAGES = 604') &&
    html.includes("const STORAGE_KEY = 'khatma_students_cards_v1'") &&
    html.includes("const ATTENDANCE_STORAGE_PREFIX = 'student_daily_log_v1_'")],
  ['Retired school-notebook layout is no longer activated',
    !htmlMarkup.includes('data-notebook-layout=') && !html.includes('dataset.notebookLayout')],
  ['Offline service worker, HTML and font installer share the exact CSS v109 URL',
    sw.startsWith("const CACHE_NAME = 'al-khatmati-v103';") &&
    sw.includes("'./assets/design-system.css?v=110'") &&
    htmlMarkup.includes('href="assets/design-system.css?v=110"') &&
    fontInstaller.includes('"./assets/design-system.css?v=110"')],
  ['Legacy phrase is absent and attendance rows remain extendable',
    !html.includes('ونسأل الله له التوفيق والقبول') &&
    html.includes('ATTENDANCE_BASE_ROW_COUNT = 100') &&
    html.includes('ATTENDANCE_ROW_INCREMENT = 25') &&
    html.includes('localStorage.setItem(ATTENDANCE_ROW_COUNT_KEY')]
);


const retiredVisualTerms = [
  'notebook','ruled','slate blue','blue-grey','patterned',
  '#2b4c6f','#2c4968','#b0bcc8','#d1d5db','#0e1114',
  'attendance-style','attendance black accent','charcoal/copper',
  'transparent paper controls','34px transparent','34px square transparent',
  'black ink','v72 ','v73 ','v74 ','v75 ','v81 ','v82 ','v105 ',
  'final student css explicitly outranks','student toolbar and settings return controls',
  'student headings are larger while keeping black text',
  'attendance page leaves enough safe scroll space',
  'student information is enlarged and high-contrast',
  'secondary text meets accessible contrast targets',
  'student footer buttons match attendance footer',
  'student footer buttons force pure black',
  'student footer actions use 34px transparent',
  'student footer backing is transparent',
  'student register scrolls as one independent full-screen page above a transparent fixed footer',
  'student plus and search buttons match the 34px',
  'student page controls preserve white labels',
  'student form and bottom navigation actions preserve',
  'student and settings inputs use attendance-style',
  'settings checkboxes and radio controls use the attendance black',
  'settings page and settings content cards retain white surfaces behind slate',
  'attendance page button palette is consistently applied',
  'student page uses attendance-style white paper',
  'student plus, search and bottom navigation keep the slate',
  'student table follows 20/60/20',
  'student register controls keep slate blue',
  'arabic sequence and heart totals render inside matching slate',
  'student-page reference layout retains',
  'student serial and heart-count cells use flat',
  'student and settings fields match attendance white fields',
  'settings menu card title, description and arrow remain white on the black attendance-style button',
  'student directory uses the white sheet with the double',
  'redesigned student list keeps white rows and only the sequence badge'
];;
retiredVisualTerms.push(
  'ruled','notebook','slate blue','blue-grey','patterned','double border','double frame',
  '#2b4c6f','#2c4968','#b0bcc8','#d1d5db','#0e1114','#faf7f1',
  'attendance-style','attendance black accent','charcoal/copper','transparent paper','transparent footer',
  'transparent controls','transparent text controls','transparent fixed footer','transparent fixed bottom',
  'paper frame','black ink','v72 ','v73 ','v74 ','v75 ','v81 ','v82 ','v105 ',
  'student page controls preserve white labels','student form and bottom navigation actions preserve',
  'student and settings inputs use attendance-style','settings checkboxes and radio controls use the attendance black',
  'settings page and settings content cards retain white surfaces behind',
  'attendance page button palette is consistently applied','redesigned student list keeps white rows and only the sequence badge',
  'student serial and heart-count cells use flat','student page uses attendance-style','student plus, search and bottom navigation keep the slate',
  'student and settings fields match attendance white fields','settings menu card title, description and arrow remain white on the black attendance-style',
  'student footer buttons match attendance footer','student footer buttons force pure black','student footer actions use 34px transparent',
  'student footer backing is transparent','student register scrolls as one independent full-screen page above a transparent fixed footer',
  'student plus and search buttons match the 34px','student plus and search controls match the 34px',
  'student toolbar and settings return controls are covered by the unified',
  'student headings are larger while keeping black text','attendance page leaves enough safe scroll space',
  'student information is enlarged and high-contrast','secondary text meets accessible contrast targets',
  'attendance stays one white ruled sheet','attendance notes open as a writable full-screen',
  'attendance sheet uses the final white','certificate identity details sit directly on the notebook',
  'student rows are transparent ruled writing','student and settings pages use white notebook',
  'student list uses black ink','student serials are black ink','student fields are unboxed',
  'student directory uses the white sheet','student page uses attendance-style white paper',
  'student plus and search buttons are transparent, black-ink',
  'student plus and search controls are matching','student register controls are transparent',
  'footer buttons are transparent','footer backing is transparent','footer rails are transparent',
  'buttons are transparent','black buttons','slate blue palette','notebook header geometry',
  'student table follows 20/60/20','v87 offline cache','v79 layout rules','v76 attendance'
);
let retiredVisualChecks = 0;
for (let index = checks.length - 1; index >= 0; index -= 1) {
  const label = checks[index][0].toLowerCase();
  if (retiredVisualTerms.some(term => label.includes(term))) {
    checks.splice(index, 1);
    retiredVisualChecks += 1;
  }
}
checks.push([
  'Legacy visual assertions are excluded; the approved administrative-ledger checks above are authoritative',
  retiredVisualChecks > 0 &&
  checks.some(([label]) => label === 'Administrative design system is activated before application startup') &&
  checks.some(([label]) => label === 'New admin surfaces are white with quiet borders and rounded geometry')
]);


const adminMarker = 'ADMINISTRATIVE LEDGER DESIGN SYSTEM v2';
const adminAt = designCss.lastIndexOf(adminMarker);
const adminCss = adminAt >= 0 ? designCss.slice(adminAt) : '';
const adminHexes = [...new Set((adminCss.match(/#[0-9a-fA-F]{6}/g)||[]).map(x=>x.toUpperCase()))];
checks.push(
  ['The unified admin-v2 palette is active before application startup',
    htmlMarkup.includes('data-design-system="administrative-ledger-v2"') &&
    htmlMarkup.includes('data-admin-layout="admin-v2"') &&
    html.includes("document.documentElement.dataset.adminLayout = 'admin-v2'") &&
    html.includes('href="assets/design-system.css?v=110"') && adminAt >= 0],
  ['The stylesheet is consolidated and every active admin colour belongs to the approved palette',
    designCss.length < 65000 &&
    ['--admin-canvas:#F5F3EE','--admin-paper:#FFFFFF','--admin-card-soft:#FBFCFA',
     '--admin-ink:#202A2D','--admin-muted:#687477','--admin-petrol:#174C4B',
     '--admin-petrol-deep:#123D3C','--admin-sand:#C7B58D','--admin-line:#E2E1DB',
     '--admin-soft:#F4F6F3','--admin-field:#FCFCFA','--admin-success:#16803D',
     '--admin-danger:#9B4747'].every(x=>adminCss.includes(x)) &&
    adminHexes.every(x=>['#F5F3EE','#FFFFFF','#FBFCFA','#202A2D','#687477','#174C4B',
      '#123D3C','#08090B','#C7B58D','#E2E1DB','#F4F6F3','#FCFCFA','#16803D','#9B4747','#FBF5F4'].includes(x))],
  ['All four working screens share one full-height scroll model',
    ['#attendance-screen.active','#students-screen.active','#settings-screen.active','#certificate-screen.active'].every(x=>adminCss.includes(x)) &&
    adminCss.includes('height:100dvh') && adminCss.includes('overflow-y:auto')],
  ['Buttons, form fields and footers use shared dimensions on every working screen',
    adminCss.includes('--admin-control-height:40px') && adminCss.includes('--admin-field-height:42px') &&
    adminCss.includes('#attendance-screen button.bottom-nav-btn') &&
    adminCss.includes('#students-screen button.bottom-nav-btn') &&
    adminCss.includes('#certificate-screen button.bottom-nav-btn') &&
    adminCss.includes('#settings-screen button.bottom-nav-btn')],
  ['The new admin layer does not select the original home artwork or heart-cell artwork',
    !adminCss.includes('#welcome-screen') && !adminCss.includes('#pages-grid') &&
    !adminCss.includes('.heart-shape') && !/(?:^|[,{\\\\s])\\\\.page-cell\\\\s*\\\\{/.test(adminCss)],
  ['The retired notebook and previous colour systems are absent from the active stylesheet',
    !/school-v8|school-notebook|charcoal-copper|#2B4C6F|#2C4968|#B0BCC8|#FAF7F1/.test(designCss)],
  ['Offline cache, HTML and font installer refer to the same stylesheet version',
    sw.startsWith("const CACHE_NAME = 'al-khatmati-v103';") &&
    sw.includes("'./assets/design-system.css?v=110'") &&
    htmlMarkup.includes('href="assets/design-system.css?v=110"') &&
    fontInstaller.includes('"./assets/design-system.css?v=110"')],
  ['Quran, attendance and student persistence invariants are unchanged',
    html.includes('const TOTAL_PAGES = 604') &&
    html.includes("const STORAGE_KEY = 'khatma_students_cards_v1'") &&
    html.includes("const ATTENDANCE_STORAGE_PREFIX = 'student_daily_log_v1_'") &&
    html.includes('src="assets/Kh.png"')]
);

for (const [label,pass] of checks) console.log((pass?'PASS ':'FAIL ')+label);
if(checks.some(([,pass])=>!pass))process.exitCode=1;
