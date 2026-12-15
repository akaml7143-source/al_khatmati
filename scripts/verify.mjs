import { readFileSync, existsSync } from 'node:fs';
import vm from 'node:vm';

const html = readFileSync(new URL('../www/index.html', import.meta.url), 'utf8');
const packageJson = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8'));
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
  ['الحفاظ على التقدم القديم أثناء التحديث', html.includes('Preserve page checkmarks from the first release')],
  ['ستة ألوان لصفحات الختمة', ['#087b55','#2563eb','#dc2626','#7c3aed','#ea580c','#0891b2'].every(color => html.includes(color))],
  ['واجهة A4 مرنة على الشاشات', html.includes('aspect-ratio:210 / 297') && html.includes('width:min(100%,794px)')],
  ['إعداد طباعة A4', html.includes('@page { size:A4 portrait; margin:0; }')],
  ['زر PDF وإنشاء ملف محلياً', html.includes('downloadCertificatePdf') && html.includes("filename: 'الختمة-'") && html.includes('vendor/html2pdf.bundle.min.js')],
  ['زر الدخول في نهاية الواجهة الرئيسية', html.indexOf('welcome-footer') < html.indexOf('design-credit') && html.indexOf('design-credit') < html.indexOf('enter-button')],
  ['شعارا النموذج موجودان', existsSync(new URL('../www/assets/logo-left.svg', import.meta.url)) && existsSync(new URL('../www/assets/logo-right.svg', import.meta.url))],
  ['مكتبة PDF في الحزم', Boolean(packageJson.dependencies['html2pdf.js'])],
  ['ملف مكتبة PDF مضمّن للبناء دون اتصال', existsSync(new URL('../www/vendor/html2pdf.bundle.min.js', import.meta.url))],
  ['إعداد Capacitor موجود', existsSync(new URL('../capacitor.config.json', import.meta.url)) && Boolean(packageJson.dependencies['@capacitor/android'])]
];
const scriptStart = html.indexOf('<script>');
const scriptEnd = html.indexOf('</script>', scriptStart);
if (scriptStart < 0 || scriptEnd < 0) throw new Error('لم يتم العثور على JavaScript داخل index.html');
const inlineScript = html.slice(scriptStart + '<script>'.length, scriptEnd);
new vm.Script(inlineScript, { filename: 'www/index.html:inline-script' });
checks.push(['صياغة JavaScript صحيحة', true]);
for (const [label, passed] of checks) console.log((passed ? 'PASS ' : 'FAIL ') + label);
if (checks.some(([, passed]) => !passed)) process.exitCode = 1;
