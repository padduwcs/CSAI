/* Cần Playwright + Chrome. Chạy HTTP server trước, rồi node tools/check_browser.cjs.
   CSAI_BASE_URL và CSAI_QA_DIR cho phép đổi máy chủ/thư mục ảnh kiểm tra. */
'use strict';
const {chromium}=require('playwright');
const fs=require('node:fs');
const path=require('node:path');
const os=require('node:os');
const assert=require('node:assert/strict');
const base=process.env.CSAI_BASE_URL||'http://127.0.0.1:8765/';
const out=process.env.CSAI_QA_DIR||path.join(os.tmpdir(),'csai-browser-qa','output');
fs.mkdirSync(out,{recursive:true});
async function checkLogicExercises(page) {
  const sim=page.locator('[data-sim="tell-ask"]');
  const press=async action=>sim.locator('[data-a="'+action+'"]').click();
  const state=async()=>JSON.parse(await sim.getAttribute('data-state'));
  async function enter(op,formula){
    await sim.locator('input').fill(formula);
    await sim.locator('[data-op="'+op+'"]').click();
  }
  for(let j=0;j<5;j++)await press('next');
  assert.equal((await state()).rel,'contingent');
  await enter('ask','Rain');
  assert.deepEqual(await state(),{i:6,op:'ask',rel:'contingent',models:3,kb:3});
  await enter('tell','!Snow');
  await enter('ask','Rain');
  assert.deepEqual(await state(),{i:8,op:'ask',rel:'entail',models:1,kb:4});
  await press('prev');await press('prev');
  await enter('ask','Rain');
  assert.equal((await state()).rel,'contingent');
  await enter('tell','!Wet');
  assert.equal((await state()).rel,'contradict');
  assert.equal((await state()).kb,3);
  await sim.locator('[data-original]').click();
  assert.equal((await state()).i,0);
  await press('end');
  assert.equal((await state()).i,10);
  await press('reset');

  const practice=page.locator('.logic-practice');
  assert.equal(await practice.locator('fieldset').count(),20);
  for(const group of await practice.all()){
    const n=await group.locator('fieldset').count();
    for(let j=0;j<n;j++){
      const q=group.locator('fieldset.current');
      assert.equal(await q.count(),1);
      for(const option of await q.locator('[data-hint]').all()){
        await option.click();
        assert.equal(await q.locator('[data-verdict="retry"]').count(),1);
        assert.ok((await q.locator('.practice-reply').innerText()).includes(await option.getAttribute('data-hint')));
      }
      await q.locator('[data-correct]').click();
      assert.equal(await q.locator('[data-verdict="ok"]').count(),1);
      if(j+1<n)await group.locator('[data-move="1"]').click();
    }
    if(n>1){
      await group.locator('[data-move="-1"]').click();
      assert.equal(await group.locator('fieldset.current [data-verdict="ok"]').count(),1);
    }
    await group.locator('[data-again]').click();
    assert.equal(await group.locator('[aria-pressed="true"]').count(),0);
  }
  const w=page.locator('.logic-witness');
  for(let bits=0;bits<8;bits++){
    for(let j=0;j<3;j++)await w.locator('input').nth(j).setChecked(Boolean(bits&(4>>j)));
    await w.locator('[data-check]').click();
    assert.equal(await w.locator('output').getAttribute('data-verdict'),bits===4?'ok':'retry');
  }
  await w.locator('[data-again]').click();
  assert.equal(await w.locator('output').innerText(),'');
}

let browser;
(async()=>{
  browser=await chromium.launch({executablePath:process.env.CSAI_CHROME||'C:/Program Files/Google/Chrome/Application/chrome.exe',headless:true});
  const context=await browser.newContext({viewport:{width:1400,height:1000},deviceScaleFactor:1});
  const page=await context.newPage(),errors=[],reports=[];
  await page.route('**/favicon.ico',route=>route.fulfill({status:204}));
  page.on('pageerror',e=>errors.push(e.message));
  page.on('console',m=>{if(m.type()==='error'&&!m.text().includes('favicon.ico')&&!(m.location().url||'').endsWith('favicon.ico'))errors.push(m.text());});
  page.on('response',r=>{if(r.status()>=400&&!r.url().endsWith('favicon.ico'))errors.push(r.status()+' '+r.url());});
  await context.addInitScript(()=>{window.print=()=>{window.__printCalled=true;};});
  async function load(file,selector='article.content'){
    await page.goto(base+file,{waitUntil:'networkidle'});await page.waitForSelector(selector);await page.evaluate(()=>document.fonts.ready);
    assert.equal(await page.locator('.katex-error').count(),0,'KaTeX: '+file);
    assert.equal(await page.locator('.sim-note').filter({hasText:'Không tải được'}).count(),0,'Sim: '+file);
  }
  const files=fs.readdirSync(path.join(__dirname,'..')).filter(f=>f.endsWith('.html')&&!['chuong.html'].includes(f));
  async function checkTrace(sim,expected){
    await sim.locator('[data-a="end"]').click();
    const cells=await sim.locator('.trace tbody tr').last().locator('td').allTextContents();
    assert.deepEqual(cells,expected);
    await sim.locator('[data-a="prev"]').click();
    assert.equal(await sim.locator('[data-a="next"]').isEnabled(),true);
  }
  for(const file of files){
    await load(file,file==='index.html'?'main.home':'article.content');
    const sims=page.locator('.sim');
    for(let i=0;i<await sims.count();i++){
      const sim=sims.nth(i),end=sim.locator('[data-a="end"]');
      if(await end.count()){await end.click();await sim.locator('[data-a="reset"]').click();await sim.locator('[data-a="next"]').click();}
    }
    const bp=page.locator('[data-sim="backprop"]'),td=page.locator('[data-sim="td-compare"]');
    if(file.startsWith('ml-2-')){
      await checkTrace(bp,['Cập nhật','w và v mới','w = 0.95, v = 1.65']);
      await bp.locator('[data-v="-1"]').click();
      await checkTrace(bp,['Cập nhật','w và v mới','w = 0.5, v = −1']);
      await bp.locator('[data-v="0"]').click();
      await checkTrace(bp,['Cập nhật','w và v mới','w = 0.5, v = 0']);
    }
    if(file.startsWith('mdp-2-')){
      await checkTrace(td,['Q mới','(3 + 7) / 2 = 5','(3 + 9) / 2 = 6']);
      await td.locator('[data-v="quit"]').click();
      await checkTrace(td,['Q mới','(3 + 9) / 2 = 6','(3 + 9) / 2 = 6']);
    }
    await page.setViewportSize({width:390,height:844});
    const mobileOverflow=await page.evaluate(()=>document.documentElement.scrollWidth-innerWidth);
    assert.ok(mobileOverflow<=1,'Tràn ngang: '+file);
    if(file.startsWith('ml-2-')||file.startsWith('mdp-2-')){
      const sample=file.startsWith('ml-2-')?bp:td;
      await sample.screenshot({path:path.join(out,file+'-trace.png')});
    }
    if(file.startsWith('logic-2-')){
      for(const selector of ['figure.fig','.sim']){
        const frame=page.locator(selector).first();
        await frame.locator('.diagram-open').click();
        const dialog=page.locator('dialog.diagram[open]');
        await dialog.locator('button[aria-label="Phóng lớn hơn"]').click();
        assert.ok(await dialog.locator('.diagram-view').evaluate(v=>v.scrollWidth>v.clientWidth));
        await dialog.getByText('Vừa khung').click();
        await page.keyboard.press('Escape');
        await frame.locator('svg').first().waitFor({state:'visible'});
      }
    }
    await page.setViewportSize({width:1400,height:1000});
    reports.push({file,math:await page.locator('.katex').count(),sims:await sims.count(),mobileOverflow});
  }
  assert.equal(await page.locator('.katex-error').count(),0);
  for(const [file,prefix] of [['mn-1-markov-gibbs.html','mn'],['bn-1-mo-hinh-lap-trinh.html','bn'],['bn-2-suy-luan-hmm.html','bn2'],['bn-3-hoc-tham-so-em.html','bn3'],['logic-1-menh-de.html','lg1'],['logic-2-phan-giai-bac-nhat.html','lg2']]){
    await load(file);
    await page.locator('details:has(figure.fig)').evaluateAll(ds=>ds.forEach(d=>d.open=true));
    const collisions=await page.locator('figure.fig svg').evaluateAll(svgs=>svgs.flatMap((svg,i)=>{
      const vb=svg.viewBox.baseVal;
      return [...svg.querySelectorAll('text')].flatMap(t=>{const b=t.getBBox();return b.x<vb.x-2||b.y<vb.y-2||b.x+b.width>vb.x+vb.width+2||b.y+b.height>vb.y+vb.height+2?[{figure:i,text:t.textContent,bounds:[b.x,b.y,b.width,b.height]}]:[];});
    }));
    reports.push({file,svgOverflow:collisions});
    for(let i=0;i<await page.locator('figure.fig').count();i++)await page.locator('figure.fig').nth(i).screenshot({path:path.join(out,`${prefix}-fig-${String(i).padStart(2,'0')}.png`)});
    await page.screenshot({path:path.join(out,prefix+'-desktop.png'),fullPage:true});
    const sims=page.locator('.sim');
    for(let i=0;i<await sims.count();i++){
      const sim=sims.nth(i);
      for(let g=0;g<await sim.locator('.seg').count();g++){
        const buttons=sim.locator('.seg').nth(g).locator('button');
        for(let j=0;j<await buttons.count();j++){if(!await buttons.nth(j).isEnabled())continue;await buttons.nth(j).click();const end=sim.locator('[data-a="end"]');if(await end.isEnabled())await end.click();}
      }
      await sim.screenshot({path:path.join(out,`${prefix}-sim-${i}.png`)});
    }
    await page.setViewportSize({width:390,height:844});await page.screenshot({path:path.join(out,prefix+'-mobile.png'),fullPage:true});
    reports.push({file,mobileOverflow:await page.evaluate(()=>document.documentElement.scrollWidth-innerWidth)});
    await page.setViewportSize({width:1400,height:1000});
  }
  await load('chuong.html?c=6','#chapter .ch-lesson');assert.equal(await page.locator('.ch-lesson').count(),4);
  assert.equal(await page.locator('.toc a').count(),26);assert.equal(await page.locator('.sim').count(),8);
  const dup=await page.locator('[id]').evaluateAll(es=>{const ids=es.map(e=>e.id);return ids.filter((x,i)=>ids.indexOf(x)!==i);});assert.deepEqual(dup,[]);
  await page.screenshot({path:path.join(out,'chapter6.png'),fullPage:true});
  await load('chuong.html?c=7','#chapter .ch-lesson');assert.equal(await page.locator('.ch-lesson').count(),2);
  assert.equal(await page.locator('.toc a').count(),15);assert.equal(await page.locator('.sim').count(),5);
  assert.equal(await page.locator('.sim-note').filter({hasText:'Không tải được'}).count(),0);
  await checkLogicExercises(page);
  await page.screenshot({path:path.join(out,'chapter7.png'),fullPage:true});
  await load('chuong.html?c=all','#chapter .ch-lesson');assert.equal(await page.locator('.ch-lesson').count(),17);
  assert.equal(await page.locator('#chapter .sim').count(),30);
  assert.ok(await page.locator('#chapter .diagram-open').count()>0);
  assert.equal(await page.locator('#chapter details.quiz').count(),50);
  await page.evaluate(()=>document.querySelectorAll('#chapter details').forEach(d=>d.open=true));
  for(const width of [320,360,390,768]){
    await page.setViewportSize({width,height:844});
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'Tràn trang khi mở đáp án ở '+width+'px');
  }
  await page.setViewportSize({width:1400,height:1000});
  assert.deepEqual(await page.locator('#chapter a[href^="#"]').evaluateAll(links=>links.filter(a=>!document.getElementById(a.hash.slice(1))).map(a=>a.hash)),[]);
  await load('chuong.html?c=6&in=1','.pagedjs_page');
  await page.waitForFunction(()=>window.__printCalled===true,{timeout:60000});
  const print=await page.evaluate(()=>({pages:document.querySelectorAll('.pagedjs_page').length,toc:[...document.querySelectorAll('.print-toc a')].map(a=>({title:a.textContent,page:getComputedStyle(a,'after').content})),gibbs:document.querySelector('.sim[data-sim="gibbs"]')?.dataset.state}));
  reports.push({print});
  assert.ok(print.pages>5);assert.ok(print.toc.length>=15);
  assert.equal(JSON.parse(print.gibbs).pass,1000,'Bản in phải chứa kết quả cuối của Gibbs');
  assert.ok(print.toc.every(a=>/^"?\d+"?$/.test(a.page)||a.page.includes('counter(')),'Mục lục phải có bộ đếm số trang');
  await page.pdf({path:path.join(out,'chapter6.pdf'),printBackground:true,preferCSSPageSize:true});
  await page.locator('.pagedjs_page').first().screenshot({path:path.join(out,'print-toc.png')});
  for(const c of ['5','7','all']){
    await load('chuong.html?c='+c+'&in=1','.pagedjs_page');
    await page.waitForFunction(()=>window.__printCalled===true,{timeout:60000});
    const pages=await page.locator('.pagedjs_page').count();
    assert.ok(pages>5);assert.equal(await page.locator('.katex-error').count(),0);
    reports.push({printChapter:c,pages,tocLinks:await page.locator('.print-toc a').count()});
    if(c==='all'){
      assert.equal(await page.locator('.pagedjs_page .diagram-open').count(),0);
      assert.ok((await page.locator('.pagedjs_page [data-sim="backprop"]').allTextContents()).join('').includes('w = 0.95'));
      assert.ok((await page.locator('.pagedjs_page [data-sim="td-compare"]').allTextContents()).join('').includes('(3 + 9) / 2 = 6'));
      await page.pdf({path:path.join(out,'whole-course.pdf'),printBackground:true,preferCSSPageSize:true});
    }
  }
  fs.writeFileSync(path.join(out,'report.json'),JSON.stringify({reports,errors},null,2));
  await browser.close();
  assert.deepEqual(errors,[],'Console/network errors');
  assert.ok(reports.filter(r=>'mobileOverflow'in r).every(r=>r.mobileOverflow<=1),'Tràn ngang trên điện thoại');
  assert.ok(reports.filter(r=>r.svgOverflow).every(r=>r.svgOverflow.length===0),'Nhãn SVG bị cắt');
  console.log(JSON.stringify({pagesChecked:files.length,printPages:print.pages,errors:errors.length,output:out}));
})().catch(async e=>{console.error(e);if(browser)await browser.close();process.exitCode=1;});
