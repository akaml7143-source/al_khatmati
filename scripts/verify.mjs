import { readFileSync, existsSync } from 'node:fs';
import { resolve, relative, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';
import { Script } from 'node:vm';

const require = createRequire(import.meta.url);
const root = resolve(fileURLToPath(new URL('..', import.meta.url)));
const www = resolve(root, 'www');
const read = (path) => readFileSync(resolve(root, path), 'utf8');
const readJson = (path) => JSON.parse(read(path));
const html = read('www/index.html');
const css = read('www/assets/design-system.css');
const HEART_LAYER_MARKER = '/* ===== Consolidated heart and backup layout rules ===== */';
const PALETTE_LAYER_MARKER = '/* ===== Consolidated ivory and burgundy palette rules ===== */';
const heartLayerAt = css.indexOf(HEART_LAYER_MARKER);
const paletteLayerAt = css.indexOf(PALETTE_LAYER_MARKER);
if (heartLayerAt < 0 || paletteLayerAt <= heartLayerAt) throw new Error('Consolidated CSS layer markers are missing or out of order.');
const baseCss = css.slice(0, heartLayerAt);
const heartCss = css.slice(heartLayerAt + HEART_LAYER_MARKER.length, paletteLayerAt);
const paletteCss = css.slice(paletteLayerAt + PALETTE_LAYER_MARKER.length);
const mushafNative = read('native/MushafComposeOverlay.kt');
const mushafBridge = read('native/KhatmaMushafNativeBridge.java');
const mushafConfig = read('scripts/configure-mushaf-compose.py');
const buildWorkflow = read('.github/workflows/build-apk.yml');
const sw = read('www/sw.js');
const manifest = readJson('www/manifest.webmanifest');
const config = readJson('capacitor.config.json');
const nativeScript = read('scripts/configure-android-native.py');
const quranAudit = read('scripts/verify-mushaf-source.py');
const quranLock = read('scripts/mushaf-integrity.lock.json');
const fontInstaller = read('scripts/install-markazi-text-font.py');
const iconGenerator = read('scripts/generate-android-icons.py');
const assetAudit = read('scripts/audit-assets.py');
const ranker = require('../www/student-ranking.js');
const attendanceLinker = require('../www/attendance-student-link.js');
const appStatistics = require('../www/attendance-statistics.js');
require('../www/date-utils.js');
const dateUtils = globalThis.KhatmaDateUtils;

const results = [];
function check(name, condition, detail = '') {
  const passed = Boolean(condition);
  results.push({name, passed, detail});
  process.stdout.write((passed ? 'PASS ' : 'FAIL ') + name + (detail ? ' — ' + detail : '') + '\n');
}
function section(name, condition) {
  check(name, condition);
}
function scriptBodies() {
  return [...html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi)]
    .filter((match) => !/\bsrc\s*=/i.test(match[1]) && match[2].trim());
}
function countCssBraces(source) {
  const clean = source.replace(/\/\*[\s\S]*?\*\//g, '');
  let depth = 0;
  for (const char of clean) {
    if (char === '{') depth++;
    if (char === '}') depth--;
    if (depth < 0) return false;
  }
  return depth === 0;
}
function extractFunctionSource(source, name) {
  const start=source.indexOf('function '+name+'(');
  if(start<0)return '';
  const open=source.indexOf('{',start);
  if(open<0)return '';
  let depth=0;
  for(let i=open;i<source.length;i++){
   if(source[i]==='{')depth++;
   else if(source[i]==='}'&&--depth===0)return source.slice(start,i+1);
  }
  return '';
}
function localReferenceExists(raw) {
  const value = raw.trim();
  if (!value || /^(?:#|data:|https?:|mailto:|tel:|javascript:)/i.test(value)) return true;
  const clean = value.split(/[?#]/, 1)[0].replace(/^\.\/+/, '');
  if (!clean) return true;
  const target = resolve(www, clean);
  const rel = relative(www, target);
  return rel !== '..' && !rel.startsWith('..' + sep) && existsSync(target);
}

const totalPages = 604;
const ranked = ranker.rankStudents([
  {id:'a',name:'أحمد',completedPages:[1,2,3,3,605,-1]},
  {id:'b',name:'حسن',completedPages:[1,2]},
  {id:'c',name:'ثالث',completedPages:[]}
]);
const exactMatch = attendanceLinker.matchStudentName(
  [{id:'student-1',name:'أَحْمَدُ مُحَمَّدٌ عَلِيٌّ'}],
  'احمد محمد علي'
);
const incompleteMatch = attendanceLinker.matchStudentName(
  [{id:'student-1',name:'أحمد محمد علي'}], 'أحمد'
);
const wrongMatch = attendanceLinker.matchStudentName(
  [{id:'student-1',name:'أحمد محمد علي'}], 'أحمد محمد حسن'
);
const ambiguousMatch = attendanceLinker.matchStudentName([
  {id:'student-1',name:'أحمد محمد علي'},
  {id:'student-2',name:'احمد محمد علي'}
], 'احمد محمد علي');

check('Heart totals ignore duplicates and out-of-range page numbers',
  ranker.completedHeartCount({completedPages:[1,2,2,604,605,0,-1]}) === 3);
check('Student ranking sorts by completed hearts and keeps stable ties',
  ranked.map((entry) => entry.student.id).join(',') === 'a,b,c' &&
  ranked.map((entry) => entry.rank).join(',') === '1,2,3');
check('Student search normalizes Arabic hamza and finds the correct record',
  ranker.filterRankedStudents(ranked, 'حسن').length === 1 &&
  ranker.filterRankedStudents(ranked, 'حسن')[0].student.id === 'b');
check('Three-part student names are validated after removing Arabic diacritics',
  attendanceLinker.validateFullName('أَحْمَدُ مُحَمَّدٌ عَلِيٌّ').valid === true &&
  attendanceLinker.validateFullName('أحمد محمد').status === 'incomplete');
check('Attendance name matching handles exact, incomplete, wrong and ambiguous names',
  exactMatch.status === 'matched' &&
  incompleteMatch.status === 'incomplete' &&
  wrongMatch.status === 'not-found' &&
  ambiguousMatch.status === 'ambiguous');
check('Arabic and Persian date digits normalize correctly',
  dateUtils.normalize('٢٠٢٦/١٢/٢١') === '2026-12-21' &&
  dateUtils.normalize('۲۱/۱۲/۲۰۲۶') === '2026-12-21');
check('Calendar validation rejects impossible dates and accepts leap day',
  dateUtils.normalize('2024-02-29') === '2024-02-29' &&
  dateUtils.normalize('2025-02-29') === null &&
  dateUtils.normalize('2026-13-01') === null);
check('Date formatter returns Arabic-Indic digits and a consistent date format',
  dateUtils.formatArabic('2026-12-05') === '٢٠٢٦/١٢/٠٥');

check('Application is Arabic RTL and identifies the admin-v4 design system',
  /<html[^>]+lang="ar"[^>]+dir="rtl"/i.test(html) &&
  html.includes('data-design-system="administrative-ledger-v4"') &&
  html.includes('data-admin-layout="admin-v4"'));
check('The application creates 604 hearts with immediate colour updates and durable page-state mapping',
  html.includes('const TOTAL_PAGES = 604') && html.includes('function buildPageGrid()') &&
  html.includes("const grid = $('heart-pages-grid')") &&
  html.includes("heart.className = 'heart-page'") &&
  html.includes("number.textContent = arabicDigits(page)") &&
  html.includes("glyph.textContent = '🤍';") && html.includes("if (glyph) glyph.textContent = isDone ? '❤️' : '🤍';") && !html.includes('\u2764\uFE0F\u200D\uD83E\uDE79') &&
  html.includes('function flushPendingHeartSave()') &&
  html.includes('function queuePendingHeartSave(student, before)') &&
  html.includes('function updateSinglePageState(student, page)') &&
  html.includes('updateSinglePageState(student, page);\n      queuePendingHeartSave(student, before);') &&
  html.includes('student.completedPages') && html.includes("const STORAGE_KEY = 'khatma_students_cards_v1'") &&
  html.includes('id="heart-pages-scroll"') && html.includes('id="heart-pages-grid"') &&
  heartCss.includes('@keyframes khatma-heart-beat') &&
  !html.includes('function pulsePageCell(page)') &&
  !html.includes('tree-leaf') && !html.includes('شجرة الختمة'));
check('The hearts screen opens the original native Sana Al-Ayat Mushaf renderer',
  html.includes('id="mushaf-panel"') &&
  html.includes('window.KhatmaMushafNative') &&
  html.includes('JSON.stringify(student.mushafMarks)') && html.includes('String(student.id)') &&
  html.includes("window.khatmaMushafNativeEvent = function") &&
  html.includes("eventName === 'complete'") &&
  html.includes("eventName === 'bookmark'") &&
  html.includes("grid.dataset.pageClickDelegation !== 'true'") &&
  html.includes("grid.addEventListener('click', (event) => {") &&
  html.includes("event.target.closest('.heart-page')") &&
  !html.includes("heart.addEventListener('click'") &&
  html.includes("openMushafPage(page);") &&
  !html.includes("else togglePage(page);") &&
  mushafNative.includes('MushafPager(') &&
  mushafNative.includes('tajweed = false') &&
  mushafNative.includes('naturalMadd = false') &&
  mushafNative.includes('colors = mushafPalette') && mushafNative.includes('MushafColors.Dark') && mushafNative.includes('darkColorScheme(') &&
  mushafNative.includes('Quran.PAGE_COUNT') &&
  mushafNative.includes('rememberMushafPagerState(initialPage)') &&
  mushafNative.includes('sana_alexandria') &&
  mushafNative.includes('juzArabicOrdinal(juz)') &&
  mushafBridge.includes('public void open(') && mushafBridge.includes('String marksJson') &&
  mushafBridge.includes('public void setDone(boolean done)') &&
  mushafBridge.includes('public void setBookmarks(String bookmarksJson)') &&
  mushafBridge.includes('public void goToPage(int page, boolean done)') &&
  mushafBridge.includes('public void close()') &&
  mushafConfig.includes('com.github.sherifshabans:mushaf-text:1.4.1') &&
  mushafConfig.includes('buildFeatures { compose true }') &&
  mushafConfig.includes('gradle-8.11.1') &&
  mushafConfig.includes('KhatmaMushafNativeBridge(this, webView)') &&
  !html.includes('mushaf-reader.js') && !html.includes('quran-pages.json') &&
  !sw.includes('mushaf-reader.js') && !sw.includes('quran-pages.json') &&
  !fontInstaller.includes('mushaf-reader.js') && !fontInstaller.includes('quran-pages.json'));
check('Mushaf has two matching 155–170dp footer actions, equal top/bottom spacing and no removed controls',
  !mushafNative.includes('R.drawable.mushaf_logo') &&
  !mushafNative.includes('Icons.Outlined.MoreVert') &&
  !mushafNative.includes('Icons.Outlined.Bookmark') &&
  !mushafNative.includes('Icons.Outlined.Check') &&
  !mushafNative.includes('العلامات المرجعية') &&
  !mushafNative.includes('Slider(') &&
  !mushafNative.includes('MushafNight') &&
  mushafNative.includes('.background(mushafPalette.paper)') &&
  mushafNative.includes('.padding(top = 44.dp, bottom = 44.dp)') &&
  mushafNative.includes('.height(44.dp)') &&
  mushafNative.includes('Arrangement.SpaceBetween') &&
  mushafNative.includes('val buttonWidth = minOf(132.dp') &&
  mushafNative.includes('MushafMoonButton(') &&
  mushafNative.includes('MushafPenButton(') &&
  mushafNative.includes('private val MushafPetrol: Color get() = MushafAccentState.value') &&
  mushafNative.includes('.background(MushafPetrol)') &&
  mushafNative.includes('fun updateAccentColor(accentColor: String)') &&
  html.includes('window.KhatmaMushafNative?.setAccentColor(APP_COLOR_THEMES[key].color)') &&
  mushafNative.includes('onNightModeChanged') &&
  mushafNative.includes('onPenChanged') &&
  mushafNative.includes('nightMode = nightMode') &&
  mushafNative.includes('RoundedCornerShape(9.dp)') &&
  mushafNative.includes('text = if (selected) "☀" else "☾"') &&
  !mushafNative.includes('Toast.makeText') &&
  mushafNative.includes('"الرجوع للقلوب"') &&
  mushafNative.includes('"أتممت القراءة"') &&
  mushafNative.includes('.height(34.dp)') &&
  mushafNative.includes('onClose(currentPage)') &&
  mushafNative.includes('onComplete(currentPage)'));
check('Native completion and bookmarks stay linked to the existing student record',
  html.includes('function updateMushafCompletionState()') &&
  html.includes('window.KhatmaMushafNative?.setDone(completed)') &&
  html.includes('window.KhatmaMushafNative?.setBookmarks(JSON.stringify(bookmarks))') &&
  html.includes("if (eventName === 'complete')") &&
  html.includes('completePageToggle(completedPage)') &&
  html.includes('window.KhatmaMushafNative?.goToPage(nextPage, nextDone)') &&
  mushafNative.includes('LaunchedEffect(requestedPage)') &&
  mushafNative.includes('pagerState.scrollToPage(targetPage)') &&
  html.includes('student.completedPages = [...next].sort((a, b) => a - b)') &&
  !html.includes("requestPin('heart'") &&
  !html.includes('adminAccessGranted'));
check('Opening the Mushaf is guarded against repeated taps and heart buttons give immediate feedback',
  html.includes('let mushafOpening = false;') &&
  html.includes('|| mushafOpening) return;') &&
  html.includes('mushafOpening = true;') &&
  html.includes("if (eventName === 'page') {\n        mushafOpening = false;") &&
  html.includes("if (eventName === 'close') {\n        mushafOpening = false;") &&
  html.includes('mushafOpening = false;\n      nativeMushafVisible = false;') &&
  heartCss.includes('#certificate-screen button.heart-page:active{transform:scale(.96)!important}') &&
  heartCss.includes('transition:transform 120ms ease-out!important'));
check('Mushaf launch failures restore the heart page and do not keep the tap lock',
  html.includes("if (!student) {\n        showHeartsView(true);\n        showFeedback('تعذّر العثور على سجل الطالب لفتح المصحف.', 'error');") &&
  html.includes('try {\n        bridge.open(') &&
  html.includes("showHeartsView(true);\n        showFeedback('تعذّر فتح المصحف. حاول فتح الصفحة مرة أخرى.', 'error');"));
check('The four-digit PIN is restricted to student information and never blocks reading or shows completion popups',
  html.includes("if (action !== 'manage-students') return;") &&
  html.includes("requestPin('manage-students')") &&
  !html.includes("requestPin('heart'") &&
  !html.includes('adminAccessGranted') &&
  !html.includes('أكملت قراءة المصحف كاملاً.') &&
  !html.includes('تمت قراءة الصفحة') &&
  !mushafNative.includes('Toast.makeText') &&
  mushafNative.includes('onClick = { onComplete(currentPage) }'));
check('Saving reading progress skips student-statistics recalculation outside Settings',
  html.includes("if (activeScreenId === 'settings-screen') updateSettingsStatistics(true);") &&
  html.includes('let swipeMaxDistance = 0;') &&
  html.includes('const maxDistance = swipeMaxDistance;') &&
  !html.includes('const maxDistance = Math.max(0, swipeControl.clientWidth - swipeHandle.offsetWidth - 10);'));
check('Home swipe field is white with a black swipe effect, black arrow and black circular outline',
  css.includes('body[data-app-theme="white"] .welcome-screen .swipe-control') &&
  css.includes('background:#fff!important;') &&
  css.includes('body[data-app-theme="white"] .welcome-screen .swipe-wave') &&
  css.includes('rgba(0,0,0,.34)') &&
  css.includes('body[data-app-theme="white"] .welcome-screen .swipe-thumb') &&
  css.includes('border:3px solid #000!important;') &&
  css.includes('color:#000!important;'));
check('Student and attendance persistence identifiers remain unchanged',
  html.includes("const STORAGE_KEY = 'khatma_students_cards_v1'") &&
  html.includes("const ATTENDANCE_STORAGE_PREFIX = 'student_daily_log_v1_'") &&
  html.includes("student_daily_note_v1_"));
check('Attendance register retains its search, note, navigation and row-generation functions',
  ['attendance-search-toggle','attendance-note-toggle','attendance-prev-day','attendance-next-day','attendance-rows']
    .every((id) => html.includes('id="' + id + '"')) &&
  ['function saveAttendanceDay()','function buildAttendanceRows()','function initializeAttendanceSearch()',
   'function positionAttendanceSearchPanel()','function loadAttendanceDay()']
    .every((name) => html.includes(name)));
check('Student directory retains add, search, update and delete actions',
  ['show-add-student','student-search-toggle','student-search-panel','add-student-form','students-list',
   'manage-students-list']
    .every((id) => html.includes('id="' + id + '"') || html.includes('class="' + id + '"')) &&
  html.includes('heart-count-circle') &&
  ['function renderStudents()','function addStudent(','function saveStudents()','function openSettingsDetail(']
    .every((name) => html.includes(name)));
check('Settings subpages and student-manager columns are present',
  ['settings-detail-manage','settings-detail-about','settings-detail-backup','manage-students-content',
   'student-manage-headings']
    .every((id) => html.includes('id="' + id + '"') || html.includes('class="' + id + '"')) &&
  html.includes("function openSettingsDetail(panel)"));
check('Student-specific green Mushaf pen marks remain saved by page and student ID',
  html.includes('function normalizeMushafMarks(value)') &&
  html.includes('function ensureStudentMushafColor(student)') &&
  html.includes("eventName === 'marks'") &&
  html.includes('student.mushafMarks = normalizeMushafMarks') &&
  mushafNative.includes('MushafPenButton(') &&
  mushafNative.includes('text = "✏︎"') &&
  mushafNative.includes('color = Color.White') && mushafNative.includes('private val MushafPetrol: Color get() = MushafAccentState.value') &&
  !mushafNative.includes('MushafQButton(') &&
  !mushafNative.includes('markMenuExpanded') &&
  !mushafNative.includes('Text("الممحاة') &&
  mushafNative.includes('markerLengthPx = 184.dp.toPx()') &&
  mushafNative.includes('markerHeight = 40.dp.toPx()') &&
  mushafNative.includes('Color(0xFF151515)') &&
  mushafNative.includes('color = android.graphics.Color.WHITE') &&
  mushafNative.includes('MushafHighlightGreenHex = "#35A853"') &&
  mushafNative.includes('MushafHighlightGreen.copy(alpha = 0.54f)') &&
  mushafNative.includes('val smoothingFactor = if (movementPx > 18.dp.toPx()) 0.94f else 0.84f') &&
  mushafNative.includes('BlendMode.Clear') &&
  mushafNative.includes('CompositingStrategy.Offscreen') &&
  mushafNative.includes('onMarksChanged(serializeMushafMarks(updated))') &&
  mushafBridge.includes('String studentId') && mushafBridge.includes('String marksJson'));
check('Quran day/night preference affects the 604-page Mushaf only and survives reopening',
  !html.includes('id="heart-mushaf-theme-toggle"') &&
  !html.includes('id="heart-pen-toggle"') &&
  html.includes('function getMushafNightMode()') &&
  html.includes('getMushafNightMode(),') &&
  html.includes('getMushafPenEnabled()') &&
  html.includes("eventName === 'preference'") &&
  mushafNative.includes('MushafMoonButton(') &&
  mushafNative.includes('onNightModeChanged') &&
  mushafNative.includes('onPenChanged') &&
  mushafNative.includes('sendPreferenceEvent("night", enabled)') &&
  mushafNative.includes('sendPreferenceEvent("pen", enabled)') &&
  mushafNative.includes('MushafColors.Dark') &&
  mushafNative.includes('colors = mushafPalette') &&
  mushafNative.includes('darkColorScheme(') &&
  mushafBridge.includes('boolean nightMode') &&
  mushafBridge.includes('boolean startWithPen'));
check('Attendance and student search controls use matching dimensions and icon styling',
  heartCss.includes('#attendance-screen button#attendance-search-toggle') &&
  heartCss.includes('#students-screen button#student-search-toggle') &&
  heartCss.includes('width:34px!important;') &&
  heartCss.includes('height:34px!important;') &&
  heartCss.includes('border-radius:10px!important;'));

check('The larger highlighter follows finger position with reduced tracking lag',
  mushafNative.includes('markerLengthPx = 184.dp.toPx()') &&
  mushafNative.includes('val length = 184.dp.toPx()') &&
  mushafNative.includes('markerHeight = 40.dp.toPx()') &&
  mushafNative.includes('var penPosition by remember') &&
  mushafNative.includes('var penAngle by remember') &&
  mushafNative.includes('penPosition = offset') &&
  mushafNative.includes('penPosition = smoothedPosition') &&
  mushafNative.includes('Math.toDegrees(kotlin.math.atan2') &&
  mushafNative.includes('Matte-black highlighter pen follows the finger') &&
  mushafNative.includes('drawPath(chiselTip, color = Color(0xFF050505))') &&
  mushafNative.includes('if (penMode != null && markerTip != null)') &&
  mushafNative.includes('val smoothingFactor = if (movementPx > 18.dp.toPx()) 0.94f else 0.84f') &&
  mushafNative.includes('val smoothedPosition') && mushafNative.includes('angleDelta.coerceIn(-30f, 30f) * 0.38f'));
check('The pencil button hides the pen on demand while keeping saved annotations',
  mushafNative.includes('Keep penPosition so the pen remains resting on the page.') &&
  mushafNative.includes('penPosition = null') &&
  mushafNative.includes('penMode = if (enablePen) MushafTool.Highlighter else null') &&
  mushafNative.includes('onDragEnd = {') &&
  mushafNative.includes('onDragCancel = {'));
check('The marker is reversible by gripping the nib or its built-in eraser end',
  mushafNative.includes('var penMode by remember') &&
  mushafNative.includes('grabsEraser && !grabsNib -> MushafTool.Eraser') &&
  mushafNative.includes('grabsNib && !grabsEraser -> MushafTool.Highlighter') &&
  mushafNative.includes('val markerLengthPx = 184.dp.toPx()') && mushafNative.includes('val length = 184.dp.toPx()') &&
  mushafNative.includes('if (eraserMode)') &&
  mushafNative.includes('val rubberStart = markerTip.x + capStart + capLength - 1.dp.toPx()'));
check('كامل الكميتي is printed on the pen with the embedded Thuluth font',
  mushafNative.includes('val phrase = "كامل الكميتي"') &&
  mushafNative.includes('R.font.khatma_thuluth') &&
  mushafNative.includes('TextDirectionHeuristics.RTL') &&
  mushafNative.includes('markerInscriptionLayout.draw(inscriptionCanvas)') &&
  buildWorkflow.includes('Install Arabeyes Thuluth font for the pen inscription') &&
  buildWorkflow.includes('ae_fonts_2.0.tar.bz2') &&
  buildWorkflow.includes('THOLOTH-COPYING.txt'));
check('Student-owned highlight color and page-keyed marks remain persisted',
  html.includes('student.mushafHighlightColor') &&
  html.includes('student.mushafMarks = normalizeMushafMarks') &&
  mushafNative.includes('updated[currentPage] = updated[currentPage].orEmpty() + finished') &&
  mushafNative.includes('onMarksChanged(serializeMushafMarks(updated))') &&
  mushafNative.includes('studentId: String'));
check('604 hearts use seven square columns, a empty 🤍 and completed blood-burgundy ❤️ and completed-only varied pulse',
  html.includes("glyph.textContent = '🤍';") &&
  html.includes("if (glyph) glyph.textContent = isDone ? '❤️' : '🤍';") &&
  heartCss.includes('#certificate-screen .heart-pages-grid{display:grid!important;') &&
  heartCss.includes('grid-template-columns:repeat(7,minmax(0,1fr))!important;') &&
  heartCss.includes('gap:8px!important;') &&
  heartCss.includes('aspect-ratio:1/1!important;') &&
  heartCss.includes('padding:6px 18px 32px!important;') &&
  heartCss.includes('-webkit-text-stroke:0 transparent!important;') &&
  heartCss.includes('color:#171717!important;') &&
  heartCss.includes('color:#8F001A!important;') &&
  !heartCss.includes('data:image/svg+xml') &&
  heartCss.includes('font-size:16px!important;') &&
  heartCss.includes('font-weight:500!important;') &&
  heartCss.includes('color:#171717!important;') &&
  heartCss.includes('animation:khatma-heart-beat-soft var(--heart-beat-duration,3.2s) ease-in-out infinite!important;') &&
  heartCss.includes('transform:scale(var(--heart-beat-peak-one,1.04))') &&
  heartCss.includes('@media(prefers-reduced-motion:reduce)'));
check('Nine selectable palettes include three new coordinated colours and update native Mushaf accent',
  html.includes("olive: { label: 'زيتوني هادئ', color: '#526B43' }") &&
  html.includes("mauve: { label: 'بنفسجي هادئ', color: '#75546F' }") &&
  html.includes("deepBlue: { label: 'أزرق عميق', color: '#245B78' }") &&
  html.includes('data-color-choice="olive"') &&
  html.includes('data-color-choice="mauve"') &&
  html.includes('data-color-choice="deepBlue"') &&
  paletteCss.includes(':root[data-color-theme="olive"]{--app-accent:#526B43;--app-accent-deep:#35472C;--app-accent-shadow:rgba(82,107,67,.18)}') &&
  paletteCss.includes(':root[data-color-theme="mauve"]{--app-accent:#75546F;--app-accent-deep:#523C4E;--app-accent-shadow:rgba(117,84,111,.18)}') &&
  paletteCss.includes(':root[data-color-theme="deepBlue"]{--app-accent:#245B78;--app-accent-deep:#173D52;--app-accent-shadow:rgba(36,91,120,.18)}') &&
  html.includes('window.KhatmaMushafNative?.setAccentColor(APP_COLOR_THEMES[key].color)') &&
  mushafNative.includes('fun updateAccentColor(accentColor: String)') &&
  mushafNative.includes('secondary = MushafGold,') &&
  !mushafNative.includes('secondary = Color(0xFFD6B66F),'));
check('Selecting a palette displays its Arabic confirmation toast without notifying during startup',
  html.includes("if (notify) showAppToast('تم اختيار ' + APP_COLOR_THEMES[key].label)") &&
  html.includes("button.addEventListener('click', () => setAppColorTheme(button.dataset.colorChoice, true, true))") &&
  html.includes('id="app-toast" class="app-toast"') &&
  paletteCss.includes('.app-toast.show{') &&
  paletteCss.includes('visibility:visible!important;'));
check('Android launcher icon is generated from the supplied image and linked to the installed app',
  existsSync(resolve(www, 'assets/1798325656825.jpg')) &&
  manifest.icons.some((item) => item.src === './assets/1798325656825.jpg') &&
  iconGenerator.includes('SOURCE = ROOT / "www" / "assets" / "1798325656825.jpg"') &&
  iconGenerator.includes('"@mipmap/khatma_launcher"') &&
  iconGenerator.includes('"@mipmap/khatma_launcher_round"') &&
  iconGenerator.includes('khatma_launcher_foreground.png') &&
  buildWorkflow.includes('python scripts/generate-android-icons.py'));
check('A previously read page keeps the green «الصفحة مقروءة» action enabled',
  mushafNative.includes('enabled = true') &&
  !mushafNative.includes('enabled = !isPageCompleted') &&
  mushafNative.includes('"الصفحة مقروءة"') &&
  mushafNative.includes('Color(0xFF16803D)') &&
  mushafNative.includes('onComplete(currentPage)'));
check('Quran page metadata is indexed once off the UI thread',
  mushafNative.includes('quranAyahsByPageCache') &&
  mushafNative.includes('groupBy { ayah -> ayah.page }') &&
  mushafNative.includes('withContext(Dispatchers.IO)') &&
  !mushafNative.includes('Quran.load(context).filter'));
check('Returning from the native Quran to hearts hides the overlay immediately',
  mushafNative.includes('private fun dismissCurrentViewAfterNavigation()') &&
  mushafNative.includes('old.visibility = android.view.View.INVISIBLE') &&
  mushafNative.includes('old.postOnAnimation') &&
  html.includes("eventName === 'close'") &&
  html.includes('showHeartsView(true)'));
check('Opening a Quran page avoids repeated full-student synchronous serialization',
  html.includes('if (!hadValidHighlightColor || !hadStoredMushafMarks) saveStudents();') &&
  html.includes('Avoid serializing every student'));
check('Application controls use the glass treatment while only completed heart glyphs animate',
  heartCss.includes('backdrop-filter:blur(12px) saturate(145%)') &&
  heartCss.includes('#attendance-screen button:not(.attendance-serial)') &&
  heartCss.includes('#attendance-screen .attendance-bottom-nav > button.bottom-nav-btn') &&
  heartCss.includes('#students-screen button.student-open.student-open-table') &&
  heartCss.includes('#settings-screen button.settings-menu-card') &&
  heartCss.includes('#welcome-screen .swipe-thumb') &&
  heartCss.includes('#edit-name-modal button') &&
  heartCss.includes('#certificate-screen .heart-page.is-completed .heart-page-glyph{') &&
  heartCss.includes('font-size:clamp(27px,7.8vw,42px)!important;') &&
  heartCss.includes('font-family:"Noto Color Emoji","Apple Color Emoji",sans-serif!important;') &&
  heartCss.includes('color:#8F001A!important;') &&
  paletteCss.includes('html:root[data-color-theme] body #certificate-screen .heart-page-number,') && paletteCss.includes('color:var(--app-accent,#6B2638)!important;') && paletteCss.includes('color:#FFFFFF!important;') && paletteCss.includes('background:transparent!important;') && paletteCss.includes('background-color:transparent!important;') && paletteCss.includes('background-image:none!important;') && paletteCss.includes('border:0!important;') && paletteCss.includes('border-radius:0!important;') && paletteCss.includes('box-shadow:none!important;') &&
  heartCss.includes('-webkit-text-stroke:0 transparent!important;') &&
  heartCss.includes('#certificate-screen .heart-page-number{') && heartCss.includes('font-size:16px!important;') &&
  heartCss.includes('animation:khatma-heart-beat-soft') &&
  !heartCss.includes('text-shadow:0 0 2px #fff,0 0 4px #fff') &&
  !heartCss.includes('#certificate-screen .heart-page-glyph{animation:khatma-heart-beat'));
check('1798325656825.jpg is the validated Android and PWA icon and is cached offline',
  iconGenerator.includes('SOURCE = ROOT / "www" / "assets" / "1798325656825.jpg"') &&
  iconGenerator.includes('probe.format != "JPEG"') &&
  assetAudit.includes('check_image(ASSETS / "1798325656825.jpg", "JPEG", 512)') &&
  manifest.icons.some((item) => item.src === './assets/1798325656825.jpg' && item.type === 'image/jpeg') &&
  sw.includes("'./assets/1798325656825.jpg'") &&
  buildWorkflow.includes('Apply supplied 1798325656825.jpg to Android manifest and launcher resources'));
check('Home art and swipe entry remain present and unchanged in the HTML structure',
  html.includes('src="assets/k8u.png"') &&
  html.includes('class="welcome-hero-image"') &&
  html.includes('id="swipe-control"') &&
  html.includes('id="enter-button"'));
check('Backup create, download, reminder and restore are arranged in one responsive page',
  html.includes('class="backup-workspace"') && html.includes('class="backup-panel backup-create-panel"') &&
  html.includes('class="backup-passphrase-note"') && html.includes('id="backup-download-latest-btn"') &&
  html.includes('id="backup-weekly-enable-btn"') && html.includes('id="backup-import-file"') &&
  html.includes('id="backup-restore-file-btn"') &&
  heartCss.includes('#settings-screen.backup-dashboard-open #settings-detail-backup .backup-workspace{display:grid!important;') && heartCss.includes('@media(max-width:380px)'));
check('Backup screen uses the full Android WebView viewport, not a centered content frame',
  heartCss.includes('#settings-screen.active.backup-dashboard-open{') &&
  heartCss.includes('left:0!important;') &&
  heartCss.includes('right:0!important;') &&
  heartCss.includes('transform:none!important;') &&
  heartCss.includes('width:100vw!important;') &&
  heartCss.includes('max-width:100vw!important;'));
check('Backup page keeps the four mobile cards stacked on iPads with a burgundy hero',
  html.includes('class="backup-hero"') &&
  html.includes('class="backup-title-icon"') &&
  html.includes('class="backup-restore-fields"') &&
  html.includes("settingsScreen.classList.toggle('backup-dashboard-open', panel === 'backup')") &&
  heartCss.includes("#settings-screen.backup-dashboard-open{") &&
  heartCss.includes("overflow-y:auto!important") &&
  heartCss.includes("grid-template-columns:minmax(0,1fr)!important") &&
  css.includes("/* iPad backup layout: preserve the phone's four-card vertical order. */") &&
  css.includes("grid-template-columns:minmax(0,1fr)!important") &&
  css.includes("grid-template-rows:repeat(4,auto)!important") &&
  css.includes("grid-column:1 / -1!important") &&
  heartCss.includes("max-height:92px!important") &&
  heartCss.includes("#settings-screen.backup-dashboard-open .settings-bottom-nav{") &&
  paletteCss.includes("background:var(--app-accent)!important") &&
  heartCss.includes("height:44px!important"));
check('Heart grid fills the available width and uses ivory outlines with dark-burgundy completed state',
  html.includes("glyph.textContent = '🤍';") &&
  html.includes("if (glyph) glyph.textContent = isDone ? '❤️' : '🤍';") &&
  heartCss.includes('font-family:"Noto Color Emoji","Apple Color Emoji",sans-serif!important;') &&
  heartCss.includes("font-size:clamp(27px,7.8vw,42px)!important;") &&
  heartCss.includes("-webkit-text-stroke:0 transparent!important;") &&
  heartCss.includes("-webkit-mask-image:none!important;") &&
  heartCss.includes("mask-image:none!important;") && !heartCss.includes("data:image/svg+xml") &&
  heartCss.includes("flex:1 1 100%!important") && heartCss.includes("min-width:100%!important") &&
  heartCss.includes("color:#8F001A!important") && paletteCss.includes("html:root[data-color-theme] body #certificate-screen .heart-page-number,") &&
  paletteCss.includes("color:var(--app-accent,#6B2638)!important;") && paletteCss.includes("color:#FFFFFF!important;") &&
  paletteCss.includes("background:transparent!important;") && paletteCss.includes("background-color:transparent!important;") && paletteCss.includes("background-image:none!important;") &&
  paletteCss.includes("border:0!important;") && paletteCss.includes("border-radius:0!important;") && paletteCss.includes("box-shadow:none!important;") &&
  heartCss.includes("animation:khatma-heart-beat-soft") &&
  heartCss.includes("transform:scale(var(--heart-beat-peak-one,1.04))") &&
  html.includes('id="student-heart-header" class="certificate-sticky-header"') &&
  html.includes('class="student-meta student-meta-card"') &&
  html.includes('id="heart-student-name"') && html.includes('id="heart-student-date"') &&
  html.includes("heartHeader.hidden = false;") &&
  !html.includes('id="heart-pen-toggle"') &&
  !html.includes('id="heart-mushaf-theme-toggle"'));
check('Backup reminder days/time and offline notification actions are configured',
  html.includes('الإثنين والأربعاء والسبت') && html.includes('٨:٠٠ مساءً') &&
  nativeScript.includes('Calendar.MONDAY') && nativeScript.includes('Calendar.WEDNESDAY') &&
  nativeScript.includes('Calendar.SATURDAY') && nativeScript.includes('set(Calendar.HOUR_OF_DAY, 20)') &&
  nativeScript.includes('هل تريد نسخة احتياطية؟') && nativeScript.includes('ACTION_ACCEPT') && nativeScript.includes('ACTION_LATER'));
check('Settings back remains fixed at 44px on the home and all settings subpages',
  html.includes("panel === 'home' ? 'رجوع' : panel === 'backup' ? 'الرجوع للإعدادات' : 'رجوع للإعدادات'") &&
  html.includes("if ($('settings-screen').classList.contains('settings-subpage-open')) showSettingsPanel('home')") &&
  html.includes('id="close-settings"') &&
  !html.includes('class="settings-back"') &&
  css.includes('#certificate-screen .bottom-nav,#settings-screen .settings-bottom-nav') &&
  css.includes('height:44px;min-height:44px;max-height:44px') &&
  heartCss.includes('#settings-screen .settings-bottom-nav{height:44px'));
check('Backup creates a new user-defined passphrase and leaves all code fields empty',
  !html.includes('id="backup-email"') &&
  !html.includes('sendLatestBackupToEmail') &&
  !html.includes('BACKUP_DEFAULT_PASSPHRASE') &&
  !html.includes('fillDefaultBackupPassphrase') &&
  html.includes('id="backup-create-password"') &&
  html.includes('id="backup-confirm-password"') &&
  html.includes('function backupPassphraseForCreation()') &&
  html.includes('تأكيد الرمز غير مطابق') &&
  html.includes("return validateNewBackupCode($('backup-restore-password')?.value || '')") &&
  html.includes("backupStartDate: '2026-12-15'") && html.includes('backupEndDate') &&
  html.includes("backupMode: 'FULL_CUMULATIVE_SNAPSHOT'") &&
  !nativeScript.includes('shareBackupFileToEmail') && !nativeScript.includes('Intent.EXTRA_EMAIL'));
check('Saved backup share uses an asynchronous UI-thread chooser and returns launch status to the app',
  html.includes('data-backup-share') &&
  html.includes('window.__khatmaBackupShareResult = (result) =>') &&
  html.includes('const shareState = bridge.shareBackupFile(fileName)') &&
  html.includes("shareState !== 'QUEUED'") &&
  html.includes('setBackupStatus(\'يجري فتح قائمة مشاركة النسخة الاحتياطية…\')') &&
  nativeScript.includes('public String shareBackupFile(String fileName)') &&
  nativeScript.includes('activity.getPackageName() + ".fileprovider"') &&
  nativeScript.includes('send.setType("application/octet-stream")') &&
  nativeScript.includes('send.putExtra(Intent.EXTRA_STREAM, uri)') &&
  nativeScript.includes('activity.runOnUiThread(() -> {') &&
  nativeScript.includes('deliverShareResult("OK")') &&
  nativeScript.includes('deliverShareResult("PERMISSION_ERROR")') &&
  nativeScript.includes('return "QUEUED"') &&
  nativeScript.includes('webView.evaluateJavascript(script, null)') &&
  !nativeScript.includes('CountDownLatch') &&
  !nativeScript.includes('shareBackupFileToEmail') && !nativeScript.includes('Intent.EXTRA_EMAIL'));
check('Backup download uses a fixed filename and replaces older Downloads copy',
  html.includes('backup-download-latest-btn') &&
  html.includes('khatmati_backup_latest.khatmati') &&
  html.includes('downloadBackupToDevice') &&
  nativeScript.includes('downloadBackupFile(String fileName)') &&
  nativeScript.includes('MediaStore.Downloads.EXTERNAL_CONTENT_URI') &&
  nativeScript.includes('Al-Khatmati-Backup.khatmati') &&
  nativeScript.includes('getContentResolver().delete(oldUri') &&
  nativeScript.includes('IS_PENDING'));
check('Backup creation and restore retain authenticated local encrypted storage',
  html.includes('function collectBackupPayload()') &&
  html.includes('function validateBackupPayload(payload)') &&
  html.includes('function restoreEncryptedBackupText(fileText, password)') &&
  html.includes("const BACKUP_KDF_ITERATIONS = 310000") &&
  html.includes("name: 'PBKDF2'") &&
  html.includes("name: 'AES-GCM'") &&
  html.includes('crypto.getRandomValues(new Uint8Array(16))') &&
  html.includes('crypto.getRandomValues(new Uint8Array(12))'));
check('Backup scope includes student page-progress, attendance, note and settings records',
  html.includes("key.startsWith('student_daily_log_v1_')") &&
  html.includes("key.startsWith('student_daily_note_v1_')") &&
  html.includes("key.startsWith('khatma_')") &&
  html.includes("const STORAGE_KEY = 'khatma_students_cards_v1'"));
check('Native Android setup retains vibration permission, keyboard handling and backup bridge',
  nativeScript.includes('VIBRATE') &&
  nativeScript.includes('SOFT_INPUT_ADJUST_NOTHING') &&
  nativeScript.includes('KhatmaBackupBridge'));
check('Android disables multi-window while allowing size changes and user-triggered full-screen recovery',
  nativeScript.includes('resizeableActivity", "false"') &&
  nativeScript.includes('supportsPictureInPicture", "false"') &&
  nativeScript.includes('PROPERTY_COMPAT_ALLOW_RESIZEABLE_ACTIVITY_OVERRIDES') &&
  nativeScript.includes('android.supports_size_changes') &&
  nativeScript.includes('value", "true")') &&
  nativeScript.includes('full-screen single-pane reader/attendance workspace') &&
  nativeScript.includes('onTopResumedActivityChanged') &&
  nativeScript.includes('isInMultiWindowMode()') &&
  nativeScript.includes('requestFullscreenMode(Activity.FULLSCREEN_MODE_REQUEST_ENTER') &&
  nativeScript.includes('requestFullscreenFromUserGesture') &&
  nativeScript.includes('KhatmaWindowMode') &&
  nativeScript.includes('may open in a half-width multi-window'));
check('Opening the backup page requests full-screen through the native bridge',
  html.includes("window.KhatmaWindowMode.requestFullscreenFromUserGesture()"));
check('Capacitor build targets the correct Android application and web directory',
  config.appId === 'com.akaml7143.alkhatmati' &&
  config.appName === 'الختمة الفردية' &&
  config.webDir === 'www');

const cssMarker = 'ADMINISTRATIVE LEDGER DESIGN SYSTEM v4';
const adminAt = baseCss.lastIndexOf(cssMarker);
const adminCss = adminAt >= 0 ? baseCss.slice(adminAt) : '';
const adminColors = [...new Set((adminCss.match(/#[0-9a-f]{6}/gi) || []).map((value) => value.toUpperCase()))];
const preservedVisualCss = adminAt >= 0 ? baseCss.slice(0, adminAt) : '';
const allowedAdminColors = new Set([
  '#F5F2E8','#6B2638','#171717','#FFFFFF','#FFFEF9','#F1F0E9','#174B50','#778486','#075B63','#073D4A',
  '#D9EEEA','#E5E0CE','#EDF0DF','#FFFEFA','#315B57','#8B5548','#F9EDE4','#08090B'
]);
check('Design stylesheets are compact and CSS braces are balanced',
  css.length < 170000 && heartCss.length < 56000 && countCssBraces(css) && countCssBraces(heartCss));
check('Attendance name fields use the refined 36px ivory, white-outline, soft-shadow contract',
  baseCss.includes('#attendance-screen .attendance-name-input,') &&
  baseCss.includes('#attendance-screen a.attendance-name-link{') &&
  baseCss.includes('border:1px solid var(--admin-line);') &&
  baseCss.includes('border-radius:9px;') &&
  baseCss.includes('background:#F5F2E8;') &&
  baseCss.includes('gap:5px;') &&
  css.includes('/* Attendance page: refine name fields only; preserve row, serial-circle and pencil geometry. */') &&
  css.includes('height:36px!important;') &&
  css.includes('padding:0 12px 0 10px!important;') &&
  css.includes('border:1px solid rgba(255,255,255,.96)!important;') &&
  css.includes('border-radius:11px!important;') &&
  css.includes('box-shadow:0 2px 5px rgba(23,23,23,.07),inset 0 1px 0 rgba(255,255,255,.88)!important;') &&
  css.includes('font-size:17px!important;') &&
  css.includes('text-align:right!important;'));
check('Attendance and student-list separator lines are removed while row sizing is preserved',
  baseCss.includes('#attendance-screen .attendance-paper-heading,') &&
  baseCss.includes('#attendance-screen .attendance-row,') &&
  baseCss.includes('#students-screen .students-page-header,') &&
  baseCss.includes('#students-screen .student-entry{border-bottom:0!important;}') &&
  baseCss.includes('#attendance-screen .attendance-name-input{display:block;flex:1 1 auto;box-sizing:border-box;width:100%;min-width:0;height:34px;min-height:34px;max-height:34px;') &&
  baseCss.includes('#students-screen .student-entry{display:grid;grid-template-columns:42px minmax(0,1fr) 42px;align-items:center;gap:8px;min-height:44px;padding:4px 3px}'));
check('Heart page numbers overlay the heart glyph without a separate badge',
  paletteCss.includes('html:root[data-color-theme] body #certificate-screen .heart-page-number,') &&
  paletteCss.includes('color:var(--app-accent,#6B2638)!important;') &&
  paletteCss.includes('color:#FFFFFF!important;') &&
  paletteCss.includes('background:transparent!important;') && paletteCss.includes('background-color:transparent!important;') && paletteCss.includes('background-image:none!important;') &&
  paletteCss.includes('border:0!important;') && paletteCss.includes('border-radius:0!important;') && paletteCss.includes('box-shadow:none!important;'));

const inlineScripts = scriptBodies();
let inlineSyntaxError = '';
try {
  inlineScripts.forEach((match, index) => new Script(match[2], { filename: `www/index.html:inline-${index + 1}` }));
} catch (error) {
  inlineSyntaxError = error.message;
}
check('Inline application JavaScript parses without syntax errors',
  inlineScripts.length === 1 && !inlineSyntaxError,
  inlineSyntaxError || `inline scripts: ${inlineScripts.length}`);
check('Original Markazi ZIP remains preserved; APK uses four Arabic web weights and one Latin fallback',
  fontInstaller.includes('SELECTED_FONT_PATHS') && assetAudit.includes('4 Arabic WOFF2 + 1 Latin fallback') &&
  [
    'markazi-text/desktop/markazi-text.ttf',
    'markazi-text/web/markazi-text-arabic.woff2',
    'markazi-text/web/markazi-text-500-arabic.woff2',
    'markazi-text/web/markazi-text-600-arabic.woff2',
    'markazi-text/web/markazi-text-700-arabic.woff2'
  ].every((path) => fontInstaller.includes(path)));
check('Inner pages use ivory, dark burgundy and black without changing layout tokens',
  adminAt >= 0 &&
  ['--admin-control-height:34px','--admin-field-height:36px'].every((token) => adminCss.includes(token)) &&
  ['--app-ivory:#F5F2E8','--app-burgundy:#6B2638','--app-black:#171717','--admin-canvas:#F5F2E8','--admin-ink:#171717','--admin-petrol:var(--app-accent)','--admin-line:var(--app-accent)']
    .every((token) => paletteCss.includes(token)) &&
  html.includes('assets/design-system.css?v=149') && !html.includes('palette-silver-burgundy.css') &&
  paletteCss.includes('html[data-color-theme] body #welcome-screen .swipe-thumb') &&
  paletteCss.includes('html[data-color-theme] body #attendance-screen button:not(.attendance-serial)'));
check('Native Quran buttons use the same deep burgundy and the current page digit is black',
  mushafNative.includes('private val MushafPetrol: Color get() = MushafAccentState.value') &&
  mushafNative.includes('containerColor = MushafPetrol') &&
  mushafNative.includes('text = toArabicDigits(currentPage)') &&
  mushafNative.includes('color = Color(0xFF171717)'));
check('Hearts page restores the student/date frame above a scrollable inner grid with a 10px inset',
  html.includes('id="student-heart-header" class="certificate-sticky-header"') &&
  html.includes('class="student-meta student-meta-card"') &&
  html.includes('id="heart-student-name"') && html.includes('id="heart-student-date"') &&
  html.includes("heartHeader.hidden = false;") && !html.includes('heart-heading-title') &&
  paletteCss.includes('html:root[data-color-theme] body #certificate-screen.active #certificate{') &&
  paletteCss.includes('border:1.5px solid var(--app-accent)!important;') &&
  paletteCss.includes('border-radius:14px!important;') &&
  paletteCss.includes('html:root[data-color-theme] body #certificate-screen.active #student-heart-header.certificate-sticky-header{') &&
  paletteCss.includes('html:root[data-color-theme] body #certificate-screen.active .heart-pages-scroll{') &&
  paletteCss.includes('margin:0 auto 0!important;') &&
  paletteCss.includes('top:-8px!important;') &&
  paletteCss.includes('padding:10px!important;') && paletteCss.includes('overflow:hidden!important;') &&
  paletteCss.includes('overflow-y:auto!important;'));
check('All action buttons and dialogs follow the selected palette',
  paletteCss.includes('html[data-color-theme] body #welcome-screen .swipe-thumb') &&
  paletteCss.includes('html[data-color-theme] body #attendance-screen button:not(.attendance-serial)') &&
  paletteCss.includes('html[data-color-theme] body #students-screen button:not(.student-open-table):not(.app-theme-choice)') &&
  paletteCss.includes('html[data-color-theme] body #settings-screen button:not(.app-theme-choice)') &&
  paletteCss.includes('html[data-color-theme] body #attendance-note-overlay .attendance-note-actions button') &&
  paletteCss.includes('#settings-screen .theme-swatch-sky{background:#247FA6}') &&
  paletteCss.includes('#settings-screen .theme-swatch-quietSand{background:#807055}'));
check('Backup return button matches the hearts footer button dimensions and nine palette circles remain present',
  paletteCss.includes('html:root[data-color-theme] body #settings-screen.backup-dashboard-open .settings-bottom-nav>.bottom-nav-btn{') &&
  paletteCss.includes('#certificate-screen>.bottom-nav>.bottom-nav-btn,') &&
  paletteCss.includes('flex:0 1 145px!important;') &&
  paletteCss.includes('width:130px!important;') &&
  paletteCss.includes('max-width:145px!important;') &&
  paletteCss.includes('padding:0 8px!important;') &&
  paletteCss.includes('height:34px!important;') &&
  html.includes("panel === 'backup' ? 'الرجوع للإعدادات'") &&
  html.includes('aria-label="رمل هادئ"') &&
  !html.includes('class="theme-instruction"') &&
  paletteCss.includes('#settings-screen.backup-dashboard-open #settings-detail-backup #backup-restore-password{') &&
  paletteCss.includes('padding-right:10px!important;') &&
  paletteCss.includes('padding-left:34px!important;') &&
  paletteCss.includes('#settings-screen.backup-dashboard-open #settings-detail-backup .backup-password-eye{') &&
  paletteCss.includes('left:9px!important;') &&
  html.includes('aria-label="أزرق سمائي"') &&
  !html.includes('class="theme-help"') &&
  !html.includes('<span>أخضر</span>') &&
  paletteCss.includes('width:56px!important;') &&
  paletteCss.includes('height:56px!important;') &&
  paletteCss.includes('display:none!important'));
check('Attendance linked-name state hides the original field to prevent duplicate visible names',
  html.includes('field.hidden = true;') && html.includes('link.hidden = false;') &&
  paletteCss.includes('html:root[data-color-theme] body #attendance-screen .attendance-name-cell>.attendance-name-input[hidden],') &&
  paletteCss.includes('html:root[data-color-theme] body #attendance-screen .attendance-name-cell>.attendance-name-link[hidden],') &&
  paletteCss.includes('display:none!important;'));
check('Legacy CSS palettes and retired selectors are absent',
  !/--(?:cream|paper|emerald|emerald-dark|gold|gold-light|ink|line|ui-bg|ui-panel|ui-panel-soft|ui-field|ui-text|ui-muted|ui-border|ui-accent|ui-accent-strong|ui-nav|ui-nav-text|ui-danger-bg|ui-danger-text|ui-gold-bg|ui-shadow):/.test(css) &&
  !/#4f6d2d|#8b2d1d|#9b2424|#fff1f0|#efc4c1/i.test(html+css) &&
  !/\.page-cell|\.settings-back|\.backup-notice|QURAN KHATMA TREE/.test(css+heartCss) &&
  css.includes('#certificate-screen button:not(.heart-page)') &&
  css.includes('#attendance-note-overlay .attendance-note-diamond{box-sizing:border-box;display:grid;place-items:center;width:min(64vw,58vh,420px);max-width:420px;max-height:58vh;aspect-ratio:1;margin:0;padding:0;overflow:hidden;color:#111;background:#fff;border:1.5px solid var(--admin-petrol);border-radius:2px;box-shadow:0 18px 42px rgba(15,55,74,.22),inset 0 0 0 4px rgba(214,178,94,.18);transform:rotate(-45deg) scaleX(-1)!important;transform-origin:center center') &&
  (css.match(/scaleX\(-1\)/g)||[]).length===2);
check('Hearts page keeps the student/date frame above the independently scrolling page list',
  html.includes('id="student-heart-header" class="certificate-sticky-header"') &&
  html.includes('class="student-meta student-meta-card"') &&
  html.includes('id="certificate"') && html.includes('id="heart-pages-scroll"') && html.includes('id="heart-pages-grid"') &&
  paletteCss.includes('html:root[data-color-theme] body #certificate-screen.active #student-heart-header.certificate-sticky-header{') &&
  paletteCss.includes('html:root[data-color-theme] body #certificate-screen.active #certificate{') &&
  paletteCss.includes('border:1.5px solid var(--app-accent)!important;') &&
  paletteCss.includes('border-radius:14px!important;') &&
  paletteCss.includes('html:root[data-color-theme] body #certificate-screen.active .heart-pages-scroll{') &&
  paletteCss.includes('padding:8px!important;') &&
  paletteCss.includes('overflow-y:auto!important;') &&
  paletteCss.includes('overflow:hidden!important;'));
check('Application statistics provide four equal white tiles with black text',
  html.includes('إحصائيات التطبيق') && !html.includes('إحصائيات الختمة') &&
  ['total-students-stat','total-pages-stat','work-days-stat','total-ayahs-stat'].every(id => html.includes('id="' + id + '"')) &&
  css.includes('#settings-screen .settings-statistics-card{background:transparent!important;') &&
  css.includes('#settings-screen .settings-statistics-item{background:#F5F2E8!important;') &&
  css.includes('border:1px solid var(--admin-line)!important;') &&
  css.includes('#settings-screen .settings-statistics-title,#settings-screen .settings-statistics-value') &&
  css.includes('#settings-screen .student-manage-name{color:#000!important}') &&
  html.includes('الآيات المقروءة') && !html.includes('طلاب أتمّوا الختمة'));
check('Application resumes its last live page; a fresh WebView still starts on the swipe welcome page',
  html.includes("let activeScreenId = 'welcome-screen'") &&
  html.includes('Returning from Android\'s background must not navigate away from the current screen.') &&
  !html.includes("showScreen('welcome-screen');") &&
  html.includes("if (activeScreenId === 'welcome-screen') resetSwipe();"));
check('All application footer buttons are 155–170px wide with a 12px gap; the home swipe remains unchanged',
  heartCss.includes('gap:12px!important;') &&
  heartCss.includes('justify-content:space-between!important;') &&
  heartCss.includes('#settings-screen .settings-bottom-nav{justify-content:center!important}') &&
  heartCss.includes('width:clamp(155px,42vw,170px)!important;') &&
  heartCss.includes('min-width:min(155px,calc((100vw - 48px)/2))!important;') &&
  heartCss.includes('max-width:170px!important;') &&
  heartCss.includes('height:34px!important;') &&
  heartCss.includes('font-size:clamp(27px,7.8vw,42px)!important;') &&
  heartCss.includes('-webkit-mask-image:none!important;') &&
  heartCss.includes('-webkit-text-stroke:0 transparent!important;') &&
  heartCss.includes('box-shadow:0 3px 9px rgba(15,55,74,.13)!important;') &&
  !heartCss.includes('#welcome-screen .bottom-nav-btn'));

const entries = new Map([
  ['student_daily_log_v1_2026-12-14',JSON.stringify({names:['قبل البداية']})],
  ['student_daily_log_v1_2026-12-15',JSON.stringify({names:['طالب حاضر','']})],
  ['student_daily_log_v1_2026-12-16',JSON.stringify({names:['  ','']})],
  ['student_daily_log_v1_2026-12-17',JSON.stringify(['طالب حاضر'])],
  ['student_daily_log_v1_2026-12-18','{corrupt'],
  ['student_daily_log_v1_2026-12-30',JSON.stringify({names:['تاريخ لاحق']})],
  ['student_daily_note_v1_2026-12-15',JSON.stringify({note:'ملاحظة فقط'})]
]);
const testAttendanceStorage = {
  get length(){return entries.size;},
  key(index){return [...entries.keys()][index] ?? null;},
  getItem(key){return entries.has(key) ? entries.get(key) : null;}
};
const workdayTotals = appStatistics.calculateStudentStatistics([
  {completedPages:Array.from({length:604},(_,index)=>index+1)},
  {completedPages:[1,1,2]}
],testAttendanceStorage,'student_daily_log_v1_','2026-12-15','2026-12-17',604);
check('Workdays remain unique and ayah totals use exact counts from completed Quran pages',
  workdayTotals.totalStudents===2&&workdayTotals.totalPagesRead===606&&workdayTotals.totalAyahsRead===6248&&workdayTotals.workDays===2,
  JSON.stringify(workdayTotals));
check('The immutable Madinah page map contains exactly 6,236 ayahs over 604 pages',
  appStatistics.totalAyahCount===6236 && appStatistics.pageAyahCount(1)===7 &&
  appStatistics.pageAyahCount(604)===15 && appStatistics.pageAyahCount(0)===0 &&
  appStatistics.pageAyahCount(605)===0);
check('Student list names use the ivory white-outline 36px rounded name-cell contract while serial and completion circles remain separate',
  css.includes('/* Student list: apply the same ivory name-cell finish without changing serial or completion circles. */') &&
  css.includes('html:root[data-color-theme] body #students-screen button.student-open.student-open-table{') &&
  css.includes('height:36px!important;') &&
  css.includes('padding:0 12px 0 10px!important;') &&
  css.includes('background:#F5F2E8!important;') &&
  css.includes('border:1px solid rgba(255,255,255,.96)!important;') &&
  css.includes('border-radius:11px!important;') &&
  css.includes('box-shadow:0 2px 5px rgba(23,23,23,.07),inset 0 1px 0 rgba(255,255,255,.88)!important;') &&
  css.includes('font-size:17px!important;') &&
  css.includes('font-weight:700!important;') &&
  css.includes('direction:rtl!important;') &&
  css.includes('text-align:right!important;') &&
  css.includes('html:root[data-color-theme] body #students-screen button.student-open.student-open-table .student-name{') &&
  css.includes('#students-screen .serial') && css.includes('#students-screen .heart-count-circle'));
check('Backup screenshot layout keeps its four cards distinct and scrollable with two-column tablet adaptation',
  heartCss.includes('.backup-create-panel{min-height:116px!important}') &&
  heartCss.includes('.backup-reminder-panel{min-height:129px!important}') &&
  heartCss.includes('.backup-saved-panel{min-height:108px!important}') &&
  heartCss.includes('.backup-restore-panel{min-height:131px!important}') &&
  heartCss.includes('grid-template-columns:minmax(0,1fr)!important') &&
  heartCss.includes('grid-template-columns:repeat(2,minmax(0,1fr))!important') &&
  heartCss.includes('.backup-list{') && heartCss.includes('max-height:92px!important'));
check('Student information rows scroll independently while the bottom button stays fixed',
  html.includes("settingsScreen.classList.toggle('manage-dashboard-open', panel === 'manage')") &&
  css.includes('#settings-screen.manage-dashboard-open #settings-detail-manage{display:flex!important;') &&
  css.includes('#settings-screen.manage-dashboard-open .manage-students-content{display:block;flex:1 1 0;') &&
  css.includes('#settings-screen.manage-dashboard-open .settings-bottom-nav{position:fixed!important'));
check('Heart colouring updates immediately and pending page data is flushed durably',
  html.includes('function updateSinglePageState(student, page)') &&
  html.includes('updateSinglePageState(student, page);\n      queuePendingHeartSave(student, before);') &&
  html.includes('function flushPendingHeartSave()') &&
  html.includes("window.addEventListener('pagehide', flushPendingHeartSave)") &&
  !html.includes('pulsePageCell(') &&
  heartCss.includes('#certificate-screen .heart-page.is-completed .heart-page-glyph{color:#8F001A!important;') &&
  heartCss.includes('animation:khatma-heart-beat-soft var(--heart-beat-duration,3.2s) ease-in-out infinite!important;')); 
check('Empty and completed hearts share one visible glyph; pulse is gentle, varied and reduced-motion aware',
  heartCss.includes('font-size:clamp(27px,7.8vw,42px)!important;') &&
  heartCss.includes('width:100%!important;') &&
  heartCss.includes('height:100%!important;') &&
  heartCss.includes('font-family:"Noto Color Emoji","Apple Color Emoji",sans-serif!important;') &&
  heartCss.includes('-webkit-text-stroke:0 transparent!important;') &&
  heartCss.includes('animation:khatma-heart-beat-soft') &&
  heartCss.includes('transform:scale(var(--heart-beat-peak-one,1.04))') &&
  heartCss.includes('@media(prefers-reduced-motion:reduce)') &&
  html.includes('const beatStrength = 1.04 + (page % 6) * 0.004;') &&
  !heartCss.includes('#certificate-screen .heart-page-glyph{animation:khatma-heart-beat') &&
  html.includes("grid.addEventListener('click', (event) => {") &&
  html.includes("openMushafPage(page);") &&
  !html.includes("else togglePage(page);"));
check('All four working screens share the same full-height independent scroll model',
  ['#attendance-screen.active','#students-screen.active','#certificate-screen.active','#settings-screen.active']
    .every((selector) => adminCss.includes(selector)) &&
  adminCss.includes('height:100dvh') &&
  adminCss.includes('overflow-y:auto'));
check('Buttons, form fields and bottom navigation use one shared size system',
  adminCss.includes('--admin-control-height:34px') &&
  adminCss.includes('--admin-field-height:36px') &&
  ['#attendance-screen button.bottom-nav-btn','#students-screen button.bottom-nav-btn',
   '#certificate-screen button.bottom-nav-btn','#settings-screen button.bottom-nav-btn']
    .every((selector) => adminCss.includes(selector)));
check('Settings and hearts pages share the exact 44px attendance footer and safe-area alignment',
  adminCss.includes('#certificate-screen .bottom-nav,#settings-screen .settings-bottom-nav{position:fixed;z-index:100;right:0;bottom:env(safe-area-inset-bottom,0px);left:0;transform:none;') &&
  adminCss.includes('width:100%;height:44px;min-height:44px;max-height:44px;margin:0;padding:0;background:transparent;border:0;box-shadow:none}') &&
  !adminCss.includes('min-height:58px') &&
  !adminCss.includes('padding:4px 14px calc(4px+env(safe-area-inset-bottom,0px))'));
check('Settings and hearts screens use the same fixed centered viewport frame as attendance and students',
  adminCss.includes('#students-screen.active,#certificate-screen.active,#settings-screen.active{position:fixed;z-index:10;top:0;bottom:0;left:50%;right:auto;transform:translateX(-50%);') &&
  adminCss.includes('min-height:calc(100dvh - 64px - max(env(safe-area-inset-top,0px),24px) - env(safe-area-inset-bottom,0px))'));
check('Student-manager columns align name, information, edit and delete in four tracks',
  adminCss.includes('grid-template-columns:minmax(66px,.78fr) minmax(0,1.45fr) 48px 48px') &&
  adminCss.includes('#settings-screen .student-manage-actions{display:contents}'));
check('Attendance search panel is fixed to measured viewport coordinates rather than pushing layout',
  adminCss.includes('#attendance-screen .attendance-search-panel{position:fixed;') &&
  adminCss.includes('top:var(--attendance-search-top') &&
  adminCss.includes('left:var(--attendance-search-left'));
check('Touch ripple and button jiggle remain active on inner-page actions',
  adminCss.includes('@keyframes app-button-jiggle') &&
  adminCss.includes('@keyframes app-button-wave') &&
  adminCss.includes('button.app-button-press::after') &&
  html.includes("button.classList.add('app-button-press')") &&
  html.includes('vibrate(button ? [12, 22, 14] : 14)'));
check('Haptics cover buttons, attendance names and numbers, student counters and hearts',
  html.includes("target.closest('.attendance-name-input,.attendance-name-link,.attendance-serial,.serial,.heart-count-circle,.student-name,.heart-page')") &&
  html.includes("vibrate(button ? [12, 22, 14] : 14)") &&
  html.includes("if (elapsed === 0) bridge.pulse(pulse);") &&
  html.includes("}, { capture:true });") &&
  html.includes("document.addEventListener('keydown'") &&
  !extractFunctionSource(html,'buildPageGrid').includes('vibrate(') &&
  nativeScript.includes('KhatmaHapticsBridge') && nativeScript.includes('VIBRATE') &&
  nativeScript.includes('HapticFeedbackConstants.KEYBOARD_TAP') &&
  nativeScript.includes('performHapticFeedback') &&
  nativeScript.includes('activity.runOnUiThread') &&
  nativeScript.includes('new KhatmaHapticsBridge(this, webView)'));
check('Legacy selectors for attendance, students and settings were removed from the preserved home/heart layer',
  !['.screen:not(.welcome-screen)','.attendance-topline','.attendance-day-nav-btn','.attendance-search-toggle',
    '.bottom-nav-btn','.students-header-actions','.student-manage-row','.students-screen-content',
    '.settings-screen-card'].some((selector) => preservedVisualCss.includes(selector)));
check('The original swipe animation keyframe remains present',
  css.includes('@keyframes swipe-wave-pulse') && css.includes('animation:swipe-wave-pulse'));
check('The home artwork and dedicated 604-heart stylesheet remain intact',
  css.slice(0, adminAt).includes('.welcome-hero-image') &&
  css.slice(0, adminAt).includes('.swipe-control') &&
  heartCss.includes('#certificate-screen .heart-pages-grid{display:grid!important;') &&
  heartCss.includes('.heart-page-number') &&
  heartCss.includes('.heart-page.is-completed .heart-page-glyph') &&
  heartCss.includes('@keyframes khatma-heart-beat-soft{') &&
  heartCss.includes('@media(prefers-reduced-motion:reduce)') &&
  !css.includes('.tree-leaf-shape') &&
  !css.includes('@keyframes tree-water-drop-fall') &&
  !adminCss.includes('#welcome-screen'));
check('The shared Markazi Text font rule, CSS URL and offline shell cache agree',
  fontInstaller.includes('required_rule not in css') &&
  fontInstaller.includes('design-system.css?v=149') &&
  html.includes('assets/markazi-text-fonts/fonts.css') &&
  html.includes('assets/design-system.css?v=149') &&
  css.includes('*, *::before, *::after { font-family: "Markazi Text", Tahoma, Arial, sans-serif !important; }') &&
  sw.includes('./assets/design-system.css?v=149') &&
  !sw.includes('heart-backup-ui.css') && !sw.includes('palette-silver-burgundy.css') &&
  html.includes('assets/design-system.css?v=149') &&
  !html.includes('heart-backup-ui.css') && !html.includes('palette-silver-burgundy.css') &&
  fontInstaller.includes('./assets/design-system.css?v=149') &&
  !fontInstaller.includes('./assets/heart-backup-ui.css?v=21') &&
  !fontInstaller.includes('./assets/palette-silver-burgundy.css?v=9') &&
  fontInstaller.includes('./attendance-statistics.js') &&
  sw.includes('./attendance-statistics.js') && !sw.includes('heart-anatomy.svg') &&
  sw.includes("const CACHE_NAME = 'al-khatmati-v152'") &&
  /const CACHE_NAME = ['"]al-khatmati-v[0-9]+['"]/.test(sw));
check('The attendance note keeps readable RTL text on the visible right and expands writing space without changing the diamond paper size',
  css.includes('width:92%;height:92%') &&
  css.includes('transform:scaleX(-1)!important') &&
  css.includes('text-align:right!important') &&
  css.includes('transform:rotate(-45deg) scaleX(-1)!important') &&
  css.includes('height:16px;min-height:16px;max-height:16px'));

check('PWA application name and launch colours match the app identity',
  manifest.name === 'الختمة الفردية' &&
  manifest.short_name === 'الختمة الفردية' &&
  manifest.background_color === '#F5F2E8' &&
  manifest.theme_color === '#F5F2E8');


check('Attendance uses one CSS contract and measured 10px gaps above and below the paper',
  css.includes('ATTENDANCE LAYOUT CONTRACT V4') &&
  css.includes('gap:10px') &&
  css.includes('padding:calc(max(env(safe-area-inset-top,0px),24px) + 10px)') &&
  css.includes('calc(44px + env(safe-area-inset-bottom,0px) + 10px)') &&
  !css.includes('margin-bottom:-12px') &&
  (css.match(/#attendance-screen \.attendance-shell\{/g)||[]).length===1 &&
  (css.match(/#attendance-screen \.attendance-paper\{/g)||[]).length===1);
check('Attendance starts with forty full-size rows and scrolls inside its paper card',
  html.includes('const ATTENDANCE_BASE_ROW_COUNT = 40') &&
  css.includes('#attendance-screen .attendance-rows{display:block!important;') &&
  css.includes('overflow-y:auto!important') &&
  css.includes('#attendance-screen .attendance-row{grid-template-columns:42px minmax(0,1fr);height:auto;min-height:42px!important;') &&
  css.includes('#attendance-screen .attendance-name-input{display:block;flex:1 1 auto;box-sizing:border-box;width:100%;min-width:0;height:34px;min-height:34px;max-height:34px;') &&
  css.includes('#attendance-screen .attendance-name-link{height:34px;min-height:34px;max-height:34px;') &&
  css.includes('#attendance-screen .attendance-serial{width:36px;height:36px;') &&
  css.includes('#attendance-screen .attendance-add-rows'));
check('Only the student names list scrolls; its title, table headings and bottom buttons remain fixed',
  css.includes('#students-screen.active{position:fixed;') &&
  css.includes('padding:calc(max(env(safe-area-inset-top,0px),24px) + 10px) var(--admin-gutter) calc(54px + env(safe-area-inset-bottom,0px))') &&
  css.includes('#students-screen .students-page-shell{display:flex;flex:1 1 auto;flex-direction:column;gap:10px;height:100%;min-height:0}') &&
  css.includes('#students-screen .students-header-actions{position:relative;display:flex;flex:0 0 34px;') &&
  css.includes('#students-screen .students-bottom-nav{position:fixed;z-index:120;right:0;bottom:env(safe-area-inset-bottom,0px);') &&
  css.includes('height:44px;min-height:44px;margin:0;padding:0;background:transparent;border:0;box-shadow:none;pointer-events:auto;touch-action:manipulation}') &&
  !css.includes('padding-bottom:calc(78px + env(safe-area-inset-bottom,0px))') &&
  !css.includes('#students-screen .students-bottom-nav{bottom:calc(10px') &&
  css.includes('#students-screen .students-screen-content{display:flex;flex:1 1 auto;flex-direction:column;height:0;min-height:0;padding:13px 13px 0;overflow:hidden') &&
  css.includes('#students-screen .students-page-header,#students-screen .student-list-table-heading{flex-shrink:0}') &&
  css.includes('#students-screen .students-list{display:flex;flex:1 1 auto;flex-direction:column;height:0;min-height:0;overflow-x:hidden;overflow-y:auto') &&
  css.includes('.heart-count-circle') && css.includes('background:#fff!important') &&
  html.includes('aria-label="التسلسل، الاسم الثلاثي، قرأ"') && html.includes('<span>قرأ</span><span class="student-ranking-check"') &&
  html.includes("heartCount.className = 'heart-count-circle'"));
check('Recognized attendance names remain clickable and keep the trailing edit pencil inside the outlined cell',
  html.includes('link.textContent = student.name') &&
  html.includes("mark.className = 'attendance-edit-name'") &&
  html.includes('cell.append(link, mark)') &&
  html.includes("openStudent(linkedId, 'attendance-screen')") &&
  css.includes('#attendance-screen .attendance-name-link{height:34px;min-height:34px;max-height:34px;') &&
  css.includes('border-radius:7px!important;') &&
  css.includes('text-decoration:none!important;'));

const ids = [...html.matchAll(/\bid="([^"]+)"/g)].map((match) => match[1]);
const duplicateIds = [...new Set(ids.filter((id, index) => ids.indexOf(id) !== index))];
check('HTML IDs are unique',
  duplicateIds.length === 0,
  duplicateIds.slice(0, 10).join(', '));
check('All inline application scripts parse as JavaScript',
  scriptBodies().every(([, source]) => {
    try { new Function(source); return true; }
    catch (error) { process.stdout.write('  JavaScript parse error: ' + error.message + '\n'); return false; }
  }));
const localRefs = [...html.matchAll(/\b(?:src|href)\s*=\s*["']([^"']+)["']/gi)].map((match) => match[1]);
const brokenRefs = localRefs.filter((ref) => !localReferenceExists(ref));
check('All local HTML script, image, stylesheet and manifest references exist',
  brokenRefs.length === 0,
  brokenRefs.join(', '));
check('External styles are not duplicated in inline style blocks',
  !/<style\b/i.test(html) &&
  html.includes('href="assets/design-system.css?v=149"'));


check('Attendance recovers saved names and IDs, then starts with forty rows',
 html.includes('const ATTENDANCE_BASE_ROW_COUNT = 40')&&html.includes("const ATTENDANCE_ROW_COUNT_KEY = 'attendance_row_count_v4'")&&
 html.includes('function inferSavedAttendanceRowCount(names, studentIds)')&&html.includes('inferSavedAttendanceRowCount(names, studentIds)')&&
 !html.includes('localStorage.getItem(ATTENDANCE_ROW_COUNT_KEY)')&&!html.includes('setAttendanceRowTrackCount'));
check('Next attendance row appears only when every current name is filled',
 html.includes('function attendanceNamesAreComplete(names, count)')&&html.includes('function getVisibleAttendanceRowCount(names, capacity)')&&
 html.includes('attendanceNamesAreComplete(attendanceNames, ATTENDANCE_ROW_COUNT)')&&html.includes('syncAttendanceVisibleRows();'));
const namesFn=extractFunctionSource(html,'attendanceNamesAreComplete'),visibleFn=extractFunctionSource(html,'getVisibleAttendanceRowCount'),inferFn=extractFunctionSource(html,'inferSavedAttendanceRowCount');
let rowPolicy=false;
try {
 const policy=new Function('ATTENDANCE_BASE_ROW_COUNT',namesFn+'\n'+visibleFn+'\n'+inferFn+'\nreturn {complete:attendanceNamesAreComplete,visible:getVisibleAttendanceRowCount,infer:inferSavedAttendanceRowCount};')(40);
 const names=Array.from({length:40},(_,i)=>'طالب '+(i+1)),missing=names.slice();missing[15]='';
 const blank41=names.concat(''),full41=names.concat('الطالب ٤١');
 rowPolicy=policy.complete(names,40)&&!policy.complete(missing,40)&&policy.visible(missing,41)===40&&policy.visible(names,41)===41&&
  policy.visible(blank41,42)===41&&policy.visible(full41,42)===42&&policy.infer(missing.concat(''),[])===40&&policy.infer(blank41,[])===41;
} catch(e){process.stdout.write('Attendance policy test error: '+e.message+'\n');}
check('Attendance 40-to-41-to-42 gate and legacy phantom recovery work',rowPolicy);
check('The student name itself stays visible as a direct hearts link and the pencil is appended after it',
  html.includes("link.className = 'attendance-name-link'") &&
  html.includes('link.textContent = student.name') &&
  html.includes("openStudent(linkedId, 'attendance-screen')") &&
  html.includes("mark.className = 'attendance-edit-name'") &&
  html.includes("mark.textContent = '✎'") &&
  html.includes('cell.append(link, mark)') &&
  html.includes("field.dataset.attendanceEditing = 'true'") &&
  !html.includes('attendance-heart-link') && html.includes('field.hidden = true'));
check('Tapping a numbered heart opens the original native Mushaf with tactile feedback and preserves student completion',
  html.includes("heart.className = 'heart-page'") &&
  html.includes("grid.addEventListener('click', (event) => {") &&
  html.includes("openMushafPage(page);") &&
  !html.includes("else togglePage(page);") &&
  html.includes('window.KhatmaMushafNative') &&
  html.includes('JSON.stringify(student.mushafMarks)') && html.includes('String(student.id)') &&
  html.includes("eventName === 'complete'") &&
  html.includes('function togglePage(page)') &&
  html.includes('function completePageToggle(page)') &&
  html.includes('function flushPendingHeartSave()') &&
  !html.includes("requestPin('heart'") && !html.includes('adminAccessGranted') &&
  !html.includes('function pulsePageCell(page)'));
check('Attendance note matches the white ruled RTL reference sheet with black writing',
 html.includes("toggle.addEventListener('click', openAttendanceNote)")&&html.includes('document.body.appendChild(overlay)')&&
 html.includes('<h3 id="attendance-note-title">ملاحظة</h3>')&&!html.includes('attendance-note-person')&&
 !html.includes('<p>في الكميت</p>')&&!html.includes('attendance-note-field-label')&&
 html.includes('<button id="attendance-note-save" type="button">حفظ تلقائي</button>')&&
 html.includes('<button id="attendance-note-dismiss" type="button">إغلاق</button>')&&
 html.includes('id="attendance-note-status" class="attendance-note-status" role="status" aria-live="polite" hidden')&&
 html.includes('note: input.value.slice(0, 3000)')&&!html.includes('studentName: personInput')&&
 css.includes('#attendance-note-overlay:not([hidden]){display:grid;place-items:center;')&&
 css.includes('width:min(64vw,58vh,420px);max-width:420px;max-height:58vh;aspect-ratio:1')&&
 css.includes('transform:rotate(-45deg) scaleX(-1)!important;')&&css.includes('#attendance-note-overlay .attendance-note-input')&&
 css.includes('repeating-linear-gradient(to bottom')&&css.includes('color:#111!important')&&
 css.includes('direction:rtl!important')&&css.includes('text-align:right!important')&&css.includes('width:92%;height:92%')&&css.includes('transform:scaleX(-1)!important')&&css.includes('flex:0 0 16px')&&css.includes('height:16px;min-height:16px;max-height:16px')&&css.includes('#attendance-note-overlay #attendance-note-save{min-width:56px}'));
check('Main cards except welcome use shared 10px top and bottom gutters',
 css.includes('calc(10px + max(env(safe-area-inset-top,0px),24px))')&&css.includes('calc(54px + env(safe-area-inset-bottom,0px))')&&
 css.includes('min-height:calc(100dvh - 64px - max(env(safe-area-inset-top,0px),24px) - env(safe-area-inset-bottom,0px))')&&
 css.includes('.students-page-shell,.certificate-scroll,.settings-screen-card{box-sizing:border-box;width:100%;max-width:100%;min-width:0;margin:0 auto;padding:0;')&&
 css.includes('#attendance-screen .attendance-shell{display:flex;flex:1 1 auto;flex-direction:column;gap:10px'));
check('Student serial and completion totals use matching circles with a centered name and no prefix',
  html.includes('row.append(serial, open, heartCount)') && html.includes("heartCount.className = 'heart-count-circle'") && adminCss.includes('#students-screen .serial') && adminCss.includes('border-radius:50%') && adminCss.includes('.heart-count-circle') && css.includes('justify-content:center') && css.includes('text-align:center'));
check('Student read heading has the green check and no legacy hearts label',
  html.includes('aria-label="التسلسل، الاسم الثلاثي، قرأ"') && html.includes('student-ranking-check') && css.includes('.student-ranking-check{color:var(--admin-success)') && !html.includes('عدد القلوب المكتملة'));
check('Attendance search and notes share a centered top toolbar group',
  html.includes('class="attendance-topbar-center"') && adminCss.includes('#attendance-screen .attendance-topbar-center'));
check('Student registration calendar uses a seven-column RTL grid with 42 cells and today/selection states',
 html.includes("const trailing = (7 - (offset + count) % 7) % 7")&&html.includes("button.classList.add('today')")&&
 css.includes('#student-add-overlay .date-picker-days{grid-auto-rows:34px}')&&
 css.includes('#student-add-overlay .date-picker-days button.selected{color:#fff;background:var(--admin-petrol)')&&
 css.includes('grid-template-columns:repeat(7,minmax(0,1fr))'));
check('Student add form is a compact modal with inline labels and a compact calendar',
  html.includes('id="student-add-overlay"') &&
  html.includes('student-registration-form') &&
  html.includes('class="student-form-split"') &&
  html.includes('document.body.appendChild(studentAddOverlay)') &&
  css.includes('#student-add-overlay .student-registration-form') &&
  css.includes('#student-add-overlay .date-picker-days button'));
check('Attendance column title reads attendee names and is centered',
  html.includes('<span>التسلسل</span><span>أسماء الحاضرين</span>') &&
  css.includes('#attendance-screen .attendance-columns span:last-child{text-align:center}'));
check('Attendance serial handles can be dragged onto both footer navigation buttons',
  html.includes('serial.draggable = true') &&
  html.includes('function initializeAttendanceRowDragTargets()') &&
  html.includes('khatma-attendance-row:') &&
  html.includes("['attendance-back-home', 'attendance-open-students'].forEach") &&
  html.includes('button.click();'));
check('Attendance card is fixed in the viewport while only its inner rows scroll',
  adminCss.includes('#attendance-screen.active{position:fixed;') &&
  adminCss.includes('height:100dvh') &&
  adminCss.includes('overflow:hidden') &&
  adminCss.includes('#attendance-screen .attendance-rows{') &&
  adminCss.includes('overflow-y:auto') &&
  adminCss.includes('#attendance-screen .attendance-bottom-nav{position:fixed'));
check('Attendance v4 recalculates capacity from saved names and IDs, preserving only one valid open row',
  html.includes("const ATTENDANCE_ROW_COUNT_KEY = 'attendance_row_count_v4'") &&
  !html.includes('localStorage.getItem(ATTENDANCE_ROW_COUNT_KEY)') &&
  html.includes('function inferSavedAttendanceRowCount(names, studentIds)') &&
  html.includes('const lastName = nameList.reduce') &&
  html.includes('const lastId = idList.reduce') &&
  html.includes('const hasOneValidOpenRow') &&
  html.includes('attendanceNamesAreComplete(nameList, populatedCount)') &&
  html.includes('const nextCount = previousCount + 1'));
check('Saved backups support individual deletion and the saved list fits about two compact rows',
  html.includes('data-backup-delete') &&
  html.includes('deleteBackupFile(fileName)') &&
  nativeScript.includes('public String deleteBackupFile(String fileName)') &&
  heartCss.includes('max-height:92px!important') &&
  heartCss.includes('grid-template-columns:repeat(4,minmax(0,1fr))!important'));
check('Notification controls open Android settings, request permission and detect blocked channels',
  html.includes('backup-notification-settings-btn') &&
  html.includes('requestNotificationPermission()') &&
  nativeScript.includes('openAppNotificationSettings()') &&
  nativeScript.includes('areNotificationsEnabled()') &&
  nativeScript.includes('getNotificationChannel(CHANNEL_ID)'));

const manualBackupStart = nativeScript.indexOf('public String saveBackupFile');
const manualBackupEnd = nativeScript.indexOf('private void pruneOldBackups', manualBackupStart);
const manualBackupSource = manualBackupStart >= 0 && manualBackupEnd > manualBackupStart
  ? nativeScript.slice(manualBackupStart, manualBackupEnd) : '';
check('Manual backup replacement is crash-safe and interrupted backups recover cleanly',
  manualBackupSource.includes('atomic = new AtomicFile(target)') &&
  manualBackupSource.includes('output.getFD().sync()') &&
  manualBackupSource.includes('atomic.finishWrite(output)') &&
  manualBackupSource.includes('atomic.failWrite(output)') &&
  nativeScript.includes('private void recoverInterruptedBackupFiles()') &&
  nativeScript.includes('new AtomicFile(file).openRead()') &&
  nativeScript.includes('recoverInterruptedBackupFiles();') &&
  nativeScript.includes('if (temporary.isFile()) temporary.delete();'));
check('Backup sharing uses a recovered secure content URI, UI-thread chooser and asynchronous completion',
  nativeScript.includes('recoverInterruptedBackupFiles();') &&
  nativeScript.includes('FileProvider.getUriForFile') &&
  nativeScript.includes('ClipData.newUri') &&
  nativeScript.includes('Intent.FLAG_GRANT_READ_URI_PERMISSION') &&
  nativeScript.includes('activity.runOnUiThread(() -> {') &&
  nativeScript.includes('Intent.createChooser(send, "مشاركة النسخة الاحتياطية")') &&
  nativeScript.includes('return "QUEUED"') &&
  html.includes('window.__khatmaBackupShareResult = (result) =>') &&
  html.includes("shareState !== 'QUEUED'"));
check('Weekly reminder receiver is named in the manifest and watches boot/time changes',
  nativeScript.includes('schedule_receiver.set(f"{{{ANDROID_NS}}}name", schedule_receiver_name)') &&
  nativeScript.includes('ACTION_BOOT_COMPLETED') &&
  nativeScript.includes('ACTION_TIMEZONE_CHANGED'));
check('Weekly snapshot bytes are flushed and synced before AtomicFile commit',
  nativeScript.includes('output.write(bytes);\n            output.flush();\n            output.getFD().sync();\n            atomic.finishWrite(output);'));
check('WorkManager snapshot recovery and native setup validation execute in the right order',
  nativeScript.includes('new AtomicFile(file).openRead()') &&
  nativeScript.indexOf('worker_check = (JAVA_ROOT / "KhatmaWeeklyBackupWorker.java")') <
    nativeScript.indexOf('if "AtomicFile atomic = new AtomicFile(target)" not in worker_check'));

check('Immutable Quran text, layout and font remain pinned; repeat full-page audit skipped as requested',
  buildWorkflow.includes('skip repeat page audit') && !buildWorkflow.includes('run: python scripts/verify-mushaf-source.py') &&
  mushafConfig.includes("1584d9248d22af73e336310d1017ffe0e801b38c") &&
  mushafConfig.includes("d68ff2d53d4ddc872587fd1961a3dd760c20a332") &&
  mushafConfig.includes('tools:keep="@font/uthmanic_hafs"') &&
  mushafConfig.includes('uthmanic_hafs.ttf') &&
  mushafConfig.includes('MAIN / "assets" / "mushaf" / "uthmanic_hafs.ttf"') &&
  mushafConfig.includes('KFGQPC-UthmanicHafs-LICENSE.txt') &&
  quranAudit.includes('VERSION_TAG = LOCK["upstream"]["tag"]') &&
  quranAudit.includes('required = ("MushafLayoutTest",)') &&
  quranAudit.includes('MushafRenderHarness') &&
  quranAudit.includes('-Pmushaf.pages=1-604') &&
  quranAudit.includes('FULL_AUDIT_PASSES') &&
  quranAudit.includes('shots = pages.map { Shot(it, false, false) }') &&
  quranAudit.includes('tajweed = false,') &&
  quranAudit.includes('if "tajweed = true" in harness_text') &&
  quranAudit.includes('=== Final plain-text reference pages ===') &&
  quranAudit.includes('PASS: 3 × 604 = 1,812 full-page PNG renders; tests passed and all page hashes matched.') &&
  quranAudit.includes('PASS: final visual samples contain plain Quran text only; no Tajweed annotations or colours.') &&
  quranAudit.includes('maven-central.storage-download.googleapis.com') &&
  quranAudit.includes('2977bbf22668ed266df65443e636008b423eed0c') &&
  quranAudit.includes('1171e6d80d958086a1e6bfca260ab805cb2286ae') &&
  quranAudit.includes('1584d9248d22af73e336310d1017ffe0e801b38c') &&
  quranAudit.includes('"hash-object"') &&
  quranAudit.includes('actual_blob != expected_blob') &&
  quranLock.includes('all Arabic marks') &&
  quranLock.includes('9dce5d622a4c3505baebeefba807671bfb5de117') &&
  quranLock.includes('"pageCount": 604') &&
  quranLock.includes('"fullAuditPasses": 3'));
const failed = results.filter((result) => !result.passed);
process.stdout.write('\nSource and functional verification: ' +
  (results.length - failed.length) + ' PASS / ' + failed.length + ' FAIL\n');
if (failed.length) {
  process.stdout.write('Failed checks:\n' + failed.map((result) => '- ' + result.name).join('\n') + '\n');
  process.exitCode = 1;
}
