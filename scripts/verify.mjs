import { readFileSync, existsSync } from 'node:fs';
import vm from 'node:vm';

const html = readFileSync(new URL('../www/index.html', import.meta.url), 'utf8');
const packageJson = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8'));
const dateUtilsSource = readFileSync(new URL('../www/date-utils.js', import.meta.url), 'utf8');
const sw = readFileSync(new URL('../www/sw.js', import.meta.url), 'utf8');

const checks = [
  ['شاشة قائمة الطلاب', html.includes('id="students-screen"')],
  ['حفظ محلي للطلاب', html.includes('localStorage') && html.includes('khatma_students_cards_v1')],
  ['لا يوجد حد عددي مفروض', !html.includes('students.length >') && !html.includes('students.length >=')],
  ['صفحة مستقلة لكل طالب', html.includes('function openStudent') && html.includes('activeStudentId')],
  ['عدد الصفحات 604', html.includes('const TOTAL_PAGES = 604')],
  ['شبكة واحدة لجميع القلوب', html.includes('id="pages-grid"') && !html.includes('last-pages') && !html.includes('lastGrid')],
  ['إنشاء كل قلب داخل حلقة الصفحات', html.includes('for (let page = 1; page <= TOTAL_PAGES; page += 1)') && html.includes("document.createElementNS('http://www.w3.org/2000/svg', 'svg')")],
  ['الأرقام داخل القلوب', html.includes('className = \'page-number\'') && html.includes('number.textContent = arabicDigits(page)')],
  ['لون القلب غير المنجز أبيض', html.includes('.heart-shape path { fill:#fff;')],
  ['لون القلب المنجز أحمر', html.includes('.page-cell.completed .heart-shape path { fill:#e53935;')],
  ['الضغط يبدّل حالة الإنجاز', html.includes('function togglePage(page)') && html.includes('if (next.has(page)) next.delete(page)') && html.includes('else next.add(page)')],
  ['استمرار حفظ تقدم الطلاب محلياً', html.includes('completedPages: [...pages].sort((a, b) => a - b)') && html.includes('student.completedPages = [...next].sort((a, b) => a - b)')],
  ['ترحيل العلامات السابقة إلى قلوب حمراء', html.includes('item.completedColors') && html.includes('item.completedPages')],
  ['رمز الإدارة للتسجيل والحذف', html.includes("const ADMIN_PIN = '1991'") && html.includes("requestPin('add')") && html.includes("requestPin('delete', student.id)")],
  ['تاريخ الطالب محفوظ ويظهر في البطاقة', html.includes('id="student-date"') && html.includes('dateOfRegistration') && html.includes('formatDate(student.dateOfRegistration)')],
  ['الشبكة متجاوبة مع عرض الأجهزة', html.includes('grid-template-columns:repeat(auto-fill') && html.includes('@media (max-width:560px)')],
  ['البطاقة بطول المحتوى وليست A4', !html.includes('@page') && !html.includes('210mm') && !html.includes('aspect-ratio:210 / 297') && html.includes('overflow:visible')],
  ['لا يوجد تنزيل PDF أو مكتبة PDF', !/pdf|html2pdf/i.test(html) && !packageJson.dependencies['html2pdf.js']),
  ['حذف أدوات الألوان', !html.includes('palette-list') && !html.includes('color-option') && !html.includes('selectedColor') && !html.includes('const COLORS')],
  ['زر الدخول في نهاية الرئيسية', html.indexOf('welcome-footer') < html.indexOf('design-credit') && html.indexOf('design-credit') < html.indexOf('enter-button')],
  ['شعارا النموذج موجودان', existsSync(new URL('../www/assets/logo-left.svg', import.meta.url)) && existsSync(new URL('../www/assets/logo-right.svg', import.meta.url))],
  ['إعداد Capacitor موجود', existsSync(new URL('../capacitor.config.json', import.meta.url)) && Boolean(packageJson.dependencies['@capacitor/android'])],
  ['تحديث كاش التطبيق', sw.includes('al-khatmati-v3') && sw.includes('./date-utils.js')],
  ['إزالة خطوة نسخ مكتبة PDF من البناء', !readFileSync(new URL('../.github/workflows/build-apk.yml', import.meta.url), 'utf8').includes('html2pdf')]
];

const dateSandbox = {};
vm.runInNewContext(dateUtilsSource, dateSandbox, { filename: 'www/date-utils.js' });
const normalizeDate = dateSandbox.KhatmaDateUtils?.normalize;
if (typeof normalizeDate !== 'function') throw new Error('KhatmaDateUtils.normalize was not registered');

const dateCases = [
  ['تاريخ ISO من عنصر التقويم', '2026-04-01', '2026-04-01'],
  ['تاريخ يوم/شهر/سنة', '15/12/2026', '2026-12-15'],
  ['تاريخ بالأرقام العربية', '١٥/١٢/٢٠٢٦', '2026-12-15'],
  ['تاريخ بالأرقام الفارسية', '۱۵/۱۲/۲۰۲۶', '2026-12-15'],
  ['تاريخ يوم-شهر-سنة', '7-3-2026', '2026-03-07'],
  ['يوم كبيس صحيح', '2024-02-29', '2024-02-29'],
  ['رفض يوم غير موجود', '2026-02-30', null],
  ['رفض تاريخ فارغ', '', null],
  ['رفض الصيغة غير المكتملة', '15/12/26', null]
];
for (const [label, input, expected] of dateCases) checks.push([label, normalizeDate(input) === expected]);

const scriptOpen = '  <script>\n    \'use strict\';';
const inlineStart = html.indexOf(scriptOpen);
const inlineEnd = html.indexOf('</script>', inlineStart);
if (inlineStart < 0 || inlineEnd < 0) throw new Error('لم يتم العثور على JavaScript داخل index.html');
new vm.Script(html.slice(inlineStart + scriptOpen.length, inlineEnd), { filename: 'www/index.html:inline-script' });
checks.push(['صياغة JavaScript في التطبيق صحيحة', true]);

for (const [label, passed] of checks) console.log((passed ? 'PASS ' : 'FAIL ') + label);
if (checks.some(([, passed]) => !passed)) process.exitCode = 1;
