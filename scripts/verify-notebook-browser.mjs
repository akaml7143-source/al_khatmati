import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { dirname, resolve } from 'node:path';
import { chromium } from 'playwright';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const htmlPath = resolve(root, 'www/index.html');
const html = await readFile(htmlPath, 'utf8');
const css = await readFile(resolve(root, 'www/assets/design-system.css'), 'utf8');
const checks = [];
const check = (name, ok, details = '') => {
  checks.push({ name, ok: Boolean(ok), details });
  process.stdout.write((ok ? 'PASS ' : 'FAIL ') + name + (details ? ' — ' + details : '') + '\n');
};

if (!html.includes('data-notebook-layout="school-v7"')) throw new Error('Static school-v7 root marker is missing.');
if (!css.includes('FINAL SCHOOL NOTEBOOK FULL PAGE v7')) throw new Error('Notebook v7 stylesheet is missing.');

const pageHtml = html
  .replace(/<script\b[\s\S]*?<\/script>/gi, '')
  .replace(/<link\b[^>]*>/gi, '');
const browser = await chromium.launch({ headless: true, args: ['--no-sandbox'] });
try {
  const page = await browser.newPage({ viewport: { width: 393, height: 852 }, deviceScaleFactor: 1 });
  await page.setContent(pageHtml, { waitUntil: 'domcontentloaded' });
  await page.addStyleTag({ content: css });

  const activate = async (id) => page.evaluate((target) => {
    document.querySelectorAll('.screen').forEach((screen) => screen.classList.remove('active'));
    document.getElementById(target).classList.add('active');
    window.scrollTo(0, 0);
  }, id);
  const styles = async (selectors) => page.evaluate((items) => Object.fromEntries(items.map((selector) => {
    const element = document.querySelector(selector);
    if (!element) return [selector, null];
    const style = getComputedStyle(element);
    const rect = element.getBoundingClientRect();
    return [selector, {
      background: style.backgroundColor,
      backgroundImage: style.backgroundImage,
      border: style.borderTopWidth,
      shadow: style.boxShadow,
      height: Math.round(rect.height),
      width: Math.round(rect.width),
      position: style.position,
      overflowY: style.overflowY
    }];
  })), selectors);

  await page.evaluate(() => {
    const rows = document.getElementById('attendance-rows');
    rows.innerHTML = Array.from({ length: 100 }, (_, i) =>
      '<div class="attendance-row"><span class="attendance-serial">' + (i + 1) +
      '</span><div class="attendance-name-cell"><input class="attendance-name-input" value="طالب تجريبي" /></div></div>'
    ).join('');

    const students = document.getElementById('students-list');
    students.innerHTML = '<div class="student-entry"><button class="student-open student-open-table" type="button"><span class="serial">١</span><span class="student-name">طالب تجريبي</span></button><input class="student-row-check" type="checkbox" data-heart-count="٩" /></div>';

    const manage = document.getElementById('manage-students-list');
    manage.innerHTML = '<div class="student-manage-row"><strong class="student-manage-name">طالب تجريبي</strong><div class="student-manage-info"><div>رقم الهاتف: غير مسجل</div><div>عنوان السكن: غير مسجل</div><div>التحصيل الدراسي: غير مسجل</div></div><div class="student-manage-actions"><button>تعديل</button><button>حذف</button></div></div>';

    const grid = document.getElementById('pages-grid');
    grid.innerHTML = Array.from({ length: 604 }, (_, i) =>
      '<button type="button" class="page-cell" aria-label="الصفحة ' + (i + 1) + '"><span>' + (i + 1) + '</span></button>'
    ).join('');
    const detail = document.getElementById('settings-detail-manage');
    if (detail) detail.hidden = false;
  });

  await activate('attendance-screen');
  let s = await styles(['#attendance-screen', '#attendance-screen .attendance-paper', '#attendance-screen .attendance-row', '#attendance-screen .attendance-serial', '#attendance-screen .attendance-name-input', '#attendance-screen .attendance-bottom-nav', '#attendance-screen .attendance-bottom-nav button.bottom-nav-btn']);
  check('Attendance is a full-width white ruled page', s['#attendance-screen']?.width === 393 && s['#attendance-screen']?.backgroundImage.includes('repeating-linear-gradient') && s['#attendance-screen']?.background.includes('255, 255, 255'), JSON.stringify(s['#attendance-screen']));
  check('Attendance paper has no card fill, border or shadow', s['#attendance-screen .attendance-paper']?.background === 'rgba(0, 0, 0, 0)' && s['#attendance-screen .attendance-paper']?.border === '0px' && s['#attendance-screen .attendance-paper']?.shadow === 'none');
  check('Attendance writing sits on a 34px ruled line without a box', s['#attendance-screen .attendance-name-input']?.height === 34 && s['#attendance-screen .attendance-name-input']?.border === '0px' && s['#attendance-screen .attendance-name-input']?.background === 'rgba(0, 0, 0, 0)');
  check('Attendance sequence follows the ruling and is 34px high', s['#attendance-screen .attendance-row']?.height === 34 && s['#attendance-screen .attendance-serial']?.height === 34);
  check('Attendance footer and buttons are transparent', s['#attendance-screen .attendance-bottom-nav']?.background === 'rgba(0, 0, 0, 0)' && s['#attendance-screen .attendance-bottom-nav button.bottom-nav-btn']?.height === 34 && s['#attendance-screen .attendance-bottom-nav button.bottom-nav-btn']?.background === 'rgba(0, 0, 0, 0)');
  const attendanceScroll = await page.evaluate(() => ({ height: document.documentElement.scrollHeight, viewport: innerHeight, rows: document.querySelectorAll('#attendance-rows .attendance-row').length }));
  check('Attendance page scrolls through all 100 rows', attendanceScroll.height > attendanceScroll.viewport && attendanceScroll.rows === 100, JSON.stringify(attendanceScroll));

  await activate('students-screen');
  s = await styles(['#students-screen', '#students-screen .students-screen-content', '#students-screen .student-entry', '#students-screen .student-row-check', '#students-screen .students-bottom-nav button#back-welcome', '#students-screen .students-bottom-nav button#students-settings-button']);
  check('Student directory is full-width ruled paper, not a framed card', s['#students-screen']?.width === 393 && s['#students-screen']?.backgroundImage.includes('repeating-linear-gradient') && s['#students-screen .students-screen-content']?.background === 'rgba(0, 0, 0, 0)' && s['#students-screen .students-screen-content']?.border === '0px');
  check('Student record rows are transparent and borderless', s['#students-screen .student-entry']?.background === 'rgba(0, 0, 0, 0)' && s['#students-screen .student-entry']?.border === '0px');
  check('Both student footer buttons are transparent and 34px high', ['#students-screen .students-bottom-nav button#back-welcome', '#students-screen .students-bottom-nav button#students-settings-button'].every((key) => s[key]?.height === 34 && s[key]?.background === 'rgba(0, 0, 0, 0)'), JSON.stringify([s['#students-screen .students-bottom-nav button#back-welcome'], s['#students-screen .students-bottom-nav button#students-settings-button']]));
  check('Student count remains visible without a dark square', s['#students-screen .student-row-check']?.background === 'rgba(0, 0, 0, 0)' && s['#students-screen .student-row-check']?.border === '0px');

  await activate('settings-screen');
  s = await styles(['#settings-screen', '#settings-screen .settings-screen-card', '#settings-screen .student-manage-row', '#settings-screen .student-manage-info', '#settings-screen .settings-bottom-nav']);
  check('Settings is full-screen paper with no enclosing card', s['#settings-screen']?.width === 393 && s['#settings-screen']?.backgroundImage.includes('repeating-linear-gradient') && s['#settings-screen .settings-screen-card']?.background === 'rgba(0, 0, 0, 0)' && s['#settings-screen .settings-screen-card']?.border === '0px');
  check('Student information details are transparent text, not cards', s['#settings-screen .student-manage-row']?.background === 'rgba(0, 0, 0, 0)' && s['#settings-screen .student-manage-row']?.border === '0px');
  check('Settings footer is transparent', s['#settings-screen .settings-bottom-nav']?.background === 'rgba(0, 0, 0, 0)');

  await activate('certificate-screen');
  s = await styles(['#certificate-screen', '#certificate-screen .certificate-scroll', '#certificate-screen #certificate', '#certificate-screen .bottom-nav button.bottom-nav-btn']);
  const heartScroll = await page.evaluate(() => ({ height: document.documentElement.scrollHeight, viewport: innerHeight, hearts: document.querySelectorAll('#pages-grid .page-cell').length }));
  check('Certificate renders all 604 page-heart cells and remains scrollable', heartScroll.hearts === 604 && heartScroll.height > heartScroll.viewport, JSON.stringify(heartScroll));
  check('Certificate is a full-width ruled sheet and footer buttons are transparent', s['#certificate-screen']?.width === 393 && s['#certificate-screen']?.backgroundImage.includes('repeating-linear-gradient') && s['#certificate-screen #certificate']?.background === 'rgba(0, 0, 0, 0)' && s['#certificate-screen .bottom-nav button.bottom-nav-btn']?.height === 34);

  await page.evaluate(() => {
    document.getElementById('edit-name-modal').classList.add('show');
    document.getElementById('pin-modal').classList.add('show');
    const note = document.querySelector('#attendance-screen .attendance-note-overlay');
    if (note) note.hidden = false;
  });
  s = await styles(['#edit-name-modal', '#edit-name-modal .edit-name-card', '#pin-modal', '#pin-modal .pin-card']);
  check('Student edit and PIN panels open as full-screen scrollable notebook sheets', ['#edit-name-modal', '#pin-modal'].every((key) => s[key]?.position === 'fixed' && s[key]?.width === 393 && s[key]?.height === 852 && s[key]?.backgroundImage.includes('repeating-linear-gradient')), JSON.stringify([s['#edit-name-modal'], s['#pin-modal']]));
  check('Modal cards no longer appear as small white rectangles', s['#edit-name-modal .edit-name-card']?.background === 'rgba(0, 0, 0, 0)' && s['#edit-name-modal .edit-name-card']?.border === '0px' && s['#pin-modal .pin-card']?.background === 'rgba(0, 0, 0, 0)');
} finally {
  await browser.close();
}
const failed = checks.filter((item) => !item.ok);
process.stdout.write('\nNotebook browser checks: ' + (checks.length - failed.length) + ' PASS / ' + failed.length + ' FAIL\n');
if (failed.length) process.exitCode = 1;
