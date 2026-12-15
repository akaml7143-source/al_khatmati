import { readFileSync, existsSync } from 'node:fs';

const html = readFileSync(new URL('../www/index.html', import.meta.url), 'utf8');
const packageJson = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8'));
const workflow = readFileSync(new URL('../.github/workflows/build-apk.yml', import.meta.url), 'utf8');

const checks = [
  ['Offline cache includes the homepage artwork', readFileSync(new URL('../www/sw.js', import.meta.url), 'utf8').includes("'./assets/kam.jpg'")],
  ['Homepage uses the supplied kam.jpg artwork', html.includes('src="assets/kam.jpg"') && existsSync(new URL('../www/assets/kam.jpg', import.meta.url))],
  ['Homepage fills the available viewport on all device sizes', html.includes('position:fixed; inset:0') && html.includes('width:100vw') && html.includes('height:100dvh') && html.includes('object-fit:cover')],
  ['Home screen uses a right-swipe entrance control', html.includes('id="swipe-control"') && html.includes('class="swipe-thumb"') && html.includes("addEventListener('pointermove'") && html.includes('اسحب إلى اليمين للدخول')],
  ['Returning to the app resets to the home screen', html.includes("document.addEventListener('visibilitychange'") && html.includes("window.addEventListener('pageshow'") && html.includes("showScreen('welcome-screen')")],
  ['Local student storage remains enabled', html.includes('khatma_students_cards_v1') && html.includes('localStorage')],
  ['PIN 1991 is used for coloring and protected name management', html.includes("const ADMIN_PIN = '1991'") && html.includes("requestPin('coloring')") && html.includes("requestPin('manage-students')") && html.includes("action !== 'coloring' && action !== 'manage-students'")],
  ['Adding students remains available without the management PIN', html.includes("addStudent($('student-name').value, normalizedDate)") && html.includes("if (!manageStudentsUnlocked) return;") && html.includes("function deleteStudent(id)")],
  ['Editing and deleting names is restricted to the PIN-protected settings panel', html.includes('id="settings-detail-manage"') && html.includes('id="manage-students-list"') && html.includes('id="edit-name-form"') && html.includes("window.confirm('هل تريد حذف الطالب")],
  ['Student registration form starts hidden and returns to its button after saving', html.includes('id="show-add-student"') && html.includes('id="add-student-form" class="form-card" hidden') && html.includes('function resetRegistrationForm()') && html.includes("$('add-student-form').hidden = true")],
  ['Settings provide light and dark themes', html.includes('id="theme-toggle"') && html.includes('dark-mode') && html.includes('khatma_theme_v1')],
  ['About section contains the corrected date and credit', html.includes('٢٠٢٦/١٢/١٥') && html.includes('أسأل الله لي ولكل الطلاب التوفيق') && html.includes('تصميم: كامل الكميتي')],
  ['Student name is right and date is left in one row', html.includes('class="student-meta" dir="rtl"') && html.includes('grid-template-columns:minmax(0,1fr) auto') && html.includes('.meta-date { min-width:0; text-align:left; white-space:nowrap; }')],
  ['Student khatma page shows only name/date then the hearts', html.includes('id="pages-grid"') && !html.includes('<header class="certificate-header">') && !html.includes('<p class="certificate-help">') && !html.includes('<div class="certificate-titles">')],
  ['Settings use separate title cards with individual detail panels', (html.match(/class="settings-menu-card"/g) || []).length === 4 && html.includes('id="settings-detail-coloring"') && html.includes('id="settings-detail-theme"') && html.includes('id="settings-detail-manage"') && html.includes('id="settings-detail-about"')],
  ['Student and hearts pages use bottom navigation with back and settings', (html.match(/class="bottom-nav"/g) || []).length === 2 && (html.match(/data-open-settings>/g) || []).length === 2 && html.includes('id="back-welcome"') && html.includes('id="back-students"')],
  ['Student title is centered and labeled exactly', html.includes('<h2 id="students-title">أسماء الطلاب</h2>') && html.includes('.students-page-header { text-align:center')],
  ['App display name is الختمة', JSON.parse(readFileSync(new URL('../capacitor.config.json', import.meta.url), 'utf8')).appName === 'الختمة'],
  ['Supplied ku.png copies exist and match exactly', existsSync(new URL('../ku.png', import.meta.url)) && existsSync(new URL('../www/assets/ku.png', import.meta.url)) && Buffer.compare(readFileSync(new URL('../ku.png', import.meta.url)), readFileSync(new URL('../www/assets/ku.png', import.meta.url))) === 0],
  ['Android icon generator validates PNG and provides adaptive safe-zone margins', existsSync(new URL('../scripts/generate-android-icons.py', import.meta.url)) && readFileSync(new URL('../scripts/generate-android-icons.py', import.meta.url), 'utf8').includes('safe_size = round(adaptive_size * 0.66)') && readFileSync(new URL('../scripts/generate-android-icons.py', import.meta.url), 'utf8').includes('ic_launcher_background_custom')],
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
  ['Institute logos are present', existsSync(new URL('../www/assets/logo-left.svg', import.meta.url)) && existsSync(new URL('../www/assets/logo-right.svg', import.meta.url))],
  ['Capacitor Android configuration is present', existsSync(new URL('../capacitor.config.json', import.meta.url)) && Boolean(packageJson.dependencies['@capacitor/android'])],
  ['PWA manifest uses the الختمة name and supplied icon without unsafe masking', JSON.parse(readFileSync(new URL('../www/manifest.webmanifest', import.meta.url), 'utf8')).short_name === 'الختمة' && JSON.parse(readFileSync(new URL('../www/manifest.webmanifest', import.meta.url), 'utf8')).icons.some(icon => icon.src === './assets/ku.png' && icon.purpose === 'any')],
  ['Android icon generator script is included in build workflow', workflow.includes('scripts/generate-android-icons.py') && workflow.includes('Pillow')]
];

const inlineScript = html.match(/<script>\s*'use strict';([\s\S]*?)<\/script>/);
if (!inlineScript) throw new Error('لم يتم العثور على JavaScript داخل index.html');
new Function(inlineScript[1]);
checks.push(['Application JavaScript syntax is valid', true]);

for (const [label, passed] of checks) console.log((passed ? 'PASS ' : 'FAIL ') + label);
if (checks.some(([, passed]) => !passed)) process.exitCode = 1;
