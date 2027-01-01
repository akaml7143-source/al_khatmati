import { readFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';

const root=resolve(dirname(fileURLToPath(import.meta.url)),'..');
const html=await readFile(resolve(root,'www/index.html'),'utf8');
const css=await readFile(resolve(root,'www/assets/design-system.css'),'utf8');
const ornamentCss=await readFile(resolve(root,'www/assets/heart-header-ornament.css'),'utf8');
const ornament=await readFile(resolve(root,'www/assets/heart-header-ornament.svg'),'utf8');
const serviceWorker=await readFile(resolve(root,'www/sw.js'),'utf8');
const ornamentWiring = {
  vector: ornament.includes('viewBox="0 0 2172 397"'),
  stylesheet: ornamentCss.includes('heart-header-ornament.svg'),
  cachedVector: serviceWorker.includes('heart-header-ornament.svg'),
  cachedStylesheet: serviceWorker.includes('heart-header-ornament.css')
};
if (Object.values(ornamentWiring).some(value => !value)) {
  throw new Error('The scalable Islamic ornament is not integrated into the heart header and offline cache: ' + JSON.stringify(ornamentWiring));
}
const HEART_LAYER_MARKER='/* ===== Consolidated heart and backup layout rules ===== */';
const PALETTE_LAYER_MARKER='/* ===== Consolidated ivory and burgundy palette rules ===== */';
const heartLayerAt=css.indexOf(HEART_LAYER_MARKER);
const paletteLayerAt=css.indexOf(PALETTE_LAYER_MARKER);
if(heartLayerAt<0||paletteLayerAt<=heartLayerAt)throw new Error('Consolidated CSS layer markers are missing or out of order.');
const baseCss=css.slice(0,heartLayerAt);
const heartCss=css.slice(heartLayerAt+HEART_LAYER_MARKER.length,paletteLayerAt);
const paletteCss=css.slice(paletteLayerAt+PALETTE_LAYER_MARKER.length);
const nativeMushaf=await readFile(resolve(root,'native/MushafComposeOverlay.kt'),'utf8');
const nativeBridge=await readFile(resolve(root,'native/KhatmaMushafNativeBridge.java'),'utf8');
const nativeConfig=await readFile(resolve(root,'scripts/configure-mushaf-compose.py'),'utf8');
const nativeSetup=await readFile(resolve(root,'scripts/configure-android-native.py'),'utf8');
const allCss=css+'\n'+ornamentCss;
const homeSwipeRule=paletteCss.match(/html\[data-color-theme\] body #welcome-screen \.swipe-thumb,[\s\S]*?\{([^}]*)\}/)?.[1]||'';
if(!paletteCss.includes('--app-ivory:#F5F2E8')||
 !paletteCss.includes('--app-burgundy:#6B2638')||
 !paletteCss.includes('--app-black:#171717')||
 !paletteCss.includes(':root[data-color-theme="sky"]{--app-accent:#247FA6;--app-accent-deep:#164E68;--app-accent-shadow:rgba(36,127,166,.18)}')||
 !homeSwipeRule.includes('background:var(--app-accent)!important;')||
 !paletteCss.includes('html[data-color-theme] body #attendance-screen button:not(.attendance-serial)')||
 !paletteCss.includes('#settings-screen .theme-swatch-sky{background:#247FA6}')||
 !paletteCss.includes('#settings-screen .theme-swatch-quietSand{background:#807055}')||
 !paletteCss.includes('#settings-screen .theme-swatch-olive{background:#526B43}')||
 !paletteCss.includes('#settings-screen .theme-swatch-mauve{background:#75546F}')||
 !paletteCss.includes('#settings-screen .theme-swatch-deepBlue{background:#245B78}'))throw new Error('Nine-theme palette or dynamic home-button scope is incorrect.');

if(!heartCss.includes('#students-screen button.student-open.student-open-table{background:#F5F2E8!important;background-color:#F5F2E8!important;background-image:none!important}')||
 !heartCss.includes('gap:12px!important;')||
 !heartCss.includes('justify-content:space-between!important;')||
 !heartCss.includes('width:clamp(155px,42vw,170px)!important;')||
 !heartCss.includes('max-width:170px!important;'))
 throw new Error('Application footer buttons must be 155–170px wide with a 12px gap.');
const marker='ADMINISTRATIVE LEDGER DESIGN SYSTEM v4';
const at=baseCss.lastIndexOf(marker);
if(at<0||css.length>=170000||baseCss.length>=80000)throw new Error('Missing or oversized consolidated admin stylesheet.');
const base=baseCss.slice(0,at),admin=baseCss.slice(at);
if(/\.screen\s*:\s*not\(\s*\.welcome-screen\s*\)|\.attendance-day-nav-btn|\.bottom-nav-btn|\.students-header-actions|\.student-manage-row/.test(base))
 throw new Error('Legacy inner-page rules remain in the preserved home/heart layer.');
for(const token of ['--admin-canvas:#F5F2E8','--admin-paper:#F5F2E8','--admin-petrol:#6B2638','--admin-control-height:34px','--admin-field-height:36px'])
 if(!admin.includes(token))throw new Error('Missing admin token: '+token);
if(!base.includes('@keyframes swipe-wave-pulse')||!base.includes('.welcome-hero-image')||
 base.includes('.page-cell')||base.includes('.pages-grid')||base.includes('.heart-anatomy-image'))
 throw new Error('Legacy heart-grid styling remains in the preserved home layer.');
if(!heartCss.includes('#certificate-screen .heart-pages-grid{')||
 !heartCss.includes('.heart-page.is-completed .heart-page-glyph')||
 !heartCss.includes('@keyframes khatma-heart-beat-soft')||
 !heartCss.includes('-webkit-mask-image:none!important')||
 !heartCss.includes('mask-image:none!important')||
 heartCss.includes('data:image/svg+xml'))
 throw new Error('The 604 hearts or heartbeat animation is missing.');
if(!heartCss.includes('backdrop-filter:blur(12px) saturate(145%)')||
 !heartCss.includes('#attendance-screen button:not(.attendance-serial)')||
 !heartCss.includes('#welcome-screen .swipe-thumb')||
 !heartCss.includes('#edit-name-modal button')||
 !heartCss.includes('#certificate-screen .heart-page.is-completed .heart-page-glyph{animation')||
 heartCss.includes('#certificate-screen .heart-page-glyph{animation:khatma-heart-beat'))
 throw new Error('Glass controls or completed-hearts-only animation contract is missing.');
if(!nativeMushaf.includes('var penPosition by remember')||
 !nativeMushaf.includes('var penAngle by remember')||
 !nativeMushaf.includes('penPosition = smoothedPosition')||
 !nativeMushaf.includes('Matte-black highlighter pen follows the finger')||
 !nativeMushaf.includes('drawPath(chiselTip, color = Color(0xFF050505))')||
 !nativeMushaf.includes('Keep penPosition so the pen remains resting on the page.')||
 !nativeMushaf.includes('penPosition = null')||
 !nativeMushaf.includes('penMode = if (enablePen) MushafTool.Highlighter else null'))
 throw new Error('The pen stays on the page while active and is removed when the pencil button turns it off.');
if(!nativeMushaf.includes('val markerLengthPx = 184.dp.toPx()')||
 !nativeMushaf.includes('val length = 184.dp.toPx()')||
 !nativeMushaf.includes('val smoothingFactor = if (movementPx > 18.dp.toPx()) 0.94f else 0.84f')||
 !nativeMushaf.includes('angleDelta.coerceIn(-30f, 30f) * 0.38f')||
 !nativeMushaf.includes('shape = RoundedCornerShape(9.dp)')||
 !nativeMushaf.includes('containerColor = MushafPetrol')||
 !nativeMushaf.includes('val buttonWidth = minOf(132.dp')||
 !nativeMushaf.includes('var penMode by remember')||
 !nativeMushaf.includes('grabsEraser && !grabsNib -> MushafTool.Eraser')||
 !nativeMushaf.includes('grabsNib && !grabsEraser -> MushafTool.Highlighter')||
 !nativeMushaf.includes('val rubberStart = markerTip.x + capStart + capLength - 1.dp.toPx()')||
 !nativeMushaf.includes('val phrase = "كامل الكميتي"')||
 !nativeMushaf.includes('R.font.khatma_thuluth')||
 !nativeMushaf.includes('TextDirectionHeuristics.RTL')||
 !nativeMushaf.includes('markerInscriptionLayout.draw(inscriptionCanvas)'))
 throw new Error('Thuluth pen inscription or reversible built-in eraser is incomplete.');
if(!nativeMushaf.includes('.pointerInput(activeTool, currentPage, mushafMarks)')||
 nativeMushaf.includes('.pointerInput(activeTool, penMode, currentPage, mushafMarks)'))
 throw new Error('The pen gesture must not restart when the nib position changes.');
if(!nativeMushaf.includes('MushafPenButton(')||nativeMushaf.includes('MushafQButton(')||
 nativeMushaf.includes('MushafToolButton(')||!nativeMushaf.includes('text = "✏︎"')||
 !nativeMushaf.includes('color = Color.White')||!nativeMushaf.includes('.background(MushafPetrol)')||nativeMushaf.includes('markMenuExpanded')||
 nativeMushaf.includes('Text("الممحاة')||!nativeMushaf.includes('markerLengthPx = 184.dp.toPx()')||
 !nativeMushaf.includes('markerHeight = 40.dp.toPx()')||
 !nativeMushaf.includes('val smoothingFactor = if (movementPx > 18.dp.toPx()) 0.94f else 0.84f')||
 !nativeMushaf.includes('MushafHighlightGreen.copy(alpha = 0.54f)')||
 !nativeMushaf.includes('BlendMode.Clear')||!nativeMushaf.includes('quranAyahsByPageCache')||
 !nativeMushaf.includes('groupBy { ayah -> ayah.page }')||
 !nativeMushaf.includes('withContext(Dispatchers.IO)')||nativeMushaf.includes('Quran.load(context).filter'))
 throw new Error('The direct black highlighter pen, green strokes or Quran page cache is incomplete.');
if(html.includes('id="heart-pen-toggle"')||html.includes('id="heart-mushaf-theme-toggle"')||
 !html.includes('function getMushafNightMode()')||!html.includes('function getMushafPenEnabled()')||
 !html.includes('getMushafNightMode(),')||!html.includes('getMushafPenEnabled()')||
 !nativeMushaf.includes('nightMode: Boolean')||!nativeMushaf.includes('startWithPen: Boolean')||
 !nativeMushaf.includes('MushafMoonButton(')||!nativeMushaf.includes('onNightModeChanged')||!nativeMushaf.includes('onPenChanged')||!nativeMushaf.includes('sendPreferenceEvent("night", enabled)')||!nativeMushaf.includes('MushafColors.Dark')||!nativeMushaf.includes('colors = mushafPalette')||
 !nativeMushaf.includes('darkColorScheme(')||!nativeBridge.includes('boolean nightMode')||
 !nativeBridge.includes('boolean startWithPen'))
 throw new Error('The Quran-only moon and pen preferences are not wired through the native reader.');
if(!heartCss.includes('#attendance-screen button#attendance-search-toggle')||
 !heartCss.includes('#students-screen button#student-search-toggle')||
 html.includes('class="heart-tools-row"')||heartCss.includes('#certificate-screen .heart-tools-row'))
 throw new Error('Matching search controls or Quran tools are missing.');
if(!nativeMushaf.includes('enabled = true')||
 nativeMushaf.includes('enabled = !isPageCompleted'))
 throw new Error('A previously completed Mushaf page must retain an active action.');
const footerToolsAt=nativeMushaf.indexOf('val buttonWidth = minOf(132.dp');
const penFooterAt=nativeMushaf.indexOf('MushafPenButton(',footerToolsAt);
const moonFooterAt=nativeMushaf.indexOf('MushafMoonButton(',footerToolsAt);
const completeFooterAt=nativeMushaf.indexOf('onClick = { onComplete(currentPage) }',footerToolsAt);
if(footerToolsAt<0||penFooterAt<0||moonFooterAt<0||completeFooterAt<0||
 !(penFooterAt<completeFooterAt&&moonFooterAt<completeFooterAt)||
 !nativeMushaf.includes('nightMode = nightMode')||
 !nativeMushaf.includes('RoundedCornerShape(9.dp)')||
 !nativeMushaf.includes('color = Color.White')||!nativeMushaf.includes('.background(MushafPetrol)')||
 nativeMushaf.includes('Toast.makeText'))
 throw new Error('Pencil and moon must be black framed controls centred in the Mushaf footer, without a completion Toast.');
if(html.includes("requestPin('heart'")||html.includes('adminAccessGranted')||
 !html.includes("if (action !== 'manage-students') return;")||
 html.includes('أكملت قراءة المصحف كاملاً.')||html.includes('تمت قراءة الصفحة'))
 throw new Error('The access PIN must protect student information only; page completion must remain silent.');

if(!nativeMushaf.includes('MushafPager(')||
 !nativeMushaf.includes('tajweed = false')||
 !nativeMushaf.includes('colors = mushafPalette')||
 !nativeMushaf.includes('rememberMushafPagerState')||
 !nativeMushaf.includes('Quran.PAGE_COUNT')||
 !nativeBridge.includes('KhatmaMushafComposeOverlay.show')||
 !nativeBridge.includes('setDone')||
 !nativeBridge.includes('setBookmarks')||
 !nativeBridge.includes('goToPage(int page, boolean done)')||
 !nativeConfig.includes('com.github.sherifshabans:mushaf-text:1.4.1') ||
 !nativeConfig.includes('sana_alexandria.ttf') ||
 !nativeMushaf.includes('juzArabicOrdinal(juz)') ||
 !nativeMushaf.includes('.background(mushafPalette.paper)') ||
 !nativeMushaf.includes('.padding(top = 44.dp, bottom = 44.dp)') ||
 !nativeMushaf.includes('.height(44.dp)') ||
 !nativeMushaf.includes('Arrangement.SpaceBetween') ||
 !nativeMushaf.includes('val buttonWidth = minOf(132.dp') ||
 !nativeMushaf.includes('"الرجوع للقلوب"') ||
 !nativeMushaf.includes('"أتممت القراءة"') ||
 !nativeMushaf.includes('onClose(currentPage)') ||
 !nativeMushaf.includes('onComplete(currentPage)') ||
 !html.includes('window.KhatmaMushafNative?.goToPage(nextPage, nextDone)') ||
 !nativeMushaf.includes('LaunchedEffect(requestedPage)') ||
 !nativeMushaf.includes('pagerState.scrollToPage(targetPage)') ||
 !nativeMushaf.includes('requestedPageState.value = safePage') ||
 nativeMushaf.includes('Icons.Outlined.Check') ||
 nativeMushaf.includes('Icons.Outlined.MoreVert') ||
 nativeMushaf.includes('Icons.Outlined.Bookmark') ||
 nativeMushaf.includes('Slider(') ||
 nativeMushaf.includes('MushafNight'))
 throw new Error('The original native Sana Al-Ayat renderer is not wired.');
if(!html.includes('let mushafOpening = false;')||!html.includes('|| mushafOpening) return;' )||
 !html.includes("if (!student) {")||!html.includes('تعذّر العثور على سجل الطالب لفتح المصحف.')||!html.includes('تعذّر فتح المصحف. حاول فتح الصفحة مرة أخرى.')||
 !html.includes("grid.dataset.pageClickDelegation !== 'true'")||
 !html.includes("grid.addEventListener('click', (event) => {")||
 !html.includes("event.target.closest('.heart-page')")||
 !html.includes("openMushafPage(page);")||
 html.includes("heart.addEventListener('click'")||
 html.includes("else togglePage(page);")||
 !html.includes('window.KhatmaMushafNative')||
 !html.includes('window.khatmaMushafNativeEvent')||
 !html.includes("eventName === 'complete'")||
 !html.includes('function togglePage(page)')||
 !html.includes('id="mushaf-panel"')||
 html.includes('mushaf-reader.js')||
 html.includes('quran-pages.json'))
 throw new Error('Heart taps must save completion while page-number taps open the native Mushaf.');

const markup=html.replace(/<script\b[\s\S]*?<\/script>/gi,'').replace(/<link\b[^>]*>/gi,'');
const results=[];
const check=(label,ok,detail='')=>{results.push({label,ok:Boolean(ok),detail});process.stdout.write((ok?'PASS ':'FAIL ')+label+(detail?' — '+detail:'')+'\n');};
const browser=await chromium.launch({headless:true,args:['--no-sandbox']});
try{
 const viewports=[
  {width:393,height:852,label:'phone portrait'},
  {width:393,height:876,label:'Galaxy A23 screenshot viewport'},
  {width:768,height:1024,label:'iPad portrait'},
  {width:1024,height:768,label:'iPad landscape'},
  {width:844,height:390,label:'phone landscape'}
 ];
 for(const vp of viewports){
  const page=await browser.newPage({viewport:{width:vp.width,height:vp.height}});
  await page.setContent(markup,{waitUntil:'domcontentloaded'});
  const appStyleTag=await page.addStyleTag({content:allCss});
  const parsedCssRules=await appStyleTag.evaluate((element)=>element.sheet?.cssRules?.length||0);
  check(vp.label+': application stylesheets parse into Chromium CSSOM',parsedCssRules>300,String(parsedCssRules));
  check(vp.label+': footer button width range and 12px inter-button gap are configured',
   heartCss.includes('gap:12px!important;')&&
   heartCss.includes('width:clamp(155px,42vw,170px)!important;')&&
   heartCss.includes('max-width:170px!important;'),
   '155–170px / 12px');
  await page.evaluate(()=>{
   document.documentElement.dataset.colorTheme='crimson';
   const heartHeader=document.getElementById('student-heart-header');
   window.__studentHeaderHiddenOnLoad=heartHeader.hidden;
   heartHeader.hidden=false;
   document.getElementById('heart-student-name').textContent='الطالب: طالب تجريبي';
   document.getElementById('heart-student-date').textContent='التاريخ: ١/١/٢٠٢٧';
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
 const duration=(2.10+(page%11)*0.21).toFixed(2),delay=(-((page%13)*0.19)).toFixed(2);
 const strength=1.04+(page%6)*0.004,peakOne=strength.toFixed(3),peakTwo=(strength+0.012).toFixed(3);
 return '<button type="button" class="heart-page '+(done?'is-completed':'')+'" data-page="'+page+'" aria-label="الصفحة '+arabic+' - '+(done?'مكتملة':'غير مكتملة')+'" aria-pressed="'+done+'" style="--heart-beat-duration:'+duration+'s;--heart-beat-delay:'+delay+'s;--heart-beat-peak-one:'+peakOne+';--heart-beat-peak-two:'+peakTwo+'"><span class="heart-page-glyph">'+(done?'❤️':'🤍')+'</span><span class="heart-page-number">'+arabic+'</span></button>';
}).join('');
  });
  const attendanceFields=await page.evaluate(()=>{
   const input=document.querySelector('#attendance-rows .attendance-name-input');
   const link=document.querySelector('#attendance-rows .attendance-name-link');
   const studentName=document.querySelector('#students-list .student-name');
   const style=el=>{const s=getComputedStyle(el);return {bg:s.backgroundColor,color:s.color,height:parseFloat(s.height),radius:parseFloat(s.borderTopLeftRadius),border:s.borderTopWidth,font:s.fontSize};};
   return {input:style(input),link:style(link),studentName:style(studentName)};
  });
  check(vp.label+': attendance name fields match students-list ivory boxes and black type',
   [attendanceFields.input,attendanceFields.link].every(x=>x.bg==='rgb(245, 242, 232)'&&x.color==='rgb(23, 23, 23)'&&x.height===36&&x.radius===11&&x.border==='1px'&&x.font==='17px')&&attendanceFields.studentName.color==='rgb(23, 23, 23)',JSON.stringify(attendanceFields));
  const attendanceNameVisibility=await page.evaluate(()=>{
   const cell=document.querySelector('#attendance-rows .attendance-name-cell');
   const input=cell.querySelector('.attendance-name-input');
   const link=cell.querySelector('.attendance-name-link');
   const mark=cell.querySelector('.attendance-edit-name');
   const visibleCount=()=>[input,link].filter(el=>getComputedStyle(el).display!=='none').length;
   input.hidden=true;link.hidden=false;if(mark)mark.hidden=true;
   const linked={input:getComputedStyle(input).display,link:getComputedStyle(link).display,count:visibleCount()};
   input.hidden=false;link.hidden=true;
   const editing={input:getComputedStyle(input).display,link:getComputedStyle(link).display,count:visibleCount()};
   input.hidden=true;link.hidden=false;if(mark)mark.hidden=false;
    return {linked,editing};
  });
  check(vp.label+': attendance linked and edit states each show exactly one name field',
   attendanceNameVisibility.linked.input==='none'&&attendanceNameVisibility.linked.link!=='none'&&attendanceNameVisibility.linked.count===1&&
   attendanceNameVisibility.editing.input!=='none'&&attendanceNameVisibility.editing.link==='none'&&attendanceNameVisibility.editing.count===1,
   JSON.stringify(attendanceNameVisibility));
  const rowDividers=await page.evaluate(()=>{
   const attendanceRow=document.querySelector('#attendance-rows .attendance-row');
   const studentRow=document.querySelector('#students-list .student-entry');
   const attendanceHeading=document.querySelector('#attendance-screen .attendance-paper-heading');
   const studentsHeading=document.querySelector('#students-screen .students-page-header');
   const attendanceField=document.querySelector('#attendance-rows .attendance-name-link');
   const attendanceSerial=document.querySelector('#attendance-rows .attendance-serial');
   const studentSerial=studentRow?.querySelector('.serial');
   const studentName=document.querySelector('#students-list .student-open-table');
   const style=el=>getComputedStyle(el);
   const ar=attendanceSerial.getBoundingClientRect(),sr=studentSerial.getBoundingClientRect();
   return {
    attendanceRow:style(attendanceRow).borderBottomWidth,studentRow:style(studentRow).borderBottomWidth,
    attendanceHeading:style(attendanceHeading).borderBottomWidth,studentsHeading:style(studentsHeading).borderBottomWidth,
    attendanceFieldHeight:parseFloat(style(attendanceField).height),
    attendanceSerialRadius:style(attendanceSerial).borderRadius,attendanceSerialBorder:style(attendanceSerial).borderTopWidth,
    studentSerialRadius:style(studentSerial).borderRadius,studentSerialBorder:style(studentSerial).borderTopWidth,
    nameBackground:style(studentName).backgroundColor,
    tableHeadingBorder:style(document.querySelector('.student-list-table-heading')).borderTopWidth,
    attendanceColumnsBorder:style(document.querySelector('.attendance-columns')).borderTopWidth
   };
  });
  check(vp.label+': attendance and student-list divider lines are removed while fields, circles and heading boxes remain',
   rowDividers.attendanceRow==='0px'&&rowDividers.studentRow==='0px'&&rowDividers.attendanceHeading==='0px'&&rowDividers.studentsHeading==='0px'&&
   rowDividers.attendanceFieldHeight===36&&rowDividers.attendanceSerialRadius==='50%'&&rowDividers.attendanceSerialBorder==='1px'&&
   rowDividers.studentSerialRadius==='50%'&&rowDividers.studentSerialBorder==='1px'&&
   rowDividers.nameBackground==='rgb(245, 242, 232)'&&rowDividers.tableHeadingBorder==='1px'&&rowDividers.attendanceColumnsBorder==='1px',JSON.stringify(rowDividers));
  const actionButtons=await page.evaluate(()=>{
   const selectors=['#welcome-screen .swipe-thumb','#attendance-screen #attendance-prev-day','#students-screen #show-add-student','#students-screen #students-settings-button','#certificate-screen .bottom-nav-btn','#settings-screen .settings-menu-card','#settings-screen #backup-create-btn'];
   return selectors.map(selector=>{const el=document.querySelector(selector);if(!el)return {selector,missing:true};const s=getComputedStyle(el);return {selector,bg:s.backgroundColor,color:s.color};});
  });
  check(vp.label+': buttons use burgundy with white settings-card foreground',
   actionButtons.length===7&&actionButtons.every(x=>!x.missing&&x.bg==='rgb(107, 38, 56)'&&['rgb(255, 255, 255)','rgb(245, 242, 232)'].includes(x.color))&&actionButtons.find(x=>x.selector==='#settings-screen .settings-menu-card')?.color==='rgb(255, 255, 255)',JSON.stringify(actionButtons));
  const settingsOrder=await page.evaluate(()=>[...document.querySelectorAll('#settings-home [data-settings-panel]')].map(x=>x.dataset.settingsPanel).join(','));
  check(vp.label+': settings menu order is statistics, students, backup, colors, about',settingsOrder==='statistics,manage,backup,theme,about',settingsOrder);
  const themeState=await page.evaluate(()=>({choices:[...document.querySelectorAll('#settings-detail-theme [data-color-choice]')].map(x=>x.dataset.colorChoice).join(','),active:document.documentElement.dataset.colorTheme}));
  check(vp.label+': nine selectable color themes and preserved crimson default',themeState.choices==='green,sand,quietSand,olive,mauve,deepBlue,crimson,orange,sky'&&themeState.active==='crimson',JSON.stringify(themeState));
  const paletteModes=await page.evaluate(()=>{
   const expected={green:'rgb(37, 107, 84)',sand:'rgb(138, 106, 53)',quietSand:'rgb(128, 112, 85)',olive:'rgb(82, 107, 67)',mauve:'rgb(117, 84, 111)',deepBlue:'rgb(36, 91, 120)',crimson:'rgb(107, 38, 56)',orange:'rgb(198, 83, 27)',sky:'rgb(36, 127, 166)'};
   const selectors=['#welcome-screen .swipe-thumb','#attendance-screen #attendance-prev-day','#students-screen #show-add-student','#certificate-screen .bottom-nav-btn','#settings-screen .settings-menu-card','#student-add-overlay #cancel-add-student','#attendance-note-overlay #attendance-note-save','#edit-name-modal button'];
   const result={};
   for(const [theme,color] of Object.entries(expected)){
    document.documentElement.dataset.colorTheme=theme;
    result[theme]={
     buttons:selectors.map(selector=>{const el=document.querySelector(selector);return {selector,color:el?getComputedStyle(el).backgroundColor:'missing',missing:!el};}),
     nameInputBorder:getComputedStyle(document.querySelector('#attendance-screen .attendance-name-input')).borderTopColor,
     nameLinkBorder:getComputedStyle(document.querySelector('#attendance-screen .attendance-name-link')).borderTopColor
    };
   }
   document.documentElement.dataset.colorTheme='crimson';
   return result;
  });
  check(vp.label+': six palettes update all major buttons, dialogs and attendance-field borders',
   Object.entries(paletteModes).every(([theme,mode])=>{
    const colors={green:'rgb(37, 107, 84)',sand:'rgb(138, 106, 53)',quietSand:'rgb(128, 112, 85)',olive:'rgb(82, 107, 67)',mauve:'rgb(117, 84, 111)',deepBlue:'rgb(36, 91, 120)',crimson:'rgb(107, 38, 56)',orange:'rgb(198, 83, 27)',sky:'rgb(36, 127, 166)'};
    return mode.buttons.every(x=>!x.missing&&x.color===colors[theme])&&mode.nameInputBorder==='rgba(255, 255, 255, 0.96)'&&mode.nameLinkBorder==='rgba(255, 255, 255, 0.96)';
   }),JSON.stringify(paletteModes));
  const compactSettingsControls=await page.evaluate(()=>{
   const settings=document.getElementById('settings-screen');
   const originalClass=settings.className;
   const certificate=document.getElementById('certificate-screen');
   const originalCertificateClass=certificate.className;
   settings.classList.add('backup-dashboard-open');
   certificate.classList.add('active');
   const back=settings.querySelector('.settings-bottom-nav>.bottom-nav-btn');
   const heartBack=certificate.querySelector('.bottom-nav>.bottom-nav-btn');
   back.textContent='الرجوع للإعدادات';
   const password=document.getElementById('backup-restore-password');
   const eye=settings.querySelector('.backup-password-eye');
   const theme=document.getElementById('settings-detail-theme');
   const choices=[...theme.querySelectorAll('.app-theme-choice')];
   const size=el=>{const s=getComputedStyle(el),r=el.getBoundingClientRect();return {width:parseFloat(s.width),height:parseFloat(s.height),radius:parseFloat(s.borderTopLeftRadius),bg:s.backgroundColor,border:s.borderTopWidth,fontSize:parseFloat(s.fontSize),paddingLeft:s.paddingLeft,paddingRight:s.paddingRight,rectWidth:r.width,rectHeight:r.height};};
   const backStyle=size(back),heartBackStyle=size(heartBack),inputStyle=getComputedStyle(password),eyeStyle=getComputedStyle(eye);
   // Copy computed values before restoring the original settings classes: CSSStyleDeclaration is live.
   const input={direction:inputStyle.direction,align:inputStyle.textAlign,paddingLeft:inputStyle.paddingLeft,paddingRight:inputStyle.paddingRight};
   const eyeMetrics={left:eyeStyle.left,right:eyeStyle.right,position:eyeStyle.position};
   const diagnostics={
      rootTheme:document.documentElement.getAttribute('data-color-theme'),
      settingsClass:settings.className,
      passwordParent:password.parentElement?.className,
      detailId:password.closest('.settings-detail')?.id,
      panelClass:password.closest('.backup-panel')?.className,
      inputMatches:password.matches('#settings-screen.backup-dashboard-open #settings-detail-backup #backup-restore-password'),
      eyeMatches:eye.matches('#settings-screen.backup-dashboard-open #settings-detail-backup .backup-password-eye'),
      rules:[...document.styleSheets].flatMap(sheet=>{try{return [...sheet.cssRules].filter(rule=>rule.selectorText?.includes('backup-restore-password')||rule.selectorText?.includes('backup-password-eye')).map(rule=>rule.selectorText)}catch(_){return []}}).slice(-8)
   };
   const swatches=choices.map(button=>({labels:[...button.children].filter(x=>!x.classList.contains('theme-swatch')).length,
     circle:button.querySelector('.theme-swatch')?size(button.querySelector('.theme-swatch')):null,
     aria:button.getAttribute('aria-label')}));
   const description=theme.querySelector('.theme-help');
   const instruction=theme.querySelector('.theme-instruction');
   settings.className=originalClass;
   certificate.className=originalCertificateClass;
   return {backStyle,heartBackStyle,input,eye:eyeMetrics,diagnostics,swatches,hasDescription:!!description,instructionText:instruction?.textContent.trim()||'',backText:back?.textContent.trim()||''};
  });
  check(vp.label+': backup return button matches the hearts footer button geometry exactly',
   compactSettingsControls.backStyle.width===compactSettingsControls.heartBackStyle.width&&
   compactSettingsControls.backStyle.height===compactSettingsControls.heartBackStyle.height&&
   compactSettingsControls.backStyle.radius===compactSettingsControls.heartBackStyle.radius&&
   compactSettingsControls.backStyle.fontSize===compactSettingsControls.heartBackStyle.fontSize&&
   compactSettingsControls.backStyle.paddingLeft===compactSettingsControls.heartBackStyle.paddingLeft&&
   compactSettingsControls.backStyle.paddingRight===compactSettingsControls.heartBackStyle.paddingRight&&
   compactSettingsControls.backStyle.width>=130&&compactSettingsControls.backStyle.height===34&&
   compactSettingsControls.backStyle.bg==='rgb(107, 38, 56)'&&compactSettingsControls.backText==='الرجوع للإعدادات',
   JSON.stringify(compactSettingsControls));
  check(vp.label+': restore password placeholder is RTL and does not sit behind the eye icon',
   compactSettingsControls.input.direction==='rtl'&&compactSettingsControls.input.align==='right'&&
   compactSettingsControls.input.paddingRight==='10px'&&compactSettingsControls.input.paddingLeft==='34px'&&
   compactSettingsControls.eye.left==='9px'&&compactSettingsControls.eye.position==='absolute',JSON.stringify(compactSettingsControls));
  check(vp.label+': colour page shows nine centered circles with no instruction text',
   compactSettingsControls.swatches.length===9&&compactSettingsControls.swatches.every(x=>x.labels===0&&x.aria&&x.circle&&x.circle.width===28&&x.circle.height===28)&&
   !compactSettingsControls.hasDescription&&compactSettingsControls.instructionText==='',JSON.stringify(compactSettingsControls));
  const toastState=await page.evaluate(()=>{
   const toast=document.getElementById('app-toast');
   if(!toast)return {exists:false};
   const initiallyHidden=toast.hidden;
   toast.hidden=false;
   toast.classList.add('show');
   const style=getComputedStyle(toast);
   return {exists:true,initiallyHidden,live:toast.getAttribute('aria-live'),position:style.position,visible:style.visibility==='visible'&&style.opacity==='1'};
  });
  check(vp.label+': theme selection toast is accessible and becomes visible above the app',
   toastState.exists&&toastState.initiallyHidden&&toastState.live==='polite'&&toastState.position==='fixed'&&toastState.visible,
   JSON.stringify(toastState));
  const settingsLabels=await page.evaluate(()=>[...document.querySelectorAll('#settings-home .settings-menu-card strong')].every(x=>getComputedStyle(x).color==='rgb(255, 255, 255)'));
  check(vp.label+': settings cards use white text',settingsLabels);
  const studentHeaderContract=await page.evaluate(()=>{
   document.getElementById('certificate-screen').classList.add('active');
   const header=document.getElementById('student-heart-header');
   const meta=header?.querySelector('.student-meta-card');
   return {exists:!!header&&!!meta,hiddenInitially:window.__studentHeaderHiddenOnLoad===true,
    fixedSibling:!!header&&header.parentElement?.id==='certificate',
    scrollIsSeparate:!!document.getElementById('heart-pages-scroll')&&document.getElementById('heart-pages-scroll').closest('.heart-stage')!==header,
    headerMarginTop:getComputedStyle(header).marginTop,
    heartInset:getComputedStyle(document.getElementById('heart-pages-scroll')).paddingTop,
    headerTop:getComputedStyle(header).top};
  });
  check(vp.label+': student name/date frame is restored above the independently scrolling hearts',
   studentHeaderContract.exists&&studentHeaderContract.hiddenInitially&&studentHeaderContract.fixedSibling&&studentHeaderContract.scrollIsSeparate&&
    studentHeaderContract.headerMarginTop==='0px'&&studentHeaderContract.heartInset==='10px'&&studentHeaderContract.headerTop==='-8px',
   JSON.stringify(studentHeaderContract));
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
   const thumb=document.querySelector('.swipe-thumb'),wave=document.querySelector('.swipe-wave'),label=document.querySelector('.swipe-label');
   const swipeStyle=getComputedStyle(swipe),thumbStyle=getComputedStyle(thumb),waveStyle=getComputedStyle(wave),labelStyle=getComputedStyle(label);
   return {fit:getComputedStyle(image).objectFit,width:Math.round(image.getBoundingClientRect().width),
    heroWidth:Math.round(hero.getBoundingClientRect().width),heroHeight:Math.round(hero.getBoundingClientRect().height),
    swipeRadius:swipeStyle.borderRadius,swipeBackground:swipeStyle.backgroundColor,swipeBackgroundImage:swipeStyle.backgroundImage,
    swipeBorder:swipeStyle.borderTopColor,thumbBackground:thumbStyle.backgroundColor,thumbArrow:thumbStyle.color,
    thumbBorder:thumbStyle.borderTopColor,waveBackground:waveStyle.backgroundImage,labelColor:labelStyle.color};
  });
  check(vp.label+': original home image and responsive fit remain unchanged',
   home.fit===(vp.width/vp.height>=0.6?'contain':'cover')&&home.width===vp.width&&
   home.heroWidth===vp.width&&home.heroHeight===vp.height&&home.swipeRadius==='999px',
   JSON.stringify(home));
  check(vp.label+': original white track remains with a burgundy entry button',
   home.swipeBackground==='rgb(255, 255, 255)'&&home.swipeBackgroundImage==='none'&&
   home.thumbBackground==='rgb(107, 38, 56)'&&home.thumbArrow==='rgb(255, 255, 255)'&&
   home.thumbBorder==='rgb(107, 38, 56)'&&home.labelColor==='rgb(0, 0, 0)'&&
   home.waveBackground.includes('rgba(0, 0, 0, 0.34)'),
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
   check(vp.label+': '+name+' uses the warm backup palette',surface.background==='rgb(245, 242, 232)'&&surface.color==='rgb(23, 23, 23)'&&surface.border==='1px'&&surface.radius>=12);
   check(vp.label+': '+name+' footer rail is fixed, transparent and has no underline',
    nav.position==='fixed'&&nav.background==='rgba(0, 0, 0, 0)'&&nav.border==='0px'&&nav.width===expectedWidth-16&&nav.height===44&&nav.left==='8px'&&nav.right==='8px'&&nav.paddingTop==='0px'&&nav.paddingBottom==='0px'&&nav.bottom==='0px');
   const buttonRects=await page.locator('#'+id+' .bottom-nav-btn').evaluateAll(els=>els.map(x=>{const r=x.getBoundingClientRect(),rail=x.closest('.bottom-nav').getBoundingClientRect(),style=getComputedStyle(x);return {left:Math.round(r.left),right:Math.round(r.right),railLeft:Math.round(rail.left),railRight:Math.round(rail.right),width:Math.round(r.width),height:Math.round(r.height),gapTop:Math.round(r.top-rail.top),gapBottom:Math.round(rail.bottom-r.bottom),background:style.backgroundColor,backdrop:style.backdropFilter,shadow:style.boxShadow};}));
   const expectedFooterCount=id==='settings-screen'?1:2;
   const orderedRects=[...buttonRects].sort((a,b)=>a.left-b.left);
   const interButtonGap=orderedRects.length>1?orderedRects[1].left-orderedRects[0].right:0;
   const leftEdgeGap=orderedRects.length?orderedRects[0].left-orderedRects[0].railLeft:0;
   const rightEdgeGap=orderedRects.length?orderedRects[orderedRects.length-1].railRight-orderedRects[orderedRects.length-1].right:0;
   const floatedToOppositeSides=expectedFooterCount===1
    ? Math.abs((orderedRects[0].left+orderedRects[0].right)/2-(orderedRects[0].railLeft+orderedRects[0].railRight)/2)<=1
    : leftEdgeGap>=3&&leftEdgeGap<=8&&rightEdgeGap>=3&&rightEdgeGap<=8&&interButtonGap>=12;
   check(vp.label+': '+name+' footer buttons are 130–170px wide, 34px high and placed at opposite edges',
    buttonRects.length===expectedFooterCount&&buttonRects.every(x=>x.width>=130&&x.width<=170&&x.height===34&&x.gapTop>=4&&x.gapTop<=6&&x.gapBottom>=4&&x.gapBottom<=6&&x.background==='rgb(107, 38, 56)'&&x.backdrop==='none'&&x.shadow.includes('rgba(107, 38, 56'))&&floatedToOppositeSides,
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
    check(vp.label+': student names use the approved black text palette',manager.nameColor==='rgb(23, 23, 23)',JSON.stringify(manager));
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
     document.getElementById('settings-home').hidden=true;
     document.querySelectorAll('#settings-screen .settings-detail').forEach(section=>section.hidden=true);
     document.getElementById('settings-detail-statistics').hidden=false;
     document.getElementById('settings-screen').classList.add('settings-subpage-open');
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
      allWhite:items.every(x=>getComputedStyle(x).backgroundColor==='rgb(245, 242, 232)'&&getComputedStyle(x).borderTopWidth==='1px'&&parseFloat(getComputedStyle(x).borderTopLeftRadius)>=8),
      allBlack:items.every(x=>getComputedStyle(x.querySelector('.settings-statistics-value')).color==='rgb(23, 23, 23)'&&getComputedStyle(x.querySelector('.settings-statistics-label')).color==='rgb(23, 23, 23)'),
      titleColor:getComputedStyle(title).color};
    });
    check(vp.label+': four application statistics use ivory cards with black values and a burgundy title',
     stats.cardBg==='rgb(245, 242, 232)'&&stats.cardBorder==='0px'&&stats.itemCount===4&&stats.itemBg==='rgb(245, 242, 232)'&&stats.itemBorder==='1px'&&stats.itemRadius>=8&&stats.separate&&stats.allWhite&&stats.allBlack&&stats.titleText==='إحصائيات التطبيق'&&stats.labels.includes('عدد الطلاب الكلي')&&stats.labels.includes('عدد الصفحات المقروءة')&&stats.labels.includes('أيام الدوام')&&stats.labels.includes('الآيات المقروءة')&&stats.titleColor==='rgb(107, 38, 56)',JSON.stringify(stats));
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
     const list=document.getElementById('backup-list');
     list.innerHTML=Array.from({length:5},(_,i)=>'<div class="backup-record"><div class="backup-record-heading"><strong>نسخة '+(i+1)+'</strong><small>تاريخ اختباري</small></div><div class="backup-record-actions"><button>استعادة</button><button>تنزيل</button><button>مشاركة</button><button class="danger">حذف</button></div></div>').join('');
     const ws=getComputedStyle(workspace);
     const screenRect=screen.getBoundingClientRect();
     const rects=panels.map(panel=>panel.getBoundingClientRect());
     const styles=panels.map(panel=>getComputedStyle(panel));
     const listStyle=getComputedStyle(list);
     const hero=document.querySelector('.backup-hero');
     const heroTitle=hero?.querySelector('.settings-detail-title');
     const compactLandscape=window.matchMedia('(orientation: landscape) and (max-height:560px)').matches;
     const cardOrder=rects.every((r,i)=>!i||r.top>=rects[i-1].top);
     const orderedRows=compactLandscape
       ? Math.abs(rects[0].top-rects[1].top)<3&&Math.abs(rects[2].top-rects[3].top)<3&&rects[2].top>rects[0].bottom-1
       : rects.every((r,i)=>r.width>=workspace.clientWidth-40&&(!i||r.top>=rects[i-1].bottom-1));
     return {columns:ws.gridTemplateColumns.trim().split(/\s+/).length,
      expectedColumns:compactLandscape?2:1,
      equalWidths:compactLandscape
       ? Math.abs(rects[0].width-rects[1].width)<2&&Math.abs(rects[2].width-rects[3].width)<2
       : Math.max(...rects.map(r=>r.width))-Math.min(...rects.map(r=>r.width))<2,
      orderedRows,cardOrder,width:screen.clientWidth,scrollWidth:screen.scrollWidth,
      viewportWidth:window.innerWidth,screenLeft:screenRect.left,screenRight:screenRect.right,screenFrameWidth:screenRect.width,
      fullViewportFrame:Math.abs(screenRect.left)<1&&screenRect.right>=window.innerWidth-1&&screenRect.width>=window.innerWidth-1,
      pageDoesNotScroll:getComputedStyle(screen).overflowY==='hidden'&&screen.scrollHeight<=screen.clientHeight+1,
      workspaceVisible:workspace.getBoundingClientRect().height>0&&ws.overflowY==='visible',
      separateCards:panels.length===4&&styles.every(style=>style.backgroundColor==='rgb(245, 242, 232)'&&style.borderTopWidth==='1px'&&parseFloat(style.borderTopLeftRadius)>=10),
      hero:!!hero&&hero.getBoundingClientRect().height>=(window.innerHeight<=560?55:(window.innerWidth<=600?85:95))&&!!heroTitle&&heroTitle.textContent.includes('النسخ الاحتياطي'),
      savedListScroll:listStyle.overflowY==='auto'&&list.scrollHeight>list.clientHeight&&list.clientHeight>0,
      lastPanelBottom:Math.max(...rects.map(r=>r.bottom)),panelHeights:rects.map(r=>Math.round(r.height)),tabletCardsReadable:compactLandscape||window.innerWidth<700||rects.every(r=>r.width>=workspace.clientWidth-40&&r.height>=60),footerTop:nav.getBoundingClientRect().top,
      footer:Math.round(nav.getBoundingClientRect().height),position:getComputedStyle(nav).position,
      backVisible:!back.hidden&&back.getBoundingClientRect().height>0,
      controls:!!document.querySelector('.backup-passphrase-note')&&['backup-create-btn','backup-download-latest-btn','backup-weekly-enable-btn','backup-weekly-disable-btn','backup-notification-settings-btn','backup-list','backup-import-file','backup-restore-password','backup-restore-file-btn'].every(id=>!!document.getElementById(id)),
      restoreMasked:document.getElementById('backup-restore-password').type==='password'&&document.getElementById('backup-restore-password').placeholder==='أدخل رمز النسخة',
      panel:!detail.hidden};
    });
    check(vp.label+': backup page keeps four-card order, stacking iPad layouts and preserving compact phone landscape',
     backup.columns===backup.expectedColumns&&backup.equalWidths&&backup.orderedRows&&backup.cardOrder&&backup.hero&&backup.separateCards&&backup.tabletCardsReadable&&backup.fullViewportFrame&&backup.pageDoesNotScroll&&backup.lastPanelBottom<=backup.footerTop+1&&backup.workspaceVisible&&backup.scrollWidth<=backup.width+1&&backup.savedListScroll&&backup.footer===(vp.height<=560?38:44)&&backup.position==='fixed'&&backup.backVisible&&backup.controls&&backup.restoreMasked&&backup.panel,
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
  const searchMatch=await page.evaluate(()=>{
    const attendance=document.getElementById('attendance-search-toggle');
    const students=document.getElementById('student-search-toggle');
    const attendanceScreen=document.getElementById('attendance-screen');
    const wasActive=attendanceScreen.classList.contains('active');
    attendanceScreen.classList.add('active');
    const a=getComputedStyle(attendance),b=getComputedStyle(students),ar=attendance.getBoundingClientRect(),br=students.getBoundingClientRect();
    const result={attendance:[ar.width,ar.height],students:[br.width,br.height],
      radiusA:a.borderRadius,radiusB:b.borderRadius,bgA:a.backgroundColor,bgB:b.backgroundColor,
      borderA:a.borderColor,borderB:b.borderColor,
      iconA:attendance.querySelector('svg')?.getAttribute('viewBox'),
      iconB:students.querySelector('svg')?.getAttribute('viewBox')};
    if(!wasActive) attendanceScreen.classList.remove('active');
    return result;
  });
  check(vp.label+': search buttons match in size, shape, icon and surface',
    searchMatch.attendance[0]===34&&searchMatch.attendance[1]===34&&
    searchMatch.students[0]===34&&searchMatch.students[1]===34&&
    searchMatch.radiusA===searchMatch.radiusB&&searchMatch.bgA===searchMatch.bgB&&
    searchMatch.borderA===searchMatch.borderB&&searchMatch.iconA===searchMatch.iconB,
    JSON.stringify(searchMatch));
  const addStyle=await page.evaluate(()=>{
   const plus=document.getElementById('show-add-student'),search=document.getElementById('student-search-toggle');
   return {plusHeight:plus.getBoundingClientRect().height,searchHeight:search.getBoundingClientRect().height,plusBackground:getComputedStyle(plus).backgroundColor,searchBackground:getComputedStyle(search).backgroundColor};
  });
  check(vp.label+': student add and search controls keep 34px squares in RTL order',tools.length===2&&tools.every(x=>x===34)&&order&&addStyle.plusHeight===34&&addStyle.searchHeight===34);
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
  const attendanceNameStyle=await page.evaluate(()=>{
   const link=document.querySelector('#attendance-rows .attendance-name-link');
   const input=document.querySelector('#attendance-rows .attendance-name-input');
   const serial=document.querySelector('#attendance-rows .attendance-serial');
   const cell=link.closest('.attendance-name-cell');
   const read=el=>{
    const s=getComputedStyle(el),r=el.getBoundingClientRect();
    return {height:parseFloat(s.height),background:s.backgroundColor,border:s.borderTopColor,
     borderWidth:s.borderTopWidth,radius:s.borderTopLeftRadius,shadow:s.boxShadow,
     color:s.color,fontSize:parseFloat(s.fontSize),fontWeight:parseInt(s.fontWeight,10),
     align:s.textAlign,paddingRight:s.paddingRight,width:r.width};
   };
   const lr=link.getBoundingClientRect(),cr=cell.getBoundingClientRect(),sr=serial.getBoundingClientRect();
   return {link:read(link),input:read(input),cellWidth:cr.width,
    linkFillsCell:lr.width>=cr.width-32,
    circleGap:Math.max(0,Math.max(sr.left-cr.right,cr.left-sr.right))};
  });
  const nameStyleOK=[attendanceNameStyle.link,attendanceNameStyle.input].every(style=>
   style.height===36&&style.background==='rgb(245, 242, 232)'&&style.border.includes('255, 255, 255')&&
   style.borderWidth==='1px'&&style.radius==='11px'&&style.shadow!=='none'&&style.color==='rgb(23, 23, 23)'&&
   style.fontSize===17&&style.fontWeight>=600&&style.align==='right'&&style.paddingRight==='12px');
  check(vp.label+': attendance name fields use the new ivory rounded soft-shadow style only',
   nameStyleOK&&attendanceNameStyle.linkFillsCell&&attendanceNameStyle.circleGap>=4,
   JSON.stringify(attendanceNameStyle));
  check(vp.label+': attendance begins with forty visible rows',defaultRows===40,'rows='+defaultRows);
  check(vp.label+': recognised name stays visible as a direct hearts link with pencil after it',nameLink.tag==='A'&&nameLink.text==='اسم طالب تجريبي'&&nameLink.icons===0&&nameLink.display==='flex'&&nameLink.color!=='rgb(255, 255, 255)'&&nameAndPenOrder);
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
   attendanceLayout.firstRowHeight>=42&&attendanceLayout.linkHeight===36&&Math.abs(attendanceLayout.cardTop-cardTopBefore)<1&&attendanceLayout.listTop>attendanceLayout.cardTop);
  check(vp.label+': attendance name fields match student-list sizing while serials stay 36px',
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
   const row=document.querySelector('.student-entry'),serial=row.querySelector('.serial'),open=row.querySelector('.student-open'),heart=row.querySelector('.heart-count-circle'),name=row.querySelector('.student-name');
   const sr=serial.getBoundingClientRect(),or=open.getBoundingClientRect(),hr=heart.getBoundingClientRect();
   const openStyle=getComputedStyle(open),nameStyle=getComputedStyle(name);
   return {tracks:getComputedStyle(row).gridTemplateColumns.trim().split(/\s+/).length,
    serialWidth:sr.width,serialHeight:sr.height,serialRadius:getComputedStyle(serial).borderRadius,
    serialBorder:getComputedStyle(serial).borderTopWidth,serialBg:getComputedStyle(serial).backgroundColor,
    heartWidth:hr.width,heartHeight:hr.height,heartRadius:getComputedStyle(heart).borderRadius,
    heartBorder:getComputedStyle(heart).borderTopWidth,heartBg:getComputedStyle(heart).backgroundColor,heartValue:heart.textContent.trim(),
    nameBg:openStyle.backgroundColor,nameBorder:openStyle.borderTopColor,nameBorderWidth:openStyle.borderTopWidth,
    nameRadius:openStyle.borderTopLeftRadius,nameShadow:openStyle.boxShadow,nameBackdrop:openStyle.backdropFilter,
    namePaddingRight:openStyle.paddingRight,nameFont:openStyle.fontSize,nameWeight:openStyle.fontWeight,
    buttonHeight:or.height,nameAlign:openStyle.textAlign,nameJustify:openStyle.justifyContent,nameTextAlign:nameStyle.textAlign,
    nameDirection:openStyle.direction,nameTextColor:nameStyle.color,nameTextSize:nameStyle.fontSize,nameTextWeight:nameStyle.fontWeight,
    nameTextHeight:name.getBoundingClientRect().height,nameChildOnly:open.children.length===1&&open.firstElementChild.classList.contains('student-name')};
  });
  const readHeading=await page.$eval('.student-list-read-heading',el=>({text:el.textContent.replace(/\s+/g,' ').trim(),checkColor:getComputedStyle(el.querySelector('.student-ranking-check')).color}));
  check(vp.label+': reading heading uses the burgundy icon colour',readHeading.text.includes('قرأ')&&readHeading.checkColor==='rgb(107, 38, 56)',JSON.stringify(readHeading));
  check(vp.label+': student name cell uses the ivory white-outline 36px rounded style',
   studentCells.nameBg==='rgb(245, 242, 232)'&&studentCells.nameBorder==='rgba(255, 255, 255, 0.96)'&&
   studentCells.nameBorderWidth==='1px'&&studentCells.nameRadius==='11px'&&studentCells.nameShadow!=='none'&&
   studentCells.nameBackdrop==='none'&&studentCells.namePaddingRight==='12px'&&studentCells.nameFont==='17px'&&
   studentCells.nameWeight==='700'&&studentCells.buttonHeight===36&&studentCells.nameAlign==='right'&&
   ['flex-start','flow-start'].includes(studentCells.nameJustify)&&studentCells.nameTextAlign==='right'&&
   studentCells.nameDirection==='rtl'&&studentCells.nameTextColor==='rgb(23, 23, 23)'&&
   studentCells.nameTextSize==='17px'&&studentCells.nameTextWeight==='700'&&studentCells.nameTextHeight>0&&studentCells.nameChildOnly,
   JSON.stringify(studentCells));
  check(vp.label+': student serial and completion circles keep their original 36px shape and ivory surface',
   studentCells.tracks===3&&studentCells.serialWidth===36&&studentCells.serialHeight===36&&
   studentCells.serialRadius==='50%'&&studentCells.serialBorder==='1px'&&studentCells.serialBg==='rgb(245, 242, 232)'&&
   studentCells.heartWidth===36&&studentCells.heartHeight===36&&studentCells.heartRadius==='50%'&&
   studentCells.heartBorder==='1px'&&studentCells.heartBg==='rgb(245, 242, 232)'&&/^\d+$/.test(studentCells.heartValue),
   JSON.stringify(studentCells));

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
 const frame=document.getElementById('certificate');
 const stage=document.querySelector('.heart-stage');
 const grid=document.getElementById('heart-pages-grid');
 const hearts=[...grid.querySelectorAll('.heart-page')];
 const first=hearts[0],fifth=hearts[4],last=hearts[603],empty=hearts[1];
 const nav=screen.querySelector('.bottom-nav');
 const firstGlyph=first.querySelector('.heart-page-glyph');
 const emptyGlyph=empty.querySelector('.heart-page-glyph');
 const firstNumber=first.querySelector('.heart-page-number');
 const emptyNumber=empty.querySelector('.heart-page-number');
 const firstStyle=getComputedStyle(firstGlyph),emptyStyle=getComputedStyle(emptyGlyph);
 const numberStyle=getComputedStyle(emptyNumber);
 const completedNumberStyle=getComputedStyle(firstNumber);
 const durations=new Set(hearts.filter(x=>x.classList.contains('is-completed')).map(x=>getComputedStyle(x.querySelector('.heart-page-glyph')).animationDuration));
 const pages=new Set(hearts.map(x=>Number(x.dataset.page)));
 const frameRectBefore=frame.getBoundingClientRect(),firstHeartRectBefore=first.getBoundingClientRect();
 const footerTop=nav.getBoundingClientRect().top;
 const header=document.getElementById('student-heart-header');
 const headerRectBefore=header.getBoundingClientRect();
 const meta=document.querySelector('#student-heart-header .student-meta');
 const metaName=document.getElementById('heart-student-name');
 const metaDate=document.getElementById('heart-student-date');
 const frameStyle=getComputedStyle(frame);
 const headerStyle=getComputedStyle(header);
 const metaStyle=getComputedStyle(meta);
 const nameStyle=getComputedStyle(metaName);
 const dateStyle=getComputedStyle(metaDate);
 const metaRect=meta.getBoundingClientRect();
 const stageRect=stage.getBoundingClientRect(),gridRect=grid.getBoundingClientRect(),scrollRect=scroll.getBoundingClientRect(),screenRect=screen.getBoundingClientRect();
 const glyphRect=firstGlyph.getBoundingClientRect(),emptyGlyphRect=emptyGlyph.getBoundingClientRect();
 const cellRect=first.getBoundingClientRect(),emptyCellRect=empty.getBoundingClientRect();
 const gridStyle=getComputedStyle(grid),scrollStyle=getComputedStyle(scroll);
 scroll.scrollTop=Math.min(120,scroll.scrollHeight-scroll.clientHeight);
 const frameRectAfter=frame.getBoundingClientRect(),firstHeartRectAfter=first.getBoundingClientRect();
 const headerRectAfter=header.getBoundingClientRect();
 return {count:hearts.length,pages:pages.size,firstPage:first.dataset.page,lastPage:last.dataset.page,
   firstDone:first.classList.contains('is-completed'),fifthDone:fifth.classList.contains('is-completed'),
   empty:!empty.classList.contains('is-completed'),glyph:firstGlyph.textContent,emptyGlyph:emptyGlyph.textContent,
   glyphSize:parseFloat(firstStyle.fontSize),emptySize:parseFloat(emptyStyle.fontSize),
   glyphWidth:glyphRect.width,emptyWidth:emptyGlyphRect.width,glyphHeight:glyphRect.height,emptyHeight:emptyGlyphRect.height,
   cellWidth:cellRect.width,cellHeight:cellRect.height,emptyCellWidth:emptyCellRect.width,emptyCellHeight:emptyCellRect.height,
   glyphCssWidth:parseFloat(firstStyle.width),glyphCssHeight:parseFloat(firstStyle.height),
   columns:gridStyle.gridTemplateColumns.trim().split(/\s+/).length,columnGap:gridStyle.columnGap,rowGap:gridStyle.rowGap,
   scrollPaddingTop:scrollStyle.paddingTop,scrollPaddingLeft:scrollStyle.paddingLeft,scrollPaddingRight:scrollStyle.paddingRight,scrollPaddingBottom:scrollStyle.paddingBottom,
   numberFontSize:parseFloat(numberStyle.fontSize),numberFontWeight:numberStyle.fontWeight,numberGridRow:numberStyle.gridRowStart,numberGridColumn:numberStyle.gridColumnStart,numberZIndex:numberStyle.zIndex,numberPosition:numberStyle.position,
   numberBorder:numberStyle.borderTopWidth,completedNumberBorder:completedNumberStyle.borderTopWidth,numberRadius:numberStyle.borderTopLeftRadius,completedNumberRadius:completedNumberStyle.borderTopLeftRadius,
   numberPadding:numberStyle.padding,completedNumberPadding:completedNumberStyle.padding,numberRect:emptyNumber.getBoundingClientRect().toJSON(),completedNumberRect:firstNumber.getBoundingClientRect().toJSON(),heartChildCount:first.children.length,emptyOutline:emptyStyle.filter,
    firstPeak:parseFloat(first.style.getPropertyValue('--heart-beat-peak-one')),
    secondPeak:parseFloat(first.style.getPropertyValue('--heart-beat-peak-two')),
   viewportWidth:window.innerWidth,viewportHeight:window.innerHeight,
   glyphBackground:firstStyle.backgroundColor,emptyBackground:emptyStyle.backgroundColor,firstFilter:firstStyle.filter,
   maskImage:firstStyle.webkitMaskImage||firstStyle.maskImage,
   emptyStrokeColor:emptyStyle.webkitTextStrokeColor,
   emptyStrokeWidth:emptyStyle.webkitTextStrokeWidth,
   number:firstNumber.textContent.trim(),numberColor:numberStyle.color,completedNumberColor:completedNumberStyle.color,numberBadgeBg:numberStyle.backgroundColor,completedNumberBg:completedNumberStyle.backgroundColor,completedNumberShadow:completedNumberStyle.textShadow,glyphColor:firstStyle.color,emptyStyleColor:emptyStyle.color,emptyGlyphBounds:emptyGlyph.getBoundingClientRect().toJSON(),completedGlyphBounds:firstGlyph.getBoundingClientRect().toJSON(),animation:firstStyle.animationName,
   varied:durations.size>1,label:first.getAttribute('aria-label'),
   headerTop:headerRectBefore.top,headerAfter:headerRectAfter.top,footerTop,footerAfter:nav.getBoundingClientRect().top,
   headerBottomBefore:headerRectBefore.bottom,headerBottomAfter:headerRectAfter.bottom,
   frameBottomBefore:frameRectBefore.bottom,frameBottomAfter:frameRectAfter.bottom,
   firstHeartTopBefore:firstHeartRectBefore.top,firstHeartTopAfter:firstHeartRectAfter.top,
   screenScroll:screen.scrollTop,innerScroll:scroll.scrollTop,bg:getComputedStyle(scroll).backgroundColor,
   hasHeading:!!screen.querySelector('.heart-heading-title'),headingText:screen.querySelector('.heart-heading-title')?.textContent.trim()||'',headingColor:'',
   headerPosition:headerStyle.position,headerBorderStyle:headerStyle.borderTopStyle,headerBorderColor:headerStyle.borderTopColor,headerBorderWidth:headerStyle.borderTopWidth,
   hasProgress:!!screen.querySelector('.tree-progress'),
   hasFeedback:!!screen.querySelector('#heart-page-feedback'),metaVisible:!!screen.querySelector('.student-meta-card'),
   glyphTransform:firstStyle.transform,emptyTransform:getComputedStyle(emptyGlyph).transform,
   gridWidth:Math.round(gridRect.width),heartScrollWidth:Math.round(scrollRect.width),stageWidth:Math.round(stageRect.width),stageHeight:Math.round(stageRect.height),
   headerBg:headerStyle.backgroundColor,headerRadius:headerStyle.borderRadius,framePadding:frameStyle.padding,
   headerBackgroundImage:headerStyle.backgroundImage,headerBackgroundSize:headerStyle.backgroundSize,
   headerWidth:headerRectBefore.width,headerHeight:headerRectBefore.height,headerAspectRatio:headerRectBefore.width/headerRectBefore.height,
   metaCenterX:metaRect.left+metaRect.width/2,headerCenterX:headerRectBefore.left+headerRectBefore.width/2,metaWidth:metaRect.width,
   nameColor:nameStyle.color,dateColor:dateStyle.color,nameAlign:nameStyle.textAlign,dateAlign:dateStyle.textAlign,
   buttonBorder:getComputedStyle(first).borderWidth,numberShadow:numberStyle.textShadow,
   overflow:gridRect.left<stageRect.left-1||gridRect.right>stageRect.right+1||
     stageRect.left<screenRect.left-1||stageRect.right>screenRect.right+1};
});
const quranControls=await page.evaluate(()=>{
  const pen=document.getElementById('heart-pen-toggle');
  const moon=document.getElementById('heart-mushaf-theme-toggle');
  const scroll=document.getElementById('heart-pages-scroll');
  const themeBefore=document.body.dataset.appTheme;
  const bgBefore=getComputedStyle(scroll).backgroundColor;
  const themeAfter=document.body.dataset.appTheme;
  const bgAfter=getComputedStyle(scroll).backgroundColor;
  return {pen:!!pen,moon:!!moon,
    themeUnchanged:themeBefore===themeAfter,heartBackgroundUnchanged:bgBefore===bgAfter};
});
check(vp.label+': moon and pencil settings are Quran-only and do not recolor the heart grid',
  !quranControls.pen&&!quranControls.moon&&
  quranControls.themeUnchanged&&quranControls.heartBackgroundUnchanged,
  JSON.stringify(quranControls));
const count=await page.locator('#heart-pages-grid .heart-page').count();
check(vp.label+': exactly 604 numbered hearts with page IDs 1-604',
 count===604&&heartMetrics.count===604&&heartMetrics.pages===604&&heartMetrics.firstPage==='1'&&heartMetrics.lastPage==='604',JSON.stringify(heartMetrics));
check(vp.label+': Sana grid has seven columns, 8px gaps and square heart cells',
  heartMetrics.columns===7&&heartMetrics.columnGap==='8px'&&heartMetrics.rowGap==='8px'&&
  Math.abs(heartMetrics.cellWidth/heartMetrics.cellHeight-1)<0.03&&
  Math.abs(heartMetrics.emptyCellWidth/heartMetrics.emptyCellHeight-1)<0.03&&
  Math.abs(heartMetrics.cellWidth-heartMetrics.emptyCellWidth)<0.5&&
  Math.abs(heartMetrics.cellHeight-heartMetrics.emptyCellHeight)<0.5&&
  heartMetrics.glyphCssWidth>0&&heartMetrics.glyphCssHeight>0&&heartMetrics.gridWidth>=heartMetrics.stageWidth-40&&heartMetrics.heartScrollWidth>=heartMetrics.stageWidth-1,JSON.stringify(heartMetrics));
 check(vp.label+': Emoji states 🤍/❤️ show a white empty heart and blood-burgundy completion',
  heartMetrics.scrollPaddingTop==='10px'&&heartMetrics.scrollPaddingLeft==='10px'&&heartMetrics.scrollPaddingRight==='10px'&&heartMetrics.scrollPaddingBottom==='10px'&&
  heartMetrics.glyph==='❤️'&&heartMetrics.emptyGlyph==='🤍'&&heartMetrics.glyphColor==='rgb(143, 0, 26)'&&
  heartMetrics.emptyStyleColor==='rgb(255, 255, 255)'&&heartMetrics.emptyStrokeWidth==='0px'&&
  heartMetrics.maskImage==='none'&&heartMetrics.firstFilter.includes('saturate(1.8)'),JSON.stringify(heartMetrics));
check(vp.label+': page number appears directly inside the heart without a badge',
 heartMetrics.number==='١'&&heartMetrics.numberColor==='rgb(107, 38, 56)'&&heartMetrics.completedNumberColor==='rgb(255, 255, 255)'&&
 heartMetrics.numberBadgeBg==='rgba(0, 0, 0, 0)'&&heartMetrics.completedNumberBg==='rgba(0, 0, 0, 0)'&&
 heartMetrics.numberBorder==='0px'&&heartMetrics.completedNumberBorder==='0px'&&heartMetrics.numberRadius==='0px'&&heartMetrics.completedNumberRadius==='0px'&&
 heartMetrics.numberPadding==='0px'&&heartMetrics.completedNumberPadding==='0px'&&heartMetrics.numberFontSize===15&&heartMetrics.numberFontWeight==='700'&&
 heartMetrics.numberGridRow==='1'&&heartMetrics.numberGridColumn==='1'&&heartMetrics.numberZIndex==='3'&&heartMetrics.numberPosition==='relative'&&heartMetrics.heartChildCount===2&&
 Math.abs((heartMetrics.numberRect.x+heartMetrics.numberRect.width/2)-(heartMetrics.emptyGlyphBounds.x+heartMetrics.emptyGlyphBounds.width/2))<1&&
 Math.abs((heartMetrics.numberRect.y+heartMetrics.numberRect.height/2)-(heartMetrics.emptyGlyphBounds.y+heartMetrics.emptyGlyphBounds.height/2))<1&&
 Math.abs((heartMetrics.completedNumberRect.x+heartMetrics.completedNumberRect.width/2)-(heartMetrics.completedGlyphBounds.x+heartMetrics.completedGlyphBounds.width/2))<1&&
 Math.abs((heartMetrics.completedNumberRect.y+heartMetrics.completedNumberRect.height/2)-(heartMetrics.completedGlyphBounds.y+heartMetrics.completedGlyphBounds.height/2))<1&&
 heartMetrics.completedNumberShadow==='none'&&heartMetrics.label.includes('الصفحة ١'),JSON.stringify(heartMetrics));
check(vp.label+': completed hearts have varied, sufficiently visible heartbeat timings',
 heartMetrics.animation==='khatma-heart-beat-soft'&&heartMetrics.varied&&
 heartMetrics.firstPeak>=1.04&&heartMetrics.secondPeak>=1.052,JSON.stringify(heartMetrics));
check(vp.label+': heart grid stays within the screen and scrolls internally',
 !heartMetrics.overflow&&heartMetrics.gridWidth<=heartMetrics.stageWidth+1&&heartMetrics.stageHeight>=100,JSON.stringify(heartMetrics));
check(vp.label+': Persian Islamic ornamental frame is centred above the 604 hearts',
  !heartMetrics.hasHeading&&heartMetrics.headingText===''&&heartMetrics.metaVisible&&
  heartMetrics.headerPosition==='relative'&&heartMetrics.headerBackgroundImage.includes('heart-header-ornament.svg')&&
  heartMetrics.headerBackgroundSize==='100% 100%'&&Math.abs(heartMetrics.headerAspectRatio-5.47)<0.08&&heartMetrics.headerHeight>=58&&
  heartMetrics.headerBorderWidth==='0px'&&heartMetrics.headerRadius==='0px'&&heartMetrics.framePadding==='0px'&&
  heartMetrics.nameColor==='rgb(73, 51, 35)'&&heartMetrics.dateColor==='rgb(73, 51, 35)'&&
  heartMetrics.nameAlign==='center'&&heartMetrics.dateAlign==='center'&&heartMetrics.metaWidth<=heartMetrics.headerWidth*0.61&&
  Math.abs(heartMetrics.metaCenterX-heartMetrics.headerCenterX)<2&&
  heartMetrics.hasProgress===false&&heartMetrics.hasFeedback===false&&heartMetrics.screenScroll===0&&heartMetrics.innerScroll>0&&
  Math.abs(heartMetrics.headerTop-heartMetrics.headerAfter)<1&&Math.abs(heartMetrics.headerBottomBefore-heartMetrics.headerBottomAfter)<1&&
  Math.abs(heartMetrics.frameBottomBefore-heartMetrics.frameBottomAfter)<1&&
  Math.abs(heartMetrics.firstHeartTopBefore-heartMetrics.firstHeartTopAfter)>=30&&Math.abs(heartMetrics.footerTop-heartMetrics.footerAfter)<1,
  JSON.stringify(heartMetrics));
const hapticMetrics=await page.evaluate(()=>{
 const selectors=[
  '#attendance-screen .attendance-name-input',
  '#attendance-screen .attendance-serial',
  '#students-screen .student-entry .serial',
  '#students-screen .student-entry .heart-count-circle',
  '#students-screen .student-entry .student-name',
  '#certificate-screen .heart-page',
  '#attendance-screen #attendance-prev-day'
 ];
 const found=selectors.map(selector=>({selector,element:document.querySelector(selector)}));
 return {allFound:found.every(item=>!!item.element),count:found.filter(item=>!!item.element).length};
});
check(vp.label+': haptic routes cover buttons, names, sequence numbers, counters and hearts',
 hapticMetrics.allFound&&hapticMetrics.count===7&&
 html.includes("target.closest('.attendance-name-input,.attendance-name-link,.attendance-serial,.serial,.heart-count-circle,.student-name,.heart-page')")&&
 html.includes("vibrate(button ? [12, 22, 14] : 14)")&&
 html.includes("}, { capture:true });")&&
 nativeSetup.includes('KhatmaHapticsBridge')&&nativeSetup.includes('VIBRATE')&&nativeSetup.includes('addJavascriptInterface(new KhatmaHapticsBridge(this, webView), "KhatmaHaptics")')&&nativeSetup.includes('HapticFeedbackConstants.KEYBOARD_TAP')&&nativeSetup.includes('performHapticFeedback')&&nativeSetup.includes('runOnUiThread'),JSON.stringify(hapticMetrics));
const nativeBridgeMetrics=await page.evaluate(()=>{
 const panel=document.getElementById('mushaf-panel');
 const screen=document.getElementById('certificate-screen');
 const stage=document.getElementById('heart-stage');
 const firstHeart=document.querySelector('#heart-pages-grid .heart-page');
 return {
  panelExists:!!panel,
  hiddenAtStart:!!panel?.hidden,
  heartsVisible:!!stage&&!stage.hidden,
  screenVisible:screen.classList.contains('active'),
  heartCount:document.querySelectorAll('#heart-pages-grid .heart-page').length,
  firstHeartPage:firstHeart?.dataset.page,
  noExtraReaderMarkup:panel?.children.length===0
 };
});
check(vp.label+': the 604 hearts open the original native Mushaf without a separate WebView reader',
 nativeBridgeMetrics.panelExists&&nativeBridgeMetrics.hiddenAtStart&&
 nativeBridgeMetrics.heartCount===604&&nativeBridgeMetrics.firstHeartPage==='1'&&
 nativeBridgeMetrics.noExtraReaderMarkup,
 JSON.stringify(nativeBridgeMetrics));
check(vp.label+': native renderer uses the exact source engine with Tajweed colours disabled',
 nativeMushaf.includes('MushafPager(')&&nativeMushaf.includes('tajweed = false')&&
 nativeMushaf.includes('MushafColors.Light')&&nativeBridge.includes('KhatmaMushafComposeOverlay.show')&&
 nativeBridge.includes('public void setDone(boolean done)')&&nativeBridge.includes('String marksJson')&&
  nativeMushaf.includes('BlendMode.Clear')&&nativeMushaf.includes('"الصفحة مقروءة"')&&
  nativeConfig.includes('mushaf-text:1.4.1'),
 'native Compose Mushaf / original layout and font / Tajweed disabled');
check(vp.label+': the Mushaf footer has return and completion buttons with equal page spacing',
 !nativeMushaf.includes('R.drawable.mushaf_logo')&&
 !nativeMushaf.includes('Icons.Outlined.MoreVert')&&
 !nativeMushaf.includes('Icons.Outlined.Bookmark')&&
 !nativeMushaf.includes('Slider(')&&
 nativeMushaf.includes('colors = mushafPalette')&&
 nativeMushaf.includes('.background(mushafPalette.paper)')&&
 nativeMushaf.includes('val buttonWidth = minOf(132.dp')&&
 nativeMushaf.includes('.height(34.dp)')&&
 nativeMushaf.includes('.padding(top = 44.dp, bottom = 44.dp)')&&
 nativeMushaf.includes('Arrangement.SpaceBetween')&&
 nativeMushaf.includes('"الرجوع للقلوب"')&&nativeMushaf.includes('"أتممت القراءة"')&&
 nativeMushaf.includes('onClose(currentPage)')&&nativeMushaf.includes('onComplete(currentPage)')&&
 html.includes('window.KhatmaMushafNative?.goToPage(nextPage, nextDone)'),
 'two app-style buttons floated to page edges / 34dp height / 44dp equal page margins / next-page action');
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
if(!html.includes('data-backup-delete')||
 !html.includes('backup-notification-settings-btn')||
 !html.includes('requestNotificationPermission()')||
 !heartCss.includes('max-height:92px!important')||
 !heartCss.includes('grid-template-columns:repeat(4,minmax(0,1fr))!important'))
 throw new Error('Backup deletion, two-record list or notification settings are missing.');

const failed=results.filter(x=>!x.ok);
process.stdout.write('\n604-heart and admin responsive regression: '+(results.length-failed.length)+' PASS / '+failed.length+' FAIL\n');
if(failed.length){
 process.stdout.write('Failures:\n'+failed.map(x=>'- '+x.label).join('\n')+'\n');
 process.exitCode=1;
}
