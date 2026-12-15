import { readFileSync, existsSync } from 'node:fs';
import vm from 'node:vm';

const html = readFileSync(new URL('../www/index.html', import.meta.url), 'utf8');
const packageJson = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8'));
const dateUtilsSource = readFileSync(new URL('../www/date-utils.js', import.meta.url), 'utf8');
const sw = readFileSync(new URL('../www/sw.js', import.meta.url), 'utf8');

const checks = [
  ['شاشة قائمة الطلاب', html.includes('id="students-screen"')],
  ['حفظ محلي على الجهاز', html.includes('localStorage') && html.includes('khatma_students_cards_v1')],
  ['لا يوجد حد عددي لإضافة الطلاب', !html.includes('students.length >') && !html.includes('students.length >=')],
  ['بطاقة مستقلة لكل طالب', html.includes('function openStudent') && html.includes('completedColors')],
  ['جدول 604 صفحة', html.includes('const TOTAL_PAGES = 604')],
  ['توزيع 594 صفحة في 22 عموداً', html.includes('repeat(22,minmax(0,1fr))') && html.includes('page <= 594')],
  ['صف أخير للصفحات 595-604', html.includes('page <= 594 ? mainGrid : lastGrid')],
  ['رمز إدارة الإضافة والحذف', html.includes("const ADMIN_PIN = '1991'") && html.includes("requestPin('add')") && html.includes("requestPin('delete', student.id)")],
  ['حقل تاريخ اليوم والشهر والسنة', html.includes('id="student-date"') && html.includes('type="date"') && html.includes('dateOfRegistration')],
  ['التاريخ يمر عبر دالة التطبيع قبل الحفظ', html.includes('normalizeDateInput($(') && html.includes('dateOfRegistration: normalizedDate')],
  ['الحفاظ على التقدم القديم أثناء التحديث', html.includes('Preserve page checkmarks from the first release')],
  ['ستة ألوان لصفحات الختمة', ['#087b55','#2563eb','#dc2626','#7c3aed','#ea580c','#0891b2'].every(color => html.includes(color))],
  ['واجهة A4 مرنة على الشاشات', html.includes('aspect-ratio:210 / 297') && html.includes('width:min(100%,794px)')],
  ['إعداد طباعة A4', html.includes('@page { size:A4 portrait; margin:0; }')],
  ['زر PDF وإنشاء ملف محلياً', html.includes('downloadCertificatePdf') && html.includes("filename: 'الختمة-'") && html.includes('vendor/html2pdf.bundle.min.js')],
  ['زر الدخول في نهاية الواجهة الرئيسية', html.indexOf('welcome-footer') < html.indexOf('design-credit') && html.indexOf('design-credit') < html.indexOf('enter-button')],
  ['الشعاران موجودان', existsSync(new URL('../www/assets/logo-left.svg', import.meta.url)) && existsSync(new URL('../www/assets/logo-right.svg', import.meta.url))],
  ['مكتبة PDF في الحزم', Boolean(packageJson.dependencies['html2pdf.js'])],
  ['إعداد Capacitor موجود', existsSync(new URL('../capacitor.config.json', import.meta.url)) && Boolean(packageJson.dependencies['@capacitor/android'])],
  ['تحديث كاش التطبيق مع ملف التاريخ', sw.includes('al-khatmati-v2') && sw.includes('./date-utils.js')]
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
for (const [label, input, expected] of dateCases) {
  checks.push([label, normalizeDate(input) === expected]);
}
const scriptOpen = "<script>\n    'use strict';";
const inlineStart = html.indexOf(scriptOpen);
const inlineEnd = html.indexOf('</script>', inlineStart);
if (inlineStart < 0 || inlineEnd < 0) throw new Error('لم يتم العثور على JavaScript داخل index.html');
new vm.Script(html.slice(inlineStart + scriptOpen.length, inlineEnd), { filename: 'www/index.html:inline-script' });
checks.push(['تحميل أداة التاريخ قبل واجهة التطبيق', html.indexOf('src="date-utils.js"') < inlineStart]);
checks.push(['صياغة JavaScript في التطبيق صحيحة', true]);

for (const [label, passed] of checks) console.log((passed ? 'PASS ' : 'FAIL ') + label);
if (checks.some(([, passed]) => !passed)) process.exitCode = 1;
