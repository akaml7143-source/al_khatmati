import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { dirname, resolve } from 'node:path';
import { chromium } from 'playwright';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const html = await readFile(resolve(root, 'www/index.html'), 'utf8');
const css = await readFile(resolve(root, 'www/assets/design-system.css'), 'utf8');
const marker = 'ADMINISTRATIVE LEDGER DESIGN SYSTEM v2';
const markerAt = css.lastIndexOf(marker);
if (markerAt < 0) throw new Error('The unified administrative-ledger stylesheet is missing.');
if (css.length > 65000) throw new Error('The stylesheet still exceeds the 65 KB ceiling.');
if (!html.includes('data-admin-layout="admin-v2"')) throw new Error('The admin-v2 root marker is missing.');
if (/school-v8|school-notebook|data-notebook-layout|charcoal-copper|#2B4C6F|#FAF7F1/.test(css)) {
  throw new Error('A retired visual theme remains in the active stylesheet.');
}
const adminCss = css.slice(markerAt);
if (adminCss.includes('#welcome-screen') || adminCss.includes('#pages-grid') || adminCss.includes('.heart-shape')) {
  throw new Error('The admin layer must not directly style home artwork or Quran hearts.');
}
const pageHtml = html.replace(/<script\b[\s\S]*?<\/script>/gi, '').replace(/<link\b[^>]*>/gi, '');
const checks = [];
const check = (name, ok, details = '') => {
  checks.push({ name, ok: Boolean(ok), details });
  process.stdout.write((ok ? 'PASS ' : 'FAIL ') + name + (details ? ' — ' + details : '') + '\n');
};

const browser = await chromium.launch({ headless: true, args: ['--no-sandbox'] });
try {
  for (const viewport of [
    { width: 393, height: 852, label: 'phone portrait' },
    { width: 800, height: 1100, label: 'tablet portrait' },
    { width: 1180, height: 820, label: 'tablet landscape' },
    { width: 844, height: 390, label: 'phone landscape' }
  ]) {
    const page = await browser.newPage({ viewport: { width: viewport.width, height: viewport.height } });
    await page.setContent(pageHtml, { waitUntil: 'domcontentloaded' });
    await page.addStyleTag({ content: css });
    await page.evaluate(() => {
      document.getElementById('attendance-rows').innerHTML = Array.from({length:120},(_,i) =>
        '<div class="attendance-row"><span class="attendance-serial">'+(i+1)+'</span><div class="attendance-name-cell"><input class="attendance-name-input" value="طالب تجريبي"></div></div>').join('');
      document.getElementById('students-list').innerHTML = Array.from({length:70},(_,i) =>
        '<div class="student-entry"><button class="student-open student-open-table" type="button"><span class="serial">'+(i+1)+'</span><span class="student-name">طالب تجريبي طويل للاختبار</span></button><input class="student-row-check" type="checkbox"></div>').join('');
      document.getElementById('manage-students-list').innerHTML = Array.from({length:45},() =>
        '<div class="student-manage-row"><strong class="student-manage-name">طالب تجريبي</strong><div class="student-manage-info"><div>هاتف</div><div>عنوان السكن</div><div>التحصيل الدراسي</div></div><div class="student-manage-actions"><button>تعديل</button><button class="delete">حذف</button></div></div>').join('');
      document.getElementById('pages-grid').innerHTML = Array.from({length:604},(_,i) =>
        '<button class="page-cell '+(i===0?'completed':'')+'" type="button" aria-label="صفحة '+(i+1)+'"><svg class="heart-shape" viewBox="0 0 100 90" aria-hidden="true"><path d="M50 82 C40 72 8 51 8 28 C8 9 32 2 50 21 C68 2 92 9 92 28 C92 51 60 72 50 82Z"></path></svg><span class="page-number">'+(i+1)+'</span></button>').join('');
      const addForm=document.getElementById('add-student-form');
      if(addForm) addForm.hidden=false;
      const detail=document.getElementById('settings-detail-manage');
      if(detail) detail.hidden=false;
    });

    const measure = selector => page.$eval(selector, e => {
      const s=getComputedStyle(e),r=e.getBoundingClientRect();
      return {
        x:Math.round(r.x),y:Math.round(r.y),width:Math.round(r.width),height:Math.round(r.height),
        background:s.backgroundColor,border:s.borderTopWidth,radius:parseFloat(s.borderTopLeftRadius),
        position:s.position,overflowX:s.overflowX,overflowY:s.overflowY,
        scrollWidth:e.scrollWidth,scrollHeight:e.scrollHeight,clientHeight:e.clientHeight,
        objectFit:s.objectFit,transform:s.transform,display:s.display
      };
    });
    const home=await page.evaluate(()=>{
      const image=document.querySelector('.welcome-hero-image');
      const slider=document.querySelector('.swipe-control');
      const heart=document.querySelector('#pages-grid .page-cell');
      const completed=document.querySelector('#pages-grid .page-cell.completed .heart-shape path');
      const empty=document.querySelector('#pages-grid .page-cell:not(.completed) .heart-shape path');
      return {
        imageFit:getComputedStyle(image).objectFit,
        imageWidth:Math.round(image.getBoundingClientRect().width),
        imageHeight:Math.round(image.getBoundingClientRect().height),
        sliderRadius:getComputedStyle(slider).borderRadius,
        heartBackground:getComputedStyle(heart).backgroundColor,
        heartBorder:getComputedStyle(heart).borderTopWidth,
        emptyFill:getComputedStyle(empty).fill,
        completedFill:getComputedStyle(completed).fill,
        heartCount:document.querySelectorAll('#pages-grid .page-cell').length
      };
    });
    check(viewport.label+': original home artwork and swipe control remain intact',
      home.imageFit==='cover'&&home.imageWidth===viewport.width&&home.imageHeight===viewport.height&&home.sliderRadius==='999px');
    check(viewport.label+': all 604 hearts retain their original transparent cells and progress colours',
      home.heartCount===604&&home.heartBackground==='rgba(0, 0, 0, 0)'&&home.heartBorder==='0px'&&
      home.emptyFill==='rgb(255, 255, 255)'&&home.completedFill==='rgb(229, 57, 53)');

    const activate = id => page.evaluate(target => {
      document.querySelectorAll('.screen').forEach(s=>s.classList.remove('active'));
      document.getElementById(target).classList.add('active');
      document.getElementById(target).scrollTop=0;
    },id);
    const expectedWidth=Math.min(viewport.width,1040);
    for (const [id,label,cardSelector] of [
      ['attendance-screen','attendance','#attendance-screen .attendance-paper'],
      ['students-screen','students','#students-screen .students-screen-content'],
      ['settings-screen','settings','#settings-screen .settings-screen-card']
    ]) {
      await activate(id);
      const screen=await measure('#'+id);
      check(viewport.label+': '+label+' owns full-height independent scrolling',
        screen.width===expectedWidth&&screen.height===viewport.height&&screen.overflowY==='auto'&&screen.scrollHeight>screen.clientHeight);
      check(viewport.label+': '+label+' has no horizontal page overflow',screen.scrollWidth<=screen.clientWidth+1);
      const card=await measure(cardSelector);
      check(viewport.label+': '+label+' content has one white surface and consistent corners',
        card.background==='rgb(255, 255, 255)'&&card.border==='1px'&&card.radius>=12);
      if(id==='settings-screen'){
        const manager=await page.$eval('#settings-screen .student-manage-row',row=>{
          const s=getComputedStyle(row);
          const actions=getComputedStyle(row.querySelector('.student-manage-actions'));
          return {tracks:s.gridTemplateColumns.trim().split(/\s+/).length,actionsDisplay:actions.display};
        });
        check(viewport.label+': student manager row has four tracks and edit/delete actions occupy their own cells',
          manager.tracks===4&&manager.actionsDisplay==='contents');
      }
      const nav=await measure('#'+id+' .bottom-nav');
      check(viewport.label+': '+label+' footer rail is fixed, full-width and white',
        nav.position==='fixed'&&nav.background==='rgb(255, 255, 255)'&&nav.width===expectedWidth);
      const navButtons=await page.$$eval('#'+id+' .bottom-nav-btn',els=>els.map(e=>Math.round(e.getBoundingClientRect().height)));
      check(viewport.label+': '+label+' footer actions use the same 40px height',
        navButtons.length===2&&navButtons.every(h=>h===40));
    }

    await activate('attendance-screen');
    const topButtons=await page.$$eval('#attendance-screen .attendance-topline button',els=>els.map(e=>Math.round(e.getBoundingClientRect().height)));
    check(viewport.label+': attendance navigation and search tools share the same 40px height',
      topButtons.length===4&&topButtons.every(h=>h===40));
    const popupMetrics=await page.evaluate(()=>{
      const toggle=document.getElementById('attendance-search-toggle').getBoundingClientRect();
      const panel=document.getElementById('attendance-search-panel');
      panel.hidden=false;
      const width=Math.min(window.innerWidth*.88,340);
      const left=Math.max(12,Math.min(toggle.left,window.innerWidth-width-12));
      panel.style.setProperty('--attendance-search-left',left+'px');
      panel.style.setProperty('--attendance-search-top',Math.min(toggle.bottom+8,window.innerHeight-160)+'px');
      panel.style.setProperty('--attendance-search-width',width+'px');
      const r=panel.getBoundingClientRect(),s=getComputedStyle(panel);
      return {position:s.position,left:r.left,right:r.right,top:r.top,bottom:r.bottom};
    });
    check(viewport.label+': attendance search popup stays anchored and within viewport bounds',
      popupMetrics.position==='fixed'&&popupMetrics.left>=0&&popupMetrics.right<=viewport.width+1&&
      popupMetrics.top>=0&&popupMetrics.bottom<=viewport.height+1);
    const note=await page.evaluate(()=>{
      const overlay=document.getElementById('attendance-note-overlay');
      overlay.hidden=false;
      const dialog=overlay.querySelector('.attendance-note-diamond');
      return {overlay:getComputedStyle(overlay),dialog:getComputedStyle(dialog)};
    });
    check(viewport.label+': attendance notes open as a centered white dialog, not a rotated sheet',
      note.overlay.display==='flex'&&note.overlay.position==='fixed'&&
      note.dialog.backgroundColor==='rgb(255, 255, 255)'&&note.dialog.transform==='none');

    await activate('students-screen');
    const studentTools=await page.$eval('#students-screen .students-header-actions button',els=>els.map(e=>Math.round(e.getBoundingClientRect().height)));
    const toolbarPositions=await page.evaluate(()=>{
      const add=document.querySelector('#students-screen #show-add-student').getBoundingClientRect();
      const search=document.querySelector('#students-screen #student-search-toggle').getBoundingClientRect();
      return {addX:add.x,searchX:search.x};
    });
    check(viewport.label+': student plus sits on the right and search on the left',
      toolbarPositions.addX>toolbarPositions.searchX);
    check(viewport.label+': student add and search actions share the same 40px size',
      studentTools.length===2&&studentTools.every(h=>h===40));
    const field=await measure('#student-name');
    check(viewport.label+': registration fields share the same 42px input height',
      field.height===42&&field.border==='1px');

    await activate('certificate-screen');
    const certificate=await measure('#certificate-screen');
    check(viewport.label+': certificate can scroll through all 604 preserved page hearts',
      certificate.scrollHeight>certificate.clientHeight&&await page.$$eval('#pages-grid .page-cell',els=>els.length===604));

    await page.close();
  }
} finally {
  await browser.close();
}
const failed=checks.filter(x=>!x.ok);
process.stdout.write('\nUnified administrative-ledger viewport checks: '+(checks.length-failed.length)+' PASS / '+failed.length+' FAIL\n');
if(failed.length) process.exitCode=1;
