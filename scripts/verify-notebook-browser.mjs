import { readFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';

const root=resolve(dirname(fileURLToPath(import.meta.url)),'..');
const html=await readFile(resolve(root,'www/index.html'),'utf8');
const css=await readFile(resolve(root,'www/assets/design-system.css'),'utf8');
const heartCss=await readFile(resolve(root,'www/assets/heart-backup-ui.css'),'utf8');
const quranData=JSON.parse(await readFile(resolve(root,'www/assets/quran-pages.json'),'utf8'));
const mushafFont=await readFile(resolve(root,'www/assets/uthmanic-hafs-v22.ttf'));
const mushafFontUrl='data:font/ttf;base64,'+mushafFont.toString('base64');
const allCss=css+'\n'+heartCss;
const marker='ADMINISTRATIVE LEDGER DESIGN SYSTEM v4';
const at=css.lastIndexOf(marker);
if(at<0||css.length>=70000)throw new Error('Missing or oversized consolidated admin stylesheet.');
const base=css.slice(0,at),admin=css.slice(at);
if(/\.screen\s*:\s*not\(\s*\.welcome-screen\s*\)|\.attendance-day-nav-btn|\.bottom-nav-btn|\.students-header-actions|\.student-manage-row/.test(base))
 throw new Error('Legacy inner-page rules remain in the preserved home/heart layer.');
for(const token of ['--admin-canvas:#F3F1EC','--admin-paper:#FFFFFF','--admin-petrol:#13465E','--admin-control-height:34px','--admin-field-height:36px'])
 if(!admin.includes(token))throw new Error('Missing admin token: '+token);
if(!base.includes('@keyframes swipe-wave-pulse')||!base.includes('.welcome-hero-image')||
 base.includes('.page-cell')||base.includes('.pages-grid')||base.includes('.heart-anatomy-image'))
 throw new Error('Legacy heart-grid styling remains in the preserved home layer.');
if(!heartCss.includes('.heart-pages-grid{display:grid;')||
 !heartCss.includes('.heart-page.is-completed .heart-page-glyph')||
 !heartCss.includes('@keyframes khatma-heart-beat')||
 !heartCss.includes('@keyframes khatma-heart-pop')||
 !heartCss.includes('#certificate-screen #mushaf-panel')||
 !heartCss.includes('#certificate-screen .mushaf-line{display:block;')||
 !heartCss.includes('font-family:"KFGQPC Uthmanic Hafs V22",serif!important')||
 !heartCss.includes('.mushaf-page-slider'))
 throw new Error('The 604 hearts, Uthmanic font, page-layout renderer or reader controls are missing.');
if(!html.includes("heart.addEventListener('click', () => { openMushafPage(page); vibrate(14); });")||
 !html.includes('window.KhatmaMushaf.renderPage')||
 !html.includes('id="mushaf-complete-button"')||
 !html.includes('id="mushaf-menu-overlay"')||
 !html.includes("fetch('./assets/quran-uthmani-kitab.txt')"))
 throw new Error('The heart-to-Mushaf flow or complete reader controls are missing.');
if(quranData.pages?.length!==604||quranData.surahs?.length!==114||
 quranData.pages[7]?.surahName!=='البَقَرَة'||quranData.pages[7]?.juzNumber!==1||
 quranData.pages[7]?.lines?.length!==15)
 throw new Error('The imported page 8 does not match the exact 15-line Al-Baqarah layout.');

const markup=html.replace(/<script\b[\s\S]*?<\/script>/gi,'').replace(/<link\b[^>]*>/gi,'');
const results=[];
const check=(label,ok,detail='')=>{results.push({label,ok:Boolean(ok),detail});process.stdout.write((ok?'PASS ':'FAIL ')+label+(detail?' — '+detail:'')+'\n');};
const browser=await chromium.launch({headless:true,args:['--no-sandbox']});
try{
 const viewports=[
  {width:393,height:852,label:'phone portrait'},
  {width:393,height:876,label:'Galaxy A23 screenshot viewport'},
  {width:800,height:1100,label:'tablet portrait'},
  {width:1180,height:820,label:'tablet landscape'},
  {width:844,height:390,label:'phone landscape'}
 ];
 for(const vp of viewports){
  const page=await browser.newPage({viewport:{width:vp.width,height:vp.height}});
  await page.setContent(markup,{waitUntil:'domcontentloaded'});
  await page.addScriptTag({path:resolve(root,'www/mushaf-reader.js')});
  const appStyleTag=await page.addStyleTag({content:allCss.replace('url("/assets/uthmanic-hafs-v22.ttf")','url("'+mushafFontUrl+'")')});
  await page.evaluate(async () => {
    if (document.fonts && typeof document.fonts.load === 'function') {
      await document.fonts.load('16px "KFGQPC Uthmanic Hafs V22"', 'الْقُرْآنُ');
      await document.fonts.ready;
    }
  });
  const parsedCssRules=await appStyleTag.evaluate((element)=>element.sheet?.cssRules?.length||0);
  check(vp.label+': application stylesheets parse into Chromium CSSOM',parsedCssRules>300,String(parsedCssRules));
  await page.evaluate(()=>{
   document.getElementById('attendance-rows').innerHTML=Array.from({length:40},(_,i)=>
    '<div class="attendance-row"><span class="attendance-serial" draggable="true" data-attendance-index="'+i+'">'+(i+1)+'</span><div class="attendance-name-cell"><input class="attendance-name-input" value="اسم طالب تجريبي" hidden><a class="attendance-name-link" href="#student-hearts" data-student-id="demo">اسم طالب تجريبي</a><button class="attendance-edit-name" type="button" aria-label="تعديل اسم الطالب">✎</button></div></div>').join('');
   document.getElementById('students-list').innerHTML=Array.from({length:70},(_,i)=>
    '<div class="student-entry"><span class="serial">'+(i+1)+'</span><button class="student-open student-open-table" type="button"><span class="student-name">طالب تجريبي طويل لاختبار الالتفاف</span></button><span class="heart-count-circle">'+(i%605)+'</span></div>').join('');
   document.getElementById('manage-students-list').innerHTML=Array.from({length:45},()=>
    '<div class="student-manage-row"><strong class="student-manage-name">طالب تجريبي</strong><div class="student-manage-info"><div>الهاتف</div><div>العنوان</div><div>التحصيل</div></div><div class="student-manage-actions"><button>تعديل</button><button class="delete">حذف</button></div></div>').join('');
   const form=document.getElementById('add-student-form');if(form)form.hidden=false;
   const detail=document.getElementById('settings-detail-manage');if(detail)detail.hidden=false;
   document.getElementById('heart-pages-grid').innerHTML=Array.from({length:604},(_,i)=>{
 const page=i+1,done=i===0||i===4;
 const arabic=String(page).replace(/[0-9]/g,d=>'٠١٢٣٤٥٦٧٨٩'[Number(d)]);
 const duration=(2.25+(page%7)*0.19).toFixed(2),delay=(-((page%9)*0.17)).toFixed(2);
 return '<button type="button" class="heart-page '+(done?'is-completed':'')+'" data-page="'+page+'" aria-label="الصفحة '+arabic+' - '+(done?'مكتملة':'غير مكتملة')+'" aria-pressed="'+done+'" style="--heart-beat-duration:'+duration+'s;--heart-beat-delay:'+delay+'s"><span class="heart-page-glyph">'+(done?'❤️‍🩹':'🤍')+'</span><span class="heart-page-number">'+arabic+'</span></button>';
}).join('');
  });
  const measure=selector=>page.$eval(selector,el=>{
   const s=getComputedStyle(el),r=el.getBoundingClientRect();
   return {width:Math.round(r.width),height:Math.round(r.height),clientWidth:el.clientWidth,background:s.backgroundColor,color:s.color,
    border:s.borderTopWidth,radius:parseFloat(s.borderTopLeftRadius),position:s.position,top:s.top,bottom:s.bottom,left:s.left,right:s.right,
    paddingTop:s.paddingTop,paddingBottom:s.paddingBottom,
    overflowY:s.overflowY,scrollWidth:el.scrollWidth,scrollHeight:el.scrollHeight,clientHeight:el.clientHeight};
  });
  const home=await page.evaluate(()=>{
   document.body.dataset.appTheme='white';
   const image=document.querySelector('.welcome-hero-image'),hero=document.querySelector('.welcome-hero'),swipe=document.querySelector('.swipe-control');
   return {fit:getComputedStyle(image).objectFit,width:Math.round(image.getBoundingClientRect().width),
    heroWidth:Math.round(hero.getBoundingClientRect().width),heroHeight:Math.round(hero.getBoundingClientRect().height),
    swipeRadius:getComputedStyle(swipe).borderRadius};
  });
  check(vp.label+': original home image and responsive fit remain unchanged',
   home.fit===(vp.width/vp.height>=0.6?'contain':'cover')&&home.width===vp.width&&
   home.heroWidth===vp.width&&home.heroHeight===vp.height&&home.swipeRadius==='999px',
   JSON.stringify(home));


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
   check(vp.label+': '+name+' keeps the shared fixed viewport frame',
    screen.position==='fixed'&&screen.width===expectedWidth&&screen.height===vp.height&&screen.top==='0px'&&screen.bottom==='0px');
   check(vp.label+': '+name+' has no horizontal overflow',screen.scrollWidth<=screen.clientWidth+1);
   check(vp.label+': '+name+' uses a petrol card with white text',surface.background==='rgb(19, 70, 94)'&&surface.color==='rgb(255, 255, 255)'&&surface.border==='1px'&&surface.radius>=12);
   check(vp.label+': '+name+' footer rail is fixed, transparent and has no underline',
    nav.position==='fixed'&&nav.background==='rgba(0, 0, 0, 0)'&&nav.border==='0px'&&nav.width===expectedWidth-16&&nav.height===44&&nav.left==='8px'&&nav.right==='8px'&&nav.paddingTop==='0px'&&nav.paddingBottom==='0px'&&nav.bottom==='0px');
   const buttonRects=await page.$$eval('#'+id+' .bottom-nav-btn',els=>els.map(x=>{const r=x.getBoundingClientRect(),rail=x.closest('.bottom-nav').getBoundingClientRect();return {width:Math.round(r.width),height:Math.round(r.height),gapTop:Math.round(r.top-rail.top),gapBottom:Math.round(rail.bottom-r.bottom),background:getComputedStyle(x).backgroundColor,shadow:getComputedStyle(x).boxShadow};}));
   const expectedFooterCount=id==='settings-screen'?1:2;
   check(vp.label+': '+name+' footer buttons are 130–145px wide, 34px high and float evenly inside the footer rail',
    buttonRects.length===expectedFooterCount&&buttonRects.every(x=>x.width>=130&&x.width<=145&&x.height===34&&x.gapTop>=4&&x.gapTop<=6&&x.gapBottom>=4&&x.gapBottom<=6&&x.background==='rgb(255, 255, 255)'&&x.shadow!=='none'),
    JSON.stringify(buttonRects));
   const edgeSpacing=await page.evaluate(({id,cardSelector})=>{
    const screen=document.getElementById(id),card=document.querySelector(cardSelector),nav=document.querySelector('#'+id+' .bottom-nav');
    let topGap;
    if(id==='students-screen'){
     const toolbar=document.querySelector('#students-screen .students-header-actions').getBoundingClientRect();
     topGap=Math.round(card.getBoundingClientRect().top-toolbar.bottom);
    }else if(id==='attendance-screen'){
     const toolbar=document.querySelector('#attendance-screen .attendance-topline').getBoundingClientRect();
     topGap=Math.round(card.getBoundingClientRect().top-toolbar.bottom);
    }else topGap=Math.round(card.getBoundingClientRect().top-24);
        return {topGap,bottomGap:Math.round(parseFloat(getComputedStyle(screen).paddingBottom)-nav.getBoundingClientRect().height),footerHeight:Math.round(nav.getBoundingClientRect().height)};
   },{id,cardSelector:card});
   check(vp.label+': '+name+' card has exactly 10px above and below and shares a 44px footer',edgeSpacing.topGap===10&&edgeSpacing.bottomGap===10&&edgeSpacing.footerHeight===44,JSON.stringify(edgeSpacing));
   await page.locator('#'+id).evaluate(el=>{el.scrollTop=0;});
   if(id==='settings-screen'){
    const manager=await page.$eval('#settings-screen .student-manage-row',row=>({
     tracks:getComputedStyle(row).gridTemplateColumns.trim().split(/\s+/).length,
     actions:getComputedStyle(row.querySelector('.student-manage-actions')).display,
     nameColor:getComputedStyle(row.querySelector('.student-manage-name')).color
    }));
    check(vp.label+': management columns align name, details, edit and delete',manager.tracks===4&&manager.actions==='contents');
    check(vp.label+': student names are black',manager.nameColor==='rgb(0, 0, 0)',JSON.stringify(manager));
    const manageFooter=await page.evaluate(()=>{
     const screen=document.getElementById('settings-screen'),detail=document.getElementById('settings-detail-manage');
     document.getElementById('settings-home').hidden=true;
     document.querySelectorAll('#settings-screen .settings-detail').forEach(section=>section.hidden=true);
     detail.hidden=false;screen.classList.add('settings-subpage-open','manage-dashboard-open');
     screen.classList.remove('backup-dashboard-open');
     const content=document.getElementById('manage-students-content'),nav=screen.querySelector('.settings-bottom-nav');
     const before=nav.getBoundingClientRect();content.scrollTop=120;const after=nav.getBoundingClientRect();
     return {position:getComputedStyle(nav).position,bottom:getComputedStyle(nav).bottom,height:Math.round(after.height),
      samePlace:Math.abs(before.top-after.top)<1&&Math.abs(before.bottom-after.bottom)<1,
      listScrolls:content.scrollHeight>content.clientHeight&&getComputedStyle(content).overflowY==='auto'&&content.scrollTop>0,
      screenDoesNotScroll:screen.scrollTop===0,visible:!detail.hidden};
    });
    check(vp.label+': student information page keeps the bottom button fixed while only the list scrolls',
     manageFooter.position==='fixed'&&manageFooter.bottom==='0px'&&manageFooter.height===44&&manageFooter.samePlace&&manageFooter.listScrolls&&manageFooter.screenDoesNotScroll&&manageFooter.visible,
     JSON.stringify(manageFooter));
    const stats=await page.evaluate(()=>{
     const card=document.querySelector('#settings-screen .settings-statistics-card');
     const title=card.querySelector('.settings-statistics-title');
     const value=card.querySelector('.settings-statistics-value');
     const label=card.querySelector('.settings-statistics-label');
     const items=[...card.querySelectorAll('.settings-statistics-item')];
     const itemStyle=getComputedStyle(items[0]),rects=items.map(x=>x.getBoundingClientRect());
     return {cardBg:getComputedStyle(card).backgroundColor,cardBorder:getComputedStyle(card).borderTopWidth,
      itemCount:items.length,itemBg:itemStyle.backgroundColor,itemBorder:itemStyle.borderTopWidth,
      itemRadius:parseFloat(itemStyle.borderTopLeftRadius),rects:rects.map(r=>({left:Math.round(r.left),right:Math.round(r.right),top:Math.round(r.top),bottom:Math.round(r.bottom)})),
      separate:rects.length===4&&rects.every((a,i)=>rects.slice(i+1).every(b=>a.right<=b.left+0.5||b.right<=a.left+0.5||a.bottom<=b.top+0.5||b.bottom<=a.top+0.5)),
      titleText:title.textContent.trim(),labels:items.map(x=>x.querySelector('.settings-statistics-label')?.textContent.trim()),
      allWhite:items.every(x=>getComputedStyle(x).backgroundColor==='rgb(255, 255, 255)'&&getComputedStyle(x).borderTopWidth==='1px'&&parseFloat(getComputedStyle(x).borderTopLeftRadius)>=8),
      allBlack:items.every(x=>getComputedStyle(x.querySelector('.settings-statistics-value')).color==='rgb(0, 0, 0)'&&getComputedStyle(x.querySelector('.settings-statistics-label')).color==='rgb(0, 0, 0)'),
      titleColor:getComputedStyle(title).color};
    });
    check(vp.label+': four application statistics are separate equal white cards with black title, values and labels',
     stats.cardBg==='rgba(0, 0, 0, 0)'&&stats.cardBorder==='0px'&&stats.itemCount===4&&stats.itemBg==='rgb(255, 255, 255)'&&stats.itemBorder==='1px'&&stats.itemRadius>=8&&stats.separate&&stats.allWhite&&stats.allBlack&&stats.titleText==='إحصائيات التطبيق'&&stats.labels.includes('عدد الطلاب الكلي')&&stats.labels.includes('عدد الصفحات المقروءة')&&stats.labels.includes('أيام الدوام')&&stats.labels.includes('طلاب أتمّوا الختمة')&&stats.titleColor==='rgb(0, 0, 0)',JSON.stringify(stats));
    const backup=await page.evaluate(()=>{
     document.getElementById('settings-home').hidden=true;
     document.querySelectorAll('#settings-screen .settings-detail').forEach(section=>section.hidden=true);
     document.getElementById('settings-detail-backup').hidden=false;
     document.getElementById('settings-screen').classList.add('settings-subpage-open','backup-dashboard-open');
     document.getElementById('settings-screen').classList.remove('manage-dashboard-open');
     const workspace=document.querySelector('#settings-screen .backup-workspace');
     const nav=document.querySelector('#settings-screen .settings-bottom-nav');
     const back=document.getElementById('close-settings');
     const screen=document.getElementById('settings-screen');
     const detail=document.getElementById('settings-detail-backup');
     const panels=[...document.querySelectorAll('#settings-screen .backup-panel')];
     const workspaceStyle=getComputedStyle(workspace);
     const panelStyles=panels.map(panel=>getComputedStyle(panel));
     return {columns:workspaceStyle.gridTemplateColumns.trim().split(/\s+/).length,
      rows:workspaceStyle.gridTemplateRows.trim().split(/\s+/).length,
      width:screen.clientWidth,scrollWidth:screen.scrollWidth,
      noPageScroll:screen.scrollHeight<=screen.clientHeight+1&&getComputedStyle(detail).overflowY==='hidden'&&workspaceStyle.overflowY==='hidden'&&workspace.scrollHeight<=workspace.clientHeight+1,
      separateCards:workspaceStyle.backgroundColor==='rgba(0, 0, 0, 0)'&&workspaceStyle.borderTopWidth==='0px'&&panels.length===4&&panelStyles.every(style=>style.backgroundColor==='rgb(255, 255, 255)'&&style.borderTopWidth==='1px'&&parseFloat(style.borderTopLeftRadius)>=8),
      vertical:panels.length===4&&panels.every((panel,i)=>{const rect=panel.getBoundingClientRect();return rect.width>=workspace.clientWidth-20&&(!i||rect.top>=panels[i-1].getBoundingClientRect().bottom-1)}),
      fillsAvailableHeight:workspace.getBoundingClientRect().height>=detail.clientHeight*.72,
      panelsFit:panels.length===4&&panels.every(panel=>panel.scrollHeight<=panel.clientHeight+2),
      footer:Math.round(nav.getBoundingClientRect().height),position:getComputedStyle(nav).position,
      backVisible:!back.hidden&&back.getBoundingClientRect().height>0,
      controls:['backup-create-password','backup-confirm-password','backup-create-btn','backup-download-latest-btn','backup-weekly-enable-btn','backup-weekly-disable-btn','backup-list','backup-import-file','backup-restore-password','backup-restore-file-btn'].every(id=>!!document.getElementById(id)),
      panel:!detail.hidden};
    });
    const expectedBackupColumns=1,expectedBackupRows=4;
    check(vp.label+': four backup sections stack vertically in one full-height card without scrolling',
     backup.columns===expectedBackupColumns&&backup.rows===expectedBackupRows&&backup.vertical&&backup.fillsAvailableHeight&&backup.separateCards&&backup.scrollWidth<=backup.width+1&&backup.noPageScroll&&backup.panelsFit&&backup.footer===44&&backup.position==='fixed'&&backup.backVisible&&backup.controls&&backup.panel,
     JSON.stringify(backup));
   }
  }
  await activate('attendance-screen');
  const topInset=await page.$eval('#attendance-screen .attendance-topline',el=>Math.round(el.getBoundingClientRect().top));
  check(vp.label+': attendance controls clear the 24px Android status-bar region',topInset>=24,String(topInset)+'px top inset');
  const rowGate=await page.evaluate(()=>{
   const complete=(names,count)=>Array.from({length:count},(_,i)=>String(names[i]||'').trim()).every(Boolean);
   const names=Array.from({length:40},(_,i)=>'طالب '+(i+1)),missing=names.slice();missing[15]='';
   const fortyOne=names.concat('الطالب ٤١');
   return !complete(missing,40)&&complete(names,40)&&!complete(fortyOne,42)&&complete(fortyOne.concat('الطالب ٤٢'),42);
  });
  check(vp.label+': next attendance row unlocks 41 then 42 only after all current names',rowGate);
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
   const content=dialog.querySelector('.attendance-note-content');
   const contentStyle=getComputedStyle(content);
   const contentParts=contentStyle.transform.startsWith('matrix(')?contentStyle.transform.slice(7,-1).split(',').map(Number):[];
   const writing=overlay.querySelector('.attendance-note-input');
   const style=getComputedStyle(writing);
   const dialogStyle=getComputedStyle(dialog),matrix=dialogStyle.transform.match(/matrix\(([^)]+)\)/);
   const parts=matrix?matrix[1].split(',').map(Number):[];
   const rect=dialog.getBoundingClientRect();
   const values={display:getComputedStyle(overlay).display,position:getComputedStyle(overlay).position,
    background:dialogStyle.backgroundColor,transform:dialogStyle.transform,
    width:parseFloat(dialogStyle.width),height:parseFloat(dialogStyle.height),
    aspect:Math.abs(parseFloat(dialogStyle.width)-parseFloat(dialogStyle.height))<=2,
    small:parseFloat(dialogStyle.width)<=innerWidth*.70,
    centered:Math.abs((rect.left+rect.right)/2-innerWidth/2)<=2&&Math.abs((rect.top+rect.bottom)/2-innerHeight/2)<=2,
    mirrored:parts.length===6&&Math.abs(parts[0]*parts[3]-parts[1]*parts[2]+1)<.02,
    contentMirrored:contentParts.length===6&&Math.abs(contentParts[0]+1)<.02&&Math.abs(contentParts[1])<.02&&Math.abs(contentParts[2])<.02&&Math.abs(contentParts[3]-1)<.02,
    contentWidth:parseFloat(contentStyle.width),contentHeight:parseFloat(contentStyle.height),
    dialogInnerWidth:dialog.clientWidth,dialogInnerHeight:dialog.clientHeight,
    writingHeight:writing.offsetHeight,
    writingDirection:style.direction,textAlign:style.textAlign,
    headingAlign:getComputedStyle(document.getElementById('attendance-note-title')).textAlign,
    actionHeight:document.querySelector('.attendance-note-actions').offsetHeight,
    saveHeight:document.getElementById('attendance-note-save').offsetHeight,
    closeHeight:document.getElementById('attendance-note-dismiss').offsetHeight,
    ruled:style.backgroundImage.includes('repeating-linear-gradient')};
   overlay.hidden=true;
   return values;
  });
  const noteFields=await page.evaluate(()=>{
   const dialog=document.querySelector('#attendance-note-overlay .attendance-note-diamond');
   return {
    person:!!document.getElementById('attendance-note-person'),
    inputs:dialog.querySelectorAll('input').length,
    title:document.getElementById('attendance-note-title').textContent.trim(),
    subtitle:!!dialog.querySelector('.attendance-note-heading p'),
    fieldLabels:dialog.querySelectorAll('label').length,
    statusHidden:document.getElementById('attendance-note-status').hidden,
    save:document.getElementById('attendance-note-save').textContent.trim(),
    close:document.getElementById('attendance-note-dismiss').textContent.trim(),
    ink:getComputedStyle(document.getElementById('attendance-note-input')).color
   };
  });
  check(vp.label+': attendance note restores the small centered diamond popup and mirrors its writing with it',
   note.display==='grid'&&note.position==='fixed'&&note.background==='rgb(255, 255, 255)'&&note.mirrored&&
   note.aspect&&note.small&&note.centered&&note.width>0&&note.writingDirection==='rtl'&&note.textAlign==='right'&&note.headingAlign==='right'&&note.contentMirrored&&note.contentWidth>=note.dialogInnerWidth*.90&&note.contentHeight>=note.dialogInnerHeight*.90&&note.writingHeight>=note.dialogInnerHeight*.68&&note.actionHeight===16&&note.saveHeight===16&&note.closeHeight===16&&note.ruled&&
   !noteFields.person&&noteFields.inputs===0&&noteFields.title==='ملاحظة'&&!noteFields.subtitle&&
   noteFields.fieldLabels===0&&noteFields.statusHidden&&noteFields.save==='حفظ تلقائي'&&
   noteFields.close==='إغلاق'&&noteFields.ink==='rgb(17, 17, 17)',
   JSON.stringify({note,noteFields}));

  await activate('students-screen');
  const tools=await page.$$eval('#students-screen .students-header-actions button',els=>els.map(x=>Math.round(x.getBoundingClientRect().height)));
  const order=await page.evaluate(()=>{
   const add=document.getElementById('show-add-student').getBoundingClientRect();
   const search=document.getElementById('student-search-toggle').getBoundingClientRect();
   return add.left>search.left;
  });
  const modalInfo=await page.evaluate(()=>{
   const overlay=document.getElementById('student-add-overlay');
   document.body.appendChild(overlay);overlay.hidden=false;
   const form=document.getElementById('add-student-form');form.hidden=false;
   const rect=form.getBoundingClientRect(),name=document.getElementById('student-name').getBoundingClientRect();
   const age=document.getElementById('student-age').getBoundingClientRect(),education=document.getElementById('student-education').getBoundingClientRect();
   const picker=document.getElementById('student-date-picker');picker.hidden=false;
   const calendarDays=document.querySelector('#student-date-picker .date-picker-days');
   calendarDays.innerHTML=Array.from({length:42},(_,i)=>i<31?'<button type="button">١</button>':'<span class="calendar-empty"></span>').join('');
   const day=document.querySelector('#student-date-picker .date-picker-days button').getBoundingClientRect();
   return {width:rect.width,height:rect.height,maxWidth:Math.min(innerWidth*.96,480),nameHeight:name.height,ageWidth:age.width,educationWidth:education.width,dayHeight:day.height,columns:getComputedStyle(calendarDays).gridTemplateColumns.trim().split(/\s+/).length,cells:calendarDays.children.length,direction:getComputedStyle(calendarDays).direction};
  });
  const input=await measure('#student-name');
  const addStyle=await page.evaluate(()=>{
   const plus=document.getElementById('show-add-student'),search=document.getElementById('student-search-toggle');
   return {plusHeight:plus.getBoundingClientRect().height,searchHeight:search.getBoundingClientRect().height,plusBackground:getComputedStyle(plus).backgroundColor,searchBackground:getComputedStyle(search).backgroundColor};
  });
  check(vp.label+': student add/search controls are matching 34px squares in RTL order',tools.length===2&&tools.every(x=>x===34)&&order&&addStyle.plusHeight===34&&addStyle.searchHeight===34&&addStyle.plusBackground===addStyle.searchBackground);
  check(vp.label+': registration is a compact centered form with inline labels',modalInfo.width<=modalInfo.maxWidth+1&&modalInfo.nameHeight===34&&modalInfo.ageWidth<modalInfo.educationWidth&&input.height===34,JSON.stringify({...modalInfo,inputHeight:input.height}));
  check(vp.label+': registration calendar is a 42-cell RTL seven-column petrol/sand month',modalInfo.dayHeight===34&&modalInfo.columns===7&&modalInfo.cells===42&&modalInfo.direction==='rtl');


  await activate('attendance-screen');
  const defaultRows=await page.locator('#attendance-rows .attendance-row').count();
  const addRowControl=await page.$eval('#attendance-add-rows',el=>({hidden:el.hidden,hasButton:!!el.querySelector('#attendance-add-row')}));
  check(vp.label+': add-one-row + control exists and starts hidden',addRowControl.hidden&&addRowControl.hasButton);
  const initialRows=await page.evaluate(()=>{
   const rows=[...document.querySelectorAll('#attendance-rows .attendance-row')];
   const list=document.getElementById('attendance-rows'),first=rows[0]?.getBoundingClientRect();
   return {count:rows.length,firstRowHeight:first?.height,scrollHeight:list.scrollHeight,clientHeight:list.clientHeight,overflow:getComputedStyle(list).overflowY};
  });
  check(vp.label+': forty full-size attendance rows scroll inside the paper card',
   initialRows.count===40&&initialRows.firstRowHeight>=42&&initialRows.scrollHeight>initialRows.clientHeight+1&&initialRows.overflow==='auto',JSON.stringify(initialRows));
  await page.evaluate(()=>{
   const last=document.querySelector('#attendance-rows .attendance-row:last-child .attendance-name-input');
   if(last)last.value='اسم مكتمل';
   document.getElementById('attendance-add-rows').hidden=false;
  });
  const plusLayout=await page.evaluate(()=>{
   const card=document.querySelector('#attendance-screen .attendance-paper').getBoundingClientRect();
   const list=document.getElementById('attendance-rows').getBoundingClientRect();
   const wrapper=document.getElementById('attendance-add-rows');
   const plus=document.getElementById('attendance-add-row').getBoundingClientRect();
   const last=document.querySelector('#attendance-rows .attendance-row:last-child').getBoundingClientRect();
   return {visible:!wrapper.hidden,plusTop:plus.top,plusBottom:plus.bottom,cardBottom:card.bottom,lastBottom:last.bottom,listBottom:list.bottom};
  });
  check(vp.label+': + appears below the scroll area and inside the card after all forty names',
   plusLayout.visible&&plusLayout.plusTop>=plusLayout.listBottom-1&&plusLayout.plusBottom<=plusLayout.cardBottom+1,JSON.stringify(plusLayout));
  await page.evaluate(()=>{document.getElementById('attendance-add-rows').hidden=true;});
  const nameLink=await page.$eval('#attendance-rows .attendance-name-link',el=>({
   tag:el.tagName,text:el.textContent.trim(),decoration:getComputedStyle(el).textDecorationLine,
   icons:el.querySelectorAll('svg,i,img').length,display:getComputedStyle(el).display,color:getComputedStyle(el).color
  }));
  const nameAndPenOrder=await page.$eval('#attendance-rows .attendance-name-cell',cell=>{
   const name=cell.querySelector('.attendance-name-link'),pen=cell.querySelector('.attendance-edit-name');
   return !!name&&!!pen&&!!(name.compareDocumentPosition(pen)&Node.DOCUMENT_POSITION_FOLLOWING);
  });
  check(vp.label+': attendance begins with forty visible rows',defaultRows===40,'rows='+defaultRows);
  check(vp.label+': recognised name stays visible as a direct hearts link with pencil after it',nameLink.tag==='A'&&nameLink.text==='اسم طالب تجريبي'&&nameLink.icons===0&&nameLink.display==='block'&&nameLink.color!=='rgb(255, 255, 255)'&&nameAndPenOrder);
  const editPen=await page.$eval('#attendance-rows .attendance-edit-name',el=>({text:el.textContent.trim(),tag:el.tagName,display:getComputedStyle(el).display,hidden:el.hidden,disabled:el.disabled}));
  const attendanceHeading=await page.$eval('#attendance-screen .attendance-columns span:last-child',el=>({text:el.textContent.trim(),align:getComputedStyle(el).textAlign}));
  const dragHandle=await page.$eval('#attendance-rows .attendance-serial',el=>({draggable:el.draggable,cursor:getComputedStyle(el).cursor}));
  check(vp.label+': recognized attendance name has a small edit pen after the unchanged name',editPen.text==='✎'&&editPen.tag==='BUTTON'&&editPen.display!=='none'&&!editPen.hidden&&!editPen.disabled&&nameLink.text==='اسم طالب تجريبي',JSON.stringify(editPen));
  check(vp.label+': attendee column heading is centered',attendanceHeading.text==='أسماء الحاضرين'&&attendanceHeading.align==='center');
  check(vp.label+': serial circle is a visible drag handle',dragHandle.draggable&&dragHandle.cursor==='grab');
  const cardTopBefore=await page.$eval('#attendance-screen .attendance-paper',el=>el.getBoundingClientRect().top);
  const footerGap=await page.evaluate(()=>{
   const card=document.querySelector('#attendance-screen .attendance-paper').getBoundingClientRect();
   const footer=document.querySelector('#attendance-screen .attendance-bottom-nav').getBoundingClientRect();
   return Math.round(footer.top-card.bottom);
  });
  const upperGap=await page.evaluate(()=>{
   const toolbar=document.querySelector('#attendance-screen .attendance-topline').getBoundingClientRect();
   const card=document.querySelector('#attendance-screen .attendance-paper').getBoundingClientRect();
   return Math.round(card.top-toolbar.bottom);
  });
  check(vp.label+': attendance paper keeps exactly 10px from upper controls',Math.abs(upperGap-10)<=1,String(upperGap)+'px gap');
  check(vp.label+': attendance paper keeps exactly 10px above lower navigation',Math.abs(footerGap-10)<=1,String(footerGap)+'px gap');
  const attendanceLayout=await page.evaluate(()=>{
   const rows=document.getElementById('attendance-rows'),card=document.querySelector('#attendance-screen .attendance-paper');
   rows.scrollTop=rows.scrollHeight;
   const list=rows.getBoundingClientRect(),last=rows.lastElementChild?.getBoundingClientRect();
   const first=rows.firstElementChild?.getBoundingClientRect();
   const serial=document.querySelector('#attendance-screen .attendance-serial'),sr=serial.getBoundingClientRect();
   const link=document.querySelector('#attendance-screen .attendance-name-link'),lr=link.getBoundingClientRect();
   return {cardTop:card.getBoundingClientRect().top,listTop:list.top,count:rows.children.length,
    scrolls:rows.scrollHeight>rows.clientHeight+1,overflow:getComputedStyle(rows).overflowY,
    lastVisible:!!last&&last.bottom<=list.bottom+1,firstRowHeight:first?.height,
    serialWidth:sr.width,serialHeight:sr.height,serialRadius:getComputedStyle(serial).borderRadius,linkHeight:lr.height};
  });
  check(vp.label+': forty full-size attendance rows scroll inside the fixed card',
   attendanceLayout.count===40&&attendanceLayout.scrolls&&attendanceLayout.overflow==='auto'&&attendanceLayout.lastVisible&&
   attendanceLayout.firstRowHeight>=42&&Math.abs(attendanceLayout.cardTop-cardTopBefore)<1&&attendanceLayout.listTop>attendanceLayout.cardTop);
  check(vp.label+': attendance name fields and serials retain the previous 36px size',
   attendanceLayout.serialWidth===36&&attendanceLayout.serialHeight===36&&attendanceLayout.serialRadius==='50%'&&attendanceLayout.linkHeight===36);
  const topCenter=await page.$eval('.attendance-topbar-center',el=>{const r=el.getBoundingClientRect();return Math.abs((r.left+r.right)/2-innerWidth/2)});
  check(vp.label+': search and notes are centered together in the top toolbar',topCenter<=2);
  const attendanceCardSize=await page.$eval('#attendance-screen .attendance-paper',el=>{const r=el.getBoundingClientRect();return {width:Math.round(r.width),height:Math.round(r.height)}});
  await activate('students-screen');
  const fixedStudents=await page.evaluate(()=>{
   const screen=document.getElementById('students-screen'),card=document.querySelector('.students-screen-content');
   const title=document.getElementById('students-title'),columns=document.querySelector('.student-list-table-heading');
   const list=document.getElementById('students-list'),footer=document.querySelector('.students-bottom-nav');
   const titleTop=title.getBoundingClientRect().top,columnsTop=columns.getBoundingClientRect().top,footerTop=footer.getBoundingClientRect().top;
   const toolbar=document.querySelector('.students-header-actions').getBoundingClientRect(),cardRect=card.getBoundingClientRect();
   list.scrollTop=Math.min(180,list.scrollHeight);
   return {listScrolls:list.scrollHeight>list.clientHeight&&getComputedStyle(list).overflowY==='auto',
    pageDoesNotScroll:getComputedStyle(screen).overflowY==='hidden'&&screen.scrollTop===0,
    fixedTitle:Math.abs(titleTop-title.getBoundingClientRect().top)<1&&Math.abs(columnsTop-columns.getBoundingClientRect().top)<1,
    fixedFooter:Math.abs(footerTop-footer.getBoundingClientRect().top)<1,
    topGap:Math.round(cardRect.top-toolbar.bottom),bottomGap:Math.round(footer.getBoundingClientRect().top-cardRect.bottom),
    cardWidth:Math.round(cardRect.width),cardHeight:Math.round(cardRect.height),footerHeight:Math.round(footer.getBoundingClientRect().height),
    title:title.textContent.trim(),columns:columns.textContent.replace(/\s+/g,' ').trim()};
  });
  check(vp.label+': student names scroll independently under fixed title and column labels',
   fixedStudents.listScrolls&&fixedStudents.pageDoesNotScroll&&fixedStudents.fixedTitle&&fixedStudents.fixedFooter&&
   fixedStudents.topGap===10&&fixedStudents.bottomGap===10&&fixedStudents.title.includes('قائمة')&&
   fixedStudents.columns.includes('التسلسل')&&fixedStudents.columns.includes('الاسم الثلاثي')&&fixedStudents.columns.includes('قرأ')&&fixedStudents.footerHeight===44,
   JSON.stringify(fixedStudents));
  check(vp.label+': student card matches attendance card width and height',
   Math.abs(fixedStudents.cardWidth-attendanceCardSize.width)<=1&&Math.abs(fixedStudents.cardHeight-attendanceCardSize.height)<=1,
   JSON.stringify({students:{width:fixedStudents.cardWidth,height:fixedStudents.cardHeight},attendance:attendanceCardSize}));
  const studentCells=await page.evaluate(()=>{
   const row=document.querySelector('.student-entry'),serial=row.querySelector('.serial'),open=row.querySelector('.student-open'),heart=row.querySelector('.heart-count-circle');
   const sr=serial.getBoundingClientRect(),or=open.getBoundingClientRect(),hr=heart.getBoundingClientRect();
   return {tracks:getComputedStyle(row).gridTemplateColumns.trim().split(/\s+/).length,serialWidth:sr.width,serialHeight:sr.height,
    serialRadius:getComputedStyle(serial).borderRadius,heartWidth:hr.width,heartHeight:hr.height,heartRadius:getComputedStyle(heart).borderRadius,heartValue:heart.textContent.trim(),nameBg:getComputedStyle(open).backgroundColor,nameWeight:getComputedStyle(row.querySelector('.student-name')).fontWeight,buttonHeight:or.height,
    nameAlign:getComputedStyle(open).textAlign,nameJustify:getComputedStyle(open).justifyContent,nameTextAlign:getComputedStyle(row.querySelector('.student-name')).textAlign,nameDirection:getComputedStyle(open).direction,nameChildOnly:open.children.length===1&&open.firstElementChild.classList.contains('student-name')};
  });
  const readHeading=await page.$eval('.student-list-read-heading',el=>({text:el.textContent.replace(/\s+/g,' ').trim(),checkColor:getComputedStyle(el.querySelector('.student-ranking-check')).color}));
  check(vp.label+': reading heading displays a green check',readHeading.text.includes('قرأ')&&readHeading.checkColor==='rgb(22, 128, 61)',JSON.stringify(readHeading));
  check(vp.label+': student rows keep matching counters and white cells with names aligned at the RTL start edge',
   studentCells.tracks===3&&studentCells.serialWidth===36&&studentCells.serialHeight===36&&studentCells.serialRadius==='50%'&&studentCells.heartWidth===36&&studentCells.heartHeight===36&&studentCells.heartRadius==='50%'&&/^\d+$/.test(studentCells.heartValue)&&studentCells.nameBg==='rgb(255, 255, 255)'&&Number(studentCells.nameWeight)>=700&&studentCells.buttonHeight>=34&&studentCells.nameAlign==='right'&&['flex-start','flow-start'].includes(studentCells.nameJustify)&&studentCells.nameTextAlign==='right'&&studentCells.nameDirection==='rtl'&&studentCells.nameChildOnly,JSON.stringify(studentCells));

  await activate('certificate-screen');
  const certificateScreen=await measure('#certificate-screen'),certificateNav=await measure('#certificate-screen .bottom-nav');
  check(vp.label+': hearts page shares the fixed centered viewport frame',
   certificateScreen.position==='fixed'&&certificateScreen.width===expectedWidth&&certificateScreen.height===vp.height&&certificateScreen.top==='0px'&&certificateScreen.bottom==='0px'&&certificateScreen.overflowY==='hidden');
  check(vp.label+': hearts footer is exactly 44px at the safe-area edge with no added padding',
   certificateNav.position==='fixed'&&certificateNav.height===44&&certificateNav.width===expectedWidth-16&&certificateNav.left==='8px'&&certificateNav.right==='8px'&&certificateNav.bottom==='0px'&&certificateNav.paddingTop==='0px'&&certificateNav.paddingBottom==='0px');
  const certificateGap=await page.evaluate(()=>{
   const scroller=document.querySelector('#certificate-screen .certificate-scroll'),nav=document.querySelector('#certificate-screen .bottom-nav');
   return {bottomGap:Math.round(nav.getBoundingClientRect().top-scroller.getBoundingClientRect().bottom),footerHeight:Math.round(nav.getBoundingClientRect().height)};
  });
  check(vp.label+': heart grid keeps exactly 10px above the 44px footer',
   certificateGap.bottomGap===10&&certificateGap.footerHeight===44,JSON.stringify(certificateGap));
  const heartMetrics=await page.evaluate(()=>{
 const screen=document.getElementById('certificate-screen');
 const scroll=document.getElementById('heart-pages-scroll');
 const header=screen.querySelector('.certificate-sticky-header');
 const stage=document.querySelector('.heart-stage');
 const grid=document.getElementById('heart-pages-grid');
 const hearts=[...grid.querySelectorAll('.heart-page')];
 const first=hearts[0],fifth=hearts[4],last=hearts[603],empty=hearts[1];
 const nav=screen.querySelector('.bottom-nav');
 const firstGlyph=first.querySelector('.heart-page-glyph');
 const emptyGlyph=empty.querySelector('.heart-page-glyph');
 const firstNumber=first.querySelector('.heart-page-number');
 const firstStyle=getComputedStyle(firstGlyph),emptyStyle=getComputedStyle(emptyGlyph);
 const numberStyle=getComputedStyle(firstNumber);
 const durations=new Set(hearts.filter(x=>x.classList.contains('is-completed')).map(x=>getComputedStyle(x.querySelector('.heart-page-glyph')).animationDuration));
 const pages=new Set(hearts.map(x=>Number(x.dataset.page)));
 const headerTop=header.getBoundingClientRect().top,footerTop=nav.getBoundingClientRect().top;
 const stageRect=stage.getBoundingClientRect(),gridRect=grid.getBoundingClientRect();
 scroll.scrollTop=Math.min(120,scroll.scrollHeight-scroll.clientHeight);
 return {count:hearts.length,pages:pages.size,firstPage:first.dataset.page,lastPage:last.dataset.page,
   firstDone:first.classList.contains('is-completed'),fifthDone:fifth.classList.contains('is-completed'),
   empty:!empty.classList.contains('is-completed'),glyph:firstGlyph.textContent,emptyGlyph:emptyGlyph.textContent,
   glyphSize:parseFloat(firstStyle.fontSize),emptySize:parseFloat(emptyStyle.fontSize),
   number:firstNumber.textContent.trim(),numberColor:numberStyle.color,animation:firstStyle.animationName,
   varied:durations.size>1,label:first.getAttribute('aria-label'),
   headerTop,headerAfter:header.getBoundingClientRect().top,footerTop,footerAfter:nav.getBoundingClientRect().top,
   screenScroll:screen.scrollTop,innerScroll:scroll.scrollTop,bg:getComputedStyle(scroll).backgroundColor,
   hasHeading:!!header.querySelector('h2'),hasProgress:!!screen.querySelector('.tree-progress'),
   hasFeedback:!!screen.querySelector('#heart-page-feedback'),metaVisible:!!header.querySelector('.student-meta-card'),
   glyphTransform:firstStyle.transform,emptyTransform:getComputedStyle(emptyGlyph).transform,
   gridWidth:Math.round(gridRect.width),stageWidth:Math.round(stageRect.width),stageHeight:Math.round(stageRect.height),
   headerBg:getComputedStyle(header).backgroundColor,headerRadius:getComputedStyle(header).borderRadius,
   buttonBorder:getComputedStyle(first).borderWidth,numberShadow:numberStyle.textShadow,
   overflow:scroll.scrollWidth>scroll.clientWidth+1};
});
const count=await page.$$eval('#heart-pages-grid .heart-page',els=>els.length);
check(vp.label+': exactly 604 numbered hearts with page IDs 1-604',
 count===604&&heartMetrics.count===604&&heartMetrics.pages===604&&heartMetrics.firstPage==='1'&&heartMetrics.lastPage==='604',JSON.stringify(heartMetrics));
check(vp.label+': red healing hearts match white heart size and do not scale while animated',
 heartMetrics.firstDone&&heartMetrics.fifthDone&&heartMetrics.empty&&heartMetrics.glyph==='❤️‍🩹'&&heartMetrics.emptyGlyph==='🤍'&&heartMetrics.glyphSize===heartMetrics.emptySize&&heartMetrics.glyphSize===31&&heartMetrics.glyphTransform==='none'&&heartMetrics.emptyTransform==='none',JSON.stringify(heartMetrics));
check(vp.label+': black page number and accessible label stay inside the heart',
 heartMetrics.number==='١'&&heartMetrics.numberColor==='rgb(0, 0, 0)'&&heartMetrics.numberShadow==='none'&&heartMetrics.label.includes('الصفحة ١'),JSON.stringify(heartMetrics));
check(vp.label+': completed hearts have varied heartbeat timings',
 heartMetrics.animation==='khatma-heart-beat'&&heartMetrics.varied,JSON.stringify(heartMetrics));
check(vp.label+': heart grid stays within the screen and scrolls internally',
 !heartMetrics.overflow&&heartMetrics.gridWidth<=heartMetrics.stageWidth+1&&heartMetrics.stageHeight>=100,JSON.stringify(heartMetrics));
check(vp.label+': student/date header and footer stay fixed without title/progress labels',
  !heartMetrics.hasHeading&&!heartMetrics.hasProgress&&!heartMetrics.hasFeedback&&heartMetrics.metaVisible&&
  heartMetrics.screenScroll===0&&Math.abs(heartMetrics.headerTop-heartMetrics.headerAfter)<1&&
  Math.abs(heartMetrics.footerTop-heartMetrics.footerAfter)<1&&heartMetrics.bg==='rgb(255, 255, 255)'&&
  heartMetrics.headerBg==='rgb(19, 70, 94)'&&heartMetrics.headerRadius!=='0px'&&heartMetrics.buttonBorder==='0px',
  JSON.stringify(heartMetrics));
const mushafLayout=await page.evaluate(()=>{
 const screen=document.getElementById('certificate-screen'),stage=document.getElementById('heart-stage'),panel=document.getElementById('mushaf-panel');
 stage.hidden=true;panel.hidden=false;screen.classList.add('mushaf-reading-mode');
 const pageScroll=panel.querySelector('.mushaf-page-scroll'),page=panel.querySelector('.mushaf-page-content');
 const pageHead=panel.querySelector('.mushaf-page-head'),pageFooter=panel.querySelector('.mushaf-page-footer');
 const action=panel.querySelector('.mushaf-actionbar'),slider=panel.querySelector('.mushaf-page-slider');
 const r=panel.getBoundingClientRect(),pr=pageScroll.getBoundingClientRect(),cr=page.getBoundingClientRect();
 return {visible:getComputedStyle(panel).display!=='none',panelHeight:r.height,pageScrollHeight:pr.height,pageWidth:cr.width,
  headHeight:pageHead.getBoundingClientRect().height,footerHeight:pageFooter.getBoundingClientRect().height,
  actionHeight:action.getBoundingClientRect().height,sliderWidth:slider.getBoundingClientRect().width,
  pageHidden:screen.querySelector('.certificate-sticky-header').getBoundingClientRect().height===0,
  controlsHidden:screen.querySelector('.bottom-nav').getBoundingClientRect().height===0,
  noHorizontalOverflow:panel.scrollWidth<=panel.clientWidth+1};
});
const renderResult=await page.evaluate((page8)=>{
 const result=window.KhatmaMushaf.renderPage(document.getElementById('mushaf-page-content'),page8);
 const lines=[...document.querySelectorAll('#mushaf-page-lines .mushaf-line')];
 const lineMetrics=lines.map(el=>({display:getComputedStyle(el).display,font:getComputedStyle(el).fontFamily,
  width:el.clientWidth,scroll:el.scrollWidth,wordDisplay:getComputedStyle(el.querySelector('.mushaf-word')).display}));
 return {result,lines:lines.length,lineMetrics,first:lines[0]?.textContent,last:lines.at(-1)?.textContent,
  surah:document.getElementById('mushaf-surah-title').textContent,
  juz:document.getElementById('mushaf-juz-label').textContent,
  number:document.getElementById('mushaf-page-number').textContent,
  pageLabel:document.getElementById('mushaf-page-label').textContent,
  fontLoaded:document.fonts.check('16px "KFGQPC Uthmanic Hafs V22"'),
  fittedLines:result.fittedLines,
  sliderVisible:document.getElementById('mushaf-page-slider').getBoundingClientRect().width>100,
  completionVisible:document.getElementById('mushaf-complete-button').getBoundingClientRect().width>100
 };
},quranData.pages[7]);
check(vp.label+': full reader fills the same hearts screen without an independent page',
 mushafLayout.visible&&mushafLayout.panelHeight>150&&mushafLayout.pageScrollHeight>120&&
 mushafLayout.headHeight>=40&&mushafLayout.footerHeight>=20&&mushafLayout.actionHeight>=38&&
 mushafLayout.sliderWidth>150&&mushafLayout.pageHidden&&mushafLayout.controlsHidden&&mushafLayout.noHorizontalOverflow,
 JSON.stringify(mushafLayout));
check(vp.label+': exact Sana page 8 renders as 15 original block lines in Uthmanic Hafs font',
 renderResult.result.page===8&&renderResult.result.renderedLines===15&&renderResult.lines===15&&
 renderResult.surah.includes('البَقَرَة')&&renderResult.juz==='الجزء الأول'&&renderResult.number==='٨'&&
 renderResult.fontLoaded&&renderResult.lineMetrics.every(x=>x.display==='block'&&x.wordDisplay==='inline'&&x.font.includes('KFGQPC Uthmanic Hafs V22')&&x.scroll<=x.width+1),
 JSON.stringify({surah:renderResult.surah,juz:renderResult.juz,page:renderResult.number,lineCount:renderResult.lines,
  fontLoaded:renderResult.fontLoaded,overflowingLines:renderResult.lineMetrics.filter(x=>x.scroll>x.width+1).length}));
check(vp.label+': completion button and bottom page slider are visible',
 renderResult.sliderVisible&&renderResult.completionVisible,JSON.stringify({slider:renderResult.sliderVisible,complete:renderResult.completionVisible}));
await page.emulateMedia({reducedMotion:'reduce'});
const firstHeart=await page.$('#heart-pages-grid .heart-page:first-child');
await firstHeart.evaluate(el=>el.classList.add('heart-page-pulse'));
const reducedMotion=await page.$eval('#heart-pages-grid .heart-page:first-child .heart-page-glyph',el=>getComputedStyle(el).animationName);
check(vp.label+': reduced-motion disables heart pulse',reducedMotion==='none',reducedMotion);

  await page.close();
 }
} finally {
 await browser.close();
}
const failed=results.filter(x=>!x.ok);
process.stdout.write('\n604-heart and admin responsive regression: '+(results.length-failed.length)+' PASS / '+failed.length+' FAIL\n');
if(failed.length){
 process.stdout.write('Failures:\n'+failed.map(x=>'- '+x.label).join('\n')+'\n');
 process.exitCode=1;
}
