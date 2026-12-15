import { readFileSync, existsSync } from 'node:fs';

const html = readFileSync(new URL('../www/index.html', import.meta.url), 'utf8');
const packageJson = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8'));
const workflow = readFileSync(new URL('../.github/workflows/build-apk.yml', import.meta.url), 'utf8');

const checks = [
  ['Offline cache includes the homepage artwork', readFileSync(new URL('../www/sw.js', import.meta.url), 'utf8').includes("'./assets/kam.jpg'")],
  ['Homepage uses the supplied kam.jpg artwork', html.includes('src="assets/kam.jpg"') && existsSync(new URL('../www/assets/kam.jpg', import.meta.url))],
  ['Homepage has a small دخول button at the bottom', html.includes('id="enter-button"') && html.includes('class="primary-btn welcome-enter-btn"') && html.includes('bottom: max(14px, env(safe-area-inset-bottom))')],
  ['Homepage image scales without cropping', html.includes('object-fit: contain') && html.includes('height: 100dvh')],
  ['Local student storage remains enabled', html.includes('khatma_students_cards_v1') && html.includes('localStorage')],
  ['Coloring PIN 1991 is used only in settings', html.includes("const ADMIN_PIN = '1991'") && html.includes("requestPin('coloring')") && !html.includes("requestPin('add'") && !html.includes("requestPin('delete'") && !html.includes("requestPin('clear'")],
  ['Student registration and deletion do not require a PIN', !html.includes("requestPin('add'") && !html.includes("requestPin('delete'") && html.includes("remove.addEventListener('click', () => deleteStudent(student.id))")],
  ['Settings provide light and dark themes', html.includes('id="theme-toggle"') && html.includes('dark-mode') && html.includes('khatma_theme_v1')],
  ['About section contains the corrected date and credit', html.includes('٢٠٢٦/١٢/١٥') && html.includes('أسأل الله لي ولجميع الطلاب التوفيق') && html.includes('تصميم: كامل الكميتي')],
  ['Student name is right and date is left in one row', html.includes('class="student-meta" dir="rtl"') && html.includes('grid-template-columns:minmax(0,1fr) auto') && html.includes('.meta-date { min-width:0; text-align:left; white-space:nowrap; }')],
  ['Student khatma page shows only name/date then the hearts', html.includes('id="pages-grid"') && !html.includes('<header class="certificate-header">') && !html.includes('<p class="certificate-help">') && !html.includes('<div class="certificate-titles">')],
  ['Settings are presented as three separate cards', (html.match(/class="settings-section"/g) || []).length === 3 && html.includes('.settings-section { margin-top:12px; padding:15px; border:1px solid')],
  ['App display name is الختمة', JSON.parse(readFileSync(new URL('../capacitor.config.json', import.meta.url), 'utf8')).appName === 'الختمة'],
  ['Supplied ku.png icon is available for Android and web', existsSync(new URL('../ku.png', import.meta.url)) && existsSync(new URL('../www/assets/ku.png', import.meta.url)) && existsSync(new URL('../scripts/generate-android-icons.py', import.meta.url))],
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
  ['PWA manifest uses the الختمة name and supplied icon', JSON.parse(readFileSync(new URL('../www/manifest.webmanifest', import.meta.url), 'utf8')).short_name === 'الختمة' && JSON.parse(readFileSync(new URL('../www/manifest.webmanifest', import.meta.url), 'utf8')).icons.some(icon => icon.src === './assets/ku.png')],
  ['Android icon generator script is included in build workflow', workflow.includes('scripts/generate-android-icons.py') && workflow.includes('Pillow')]
];

const inlineScript = html.match(/<script>\s*'use strict';([\s\S]*?)<\/script>/);
if (!inlineScript) throw new Error('لم يتم العثور على JavaScript داخل index.html');
new Function(inlineScript[1]);
checks.push(['Application JavaScript syntax is valid', true]);

for (const [label, passed] of checks) console.log((passed ? 'PASS ' : 'FAIL ') + label);
if (checks.some(([, passed]) => !passed)) process.exitCode = 1;
