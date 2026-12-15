import { readFileSync, existsSync } from 'node:fs';
import vm from 'node:vm';

const html = readFileSync(new URL('../www/index.html', import.meta.url), 'utf8');
const packageJson = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8'));
const checks = [
  ['شاشة قائمة الطلاب', html.includes('id="students-screen"')],
  ['حفظ محلي على الجهاز', html.includes('localStorage') && html.includes('khatma_students_cards_v1')],
  ['لا يوجد حد عددي لإضافة الطلاب', !/students\.length\s*[<>]=?\s*\d+/.test(html)],
  ['بطاقة مستقلة لكل طالب', html.includes('function openStudent') && html.includes('completedPages')],
  ['الجدول يحوي 604 صفحة', html.includes('const TOTAL_PAGES = 604')],
  ['توزيع 594 صفحة في 22 عموداً', html.includes('repeat(22,minmax(0,1fr))') && html.includes('page <= 594')],
  ['صف أخير للصفحات 595-604', html.includes('page <= 594 ? mainGrid : lastGrid')],
  ['شعارا النموذج موجودان', existsSync(new URL('../www/assets/logo-left.svg', import.meta.url)) && existsSync(new URL('../www/assets/logo-right.svg', import.meta.url))],
  ['إعداد Capacitor موجود', existsSync(new URL('../capacitor.config.json', import.meta.url)) && Boolean(packageJson.dependencies['@capacitor/android'])]
];
const inlineScript = html.match(/<script>([\s\S]*?)<\/script>/i)?.[1];
if (!inlineScript) throw new Error('لم يتم العثور على JavaScript داخل index.html');
new vm.Script(inlineScript, { filename: 'www/index.html:inline-script' });
checks.push(['صياغة JavaScript صحيحة', true]);
for (const [label, passed] of checks) console.log((passed ? 'PASS ' : 'FAIL ') + label);
if (checks.some(([, passed]) => !passed)) process.exitCode = 1;
