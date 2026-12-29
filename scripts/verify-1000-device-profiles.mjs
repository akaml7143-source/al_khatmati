import { readFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';

const root=resolve(dirname(fileURLToPath(import.meta.url)),'..');
const html=await readFile(resolve(root,'www/index.html'),'utf8');
const css=await readFile(resolve(root,'www/assets/design-system.css'),'utf8');
const heartCss=await readFile(resolve(root,'www/assets/heart-backup-ui.css'),'utf8');
const markup=html.replace(/<script\\b[\\s\\S]*?<\\/script>/gi,'').replace(/<link\\b[^>]*>/gi,'');
const dprs=[1,1.25,1.5,2,2.625,3,3.5,4];

function makeProfile(index){
  const n=index%500;
  const density=dprs[Math.floor(index/125)];
  if(index<500){
    const width=240+((n*53)%1400);
    const height=Math.max(width+120,520+((n*97)%2700));
    return {index,width,height,density,orientation:'portrait'};
  }
  const height=240+((n*47)%1200);
  const width=Math.max(height+120,720+((n*83)%3200));
  return {index,width,height,density,orientation:'landscape'};
}

const profiles=Array.from({length:1000},(_,i)=>makeProfile(i));
const unique=new Set(profiles.map(p=>p.width+'x'+p.height+'@'+p.density));
if(profiles.length!==1000||unique.size!==1000)throw new Error('The 1000 screen profiles are not all distinct.');
const results=[];
const failures=[];
const browser=await chromium.launch({headless:true,args:['--no-sandbox']});
let completed=0;
try{
  for(let batch=0;batch<dprs.length;batch++){
    const density=dprs[batch];
    const page=await browser.newPage({
      viewport:{width:393,height:852},
      deviceScaleFactor:density,
      isMobile:true,
      hasTouch:true,
      locale:'ar-IQ',
      colorScheme:'light'
    });
    await page.setContent(markup,{waitUntil:'domcontentloaded'});
    await page.addStyleTag({content:css+'\\n'+heartCss});
    await page.evaluate(()=>{
      document.body.dataset.appTheme='white';
      document.querySelectorAll('.screen').forEach(screen=>screen.classList.remove('active'));
      document.getElementById('certificate-screen').classList.add('active');
      const grid=document.getElementById('heart-pages-grid');
      const fragment=document.createDocumentFragment();
      const digits='٠١٢٣٤٥٦٧٨٩';
      for(let page=1;page<=604;page++){
        const done=page===1||page===5;
        const heart=document.createElement('button');
        heart.type='button';
        heart.className='heart-page'+(done?' is-completed':'');
        heart.dataset.page=String(page);
        heart.setAttribute('aria-pressed',String(done));
        heart.setAttribute('aria-label','الصفحة '+String(page).replace(/[0-9]/g,d=>digits[Number(d)]));
        heart.style.setProperty('--heart-beat-duration',(2.1+(page%11)*0.21).toFixed(2)+'s');
        heart.style.setProperty('--heart-beat-delay',(-((page%13)*0.19)).toFixed(2)+'s');
        const glyph=document.createElement('span');
        glyph.className='heart-page-glyph';
        glyph.setAttribute('aria-hidden','true');
        glyph.textContent='♥';
        const number=document.createElement('span');
        number.className='heart-page-number';
        number.setAttribute('aria-hidden','true');
        number.textContent=String(page).replace(/[0-9]/g,d=>digits[Number(d)]);
        heart.append(glyph,number);
        fragment.append(heart);
      }
      grid.replaceChildren(fragment);
    });

    for(let local=0;local<125;local++){
      const profile=profiles[batch*125+local];
      await page.setViewportSize({width:profile.width,height:profile.height});
      const metrics=await page.evaluate(()=>{
        const screen=document.getElementById('certificate-screen');
        const stage=document.getElementById('heart-stage');
        const scroll=document.getElementById('heart-pages-scroll');
        const grid=document.getElementById('heart-pages-grid');
        const hearts=grid.querySelectorAll('.heart-page');
        const first=hearts[0],empty=hearts[1];
        const firstGlyph=first.querySelector('.heart-page-glyph');
        const emptyGlyph=empty.querySelector('.heart-page-glyph');
        const firstNumber=first.querySelector('.heart-page-number');
        const emptyNumber=empty.querySelector('.heart-page-number');
        const cell=first.getBoundingClientRect();
        const emptyCell=empty.getBoundingClientRect();
        const stageRect=stage.getBoundingClientRect();
        const gridRect=grid.getBoundingClientRect();
        const screenRect=screen.getBoundingClientRect();
        const headerRect=screen.querySelector('.certificate-sticky-header').getBoundingClientRect();
        const footerRect=screen.querySelector('.bottom-nav').getBoundingClientRect();
        const gridStyle=getComputedStyle(grid);
        const completedStyle=getComputedStyle(firstGlyph);
        const emptyStyle=getComputedStyle(emptyGlyph);
        const emptyNumberStyle=getComputedStyle(emptyNumber);
        const completedNumberStyle=getComputedStyle(firstNumber);
        return {
          count:hearts.length,
          columns:gridStyle.gridTemplateColumns.trim().split(/\\s+/).length,
          gap:gridStyle.columnGap,
          rowGap:gridStyle.rowGap,
          cellWidth:cell.width,
          cellHeight:cell.height,
          emptyWidth:emptyCell.width,
          emptyHeight:emptyCell.height,
          completedColor:completedStyle.backgroundColor,
          emptyColor:emptyStyle.backgroundColor,
          emptyOutline:emptyStyle.filter,
          completedNumberColor:completedNumberStyle.color,
          emptyNumberColor:emptyNumberStyle.color,
          heartbeat:completedStyle.animationName,
          dpr:window.devicePixelRatio,
          orientation:window.matchMedia('(orientation: portrait)').matches?'portrait':'landscape',
          viewportWidth:window.innerWidth,
          viewportHeight:window.innerHeight,
          docWidth:document.documentElement.scrollWidth,
          screenWidth:screenRect.width,
          screenHeight:screenRect.height,
          stageLeft:stageRect.left,
          stageRight:stageRect.right,
          gridLeft:gridRect.left,
          gridRight:gridRect.right,
          scrollClientWidth:scroll.clientWidth,
          scrollWidth:scroll.scrollWidth,
          headerLeft:headerRect.left,
          headerRight:headerRect.right,
          footerLeft:footerRect.left,
          footerRight:footerRect.right,
          footerBottom:footerRect.bottom
        };
      });
      const checks=[
        metrics.count===604,
        metrics.columns===7,
        metrics.gap==='8px'&&metrics.rowGap==='8px',
        Math.abs(metrics.cellWidth/metrics.cellHeight-1)<0.03,
        Math.abs(metrics.emptyWidth/metrics.emptyHeight-1)<0.03,
        metrics.cellWidth>0&&metrics.cellHeight>0,
        metrics.completedColor==='rgb(139, 0, 0)',
        metrics.emptyColor==='rgb(255, 255, 255)',
        metrics.emptyOutline.includes('227, 225, 216'),
        metrics.completedNumberColor==='rgb(255, 255, 255)',
        metrics.emptyNumberColor==='rgb(29, 29, 27)',
        metrics.heartbeat==='khatma-heart-beat-soft',
        Math.abs(metrics.dpr-density)<0.001,
        metrics.orientation===profile.orientation,
        metrics.docWidth<=metrics.viewportWidth+1,
        metrics.gridLeft>=metrics.stageLeft-1&&metrics.gridRight<=metrics.stageRight+1,
        metrics.scrollWidth<=metrics.scrollClientWidth+1,
        metrics.headerLeft>=-1&&metrics.headerRight<=metrics.viewportWidth+1,
        metrics.footerLeft>=-1&&metrics.footerRight<=metrics.viewportWidth+1,
        metrics.footerBottom<=metrics.screenHeight+1
      ];
      const ok=checks.every(Boolean);
      completed++;
      if(!ok&&failures.length<50)failures.push({profile,metrics,failedChecks:checks.map((v,i)=>v?null:i).filter(v=>v!==null)});
    }
    await page.close();
    results.push({density,profiles:125});
  }
}finally{
  await browser.close();
}
const passed=completed-failures.length;
process.stdout.write('1000 responsive device profiles checked across 8 pixel densities.\\n');
process.stdout.write('DPR groups: '+results.map(x=>x.density+'x ('+x.profiles+')').join(', ')+'\\n');
process.stdout.write('RESULT: '+(failures.length===0?'1000/1000 PASS':'FAILED; '+failures.length+' issue samples captured')+'\\n');
if(failures.length){
  process.stdout.write(JSON.stringify(failures.slice(0,12),null,2)+'\\n');
  process.exitCode=1;
}
