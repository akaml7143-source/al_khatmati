import { readFileSync, existsSync } from 'node:fs';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const ranker = require('../www/student-ranking.js');
const attendanceLinker = require('../www/attendance-student-link.js');
const html = readFileSync(new URL('../www/index.html', import.meta.url), 'utf8');
const workflow = readFileSync(new URL('../.github/workflows/build-apk.yml', import.meta.url), 'utf8');
const fontInstaller = readFileSync(new URL('../scripts/install-markazi-text-font.py', import.meta.url), 'utf8');
const sw = readFileSync(new URL('../www/sw.js', import.meta.url), 'utf8');
const config = JSON.parse(readFileSync(new URL('../capacitor.config.json', import.meta.url), 'utf8'));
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
const checks = [
 ['Attendance page title, controls and sequence label match the requested layout',html.includes('سجّل الحضور اليومي')&&!html.includes('سجل يومي مستقل')&&html.includes('اليوم السابق')&&html.includes('اليوم التالي')&&html.includes('<span>التسلسل</span>')&&html.includes('attendance-topline > .attendance-search-wrap { grid-column:2;')],
 ['Students list header is centered with a compact add button right and search left',html.includes('أسماء الطلاب الكرام')&&html.includes('students-header-actions')&&html.includes('students-add-btn')&&html.includes('grid-template-columns:auto minmax(0,1fr) 38px')],
 ['Student information PIN expires after two minutes without a visible countdown',html.includes('manageAccessUntil = Date.now() + 120000')&&html.includes('window.setTimeout(() => {')&&html.includes("if (panel === 'manage' && Date.now() >= manageAccessUntil)")&&!html.includes('الوقت المتبقي')&&!html.includes('دقيقة متبقية')&&!html.includes('manage-access-countdown')],
 ['Student storage key and local persistence remain unchanged',html.includes("const STORAGE_KEY = 'khatma_students_cards_v1'")&&html.includes('localStorage.getItem(STORAGE_KEY)')&&html.includes('localStorage.setItem(STORAGE_KEY')],
 ['The fixed default registration date is 2026/12/15',html.includes("const DEFAULT_REGISTRATION_DATE = '2026-12-15'")&&html.includes('function todayLocalIso() { return DEFAULT_REGISTRATION_DATE;')],
 ['New registration form contains name, date, phone and address fields',['student-name','student-date','student-phone','student-address'].every(x=>html.includes('id="'+x+'"'))&&html.includes("addStudent($('student-name').value, normalizedDate, $('student-phone').value, $('student-address').value)")],
 ['Custom Arabic calendar renders days and supports month navigation',['student-date-picker','date-month-label','date-picker-days','date-prev-month','date-next-month','date-picker-close'].every(x=>html.includes('id="'+x+'"'))&&html.includes('class="date-picker-weekdays"')&&html.includes('function renderStudentCalendar()')&&html.includes('calendarMonthNames')],
 ['Selected date is displayed with Arabic digits in year/month/day order',html.includes("return arabicDigits(year) + '/' + arabicDigits(month).padStart(2, '٠') + '/' + arabicDigits(day).padStart(2, '٠')")],
 ['Legacy student records keep completion pages and receive blank contact values',html.includes('function normalizeStudent(item)')&&html.includes('completedPages: [...pages].sort((a, b) => a - b)')&&html.includes("phone: typeof item.phone === 'string' ? item.phone : ''")&&html.includes("address: typeof item.address === 'string' ? item.address : ''")],
 ['New student phone and address are saved',html.includes("phone: String(phone || '').trim()")&&html.includes("address: String(address || '').trim()")],
 ['Heart taps request the PIN before changing a page state',html.includes("requestPin('heart', { page })")&&html.includes('function completePageToggle(page)')&&html.includes("pending.action === 'heart'")&&html.includes("const ADMIN_PIN = [19, 91].join('')")],
 ['PIN is masked and auto-checked after four digits without a separate enter button',html.includes('id="admin-pin" type="password"')&&html.includes("$('admin-pin').addEventListener('input'")&&html.includes("if ($('admin-pin').value.length === 4) confirmPin()")&&!html.includes('class="pin-confirm"')],
 ['Student information menu opens a PIN popup immediately',html.includes('١. معلومات الطلاب')&&html.includes('data-settings-panel="manage"')&&html.includes("requestPin('manage-students')")&&!html.includes('unlock-manage-students')],
 ['Student information cards display name, phone, address, date, edit and delete',html.includes("name.className = 'student-manage-name'")&&html.includes("'رقم الهاتف: '")&&html.includes("'عنوان السكن: '")&&html.includes("'تاريخ التسجيل: '")&&html.includes("edit.textContent = 'تعديل'")&&html.includes("remove.textContent = 'حذف'")],
 ['Student edit form updates phone and address as well as name',['edit-student-name','edit-student-phone','edit-student-address'].every(x=>html.includes('id="'+x+'"'))&&html.includes("student.phone = $('edit-student-phone').value.trim()")&&html.includes("student.address = $('edit-student-address').value.trim()")],
 ['Search no longer includes the × clear button',html.includes('id="student-search-input"')&&!html.includes('student-search-clear')],
 ['Color selection controls are removed and the application theme is fixed to green',!html.includes('data-color-theme-choice=')&&!html.includes('settings-detail-colors')&&html.includes("document.body.dataset.appTheme = 'green'")&&html.includes(".welcome-screen,.welcome-hero { background:#08090b !important;")],
  ['Black is limited to the home cover and green is fixed on app cards',!html.includes('data-color-theme-choice=')&&html.includes("document.body.dataset.appTheme = 'green'")&&html.includes(".welcome-screen,.welcome-hero { background:#08090b !important;")&&html.includes(".panel-card,.settings-screen-card,.settings-menu-card,.student-entry,.form-card")],
  ['Redesigned home slide button retains its arrow and short Arabic prompt',html.includes('class="swipe-control"')&&html.includes('class="swipe-thumb"')&&html.includes('class="swipe-label"')&&html.includes('اسحب للدخول')&&html.includes('width:min(88vw,320px)')],
 ['All 604 hearts remain generated and completion remains per student',html.includes('const TOTAL_PAGES = 604')&&html.includes('for (let page = 1; page <= TOTAL_PAGES; page += 1)')&&html.includes('student.completedPages = [...next].sort((a, b) => a - b)')],
 ['App display name and package identifier remain unchanged',config.appName==='الختمة'&&config.appId==='com.akaml7143.alkhatmati'],
 ['Original home artwork and Android icon generator remain',html.includes('src="assets/kam.jpg"')&&existsSync(new URL('../www/assets/kam.jpg',import.meta.url))&&existsSync(new URL('../scripts/generate-android-icons.py',import.meta.url))],
 ['Native Android haptics remain enabled',existsSync(new URL('../scripts/configure-android-native.py',import.meta.url))&&html.includes('window.KhatmaHaptics')&&html.includes('bridge.pulse')],
  ['Font installation preserves the attendance matcher in the offline app shell',fontInstaller.includes('./attendance-student-link.js')],
 ['Offline service worker cache is incremented for the new UI',sw.includes('al-khatmati-v18')&&!sw.includes('al-khatmati-v17')&&sw.includes('attendance-student-link.js')],
 ['Attendance starts a new phone-local date automatically after midnight and on resume',html.includes('function localTodayIso()')&&html.includes('function scheduleAttendanceMidnightCheck()')&&html.includes('function refreshAttendanceDayBoundary()')&&html.includes('refreshAttendanceDayBoundary();')],
 ['Attendance search button supports date and latest student-name lookup',html.includes('id="attendance-search-toggle"')&&html.includes('id="attendance-search-input"')&&html.includes('function performAttendanceSearch()')&&html.includes('function parseAttendanceSearchDate(value)')&&html.includes('function normalizeAttendanceSearchName(value)')&&html.includes('latestMatch = { date, index, name: names[index] }')],
 ['Attendance history search opens the matching saved date and row',html.includes('selectAttendanceDate(latestMatch.date)')&&html.includes('field.scrollIntoView')&&html.includes('attendance-search-results')],
  ['Home entry is a single outlined black-and-gold swipe control',html.includes('width:min(88vw,320px)')&&html.includes('height:64px')&&html.includes('اسحب للدخول')&&html.includes('border:1px solid rgba(220,190,125,.92)')],
 ['Every enabled application button receives vibration feedback',html.includes("event.target.closest('button')")&&html.includes('if (!button || button.disabled) return;')&&html.includes('if (button !== swipeHandle) vibrate(16);')],
 ['Attendance and student data remain in separate storage keys',html.includes("const ATTENDANCE_STORAGE_PREFIX = 'student_daily_log_v1_'")&&html.includes("const STORAGE_KEY = 'khatma_students_cards_v1'")],
 ['Attendance screen is between home and student cards',html.indexOf('id="welcome-screen"') < html.indexOf('id="attendance-screen"') && html.indexOf('id="attendance-screen"') < html.indexOf('id="students-screen"') && html.includes("showScreen('attendance-screen')")],
 ['Attendance has 40 numbered blank name fields and no attendance status controls',html.includes('const ATTENDANCE_ROW_COUNT = 40')&&html.includes('attendance-serial')&&html.includes('attendance-name-input')&&html.includes('arabicDigits(index + 1)')&&!html.includes('حاضر')&&!html.includes('غائب')],
 ['Attendance uses separate daily storage and preserves student-card storage key',html.includes("const ATTENDANCE_STORAGE_PREFIX = 'student_daily_log_v1_'")&&html.includes('localStorage.setItem(attendanceStorageKey(attendanceSelectedDate)')&&html.includes("const STORAGE_KEY = 'khatma_students_cards_v1'")],
  ['Attendance header contains only search and previous/next buttons',html.includes('class="attendance-topline"')&&html.includes('id="attendance-search-toggle"')&&html.includes('id="attendance-prev-day"')&&html.includes('id="attendance-next-day"')&&!html.includes('id="attendance-date-input"')&&!html.includes('id="attendance-today"')&&!html.includes('id="attendance-copy-names"')&&!html.includes('id="attendance-clear-day"')&&!html.includes('class="attendance-toolbar"')],
 ['Attendance navigation connects home, attendance and student names',html.includes("$('attendance-open-students').addEventListener('click'")&&html.includes("$('back-welcome').addEventListener('click', () => { resetRegistrationForm(); showScreen('attendance-screen'); })")],
 ['Persistent release signing secrets and expected certificate remain configured',workflow.includes('ANDROID_KEYSTORE_BASE64')&&workflow.includes('ANDROID_KEYSTORE_PASSWORD')&&workflow.includes('ANDROID_KEY_ALIAS')&&workflow.includes('ANDROID_KEY_PASSWORD')&&workflow.includes('c1966683f639c7f4f7d1aa7c3c89037101801c6608067bee610a4bbbf31b72d3')],
 ['Android versionCode is incremented using the GitHub run number',workflow.includes('Set increasing Android app version')&&workflow.includes('versionCode ' + String.fromCharCode(36) + '{GITHUB_RUN_NUMBER}')&&workflow.includes('versionName')],
 ['Offline Markazi Text font install remains in the workflow',workflow.includes('scripts/install-markazi-text-font.py')&&workflow.includes('Markazi Text')],
 ['Page numbers remain Arabic-Indic',html.includes('number.textContent = arabicDigits(page)')],
 ['Student ranking and name search helper still work',ranked.map(x=>x.student.id).join(',')==='a,b,c'&&filtered.length===1&&filtered[0].student.id==='b'],
 ['Attendance uses exact full-three-part Arabic name matching and opens the matching heart card',html.includes('src="attendance-student-link.js"')&&html.includes("openStudent(studentId, 'attendance-screen')")&&html.includes('field.dataset.studentId = result.student.id')&&html.includes('field.readOnly = true')&&html.includes('attendance-name-linked')],
 ['Matched attendance names can be edited again with a dedicated edit control',html.includes('attendance-edit-name')&&html.includes('name.readOnly = false')&&html.includes('name.setSelectionRange(name.value.length, name.value.length)')],
 ['Heart-card back navigation returns to the attendance screen',html.includes('studentCardReturnScreen = returnScreen')&&html.includes('showScreen(destination)')],
 ['Full Arabic triple names match despite diacritics and hamza variants',exactAttendanceMatch.status==='matched'&&exactAttendanceMatch.student.id==='student-1'],
 ['Matcher requires three name parts and rejects a different full name',incompleteAttendanceMatch.status==='incomplete'&&wrongAttendanceMatch.status==='not-found'],
 ['Duplicate registered triple names remain safely ambiguous',ambiguousAttendanceMatch.status==='ambiguous'],
 ['Inline app JavaScript parses successfully',(()=>{const m=html.match(/<script>\s*'use strict';([\s\S]*?)<\/script>/);if(!m)return false;new Function(m[1]);return true;})()]
];
for (const [label,pass] of checks) console.log((pass?'PASS ':'FAIL ')+label);
if(checks.some(([,pass])=>!pass))process.exitCode=1;
