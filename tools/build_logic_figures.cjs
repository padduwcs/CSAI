/* Tái tạo hình/bảng của bài 7.1–7.2: node tools/build_logic_figures.cjs
   Chỉ thay vùng <!-- generated:… --> và <!-- number:… -->; lời giảng viết trực tiếp trong HTML.
   Mọi tập mô hình, cây diễn giải, bước CNF, cây phân giải, phép hợp nhất đều tính bằng assets/logic.js. */
'use strict';
const fs=require('node:fs');
const path=require('node:path');
const assert=require('node:assert/strict');
const L=require('../assets/logic.js');
const ROOT=path.join(__dirname,'..');
const FILES=['logic-1-menh-de.html','logic-2-phan-giai-bac-nhat.html'];
const configs=(name,type)=>{
  const html=fs.readFileSync(path.join(ROOT,name),'utf8');
  const re=new RegExp(`<div class="sim" data-sim="${type}"><script type="application/json">([^<]+)</script>`,'g');
  return [...html.matchAll(re)].map(m=>JSON.parse(m[1]));
};

/* ---------- SVG ---------- */
const R=v=>Math.round(v*100)/100;
const esc=s=>String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const t=(x,y,s,cls='t-small',anchor='middle',extra='')=>`<text x="${R(x)}" y="${R(y)}" text-anchor="${anchor}" class="${cls}"${extra}>${esc(s)}</text>`;
const line=(x1,y1,x2,y2,cls='ln-ink',extra='')=>`<line x1="${R(x1)}" y1="${R(y1)}" x2="${R(x2)}" y2="${R(y2)}" class="${cls}"${extra}/>`;
const rect=(x,y,w,h,cls,rx=6,extra='')=>`<rect x="${R(x)}" y="${R(y)}" width="${R(w)}" height="${R(h)}" rx="${rx}" class="${cls}"${extra}/>`;
const box=(x,y,w,h,label,cls='nd',tcls='t-b')=>rect(x,y,w,h,cls)+t(x+w/2,y+h/2+4.5,label,tcls);
const textW=(s,px=13)=>[...String(s)].length*px*0.56;
function arrow(x1,y1,x2,y2,cls='ln-ink',head='f-ink'){
  const a=Math.atan2(y2-y1,x2-x1),p=[[x2,y2],[x2-9*Math.cos(a)+4*Math.sin(a),y2-9*Math.sin(a)-4*Math.cos(a)],[x2-9*Math.cos(a)-4*Math.sin(a),y2-9*Math.sin(a)+4*Math.cos(a)]];
  return line(x1,y1,x2,y2,cls)+`<polygon points="${p.map(([x,y])=>R(x)+','+R(y)).join(' ')}" class="${head}"/>`;
}
const fig=(body,caption,h,label,w=720)=>`<figure class="fig"><svg viewBox="0 0 ${w} ${h}" role="img" aria-label="${esc(label)}">${body}</svg><figcaption>${caption}</figcaption></figure>`;
const table=(head,rows)=>'<div class="tbl-wrap"><table class="tbl"><tr>'+head.map(h=>`<th>${h}</th>`).join('')+'</tr>'+rows.map(r=>'<tr>'+r.map(c=>`<td>${c}</td>`).join('')+'</tr>').join('')+'</table></div>';
const M=s=>`\\(${s}\\)`;

/* Bảng Karnaugh nhỏ: hàng là ký hiệu đầu, cột là tổ hợp các ký hiệu còn lại. Ô tô màu = mô hình thuộc tập. */
const CW=30,CH=26,LAB=52;
function kmap(x,y,syms,inSet,{title,cls='f-acc',labels=true,mark=null}={}){
  const rest=syms.slice(1),ncol=1<<rest.length,x0=x+(labels?LAB:0),hy=y+20,gy=hy+rest.length*13+4;
  let s=title?t(x0+ncol*CW/2,y+8,title,'t-small t-b'):'';
  rest.forEach((sym,j)=>{
    if(labels)s+=t(x0-6,hy+j*13+9,sym,'t-small t-muted','end');
    for(let c=0;c<ncol;c++)s+=t(x0+c*CW+CW/2,hy+j*13+9,(c>>(rest.length-1-j))&1,'t-small t-muted');
  });
  for(let rI=0;rI<2;rI++){
    if(labels)s+=t(x0-6,gy+rI*CH+CH/2+4,syms[0]+' '+rI,'t-small t-muted','end');
    for(let c=0;c<ncol;c++){
      const w={[syms[0]]:rI};rest.forEach((sym,j)=>{w[sym]=(c>>(rest.length-1-j))&1;});
      const on=inSet(w);
      s+=rect(x0+c*CW,gy+rI*CH,CW,CH,on?cls:'f-bg',0,` style="${on?'fill-opacity:.78;':''}stroke:var(--line-2);stroke-width:1"`);
      if(mark&&mark(w))s+=rect(x0+c*CW+2,gy+rI*CH+2,CW-4,CH-4,'ln-min',2);
    }
  }
  return {s,w:(labels?LAB:0)+ncol*CW,h:gy-y+2*CH};
}
/* Kiểm tra một luật suy diễn bằng ngữ nghĩa: M(p1) ∩ M(p2) ⊆? M(c). */
function ruleCheck(syms,premises,concl,y0,labelsAll){
  const ps=premises.map(L.parse),c=L.parse(concl),all=L.worlds(syms);
  const meet=w=>ps.every(p=>L.evaluate(p,w)),cw=w=>L.evaluate(c,w);
  const panels=[...ps.map(p=>({title:'M('+L.show(p)+')',f:w=>L.evaluate(p,w),cls:'f-acc'})),{title:'phần giao',f:meet,cls:'f-acc',mark:w=>meet(w)&&!cw(w)},{title:'M('+L.show(c)+')',f:cw,cls:'f-ok'}];
  const ops=[...ps.slice(1).map(()=>'∩'),'=','⊆ ?'];
  let x=0,s='';const parts=[];
  panels.forEach((p,k)=>{const m=kmap(x,y0,syms,p.f,{title:p.title,cls:p.cls,mark:p.mark,labels:labelsAll||k===0});parts.push({x,m});x+=m.w+(k<ops.length?42:0);});
  const width=x;
  const bad=all.filter(w=>meet(w)&&!cw(w));
  return {width,bad,render:dx=>{let out='';parts.forEach(({x,m},k)=>{out+=kmapAt(m,dx);if(k<ops.length){const ox=dx+x+m.w+21;out+=t(ox,y0+m.h-18,ops[k],'t-big t-muted');}});return out;}};
  function kmapAt(m,dx){return `<g transform="translate(${R(dx)},0)">${m.s}</g>`;}
}

/* Cây (cây diễn giải, cây dẫn xuất, cây bác bỏ): lá xếp liền nhau, cha nằm giữa các con. */
function treeLayout(root,{slot=120,level=62,top=26,wf=()=>0,gap=16}={}){
  let prev=null,depth=0;const nodes=[];
  (function place(n,d){depth=Math.max(depth,d);n.d=d;
    if(!n.kids||!n.kids.length){const w=wf(n);n.x=prev?Math.max(prev.x+slot,prev.x+prev.w/2+gap+w/2):0;n.w=w;prev=n;}
    else{n.kids.forEach(k=>place(k,d+1));n.x=(n.kids[0].x+n.kids.at(-1).x)/2;}
    n.y=top+d*level;nodes.push(n);})(root,0);
  return {nodes,width:prev.x,depth};
}
function drawTree(root,{slot,level,W=720,nodeCls,label,sub}){
  const nw=n=>Math.max(40,textW(label(n),12.5)+22);
  const {nodes,width,depth}=treeLayout(root,{slot,level,wf:nw});
  const dx=(W-width)/2;let s='';
  for(const n of nodes)for(const k of n.kids||[])s+=line(dx+n.x,n.y+15,dx+k.x,k.y-15,'ln-faint');
  for(const n of nodes){const lab=label(n),w=nw(n);s+=box(dx+n.x-w/2,n.y-15,w,30,lab,nodeCls(n),'t-small t-b');if(sub){const z=sub(n);if(z)s+=t(dx+n.x+w/2+6,n.y+4,z.text,z.cls,'start');}}
  return {s,h:26+depth*level+30};
}

const F={},NUM={};

/* ===================== Bài 7.1 ===================== */
{ // Ba thành phần: cú pháp, ngữ nghĩa, luật suy diễn
  const syms=['Rain','Wet'];
  const a=kmap(486,44,syms,w=>L.evaluate('Rain ∧ Wet',w),{title:'M(Rain ∧ Wet)'}),b=kmap(486,150,syms,w=>L.evaluate('Rain',w),{title:'M(Rain)'});
  let s=rect(20,8,250,240,'nd-soft',10)+t(145,30,'Cú pháp: công thức','t-b')+rect(430,8,270,240,'nd-soft',10)+t(565,30,'Ngữ nghĩa: tập mô hình','t-b');
  s+=box(70,90,150,34,'Rain ∧ Wet','nd-acc')+box(70,196,150,34,'Rain','nd-ok');
  s+=arrow(145,126,145,192)+t(155,163,'luật suy diễn','t-small t-violet','start');
  s+=a.s+b.s;
  s+=arrow(224,107,478,107,'ln-dash','f-muted')+t(350,100,'hàm diễn giải','t-small t-muted');
  s+=arrow(224,213,478,213,'ln-dash','f-muted')+t(350,206,'hàm diễn giải','t-small t-muted');
  s+=t(640,117,'1 mô hình','t-small t-muted','start')+t(640,223,'2 mô hình','t-small t-muted','start');
  F['ingredients']=fig(s,'<b>Ba thành phần của một logic.</b> Cú pháp cho biết công thức nào viết được. Ngữ nghĩa gắn mỗi công thức với tập mô hình làm nó đúng; ô tô màu là mô hình thuộc tập. Luật suy diễn biến đổi công thức mà không nhìn vào mô hình. Ở đây, từ Rain ∧ Wet suy ra Rain, và tập mô hình của Rain chứa trọn tập của Rain ∧ Wet.',256,'Cú pháp, ngữ nghĩa và luật suy diễn');
}
const W0={A:1,B:1,C:0},TR=L.trace('(¬A ∧ B) ↔ C',W0);
{
  const tree=drawTree(TR,{slot:150,level:60,nodeCls:()=> 'nd',label:n=>n.text});
  F['formula-tree']=fig(tree.s,'<b>Công thức dựng đệ quy.</b> Lá là ký hiệu mệnh đề; mỗi nút trong ghép các con bằng một phép nối. Cùng một cây sẽ được dùng để tính giá trị ở mục 4.',tree.h,'Cây cú pháp của (¬A ∧ B) ↔ C');
  const vt=drawTree(TR,{slot:150,level:60,nodeCls:n=>n.v?'nd-ok':'nd-min',label:n=>n.text,sub:n=>({text:'= '+n.v,cls:'t-small t-b '+(n.v?'t-ok':'t-min')})});
  F['interp-tree']=fig(vt.s,'<b>Tính I(f, w) từ lá lên gốc</b> với w = {A: 1, B: 1, C: 0}. Lá tra thẳng trong w; mỗi nút trong áp bảng chân trị của phép nối lên giá trị các con. Xanh là đúng (1), đỏ là sai (0).',vt.h,'Cây diễn giải với giá trị');
}
F['truth-table']=table([M('\\mathcal{I}(f,w)'),M('\\mathcal{I}(g,w)'),M('\\lnot f'),M('f\\land g'),M('f\\lor g'),M('f\\to g'),M('f\\leftrightarrow g')],
  [[0,0],[0,1],[1,0],[1,1]].map(([f,g])=>[f,g,...['¬f','f ∧ g','f ∨ g','f → g','f ↔ g'].map(s=>{const v=L.evaluate(s,{f,g});return s==='f → g'&&!f?`<b>${v}</b>`:v;})]));
{ // Tập mô hình của vài công thức trên Rain, Wet
  const syms=['Rain','Wet'],list=['Rain ∨ Wet','Rain','Rain → Wet'];
  let s='',x=18;
  list.forEach(f=>{const m=kmap(x,10,syms,w=>L.evaluate(f,w),{title:'M('+f+')'});s+=m.s;x+=m.w+46;});
  const kb=kmap(x,10,syms,w=>L.satisfies(w,['Rain','Rain → Wet'].map(L.parse)),{title:'M({Rain, Rain → Wet})',cls:'f-ok'});s+=kb.s;
  const n=L.worlds(syms).filter(w=>L.evaluate('Rain ∨ Wet',w)).length;
  F['models-grid']=fig(s,`<b>Mỗi công thức là một tập mô hình.</b> Hàng là giá trị của Rain, cột là giá trị của Wet; ô tô màu là mô hình làm công thức đúng. Rain ∨ Wet đúng ở ${n} trong 4 mô hình. Cơ sở tri thức {Rain, Rain → Wet} ứng với phần giao của hai tập: chỉ còn mô hình mưa và ướt.`,112,'Tập mô hình của các công thức trên Rain và Wet');
}
{ // Ba quan hệ giữa KB và f
  const panel=(x,kind,title,ex,tell,ask)=>{
    let s=rect(x,16,210,150,'nd-soft',8);
    const kb={cx:x+80,cy:92,rx:46,ry:34};
    const fx=kind==='entail'?{cx:x+95,cy:92,rx:90,ry:62}:kind==='contradict'?{cx:x+160,cy:92,rx:38,ry:30}:{cx:x+132,cy:92,rx:54,ry:40};
    const kbE=kind==='entail'?{cx:x+88,cy:96,rx:42,ry:30}:kb;
    s+=`<ellipse cx="${fx.cx}" cy="${fx.cy}" rx="${fx.rx}" ry="${fx.ry}" class="nd-ok" style="fill-opacity:.65"/>`;
    s+=`<ellipse cx="${kbE.cx}" cy="${kbE.cy}" rx="${kbE.rx}" ry="${kbE.ry}" class="nd-acc" style="fill-opacity:.55"/>`;
    s+=t(kbE.cx-(kind==='entail'?0:12),kbE.cy+4,'M(KB)','t-small t-b');
    s+=t(kind==='entail'?x+95:fx.cx+(kind==='contradict'?0:16),kind==='entail'?48:fx.cy+4,'M(f)','t-small t-b t-ok');
    s+=t(x+105,190,title,'t-b')+t(x+105,208,ex,'t-small t-muted')+t(x+105,228,tell,'t-small')+t(x+105,245,ask,'t-small');
    return s;
  };
  let s=panel(16,'entail','KB kéo theo f','Rain ∧ Snow ⊨ Snow','Tell: “Đã biết rồi”','Ask: “Có”');
  s+=panel(255,'contradict','KB mâu thuẫn với f','Rain ∧ Snow và ¬Snow','Tell: “Không tin”','Ask: “Không”');
  s+=panel(494,'contingent','f bất định','KB = {Rain}, f = Snow','Tell: “Đã ghi nhận”','Ask: “Không biết”');
  F['three-cases']=fig(s,'<b>Ba quan hệ có thể có giữa KB và một công thức mới f.</b> Khung là mọi mô hình. Kéo theo: M(KB) nằm trọn trong M(f). Mâu thuẫn: hai tập không giao nhau. Bất định: giao nhau một phần, nên thêm f sẽ thu hẹp M(KB) thật sự.',255,'Kéo theo, mâu thuẫn, bất định');
}
{ // Quy Tell/Ask về thỏa được
  let s=box(20,40,210,40,'KB ∪ {¬f} thỏa được?','nd-violet','t-small t-b');
  s+=arrow(125,80,125,140)+t(132,114,'không','t-small t-min','start')+box(40,142,170,36,'KB kéo theo f','nd-ok','t-small t-b');
  s+=arrow(230,60,320,60)+t(275,52,'có','t-small t-ok');
  s+=box(322,40,200,40,'KB ∪ {f} thỏa được?','nd-violet','t-small t-b');
  s+=arrow(422,80,422,140)+t(429,114,'không','t-small t-min','start')+box(337,142,170,36,'KB mâu thuẫn với f','nd-min','t-small t-b');
  s+=arrow(522,60,580,60)+t(551,52,'có','t-small t-ok');
  s+=box(582,40,120,40,'f bất định','nd-ch','t-small t-b');
  F['sat-tree']=fig(s,'<b>Hai câu hỏi thỏa được đủ để phân loại.</b> Nếu thêm ¬f mà không còn mô hình nào thì mọi mô hình của KB đều thỏa f. Nếu không, hỏi tiếp với f: không còn mô hình nào nghĩa là f trái với KB; còn mô hình thì f bất định.',200,'Quy Ask và Tell về bài toán thỏa được');
}
{ // SAT là CSP
  const kb=['A ∨ B','B ↔ ¬C'],sols=L.worlds(['A','B','C']).filter(w=>L.satisfies(w,kb.map(L.parse)));
  const node=(x,lab)=>`<circle cx="${x}" cy="90" r="22" class="nd"/>`+t(x,95,lab,'t-b');
  const fac=(x,lab)=>rect(x-9,81,18,18,'f-ink',2)+t(x,68,lab,'t-small t-b');
  let s=line(80,90,320,90,'ln-ink')+node(80,'A')+node(200,'B')+node(320,'C')+fac(140,'A ∨ B')+fac(260,'B ↔ ¬C');
  s+=t(200,140,'biến = ký hiệu, factor = công thức','t-small t-muted');
  s+=t(520,40,`Các phép gán nhất quán (${sols.length} mô hình của KB)`,'t-small t-b');
  sols.forEach((w,k)=>{s+=box(420,54+k*36,200,28,'{A: '+w.A+', B: '+w.B+', C: '+w.C+'}','nd-ok','t-small t-mono');});
  F['sat-csp']=fig(s,`<b>Kiểm tra thỏa được là giải một CSP.</b> KB = {A ∨ B, B ↔ ¬C} thành factor graph với ba biến và hai ràng buộc. Mỗi phép gán nhất quán là một mô hình của KB. Ở đây có ${sols.length} mô hình, nên KB thỏa được.`,180,'Thỏa được như một CSP');
}
{ // Modus ponens đúng đắn, suy ngược thì không
  const syms=['Rain','Wet'];
  const g1=ruleCheck(syms,['Rain','Rain → Wet'],'Wet',14,true),g2=ruleCheck(syms,['Wet','Rain → Wet'],'Rain',150,true);
  assert.equal(g1.bad.length,0);assert.equal(g2.bad.length,1);
  const W=720;let s=g1.render((W-g1.width)/2)+g2.render((W-g2.width)/2);
  const b=g2.bad[0];
  s+=t(W/2,132,'Phần giao nằm trọn trong M(Wet): modus ponens đúng đắn','t-small t-b t-ok');
  s+=t(W/2,268,`Mô hình Rain = ${b.Rain}, Wet = ${b.Wet} (viền đỏ) thuộc phần giao nhưng không thuộc M(Rain): luật này không đúng đắn`,'t-small t-b t-min');
  F['mp-sound']=fig(s,'<b>Kiểm tra một luật bằng tập mô hình.</b> Hàng trên: Rain và Rain → Wet cho ra Wet. Hàng dưới: Wet và Rain → Wet cho ra Rain, tức suy ngược từ kết quả về nguyên nhân. Đường có thể ướt vì lý do khác (tưới cây), nên luật thứ hai sai.',280,'Modus ponens đúng đắn, suy ngược thì không');
}
{ // Cốc nước: đúng đắn và đầy đủ
  const glass=(x,level,title,sub,over)=>{
    const top=40,h=120,w=110,inset=14,lx=(yy)=>x+inset*(yy-top)/h,rx=(yy)=>x+w-inset*(yy-top)/h;
    const wy=top+h*(1-level);
    let s=`<polygon points="${R(lx(wy))},${R(wy)} ${R(rx(wy))},${R(wy)} ${R(x+w-inset)},${top+h} ${R(x+inset)},${top+h}" class="f-acc" style="fill-opacity:.32"/>`;
    if(over)s+=`<path d="M${x+w},${top} q8,10 6,40 q-2,22 4,40" class="ln-acc" style="stroke-width:6;opacity:.45;stroke-linecap:round"/>`+`<ellipse cx="${x+w+16}" cy="${top+h+6}" rx="24" ry="5" class="f-acc" style="fill-opacity:.3"/>`;
    s+=`<polyline points="${x},${top} ${x+inset},${top+h} ${x+w-inset},${top+h} ${x+w},${top}" class="ln-ink" style="stroke-width:2"/>`;
    s+=t(x+w/2,top+h+30,title,'t-b')+t(x+w/2,top+h+48,sub,'t-small t-muted');
    return s;
  };
  let s=glass(90,0.5,'Đúng đắn','chưa đầy đủ',false)+glass(305,1,'Đúng đắn','và đầy đủ',false)+glass(520,1,'Không đúng đắn','(tràn ra ngoài)',true);
  s+=t(360,20,'Cốc: các công thức đúng {f : KB ⊨ f}.   Nước: các công thức suy ra được {f : KB ⊢ f}.','t-small t-muted');
  F['glass']=fig(s,'<b>Đúng đắn và đầy đủ, theo hình ảnh cốc nước của CS221.</b> Đúng đắn: nước không bao giờ tràn ra ngoài cốc, tức chỉ suy ra điều đúng. Đầy đủ: nước đầy tới miệng cốc, tức suy ra được mọi điều đúng.',220,'Đúng đắn và đầy đủ');
}
{ // Modus ponens không đầy đủ
  const syms=['Rain','Snow','Wet'],g=ruleCheck(syms,['Rain','Rain ∨ Snow → Wet'],'Wet',12,false);
  assert.equal(g.bad.length,0);
  F['mp-incomplete']=fig(g.render((720-g.width)/2),'<b>Wet được kéo theo, nhưng modus ponens không suy ra được.</b> Hàng là Rain; cột là hai giá trị của Snow (dòng số trên) và Wet (dòng số dưới). Phần giao nằm trọn trong M(Wet), nên KB ⊨ Wet. Nhưng luật có tiền đề là Rain ∨ Snow, không phải Rain, nên modus ponens không khớp được với sự kiện Rain.',140,'Modus ponens không đầy đủ');
}
{ // Số: P(Rain | KB) với phân phối đều trên mô hình, sau ba câu Tell đầu của mô phỏng
  const sc=configs('logic-1-menh-de.html','tell-ask')[0];
  const kb=sc.ops.slice(0,3).map(o=>L.parse(o.f)),mk=L.worlds(sc.symbols).filter(w=>L.satisfies(w,kb)),rain=mk.filter(w=>w.Rain).length;
  NUM['p-rain']=`\\(P(\\text{Rain}\\mid\\text{KB})=\\frac{${rain}}{${mk.length}}\\)`;
  assert.equal(rain,2);assert.equal(mk.length,3);
}

/* ===================== Bài 7.2 ===================== */
{ // Mệnh đề Horn: dạng kéo theo và dạng tuyển
  const rows=['A → C','A ∧ B → C','Traffic ∧ Accident → false','Traffic','¬Traffic','Rain ∧ Snow → Traffic ∨ Peaceful'].map(f=>{
    const cls=L.clausesOf(L.cnfSteps(f).at(-1).f);assert.equal(cls.length,1);
    const c=cls[0],pos=c.filter(l=>l[0]!=='¬').length,h=L.hornParts(f);
    const kind=pos>1?'Không phải Horn':h&&h.head!=='false'?(h.body.length?'Horn, xác định':'Horn, xác định (sự kiện)'):'Horn, mục tiêu';
    return [M(L.tex(f)),M(L.clauseTex(c)),pos,kind];
  });
  F['horn-table']=table(['Công thức','Viết thành clause','Số literal dương','Loại'],rows);
}
{ // Cây dẫn xuất của Traffic
  const cfg=configs('logic-2-phan-giai-bac-nhat.html','forward')[0],fc=L.forwardChain(cfg);
  const build=sym=>{const r=fc.known.get(sym);return r.from.length?{text:sym,derived:true,kids:[...r.from.map(build),{text:fc.kb[r.rule].text,rule:true}]}:{text:fc.kb[r.rule].text,leaf:true};};
  const tree=drawTree(build(cfg.goal),{slot:118,level:62,nodeCls:n=>n.derived?'nd-ok':'nd-acc',label:n=>n.text});
  F['derivation']=fig(tree.s,'<b>Cây dẫn xuất của Traffic.</b> Lá (xanh dương) là công thức có sẵn trong KB; mỗi nút xanh lá được suy ra bằng một lần modus ponens từ các con của nó. Tiền đề nào dùng cho nhiều luật thì cây thành một DAG.',tree.h,'Cây dẫn xuất');
}
{ // Phân giải đúng đắn
  const syms=['Rain','Snow','Traffic'],g=ruleCheck(syms,['Rain ∨ Snow','¬Snow ∨ Traffic'],'Rain ∨ Traffic',12,false);
  assert.equal(g.bad.length,0);
  F['res-sound']=fig(g.render((720-g.width)/2),'<b>Phân giải đúng đắn.</b> Hàng là Rain; cột là Snow (dòng số trên) và Traffic (dòng số dưới). Mọi mô hình thỏa cả Rain ∨ Snow lẫn ¬Snow ∨ Traffic đều thỏa Rain ∨ Traffic. Lý do: nếu Snow sai thì Rain phải đúng; nếu Snow đúng thì Traffic phải đúng.',140,'Phân giải đúng đắn');
}
{ // Các bước chuyển sang CNF
  const steps=L.cnfSteps('(Summer → Snow) → Bizarre');
  F['cnf-steps']=table(['Bước','Quy tắc','Công thức'],steps.map((s,k)=>[k,s.rule||'công thức ban đầu',M(L.tex(s.f))]));
  const blow=L.clausesOf(L.cnfSteps([1,2,3,4].map(i=>`(A${i} ∧ B${i})`).join(' ∨ ')).at(-1).f).length;
  assert.equal(blow,16);NUM['cnf-blow']=String(blow);
}
{ // Cây bác bỏ
  const cfg=configs('logic-2-phan-giai-bac-nhat.html','resolution')[0].presets[0],r=L.resolution(cfg);
  const build=k=>{const c=r.clauses[k];return {text:L.clauseText(c.lits),kids:c.parents?c.parents.map(build):[],src:c.src,k};};
  const tree=drawTree(build(r.clauses.length-1),{slot:128,level:58,nodeCls:n=>n.kids.length?(n.text==='false'?'nd-min':'nd-ok'):r.sources[n.src].role==='neg'?'nd-violet':'nd',label:n=>n.text});
  F['refutation']=fig(tree.s,'<b>Cây bác bỏ.</b> Lá là các clause của KB′ = KB ∪ {¬C} (tím là ¬C). Mỗi nút trong là kết quả phân giải hai con. Đến được false nghĩa là KB′ không thỏa được, nên KB ⊨ C.',tree.h,'Cây bác bỏ bằng phân giải');
}
{ // Mô hình bậc nhất dưới dạng đồ thị
  const o=(x,y,n)=>`<circle cx="${x}" cy="${y}" r="20" class="nd"/>`+t(x,y+4.5,n,'t-b');
  let s=rect(14,10,400,200,'nd-soft',10)+t(34,32,'w','t-b t-muted','start');
  s+=arrow(113,78,182,149)+arrow(287,78,218,149);
  s+=o(100,62,'o₁')+o(300,62,'o₂')+o(200,162,'o₃');
  s+=t(128,122,'Knows','t-small t-acc','end')+t(272,122,'Knows','t-small t-acc','start');
  s+=t(100,30,'Student','t-small t-acc');
  s+=t(74,66,'alice','t-small t-ok t-b','end')+t(326,66,'bob, robert','t-small t-ok t-b','start')+t(200,198,'arithmetic','t-small t-ok t-b');
  const rows=['w(alice) = o₁','w(bob) = w(robert) = o₂','w(arithmetic) = o₃','w(Student) = {o₁}','w(Knows) = {(o₁, o₃), (o₂, o₃)}'];
  s+=t(440,42,'Mô hình gán','t-small t-b','start');rows.forEach((r,k)=>{s+=t(440,68+k*26,r,'t-small t-mono','start');});
  F['fol-model']=fig(s,'<b>Một mô hình bậc nhất vẽ thành đồ thị.</b> Nút là đối tượng; nhãn xanh lá là ký hiệu hằng trỏ tới đối tượng; cạnh có hướng là vị từ hai ngôi; vị từ một ngôi là nhãn trên nút. Ở đây bob và robert là hai tên của cùng một người.',220,'Mô hình bậc nhất');
}
{ // Tên duy nhất và đóng miền
  const panel=(x,title,objs,verdict,ok)=>{
    let s=rect(x,14,212,124,'nd-soft',8)+t(x+16,34,title,'t-b t-muted','start');
    objs.forEach(([cx,lab,names,stu])=>{s+=`<circle cx="${x+cx}" cy="84" r="18" class="nd"/>`+t(x+cx,88.5,lab,'t-small t-b');if(stu)s+=t(x+cx,58,'Student','t-small t-acc');if(names)s+=t(x+cx,120,names,'t-small t-ok t-b');});
    s+=t(x+106,160,verdict,'t-small t-b '+(ok?'t-ok':'t-min'));
    return s;
  };
  let s=panel(16,'w₁',[[60,'o₁','john',1],[152,'o₂','bob',1]],'hợp lệ',true);
  s+=panel(254,'w₂',[[106,'o₁','john, bob',1]],'trái giả định tên duy nhất',false);
  s+=panel(492,'w₃',[[44,'o₁','john',1],[106,'o₂','',0],[168,'o₃','bob',1]],'trái giả định đóng miền',false);
  F['unique-names']=fig(s,'<b>Ba mô hình cùng thỏa Student(john) ∧ Student(bob).</b> Mặc định logic bậc nhất cho phép cả ba. Giả định tên duy nhất (mỗi đối tượng có tối đa một tên) loại w₂; giả định đóng miền (mỗi đối tượng có ít nhất một tên) loại w₃, nơi o₂ không có tên.',172,'Giả định tên duy nhất và đóng miền');
}
const termTex=x=>{const v=L.parseTerm(x);return (function T(u){return u.t==='var'?u.n:u.t==='const'?'\\text{'+u.n+'}':(u.n.length===1?u.n:'\\text{'+u.n+'}')+'('+u.args.map(T).join(',')+')';})(v);};
const thetaTex=th=>'\\{'+Object.entries(th).map(([v,x])=>v+'/'+termTex(x)).join(',\\ ')+'\\}';
{ // Bảng hợp nhất
  const un=configs('logic-2-phan-giai-bac-nhat.html','unify')[0];
  F['unify-table']=table(['f','g',M('\\text{Unify}[f,g]')],un.presets.filter(p=>!Array.isArray(p.a)).map(p=>{
    const u=L.unify(p.a,p.b),last=u.trace.at(-1);
    return [M(termTex(p.a)),M(termTex(p.b)),u.ok?M(thetaTex(u.theta)):'thất bại'+(last.action==='occurs'?' (kiểm tra xuất hiện)':' (khác tên)')];
  }));
  const mp=un.presets.find(p=>p.then),u=L.unify(mp.a,mp.b);
  NUM['fo-mp']=`\\(\\theta=${thetaTex(u.theta)}\\)`;
  NUM['fo-mp-concl']=`\\(${termTex(L.showTerm(L.substTerm(u.theta,mp.then)))}\\)`;
  assert.equal(L.showTerm(L.substTerm(u.theta,mp.then)),'Knows(alice, mdp)');
}
{ // Phân giải bậc nhất: θ và clause kết quả
  const u=L.unify('Loves(u,v)','Loves(Z(x),x)');assert.ok(u.ok);
  const lits=['Animal(Y(x))','Feeds(u,v)'].map(x=>termTex(L.showTerm(L.substTerm(u.theta,x))));
  NUM['fo-res']=`\\[\\frac{\\text{Animal}(Y(x))\\lor\\text{Loves}(Z(x),x),\\qquad \\lnot\\text{Loves}(u,v)\\lor\\text{Feeds}(u,v)}{${lits.join('\\lor ')}}\\qquad \\theta=${thetaTex(u.theta)}\\]`;
}

{ // Vì sao modus ponens đầy đủ trên mệnh đề xác định: mô hình w*
  const cfg=configs('logic-2-phan-giai-bac-nhat.html','forward')[0],fc=L.forwardChain(cfg);
  const w={};fc.syms.forEach(sym=>{w[sym]=fc.known.has(sym)?1:0;});
  let s=t(110,22,'w*: 1 cho ký hiệu đã suy ra','t-small t-b')+t(440,22,'Từng công thức của KB, tính trong w*','t-small t-b');
  fc.syms.forEach((sym,k)=>{s+=box(40,36+k*34,140,26,`${sym} = ${w[sym]}`,w[sym]?'nd-ok':'nd-min','t-small t-b');});
  fc.kb.forEach((r,k)=>{
    assert.equal(L.evaluate(r.text,w),1);
    const y=40+k*40,miss=r.body.find(b=>!w[b]);
    const why=!r.body.length?'là sự kiện đã có':miss?`tiền đề ${miss} = 0`:`kết luận ${r.head} đã suy ra`;
    s+=box(226,y,214,28,r.text,'nd','t-small t-b')+t(452,y+18.5,'= 1, vì '+why,'t-small '+(miss?'t-muted':'t-ok'),'start');
  });
  const unproved=fc.syms.filter(x=>!w[x]&&x!==cfg.goal);
  assert.ok(unproved.includes('Accident'));
  s+=t(360,268,'w* là một mô hình của KB, và trong đó Accident = 0  ⇒  KB không kéo theo Accident','t-small t-b t-violet');
  F['horn-wstar']=fig(s,'<b>Mô hình w* của KB trong mô phỏng.</b> Bên trái là giá trị w* gán cho từng ký hiệu; bên phải, từng công thức của KB đều đúng trong w*, kèm lý do. Accident sai trong w*, nên KB không kéo theo Accident.',282,'Mô hình w* sau khi suy diễn tiến dừng');
}
/* Đánh giá công thức bậc nhất nhỏ trên một thế giới hữu hạn (chỉ dùng cho hình). */
const knowsWorld=edges=>(x,y)=>edges.some(([a,b])=>a===x&&b===y);
{ // Thứ tự lượng từ
  const people=['alice','bob','carol'],P={alice:[90,70],bob:[250,70],carol:[170,180]};
  const worlds=[{title:'Mỗi người biết một người khác',edges:[['alice','bob'],['bob','carol'],['carol','alice']]},
    {title:'Cả ba cùng biết carol',edges:[['alice','carol'],['bob','carol'],['carol','carol']]}];
  let s='';const res=[];
  worlds.forEach((W,k)=>{
    const ox=k*360,K=knowsWorld(W.edges);
    const ae=people.every(x=>people.some(y=>K(x,y))),ea=people.some(y=>people.every(x=>K(x,y)));
    res.push([ae,ea]);
    s+=rect(ox+10,8,340,300,'nd-soft',10)+t(ox+180,32,W.title,'t-small t-b');
    for(const [a,b] of W.edges){
      const [x1,y1]=P[a],[x2,y2]=P[b];
      if(a===b){s+=`<path d="M${ox+x1+20},${y1+14} C${ox+x1+75},${y1+10} ${ox+x1+70},${y1+62} ${ox+x1+16},${y1+22}" fill="none" class="ln-ink"/>`+`<polygon points="${ox+x1+16},${y1+22} ${ox+x1+27},${y1+22} ${ox+x1+22},${y1+30}" class="f-ink"/>`+t(ox+x1+80,y1+46,'tự biết mình','t-small t-muted','start');continue;}
      const d=Math.hypot(x2-x1,y2-y1);s+=arrow(ox+x1+(x2-x1)*30/d,y1+(y2-y1)*30/d,ox+x2-(x2-x1)*32/d,y2-(y2-y1)*32/d);
    }
    for(const p of people){const [x,y]=P[p];s+=`<circle cx="${ox+x}" cy="${y}" r="28" class="${k===1&&p==='carol'?'nd-acc':'nd'}"/>`+t(ox+x,y+4.5,p,'t-small t-b');}
    const verdict=(f,v,y)=>t(ox+180,y,`${f}: ${v?'đúng':'sai'}`,'t-small t-b '+(v?'t-ok':'t-min'));
    s+=verdict('∀x ∃y Knows(x, y)',ae,252)+verdict('∃y ∀x Knows(x, y)',ea,278);
  });
  assert.deepEqual(res,[[true,false],[true,true]]);
  F['quant-order']=fig(s,'<b>Đổi thứ tự lượng từ là đổi nghĩa.</b> Mũi tên từ x tới y nghĩa là Knows(x, y). Bên trái, mỗi người biết một người khác nhau: câu ∀x ∃y đúng, nhưng không ai được cả ba người biết, nên câu ∃y ∀x sai. Bên phải, cả ba đều biết carol (kể cả carol, vì x chạy qua mọi đối tượng), nên cả hai câu đều đúng. Câu ∃y ∀x đúng thì câu ∀x ∃y chắc chắn đúng; chiều ngược lại thì không.',318,'Thứ tự lượng từ');
}
{ // ∀ đi với →, ∃ đi với ∧
  const worlds=[{title:'Thế giới 1: mọi sinh viên đều biết số học',q:'∀',objs:[['alice',1,1],['bob',1,1],['cái bàn',0,0]]},
    {title:'Thế giới 2: không sinh viên nào biết số học',q:'∃',objs:[['alice',1,0],['cái bàn',0,0]]}];
  const cols=['S','K','S → K','S ∧ K'],CW2=58,RH=30;let s='';const res=[];
  worlds.forEach((W,k)=>{
    const ox=k*360+14,gx=ox+74;
    s+=t(ox+166,24,W.title,'t-small t-b');
    cols.forEach((c,j)=>{s+=t(gx+j*CW2+CW2/2,52,c,'t-small t-b'+(j>1?'':' t-muted'));});
    const vals=W.objs.map(([n,S,K])=>[S,K,(!S||K)?1:0,(S&&K)?1:0]);
    W.objs.forEach(([n],r)=>{
      const y=62+r*RH;s+=t(gx-8,y+20,n,'t-small','end');
      vals[r].forEach((v,j)=>{s+=rect(gx+j*CW2+3,y+3,CW2-6,RH-6,v?'nd-ok':'nd-min',4)+t(gx+j*CW2+CW2/2,y+20,v,'t-small t-b');});
    });
    const agg=[2,3].map(j=>W.q==='∀'?vals.every(r=>r[j]):vals.some(r=>r[j]));res.push(agg.map(Number));
    const yb=70+W.objs.length*RH;
    s+=line(gx,yb-4,gx+4*CW2,yb-4,'ln-ink');
    s+=t(gx-8,yb+20,W.q==='∀'?'∀x (hội cột)':'∃x (tuyển cột)','t-small t-b','end');
    agg.forEach((v,i)=>{const j=2+i;s+=rect(gx+j*CW2+3,yb+3,CW2-6,RH-6,v?'nd-ok':'nd-min',4)+t(gx+j*CW2+CW2/2,yb+20,Number(v),'t-small t-b');});
    const right=W.q==='∀'?2:3,wrong=W.q==='∀'?3:2;
    s+=t(gx+right*CW2+CW2/2,yb+48,'đúng ý','t-small t-b t-ok')+t(gx+wrong*CW2+CW2/2,yb+48,'sai ý','t-small t-b t-min');
  });
  assert.deepEqual(res,[[1,0],[1,0]]);
  F['quant-connective']=fig(s,'<b>Vì sao ∀ đi với →, ∃ đi với ∧.</b> Mỗi hàng là một đối tượng; S = Student(x), K = Knows(x, arithmetic). Hai cột cuối là giá trị của hai cách viết với từng đối tượng; ∀ là hội cả cột, ∃ là tuyển cả cột. Thế giới 1 đúng là “mọi sinh viên đều biết số học”, nhưng cách viết bằng ∧ cho 0 vì cái bàn không phải sinh viên. Thế giới 2 không có sinh viên nào biết số học, nhưng cách viết ∃ bằng → vẫn cho 1, cũng vì cái bàn: vế trái sai nên phép kéo theo đúng.',232,'Lượng từ đi với phép nối nào');
}
{ // Skolem hóa: hàm khi ∃ nằm trong ∀, hằng khi ∃ đứng ngoài
  const xs=['alice','bob','carol'],panel=(ox,title,formula,after,map,fname)=>{
    let s=rect(ox+10,8,340,262,'nd-soft',10)+t(ox+180,32,title,'t-small t-b')+t(ox+180,54,formula,'t-small t-mono');
    const lovers=[...new Set(Object.values(map))];
    xs.forEach((x,k)=>{s+=`<circle cx="${ox+250}" cy="${116+k*54}" r="24" class="nd"/>`+t(ox+250,120.5+k*54,x,'t-small t-b');});
    lovers.forEach((y,k)=>{const cy=lovers.length===1?170:116+k*108;s+=`<circle cx="${ox+90}" cy="${cy}" r="24" class="nd-violet"/>`+t(ox+90,cy+4.5,y,'t-small t-b');
      xs.filter(x=>map[x]===y).forEach(x=>{const ty=116+xs.indexOf(x)*54,d=Math.hypot(160,ty-cy);s+=arrow(ox+90+160*26/d,cy+(ty-cy)*26/d,ox+250-160*26/d,ty-(ty-cy)*26/d);});});
    s+=t(ox+90,84,'y = '+fname,'t-small t-violet t-b')+t(ox+250,84,'x','t-small t-muted t-b');
    s+=t(ox+180,262,after,'t-small t-mono t-b');
    return s;
  };
  let s=panel(0,'∃ nằm trong ∀: người yêu phụ thuộc x','∀x ∃y Loves(y, x)','⇒ ∀x Loves(Z(x), x)',{alice:'dan',bob:'eve',carol:'dan'},'Z(x)');
  s+=panel(360,'∃ đứng ngoài: một người cho tất cả','∃y ∀x Loves(y, x)','⇒ ∀x Loves(c, x)',{alice:'dan',bob:'dan',carol:'dan'},'c');
  F['skolem']=fig(s,'<b>Skolem hóa đặt tên cho điều được hứa là “tồn tại”.</b> Mũi tên từ y tới x nghĩa là Loves(y, x). Trái: mỗi người được một người nào đó yêu, và người đó có thể khác nhau theo x (alice và carol được dan yêu, bob được eve yêu); hàm mới Z chọn ra người ấy, Z(x). Phải: một người yêu tất cả, không phụ thuộc x, nên chỉ cần một hằng mới c. Công thức sau Skolem hóa thỏa được khi và chỉ khi công thức gốc thỏa được, và chứng minh bằng phản chứng chỉ cần chừng đó.',280,'Hàm Skolem và hằng Skolem');
}

/* ---------- Ghi vào HTML ---------- */
const used=new Set(),usedN=new Set();
for(const name of FILES){
  const p=path.join(ROOT,name);let s=fs.readFileSync(p,'utf8');
  s=s.replace(/<!-- generated:([\w-]+) -->[\s\S]*?<!-- \/generated:\1 -->/g,(m,k)=>{if(!F[k])throw new Error('Thiếu hình '+k);used.add(k);return `<!-- generated:${k} -->\n${F[k]}\n<!-- /generated:${k} -->`;});
  s=s.replace(/<!-- number:([\w-]+) -->[\s\S]*?<!-- \/number:\1 -->/g,(m,k)=>{if(!NUM[k])throw new Error('Thiếu số '+k);usedN.add(k);return `<!-- number:${k} -->${NUM[k]}<!-- /number:${k} -->`;});
  fs.writeFileSync(p,s.replace(/\r\n/g,'\n'));
}
const missing=[...Object.keys(F).filter(k=>!used.has(k)),...Object.keys(NUM).filter(k=>!usedN.has(k))];
if(missing.length)throw new Error('Chưa đặt vào bài: '+missing.join(', '));
console.log(`Generated ${used.size} figures/tables and ${usedN.size} numbers; logic checks: OK.`);
