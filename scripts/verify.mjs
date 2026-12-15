import { readFileSync, existsSync } from 'node:fs';

const html = readFileSync(new URL('../www/index.html', import.meta.url), 'utf8');
const packageJson = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8'));
const workflow = readFileSync(new URL('../.github/workflows/build-apk.yml', import.meta.url), 'utf8');

const checks = [
  ['Homepage uses the supplied kam.jpg artwork', html.includes('src="assets/kam.jpg"') && existsSync(new URL('../www/assets/kam.jpg', import.meta.url))],
  ['Homepage has a small دخول button at the bottom', html.includes('id="enter-button"') && html.includes('class="primary-btn welcome-enter-btn"') && html.includes('bottom: max(14px, env(safe-area-inset-bottom))')],
  ['Homepage image scales without cropping', html.includes('object-fit: contain') && html.includes('height: 100dvh')],
  ['Local student storage remains enabled', html.includes('khatma_students_cards_v1') && html.includes('localStorage')],
  ['Admin PIN remains required', html.includes("const ADMIN_PIN = '1991'")],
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
  ['Capacitor Android configuration is present', existsSync(new URL('../capacitor.config.json', import.meta.url)) && Boolean(packageJson.dependencies['@capacitor/android'])]
];

const inlineScript = html.match(/<script>\s*'use strict';([\s\S]*?)<\/script>/);
if (!inlineScript) throw new Error('لم يتم العثور على JavaScript داخل index.html');
new Function(inlineScript[1]);
checks.push(['Application JavaScript syntax is valid', true]);

for (const [label, passed] of checks) console.log((passed ? 'PASS ' : 'FAIL ') + label);
if (checks.some(([, passed]) => !passed)) process.exitCode = 1;
