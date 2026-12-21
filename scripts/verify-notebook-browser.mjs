import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { dirname, resolve } from 'node:path';
import { chromium } from 'playwright';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const html = await readFile(resolve(root, 'www/index.html'), 'utf8');
const css = await readFile(resolve(root, 'www/assets/design-system.css'), 'utf8');
const marker = 'ADMINISTRATIVE LEDGER DESIGN SYSTEM v1';
const markerAt = css.lastIndexOf('/* ' + marker);
if (markerAt < 0) throw new Error('Administrative-ledger stylesheet marker is missing.');
if (!html.includes('data-admin-layout="admin-v1"')) throw new Error('Administrative layout marker is missing.');
if (html.includes('data-notebook-layout=')) throw new Error('Retired notebook layout is still enabled.');
const baseCss = css.slice(0, markerAt);
const adminCss = css.slice(markerAt);
const pageHtml = html.replace(/<script\b[\s\S]*?<\/script>/gi, '').replace(/<link\b[^>]*>/gi, '');
const checks = [];
const check = (name, ok, details = '') => {
  checks.push({ name, ok: Boolean(ok), details });
  process.stdout.write((ok ? 'PASS ' : 'FAIL ') + name + (details ? ' — ' + details : '') + '\n');
};

const browser = await chromium.launch({ headless: true, args: ['--no-sandbox'] });
try {
  for (const viewport of [
    { width: 393, height: 852, label: 'phone' },
    { width: 800, height: 1100, label: 'tablet portrait' },
    { width: 1180, height: 820, label: 'tablet landscape' }
  ]) {
    const page = await browser.newPage({
      viewport: { width: viewport.width, height: viewport.height },
      deviceScaleFactor: 1
    });
    await page.setContent(pageHtml, { waitUntil: 'domcontentloaded' });
    await page.evaluate(() => {
      document.getElementById('attendance-rows').innerHTML = Array.from({length:120},(_,i) =>
        '<div class="attendance-row"><span class="attendance-serial">'+(i+1)+'</span><div class="attendance-name-cell"><input class="attendance-name-input" value="طالب تجريبي"></div></div>').join('');
      document.getElementById('students-list').innerHTML = Array.from({length:70},(_,i) =>
        '<div class="student-entry"><button class="student-open student-open-table" type="button"><span class="serial">'+(i+1)+'</span><span class="student-name">طالب تجريبي طويل للاختبار</span></button><input class="student-row-check" type="checkbox"></div>').join('');
      document.getElementById('manage-students-list').innerHTML = Array.from({length:45},() =>
        '<div class="student-manage-row"><strong>طالب</strong><div class="student-manage-info"><div>هاتف</div><div>عنوان</div></div><div class="student-manage-actions"><button>تعديل</button><button>حذف</button></div></div>').join('');
      document.getElementById('pages-grid').innerHTML = Array.from({length:604},(_,i) =>
        '<button class="page-cell" type="button"><span>'+(i+1)+'</span></button>').join('');
      const detail=document.getElementById('settings-detail-manage');
      if(detail) detail.hidden=false;
    });

    await page.addStyleTag({ content: baseCss });
    const before = await page.evaluate(() => {
      const heart=document.querySelector('#pages-grid .page-cell');
      const home=document.querySelector('#welcome-screen .welcome-hero-image');
      const hs=getComputedStyle(heart), is=getComputedStyle(home);
      return {
        heart:{background:hs.backgroundColor,color:hs.color,border:hs.borderTopWidth,radius:hs.borderRadius,width:hs.width,height:hs.height},
        home:{objectFit:is.objectFit,width:is.width,height:is.height}
      };
    });
    await page.addStyleTag({ content: adminCss });
    const after = await page.evaluate(() => {
      const heart=document.querySelector('#pages-grid .page-cell');
      const home=document.querySelector('#welcome-screen .welcome-hero-image');
      const hs=getComputedStyle(heart), is=getComputedStyle(home);
      return {
        heart:{background:hs.backgroundColor,color:hs.color,border:hs.borderTopWidth,radius:hs.borderRadius,width:hs.width,height:hs.height},
        home:{objectFit:is.objectFit,width:is.width,height:is.height}
      };
    });
    check(viewport.label+': home artwork and Quran-heart computed styles are unchanged',JSON.stringify(before)===JSON.stringify(after));
    check(viewport.label+': all 604 page hearts remain generated',await page.$$eval('#pages-grid .page-cell',cells=>cells.length===604));

    const activate = id => page.evaluate(target => {
      document.querySelectorAll('.screen').forEach(s=>s.classList.remove('active'));
      const e=document.getElementById(target);
      e.classList.add('active');
      e.scrollTop=0;
    },id);
    const metrics = selector => page.$eval(selector,e=>{
      const s=getComputedStyle(e),r=e.getBoundingClientRect();
      return {
        width:Math.round(r.width),height:Math.round(r.height),background:s.backgroundColor,
        image:s.backgroundImage,border:s.borderTopWidth,radius:parseFloat(s.borderTopLeftRadius),
        overflow:s.overflowY,scrollHeight:e.scrollHeight,clientHeight:e.clientHeight
      };
    });
    const expectedWidth=Math.min(viewport.width,1040);
    for (const [id,label,cardSelector] of [
      ['attendance-screen','attendance','#attendance-screen .attendance-paper'],
      ['students-screen','students','#students-screen .students-screen-content'],
      ['settings-screen','settings','#settings-screen .settings-screen-card']
    ]) {
      await activate(id);
      const screen=await metrics('#'+id);
      check(viewport.label+': '+label+' fits the responsive content width and owns vertical scrolling',
        screen.width===expectedWidth&&screen.height===viewport.height&&screen.overflow==='auto'&&screen.scrollHeight>screen.clientHeight);
      check(viewport.label+': '+label+' uses the ivory administrative canvas',
        screen.background==='rgb(245, 243, 238)'&&!screen.image.includes('repeating-linear-gradient'));
      const card=await metrics(cardSelector);
      check(viewport.label+': '+label+' content is a restrained white surface',
        card.background==='rgb(255, 255, 255)'&&card.radius>=12&&card.border!=='0px');
    }

    await activate('certificate-screen');
    const certificate=await metrics('#certificate-screen');
    check(viewport.label+': certificate page remains independently scrollable with 604 hearts',
      certificate.width===expectedWidth&&certificate.height===viewport.height&&certificate.overflow==='auto'&&
      await page.$$eval('#pages-grid .page-cell',cells=>cells.length===604));
    const nav=await metrics('#certificate-screen .bottom-nav');
    check(viewport.label+': bottom navigation uses a white floating rail',
      nav.background==='rgba(255, 255, 255, 0.96)');

    await activate('attendance-screen');
    await page.evaluate(()=>{
      const overlay=document.getElementById('attendance-note-overlay');
      if(overlay) overlay.hidden=false;
    });
    const note=await metrics('#attendance-note-overlay');
    check(viewport.label+': attendance-note editor opens as a centered overlay, not notebook paper',
      note.width===viewport.width&&note.height===viewport.height&&note.background==='rgba(23, 38, 39, 0.38)');
    const dialog=await metrics('#attendance-note-overlay .attendance-note-diamond');
    check(viewport.label+': note editor uses a white rounded dialog',
      dialog.background==='rgb(255, 255, 255)'&&dialog.radius>=12);
    await page.close();
  }
} finally {
  await browser.close();
}
const failed=checks.filter(x=>!x.ok);
process.stdout.write('\nAdministrative-ledger viewport checks: '+(checks.length-failed.length)+' PASS / '+failed.length+' FAIL\n');
if(failed.length) process.exitCode=1;
