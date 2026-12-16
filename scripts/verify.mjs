import { readFileSync, existsSync } from 'node:fs';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const studentRanking = require('../www/student-ranking.js');

const html = readFileSync(new URL('../www/index.html', import.meta.url), 'utf8');
const packageJson = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8'));
const workflow = readFileSync(new URL('../.github/workflows/build-apk.yml', import.meta.url), 'utf8');

const rankingSample = [
  { id: 'ten', name: 'الطالب الأول', completedPages: [1,2,3,4,5,6,7,8,9,10] },
  { id: 'nine', name: 'الطالب الثاني', completedPages: [1,2,3,4,5,6,7,8,9] },
  { id: 'seven', name: 'الطالب الثالث', completedPages: [1,2,3,4,5,6,7] },
  { id: 'fifty', name: 'الطالب الرابع', completedPages: Array.from({ length: 50 }, (_, index) => index + 1) },
  { id: 'tie-a', name: 'طالب خامس', completedPages: [1,2,2,605,-1] },
  { id: 'tie-b', name: 'طالب سادس', completedPages: [4,5] }
];
const rankedSample = studentRanking.rankStudents(rankingSample);
const filteredSample = studentRanking.filterRankedStudents(rankedSample, 'الطّالب الثاني');

const checks = [
  ['Offline cache includes the homepage artwork', readFileSync(new URL('../www/sw.js', import.meta.url), 'utf8').includes("'./assets/kam.jpg'")],
  ['Homepage uses the supplied kam.jpg artwork', html.includes('src="assets/kam.jpg"') && existsSync(new URL('../www/assets/kam.jpg', import.meta.url))],
  ['Homepage shows the full artwork without cropping and reserves a bottom action area', html.includes('position:fixed; inset:0') && html.includes('height:calc(100dvh - 94px)') && html.includes('object-fit:contain') && html.includes('object-position:center top') && html.includes('class="home-action-space"')],
  ['Home swipe uses animated progress and the Android native haptics bridge', html.includes('id="swipe-control"') && html.includes('id="swipe-wave"') && html.includes('class="swipe-thumb"') && html.includes("addEventListener('pointermove'") && html.includes('swipe-wave-pulse') && html.includes('window.KhatmaHaptics') && html.includes('bridge.pulse') && html.includes('اسحب إلى اليمين للدخول')],
  ['Returning to the app resets to the home screen', html.includes("document.addEventListener('visibilitychange'") && html.includes("window.addEventListener('pageshow'") && html.includes("showScreen('welcome-screen')")],
  ['Local student storage remains enabled', html.includes('khatma_students_cards_v1') && html.includes('localStorage')],
  ['PIN 1991 protects coloring and name editing for the current app session', html.includes("const ADMIN_PIN = '1991'") && html.includes('let adminAccessGranted = false') && html.includes("requestPin('coloring')") && html.includes("requestPin('manage-students')") && html.includes('if (adminAccessGranted)') && html.includes('adminAccessGranted = true') && (html.match(/adminAccessGranted = false/g) || []).length === 1 && html.includes('if (!adminAccessGranted) return;')],
  ['Adding students remains direct while delete actions require app-session authorization', html.includes("addStudent($('student-name').value, normalizedDate)") && html.includes("if (!adminAccessGranted) return;") && html.includes("function deleteStudent(id)")],
  ['Editing and deleting names is restricted to the PIN-protected settings panel', html.includes('id="settings-detail-manage"') && html.includes('id="manage-students-list"') && html.includes('id="edit-name-form"') && html.includes("window.confirm('هل تريد حذف الطالب")],
  ['Student registration form starts hidden and returns to its button after saving', html.includes('id="show-add-student"') && html.includes('id="add-student-form" class="form-card" hidden') && html.includes('function resetRegistrationForm()') && html.includes("$('add-student-form').hidden = true")],
  ['Settings provide light/dark modes and four persistent app colors', html.includes('id="theme-toggle"') && html.includes('dark-mode') && html.includes('khatma_theme_v1') && html.includes("const COLOR_THEME_KEY = 'khatma_color_theme_v1'") && html.includes("let selected = 'turquoise'") && html.includes('localStorage.setItem(COLOR_THEME_KEY, theme)')],
  ['About section contains the corrected date and credit', html.includes('٢٠٢٦/١٢/١٥') && html.includes('أسأل الله لي ولكل الطلاب التوفيق') && html.includes('تصميم: كامل الكميتي')],
  ['Student name is right and date is left in one ornate Islamic frame', html.includes('class="student-meta" dir="rtl"') && html.includes('grid-template-columns:minmax(0,1fr) auto') && html.includes('.meta-date { min-width:0; text-align:left; white-space:nowrap; }') && html.includes('border:4px double #b58a37') && html.includes('content:"۞"')],
  ['Student khatma page shows only name/date then the hearts', html.includes('id="pages-grid"') && !html.includes('<header class="certificate-header">') && !html.includes('<p class="certificate-help">') && !html.includes('<div class="certificate-titles">')],
  ['Settings are a full page with five title cards and individual details', html.includes('<section id="settings-screen"') && !html.includes('id="settings-modal"') && (html.match(/class="settings-menu-card"/g) || []).length === 5 && html.includes('١. الأوضاع') && html.includes('٢. رمز التلوين') && html.includes('٣. تعديل الأسماء') && html.includes('٤. حول التطبيق') && html.includes('٥. تغيير لون التطبيق') && html.includes('id="settings-detail-theme"') && html.includes('id="settings-detail-coloring"') && html.includes('id="settings-detail-manage"') && html.includes('id="settings-detail-about"') && html.includes('id="settings-detail-colors"')],
  ['Settings page has only a fixed bottom back button', html.includes('class="bottom-nav settings-bottom-nav"') && html.includes('id="close-settings"') && html.includes('.settings-bottom-nav .bottom-nav-btn')],
  ['Student and hearts pages use fixed dark navigation with native haptics', (html.match(/class="bottom-nav(?: [^"]+)?"/g) || []).length === 3 && (html.match(/data-open-settings>/g) || []).length === 2 && html.includes('position:fixed; z-index:50') && html.includes('background:rgba(8,24,19,.98)') && html.includes('tap-wave') && html.includes('window.KhatmaHaptics') && html.includes('id="back-welcome"') && html.includes('id="back-students"')],
  ['Add student button is placed at the top of the names page', html.indexOf('id="show-add-student"') < html.indexOf('<header class="students-page-header">', html.indexOf('<section id="students-screen"')) && html.includes('＋ إضافة طالب')],
  ['Student table headings show الطالب and قرأ with a green check', html.includes('class="student-list-table-heading"') && html.includes('الـطـالــــــــــــب:') && html.includes('قـــــــــــــــرأ') && html.includes('class="student-ranking-check"') && html.includes('color:#159447')],
  ['Student rows are displayed in two aligned columns with the page total beneath قرأ', html.includes("open.className = 'student-open student-open-table'") && html.includes('identity.append(serial, name)') && html.includes('pagesCell.append(count)') && html.includes('open.append(identity, pagesCell)') && html.includes("count.textContent = arabicDigits(completedCount) + ' صفحة'")],
  ['Student card has no entry arrow and tapping the name row opens the hearts page', !html.includes("arrow.className = 'open-mark'") && html.includes("open.addEventListener('click', () => openStudent(student.id))") && html.includes("function openStudent(id)") && html.includes("showScreen('certificate-screen')")],
  ['Student list has a circular search control and expandable query input', html.includes('id="student-search-toggle"') && html.includes('id="student-search-panel"') && html.includes('id="student-search-input"') && html.includes("searchToggle.addEventListener('click'") && html.includes("searchInput.addEventListener('input', renderStudents)")],
  ['Student ranking counts unique valid completed hearts and displays the page total', html.includes('window.KhatmaStudentRanking.rankStudents(students)') && html.includes("count.textContent = arabicDigits(completedCount) + ' صفحة'") && studentRanking.completedHeartCount(rankingSample[4]) === 2],
  ['Student order is descending by completed hearts and stable on ties', rankedSample.map((entry) => entry.student.id).join(',') === 'fifty,ten,nine,seven,tie-a,tie-b' && rankedSample.every((entry, index) => entry.rank === index + 1)],
  ['Student search filters names and preserves original rank numbers', filteredSample.length === 1 && filteredSample[0].student.id === 'nine' && filteredSample[0].rank === 3 && studentRanking.filterRankedStudents(rankedSample, '').length === rankingSample.length],
  ['Ranking helper is loaded locally and included in offline cache', html.includes('<script src="student-ranking.js"></script>') && existsSync(new URL('../www/student-ranking.js', import.meta.url)) && readFileSync(new URL('../www/sw.js', import.meta.url), 'utf8').includes("'./student-ranking.js'")],
  ['Student title is centered and labeled exactly', html.includes('<h2 id="students-title">أسماء الطلاب</h2>') && html.includes('.students-page-header { text-align:center')],
  ['App display name is الختمة', JSON.parse(readFileSync(new URL('../capacitor.config.json', import.meta.url), 'utf8')).appName === 'الختمة'],
  ['Android icon generator validates Qu.png and links the full original artwork', existsSync(new URL('../scripts/generate-android-icons.py', import.meta.url)) && readFileSync(new URL('../scripts/generate-android-icons.py', import.meta.url), 'utf8').includes('probe.verify()') && readFileSync(new URL('../scripts/generate-android-icons.py', import.meta.url), 'utf8').includes('foreground = white_square(image, adaptive_size)') && readFileSync(new URL('../scripts/generate-android-icons.py', import.meta.url), 'utf8').includes('application.set') && readFileSync(new URL('../scripts/generate-android-icons.py', import.meta.url), 'utf8').includes('@mipmap/khatma_launcher')], 
  ['Native Android haptics bridge and vibration permission are generated', existsSync(new URL('../scripts/configure-android-native.py', import.meta.url)) && existsSync(new URL('../android/app/src/main/java/com/akaml7143/alkhatmati/KhatmaHapticsBridge.java', import.meta.url)) && readFileSync(new URL('../android/app/src/main/java/com/akaml7143/alkhatmati/MainActivity.java', import.meta.url), 'utf8').includes('KhatmaHaptics') && readFileSync(new URL('../android/app/src/main/AndroidManifest.xml', import.meta.url), 'utf8').includes('android.permission.VIBRATE')],
  ['Android manifest explicitly points to the khatma logo resources', existsSync(new URL('../android/app/src/main/AndroidManifest.xml', import.meta.url)) && readFileSync(new URL('../android/app/src/main/AndroidManifest.xml', import.meta.url), 'utf8').includes('@mipmap/khatma_launcher') && readFileSync(new URL('../android/app/src/main/AndroidManifest.xml', import.meta.url), 'utf8').includes('@mipmap/khatma_launcher_round') && existsSync(new URL('../android/app/src/main/res/mipmap-anydpi-v26/khatma_launcher.xml', import.meta.url))],
  ['All 604 page hearts are generated', html.includes('const TOTAL_PAGES = 604') && html.includes('for (let page = 1; page <= TOTAL_PAGES; page += 1)')],
  ['White default hearts and red completed hearts', html.includes('fill:#fff') && html.includes('fill:#e53935')],
  ['Page numbers remain inside the hearts', html.includes('number.textContent = arabicDigits(page)')],
  ['Completion toggles in both directions', html.includes('if (next.has(page)) next.delete(page)') && html.includes('else next.add(page)')],
  ['Completion remains saved per student', html.includes('student.completedPages = [...next].sort((a, b) => a - b)')],
  ['Old completion data is migrated', html.includes('item.completedColors') && html.includes('item.completedPages')],
  ['The page grid is a single responsive, scrollable grid', html.includes('grid-template-columns:repeat(auto-fill') && !html.includes('last-pages') && html.includes('overflow:visible')],
  ['A4 and print layout have been removed', !html.includes('@page') && !html.includes('210mm') && !html.includes('aspect-ratio:210 / 297')],
  ['PDF export and dependency have been removed', !/pdf|html2pdf/i.test(html) && !packageJson.dependencies['html2pdf.js'] && !workflow.includes('html2pdf')],
  ['Color palette controls have been removed', !html.includes('palette-list') && !html.includes('color-option') && !html.includes('selectedColor')],
  ['Student name and date registration remain', html.includes('id="student-name"') && html.includes('id="student-date"') && html.includes('dateOfRegistration')],
  ['Capacitor Android configuration is present', existsSync(new URL('../capacitor.config.json', import.meta.url)) && Boolean(packageJson.dependencies['@capacitor/android'])],
  ['PWA manifest uses the الختمة name and Qu.png without unsafe masking', JSON.parse(readFileSync(new URL('../www/manifest.webmanifest', import.meta.url), 'utf8')).short_name === 'الختمة' && JSON.parse(readFileSync(new URL('../www/manifest.webmanifest', import.meta.url), 'utf8')).icons.some(icon => icon.src === './assets/Qu.png' && icon.purpose === 'any')],
  ['Icon, native haptics and asset audit scripts are included in build workflow', workflow.includes('scripts/install-markazi-text-font.py') && workflow.includes('scripts/generate-android-icons.py') && workflow.includes('scripts/configure-android-native.py') && workflow.includes('scripts/audit-assets.py') && workflow.includes('Pillow')],
  ['Gradle mirror configuration covers the generated Android app and Capacitor Android module', readFileSync(new URL('../scripts/configure-gradle-mirror.py', import.meta.url), 'utf8').includes('CAPACITOR_ANDROID') && readFileSync(new URL('../scripts/configure-gradle-mirror.py', import.meta.url), 'utf8').includes('node_modules') && readFileSync(new URL('../scripts/configure-gradle-mirror.py', import.meta.url), 'utf8').includes('patched_paths')],
];

checks.push(
 ['Qu.png is used by the launcher generator and PWA manifest', existsSync(new URL('../www/assets/Qu.png', import.meta.url)) && readFileSync(new URL('../scripts/generate-android-icons.py', import.meta.url), 'utf8').includes('Qu.png') && JSON.parse(readFileSync(new URL('../www/manifest.webmanifest', import.meta.url), 'utf8')).icons.some(icon => icon.src === './assets/Qu.png')],
 ['All five settings cards open their own nested detail section', ['theme','coloring','manage','about','colors'].every(panel => html.includes('data-settings-panel="' + panel + '"') && html.includes('id="settings-detail-' + panel + '"') && html.includes('aria-controls="settings-detail-' + panel + '"')) && html.includes("openSettingsDetail(button.dataset.settingsPanel)") && html.includes("detail.scrollIntoView({ behavior: 'smooth', block: 'start' })")],
 ['Settings expanded state resets after returning to the settings menu', html.includes("button.setAttribute('aria-expanded', String(button.dataset.settingsPanel === panel))") && html.includes("showSettingsPanel('home')")],
);

checks.push(
  ['Markazi Text is the sole global font across every app element', html.includes('<link rel="stylesheet" href="assets/markazi-text-fonts/fonts.css">') && html.includes('*, *::before, *::after { font-family: "Markazi Text", Tahoma, Arial, sans-serif !important; }') && html.includes('font-family: "Markazi Text"') && existsSync(new URL('../www/assets/markazi-text-fonts/fonts.css', import.meta.url))],
  ['Markazi Text font weights 400, 500, 600 and 700 are mapped correctly, with Arabic and Latin subsets separated', ['font-weight:400','font-weight:500','font-weight:600','font-weight:700'].every(weight => readFileSync(new URL('../www/assets/markazi-text-fonts/fonts.css', import.meta.url), 'utf8').includes(weight)) && readFileSync(new URL('../www/assets/markazi-text-fonts/fonts.css', import.meta.url), 'utf8').includes('unicode-range:U+0600-06FF') && readFileSync(new URL('../www/assets/markazi-text-fonts/fonts.css', import.meta.url), 'utf8').includes('unicode-range:U+0000-024F')],
  ['Vahid ZIP, installer and extracted Vahid assets are removed', !existsSync(new URL('../www/assets/vahid.zip', import.meta.url)) && !existsSync(new URL('../www/assets/vahid-fonts', import.meta.url)) && !existsSync(new URL('../scripts/install-vahid-font.py', import.meta.url)) && !html.includes('Vahid')],
  ['Markazi archive is a build input and is not copied into app assets', existsSync(new URL('../scripts/markazi-text.zip', import.meta.url)) && !existsSync(new URL('../www/assets/markazi-text.zip', import.meta.url)) && !html.includes('markazi-text.zip')],
  ['Service worker caches Markazi CSS and fonts with a fresh cache version', readFileSync(new URL('../www/sw.js', import.meta.url), 'utf8').includes("'./assets/markazi-text-fonts/fonts.css'") && readFileSync(new URL('../www/sw.js', import.meta.url), 'utf8').includes("'./assets/markazi-text-fonts/") && readFileSync(new URL('../www/sw.js', import.meta.url), 'utf8').includes('al-khatmati-v12') && !readFileSync(new URL('../www/sw.js', import.meta.url), 'utf8').includes('vahid-fonts/')],
  ['Changing app color themes every screen and component', html.includes('One color system for every application screen') && ['.welcome-screen','.home-action-space','.panel-card','.settings-card','.settings-menu-card','.settings-section','.form-card','.pin-card','.bottom-nav','.bottom-nav-btn','.certificate','.student-meta','.student-search-panel'].every(selector => html.includes('body[data-app-theme] ' + selector)) && html.includes('updateBrowserThemeColor()') && html.includes('document.body.dataset.appTheme = theme')],
  ['Dark mode preserves the selected palette throughout all app screens', html.includes('body.dark-mode[data-app-theme]') && html.includes('--ui-panel: #202a25') && html.includes('--ui-accent: var(--emerald)') && html.includes('COLOR_THEME_KEY')]
);
const inlineScript = html.match(/<script>\s*'use strict';([\s\S]*?)<\/script>/);
if (!inlineScript) throw new Error('لم يتم العثور على JavaScript داخل index.html');
new Function(inlineScript[1]);
checks.push(['Application JavaScript syntax is valid', true]);

for (const [label, passed] of checks) console.log((passed ? 'PASS ' : 'FAIL ') + label);
if (checks.some(([, passed]) => !passed)) process.exitCode = 1;
