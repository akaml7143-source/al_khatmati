import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { dirname, resolve } from 'node:path';
import { chromium } from 'playwright';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const html = await readFile(resolve(root, 'www/index.html'), 'utf8');
const css = await readFile(resolve(root, 'www/assets/design-system.css'), 'utf8');
const checks = [];
const check = (name, ok, details = '') => {
  checks.push({ name, ok: Boolean(ok), details });
  process.stdout.write((ok ? 'PASS ' : 'FAIL ') + name + (details ? ' — ' + details : '') + '\n');
};
if (!html.includes('data-notebook-layout="school-v8"')) throw new Error('Static school-v8 marker missing.');
if (!css.includes('FINAL SCHOOL NOTEBOOK SINGLE SOURCE v8')) throw new Error('Final v8 stylesheet missing.');
const pageHtml = html.replace(/<script\b[\s\S]*?<\/script>/gi, '').replace(/<link\b[^>]*>/gi, '');

const browser = await chromium.launch({ headless: true, args: ['--no-sandbox'] });
try {
  for (const viewport of [{ width: 393, height: 852, label: 'phone' }, { width: 800, height: 1100, label: 'tablet' }]) {
    const page = await browser.newPage({ viewport: { width: viewport.width, height: viewport.height }, deviceScaleFactor: 1 });
    await page.setContent(pageHtml, { waitUntil: 'domcontentloaded' });
    await page.addStyleTag({ content: css });
    await page.evaluate(() => {
      document.getElementById('attendance-rows').innerHTML = Array.from({length:120},(_,i) =>
        '<div class="attendance-row"><span class="attendance-serial">'+(i+1)+'</span><div class="attendance-name-cell"><input class="attendance-name-input" value="طالب تجريبي"></div></div>').join('');
      document.getElementById('students-list').innerHTML = Array.from({length:70},(_,i) =>
        '<div class="student-entry"><button class="student-open student-open-table" type="button"><span class="serial">'+(i+1)+'</span><span class="student-name">طالب تجريبي طويل للاختبار</span></button><input class="student-row-check" type="checkbox"></div>').join('');
      document.getElementById('manage-students-list').innerHTML = Array.from({length:45},() =>
        '<div class="student-manage-row"><strong>طالب</strong><div class="student-manage-info"><div>هاتف</div><div>عنوان</div></div><div class="student-manage-actions"><button>تعديل</button><button>حذف</button></div></div>').join('');
      document.getElementById('pages-grid').innerHTML = Array.from({length:604},(_,i) =>
        '<button class="page-cell" type="button"><span>'+(i+1)+'</span></button>').join('');
      const detail=document.getElementById('settings-detail-manage'); if(detail) detail.hidden=false;
    });
    const activate = id => page.evaluate(target => {
      document.querySelectorAll('.screen').forEach(s=>s.classList.remove('active'));
      const e=document.getElementById(target); e.classList.add('active'); e.scrollTop=0;
    }, id);
    const style = selector => page.$eval(selector,e=>{
      const s=getComputedStyle(e),r=e.getBoundingClientRect();
      return {width:Math.round(r.width),height:Math.round(r.height),bg:s.backgroundColor,image:s.backgroundImage,backgroundPosition:s.backgroundPosition,
        border:s.borderTopWidth,shadow:s.boxShadow,overflowY:s.overflowY,position:s.position};
    });
    await activate('attendance-screen');
    let s=await style('#attendance-screen');
    check(viewport.label+': attendance is a full-screen ruled page',s.width===viewport.width&&s.height===viewport.height&&s.image.includes('repeating-linear-gradient')&&s.backgroundPosition.startsWith('100% 0%'));
    check(viewport.label+': attendance scroll belongs to the attendance page',await page.$eval('#attendance-screen',e=>e.scrollHeight>e.clientHeight&&getComputedStyle(e).overflowY==='auto'));
    s=await style('#attendance-screen .attendance-name-input');
    check(viewport.label+': attendance writing is unboxed and follows a 34px rule',s.height===34&&s.border==='0px'&&s.bg==='rgba(0, 0, 0, 0)');
    s=await style('#attendance-screen .attendance-bottom-nav');
    check(viewport.label+': attendance footer is transparent',s.bg==='rgba(0, 0, 0, 0)'&&s.shadow==='none');

    await activate('students-screen');
    s=await style('#students-screen');
    check(viewport.label+': student directory is a full-screen ruled page',s.width===viewport.width&&s.height===viewport.height&&s.image.includes('repeating-linear-gradient'));
    check(viewport.label+': student page owns its scroll position',await page.$eval('#students-screen',e=>e.scrollHeight>e.clientHeight&&getComputedStyle(e).overflowY==='auto'));
    s=await style('#students-screen .students-bottom-nav');
    check(viewport.label+': student footer is transparent',s.bg==='rgba(0, 0, 0, 0)'&&s.shadow==='none');

    await activate('settings-screen');
    s=await style('#settings-screen');
    check(viewport.label+': settings is a full-screen ruled page',s.width===viewport.width&&s.height===viewport.height&&s.image.includes('repeating-linear-gradient'));
    check(viewport.label+': settings page owns its scroll position',await page.$eval('#settings-screen',e=>e.scrollHeight>e.clientHeight&&getComputedStyle(e).overflowY==='auto'));

    await activate('certificate-screen');
    s=await style('#certificate-screen');
    check(viewport.label+': all 604 hearts remain present and unstyled by notebook CSS',
      s.width===viewport.width&&s.height===viewport.height&&s.image.includes('repeating-linear-gradient')&&
      await page.$$eval('#pages-grid .page-cell',cells=>cells.length===604&&cells.every(e=>getComputedStyle(e).backgroundColor==='rgba(0, 0, 0, 0)')));

    await page.evaluate(()=>{
      const n=document.getElementById('attendance-note-overlay'); if(n){n.hidden=false;document.body.appendChild(n);}
      document.getElementById('edit-name-modal').classList.add('show');
    });
    s=await style('#attendance-note-overlay');
    check(viewport.label+': attendance notes are full-screen paper with their own scroll',s.width===viewport.width&&s.height===viewport.height&&s.image.includes('repeating-linear-gradient')&&s.overflowY==='auto');
    s=await style('#edit-name-modal');
    check(viewport.label+': edit form is a full-screen scrollable notebook page',s.width===viewport.width&&s.height===viewport.height&&s.image.includes('repeating-linear-gradient')&&s.overflowY==='auto');
    await page.close();
  }
} finally { await browser.close(); }
const failed=checks.filter(x=>!x.ok);
process.stdout.write('\nNotebook v8 viewport checks: '+(checks.length-failed.length)+' PASS / '+failed.length+' FAIL\n');
if(failed.length) process.exitCode=1;
