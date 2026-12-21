import { readFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';

const root=resolve(dirname(fileURLToPath(import.meta.url)),'..');
const html=await readFile(resolve(root,'www/index.html'),'utf8');
const css=await readFile(resolve(root,'www/assets/design-system.css'),'utf8');
const marker='ADMINISTRATIVE LEDGER DESIGN SYSTEM v3';
const at=css.lastIndexOf(marker);
if(at<0||css.length>=65000)throw new Error('Missing or oversized consolidated admin stylesheet.');
const base=css.slice(0,at),admin=css.slice(at);
if(/\.screen\s*:\s*not\(\s*\.welcome-screen\s*\)|\.attendance-day-nav-btn|\.bottom-nav-btn|\.students-header-actions|\.student-manage-row/.test(base))
 throw new Error('Legacy inner-page rules remain in the preserved home/heart layer.');
for(const token of ['--admin-canvas:#F3F1EC','--admin-paper:#FFFFFF','--admin-petrol:#13465E','--admin-control-height:34px','--admin-field-height:36px'])
 if(!admin.includes(token))throw new Error('Missing admin token: '+token);
if(!base.includes('@keyframes swipe-wave-pulse')||!base.includes('.welcome-hero-image')||!base.includes('.page-cell.completed .heart-shape path'))
 throw new Error('The home art, swipe animation or Quran-heart styling was not preserved.');

const markup=html.replace(/<script\b[\s\S]*?<\/script>/gi,'').replace(/<link\b[^>]*>/gi,'');
const results=[];
const check=(label,ok)=>{results.push({label,ok:Boolean(ok)});process.stdout.write((ok?'PASS ':'FAIL ')+label+'\n');};
const browser=await chromium.launch({headless:true,args:['--no-sandbox']});
try{
 const viewports=[
  {width:393,height:852,label:'phone portrait'},
  {width:800,height:1100,label:'tablet portrait'},
  {width:1180,height:820,label:'tablet landscape'},
  {width:844,height:390,label:'phone landscape'}
 ];
 for(const vp of viewports){
  const page=await browser.newPage({viewport:{width:vp.width,height:vp.height}});
  await page.setContent(markup,{waitUntil:'domcontentloaded'});
  await page.addStyleTag({content:css});
  await page.evaluate(()=>{
   document.getElementById('attendance-rows').innerHTML=Array.from({length:12},(_,i)=>
    '<div class="attendance-row"><span class="attendance-serial" draggable="true" data-attendance-index="'+i+'">'+(i+1)+'</span><div class="attendance-name-cell"><input class="attendance-name-input" value="اسم طالب تجريبي" hidden><a class="attendance-name-link" href="#student-hearts" data-student-id="demo">اسم طالب تجريبي</a><span class="attendance-match-mark" aria-hidden="true">✓</span></div></div>').join('');
   document.getElementById('students-list').innerHTML=Array.from({length:70},(_,i)=>
    '<div class="student-entry"><span class="serial">'+(i+1)+'</span><button class="student-open student-open-table" type="button"><span class="student-name">طالب تجريبي طويل لاختبار الالتفاف</span></button><input class="student-row-check" type="checkbox"></div>').join('');
   document.getElementById('manage-students-list').innerHTML=Array.from({length:45},()=>
    '<div class="student-manage-row"><strong class="student-manage-name">طالب تجريبي</strong><div class="student-manage-info"><div>الهاتف</div><div>العنوان</div><div>التحصيل</div></div><div class="student-manage-actions"><button>تعديل</button><button class="delete">حذف</button></div></div>').join('');
   const form=document.getElementById('add-student-form');if(form)form.hidden=false;
   const detail=document.getElementById('settings-detail-manage');if(detail)detail.hidden=false;
   document.getElementById('pages-grid').innerHTML=Array.from({length:604},(_,i)=>
    '<button class="page-cell '+(i===0?'completed':'')+'" type="button"><svg class="heart-shape" viewBox="0 0 100 90"><path d="M50 82 C40 72 8 51 8 28 C8 9 32 2 50 21 C68 2 92 9 92 28 C92 51 60 72 50 82Z"></path></svg><span class="page-number">'+(i+1)+'</span></button>').join('');
  });
  const measure=selector=>page.$eval(selector,el=>{
   const s=getComputedStyle(el),r=el.getBoundingClientRect();
   return {width:Math.round(r.width),height:Math.round(r.height),clientWidth:el.clientWidth,background:s.backgroundColor,color:s.color,
    border:s.borderTopWidth,radius:parseFloat(s.borderTopLeftRadius),position:s.position,
    overflowY:s.overflowY,scrollWidth:el.scrollWidth,scrollHeight:el.scrollHeight,clientHeight:el.clientHeight};
  });
  const home=await page.evaluate(()=>{
   const image=document.querySelector('.welcome-hero-image'),hero=document.querySelector('.welcome-hero'),swipe=document.querySelector('.swipe-control');
   const empty=document.querySelector('#pages-grid .page-cell:not(.completed) .heart-shape path');
   const done=document.querySelector('#pages-grid .page-cell.completed .heart-shape path');
   return {fit:getComputedStyle(image).objectFit,width:Math.round(image.getBoundingClientRect().width),
    heroWidth:Math.round(hero.getBoundingClientRect().width),heroHeight:Math.round(hero.getBoundingClientRect().height),swipeRadius:getComputedStyle(swipe).borderRadius,
    emptyFill:getComputedStyle(empty).fill,doneFill:getComputedStyle(done).fill,
    count:document.querySelectorAll('#pages-grid .page-cell').length};
  });
  check(vp.label+': original home image and responsive fit remain unchanged',
   home.fit===(vp.width/vp.height>=0.6?'contain':'cover')&&home.width===vp.width&&home.heroWidth===vp.width&&home.heroHeight===vp.height&&home.swipeRadius==='999px',
   JSON.stringify(home));
  check(vp.label+': all 604 heart cells keep their original empty and completed colours',
   home.count===604&&home.emptyFill==='rgb(255, 255, 255)'&&home.doneFill==='rgb(229, 57, 53)');

  const activate=id=>page.evaluate(target=>{
   document.querySelectorAll('.screen').forEach(x=>x.classList.remove('active'));
   document.getElementById(target).classList.add('active');
   document.getElementById(target).scrollTop=0;
  },id);
  const expectedWidth=Math.min(vp.width,1040);
  for(const [id,name,card] of [
   ['attendance-screen','attendance','#attendance-screen .attendance-paper'],
   ['students-screen','students','#students-screen .students-screen-content'],
   ['settings-screen','settings','#settings-screen .settings-screen-card']
  ]){
   await activate(id);
   const screen=await measure('#'+id),surface=await measure(card),nav=await measure('#'+id+' .bottom-nav');
   check(vp.label+': '+name+' keeps viewport-sized layout',
    screen.width===expectedWidth&&screen.height===vp.height&&true);
   check(vp.label+': '+name+' has no horizontal overflow',screen.scrollWidth<=screen.clientWidth+1);
   check(vp.label+': '+name+' uses a petrol card with white text',surface.background==='rgb(19, 70, 94)'&&surface.color==='rgb(255, 255, 255)'&&surface.border==='1px'&&surface.radius>=12);
   check(vp.label+': '+name+' footer rail is fixed, transparent and has no underline',
    nav.position==='fixed'&&nav.background==='rgba(0, 0, 0, 0)'&&nav.border==='0px'&&nav.width===expectedWidth);
   const buttonHeights=await page.$$eval('#'+id+' .bottom-nav-btn',els=>els.map(x=>Math.round(x.getBoundingClientRect().height)));
   const expectedFooterCount=id==='settings-screen'?1:2;
   check(vp.label+': '+name+' footer buttons share 34px height',
    buttonHeights.length===expectedFooterCount&&buttonHeights.every(x=>x===34),JSON.stringify(buttonHeights));
   if(id==='settings-screen'){
    const manager=await page.$eval('#settings-screen .student-manage-row',row=>({
     tracks:getComputedStyle(row).gridTemplateColumns.trim().split(/\s+/).length,
     actions:getComputedStyle(row.querySelector('.student-manage-actions')).display
    }));
    check(vp.label+': management columns align name, details, edit and delete',
     manager.tracks===4&&manager.actions==='contents');
   }
  }
  await activate('attendance-screen');
  const top=await page.$$eval('#attendance-prev-day,#attendance-search-toggle,#attendance-note-toggle,#attendance-next-day',els=>els.map(x=>({height:Math.round(x.getBoundingClientRect().height),width:Math.round(x.getBoundingClientRect().width)})));
  check(vp.label+': attendance visible top controls share a 34px height',top.length===4&&top.every(x=>x.height===34),JSON.stringify(top));
  check(vp.label+': previous and next day labels have readable button width',top[0].width>=74&&top[3].width>=74,JSON.stringify([top[0],top[3]]));
  const popup=await page.evaluate(()=>{
   const toggle=document.getElementById('attendance-search-toggle').getBoundingClientRect();
   const panel=document.getElementById('attendance-search-panel');panel.hidden=false;
   const width=Math.min(innerWidth*.88,340),left=Math.max(12,Math.min(toggle.left,innerWidth-width-12));
   const top=Math.min(toggle.bottom+8,innerHeight-160);
   panel.style.setProperty('--attendance-search-left',left+'px');
   panel.style.setProperty('--attendance-search-top',top+'px');
   panel.style.setProperty('--attendance-search-width',width+'px');
   const r=panel.getBoundingClientRect();
   return {position:getComputedStyle(panel).position,left:r.left,right:r.right,top:r.top,bottom:r.bottom};
  });
  check(vp.label+': attendance search remains fixed inside viewport',
   popup.position==='fixed'&&popup.left>=0&&popup.right<=vp.width+1&&popup.top>=0&&popup.bottom<=vp.height+1);
  const note=await page.evaluate(()=>{
   const overlay=document.getElementById('attendance-note-overlay');
   document.body.appendChild(overlay);
   overlay.hidden=false;
   const dialog=overlay.querySelector('.attendance-note-diamond');
   const writing=overlay.querySelector('.attendance-note-input');
   const style=getComputedStyle(writing);
   const values={display:getComputedStyle(overlay).display,position:getComputedStyle(overlay).position,
    background:getComputedStyle(dialog).backgroundColor,transform:getComputedStyle(dialog).transform,
    writingDirection:style.direction,ruled:style.backgroundImage.includes('repeating-linear-gradient'),lineHeight:style.lineHeight};
   overlay.hidden=true;
   return values;
  });
  check(vp.label+': body-level attendance notes open as a centered ruled notebook',
   note.display==='flex'&&note.position==='fixed'&&note.background==='rgb(255, 255, 255)'&&note.transform==='matrix(-1, 0, 0, 1, 0, 0)'&&note.writingDirection==='rtl'&&note.ruled&&note.lineHeight==='32px');

  await activate('students-screen');
  const tools=await page.$$eval('#students-screen .students-header-actions button',els=>els.map(x=>Math.round(x.getBoundingClientRect().height)));
  const order=await page.evaluate(()=>{
   const add=document.getElementById('show-add-student').getBoundingClientRect();
   const search=document.getElementById('student-search-toggle').getBoundingClientRect();
   return add.left>search.left;
  });
  const input=await measure('#student-name');
  check(vp.label+': student add/search controls are 34px and in RTL order',tools.length===2&&tools.every(x=>x===34)&&order);
  check(vp.label+': student registration field is 36px high',input.height===36&&input.border==='1px');


  await activate('attendance-screen');
  const defaultRows=await page.$$eval('#attendance-rows .attendance-row',els=>els.length);
  const nameLink=await page.$eval('#attendance-rows .attendance-name-link',el=>({
   tag:el.tagName,text:el.textContent.trim(),decoration:getComputedStyle(el).textDecorationLine,
   icons:el.querySelectorAll('svg,i,img').length,display:getComputedStyle(el).display
  }));
  check(vp.label+': attendance begins with exactly 12 rows',defaultRows===12);
  check(vp.label+': the name itself is an underlined text link with no separate icon',nameLink.tag==='A'&&nameLink.text==='اسم طالب تجريبي'&&nameLink.decoration.includes('underline')&&nameLink.icons===0&&nameLink.display==='block');
  const matchedMark=await page.$eval('#attendance-rows .attendance-match-mark',el=>({text:el.textContent.trim(),display:getComputedStyle(el).display,hidden:el.hidden}));
  const attendanceHeading=await page.$eval('#attendance-screen .attendance-columns span:last-child',el=>({text:el.textContent.trim(),align:getComputedStyle(el).textAlign}));
  const dragHandle=await page.$eval('#attendance-rows .attendance-serial',el=>({draggable:el.draggable,cursor:getComputedStyle(el).cursor}));
  check(vp.label+': recognised student name has a non-clickable check mark',matchedMark.text==='✓'&&matchedMark.display==='grid'&&!matchedMark.hidden);
  check(vp.label+': attendee column heading is centered',attendanceHeading.text==='أسماء الحاضرين'&&attendanceHeading.align==='center');
  check(vp.label+': serial circle is a visible drag handle',dragHandle.draggable&&dragHandle.cursor==='grab');
  await page.evaluate(()=>{
   const container=document.getElementById('attendance-rows');
   for(let i=12;i<36;i++)container.insertAdjacentHTML('beforeend','<div class="attendance-row"><span class="attendance-serial">'+(i+1)+'</span><div class="attendance-name-cell"><input class="attendance-name-input" value="اسم إضافي" hidden><a class="attendance-name-link" href="#student-hearts">اسم إضافي</a></div></div>');
  });
  const cardTopBefore=await page.$eval('#attendance-screen .attendance-paper',el=>el.getBoundingClientRect().top);
  const attendanceScroll=await page.evaluate(()=>{
   const rows=document.getElementById('attendance-rows');rows.scrollTop=Math.min(220,rows.scrollHeight);
   const card=document.querySelector('#attendance-screen .attendance-paper').getBoundingClientRect();
   const list=rows.getBoundingClientRect(),serial=document.querySelector('#attendance-screen .attendance-serial').getBoundingClientRect();
   const action=document.querySelector('#attendance-screen .attendance-name-link').getBoundingClientRect();
   return {cardTop:card.top,listTop:list.top,listScroll:rows.scrollHeight>rows.clientHeight,
    serialWidth:serial.width,serialHeight:serial.height,serialRadius:getComputedStyle(document.querySelector('#attendance-screen .attendance-serial')).borderRadius,serialCursor:getComputedStyle(document.querySelector('#attendance-screen .attendance-serial')).cursor,actionHeight:action.height};
  });
  check(vp.label+': attendance card remains fixed while only its student rows scroll',
   attendanceScroll.listScroll&&Math.abs(attendanceScroll.cardTop-cardTopBefore)<1&&attendanceScroll.listTop>attendanceScroll.cardTop);
  check(vp.label+': attendance serial is a 36px white circle and direct name link is 36px',
   attendanceScroll.serialWidth===36&&attendanceScroll.serialHeight===36&&attendanceScroll.serialRadius==='50%'&&attendanceScroll.serialCursor==='grab'&&attendanceScroll.actionHeight===36);
  const topCenter=await page.$eval('.attendance-topbar-center',el=>{const r=el.getBoundingClientRect();return Math.abs((r.left+r.right)/2-innerWidth/2)});
  check(vp.label+': search and notes are centered together in the top toolbar',topCenter<=2);
  await activate('students-screen');
  const studentCells=await page.evaluate(()=>{
   const row=document.querySelector('.student-entry'),serial=row.querySelector('.serial'),open=row.querySelector('.student-open');
   const sr=serial.getBoundingClientRect(),or=open.getBoundingClientRect();
   return {tracks:getComputedStyle(row).gridTemplateColumns.trim().split(/\s+/).length,
    serialWidth:sr.width,serialHeight:sr.height,serialRadius:getComputedStyle(serial).borderRadius,
    nameWeight:getComputedStyle(row.querySelector('.student-name')).fontWeight,buttonHeight:or.height};
  });
  check(vp.label+': student rows align serial, bold name button and check in three columns',
   studentCells.tracks===3&&studentCells.serialWidth===36&&studentCells.serialHeight===36&&studentCells.serialRadius==='50%'&&Number(studentCells.nameWeight)>=700&&studentCells.buttonHeight===34);

  await activate('certificate-screen');
  const cert=await measure('#certificate-screen');
  const hearts=await page.$$eval('#pages-grid .page-cell',els=>els.length);
  check(vp.label+': certificate scrolls through all 604 heart cells',cert.scrollHeight>cert.clientHeight&&hearts===604);
  await page.close();
 }
} finally {
 await browser.close();
}
const failed=results.filter(x=>!x.ok);
process.stdout.write('\nAdmin-v5 responsive regression: '+(results.length-failed.length)+' PASS / '+failed.length+' FAIL\n');
if(failed.length){
 process.stdout.write('Failures:\n'+failed.map(x=>'- '+x.label).join('\n')+'\n');
 process.exitCode=1;
}
