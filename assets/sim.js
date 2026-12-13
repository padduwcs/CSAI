/* CSAI — các mô phỏng từng bước. Mỗi .sim[data-sim] chứa một <script type="application/json"> cấu hình.
   Mọi con số đều được tính bằng code từ cấu hình, không vẽ tay. */
(function(){
'use strict';
const NS='http://www.w3.org/2000/svg';
let UID=0;
function S(tag,attrs,parent,text){const e=document.createElementNS(NS,tag);if(attrs)for(const k in attrs){if(attrs[k]!=null)e.setAttribute(k,attrs[k]);}if(text!=null)e.textContent=text;if(parent)parent.appendChild(e);return e;}
function fmt(x,d){if(d==null)d=2;if(x===Infinity)return '+∞';if(x===-Infinity)return '−∞';if(x==null||Number.isNaN(x))return '?';const m=Math.pow(10,d);let r=Math.round(x*m)/m;if(Object.is(r,-0))r=0;return String(r).replace('-','−');}
const esc=s=>String(s).replace(/[&<>]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;'}[c]));

/* ---------- khung chung ---------- */
function shell(root,o){
  root.innerHTML='';
  const h=document.createElement('div');h.className='sim-h';
  h.innerHTML=`<div class="ttl">${o.title||'Mô phỏng'}${o.sub?`<small>${o.sub}</small>`:''}</div><div class="sim-ctl"></div>`;
  root.append(h);
  if(o.legend){const lg=document.createElement('div');lg.className='legend';lg.innerHTML=o.legend;root.append(lg);}
  const body=document.createElement('div');body.className='sim-body'+(o.stack?' stack':'');
  const viz=document.createElement('div');viz.className='sim-viz';
  const side=document.createElement('div');side.className='sim-side';
  body.append(viz,side);root.append(body);
  const note=document.createElement('div');note.className='sim-note';note.setAttribute('aria-live','polite');root.append(note);
  return {ctl:h.querySelector('.sim-ctl'),viz,side,note,body};
}
function stepper(ctl,onRender){
  const w=document.createElement('span');w.className='sim-ctl';
  w.innerHTML='<button type="button" data-a="reset" title="Về bước đầu">⏮</button><button type="button" data-a="prev">◀ Lùi</button><span class="sim-step"></span><button type="button" class="primary" data-a="next">Bước tiếp ▶</button><button type="button" data-a="end" title="Đến bước cuối">⏭</button>';
  ctl.append(w);
  let steps=[],i=0;const lab=w.querySelector('.sim-step');const B=a=>w.querySelector(`[data-a=${a}]`);
  function go(k){i=Math.max(0,Math.min(steps.length-1,k));lab.textContent=`Bước ${i}/${steps.length-1}`;B('prev').disabled=B('reset').disabled=i===0;B('next').disabled=B('end').disabled=i===steps.length-1;onRender(steps[i],i,steps);}
  w.addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;({reset:()=>go(0),prev:()=>go(i-1),next:()=>go(i+1),end:()=>go(steps.length-1)})[b.dataset.a]();});
  const api={set(s){steps=s;go(/(^|[?&#])end$/.test(location.search+location.hash)?s.length-1:0);},go,get i(){return i;},
    /* khi in: nhảy tới bước cuối (giấy không bấm được), in xong trả lại bước cũ */
    toEnd(){if(api.saved==null&&steps.length){api.saved=i;go(steps.length-1);}},
    restore(){if(api.saved!=null){go(api.saved);api.saved=null;}}};
  STEPPERS.push(api);return api;
}
const STEPPERS=[];
window.CSAI_prepareSimsForPrint=()=>STEPPERS.forEach(s=>s.toEnd());
addEventListener('beforeprint',()=>STEPPERS.forEach(s=>s.toEnd()));
addEventListener('afterprint',()=>STEPPERS.forEach(s=>s.restore()));
function seg(ctl,options,cur,onChange){
  const s=document.createElement('span');s.className='seg';
  options.forEach(([v,l])=>{const b=document.createElement('button');b.type='button';b.textContent=l;b.dataset.v=v;b.setAttribute('aria-pressed',String(v===cur));if(v===cur)b.classList.add('on');s.append(b);});
  s.addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;s.querySelectorAll('button').forEach(x=>{x.classList.toggle('on',x===b);x.setAttribute('aria-pressed',String(x===b));});onChange(b.dataset.v);});
  ctl.append(s);return s;
}
function newSvg(parent,w,h){parent.innerHTML='';return S('svg',{viewBox:`0 0 ${w} ${h}`,role:'img'},parent);}
function haloText(g,x,y,txt,cls,anchor){const t=S('text',{x,y,'text-anchor':anchor||'middle',class:cls||'',style:'paint-order:stroke;stroke:var(--surface);stroke-width:4px;stroke-linejoin:round'},g,txt);return t;}

/* ---------- Tìm kiếm trên đồ thị: UCS và A* ---------- */
function graphSim(root,cfg){
  const algos=cfg.algos||['ucs'];let algo=cfg.algo||algos[0];
  const NAMES={ucs:'UCS',astar:'A*'};
  const ui=shell(root,{title:cfg.title||'Mô phỏng tìm kiếm',sub:cfg.sub,stack:true,legend:'<span><i style="border-color:var(--chance);background:var(--chance-soft)"></i>Frontier: đã thấy, chờ xét</span><span><i style="border-color:var(--ok);background:var(--ok-soft)"></i>Explored: đã chốt chi phí</span><span><i style="border-color:var(--accent);background:var(--accent)"></i>Đang mở rộng</span>'});
  if(algos.length>1)seg(ui.ctl,algos.map(a=>[a,NAMES[a]]),algo,v=>{algo=v;st.set(build());});
  const st=stepper(ui.ctl,render);
  const adj={};for(const n in cfg.nodes)adj[n]=[];
  cfg.edges.forEach(([u,v,c])=>{adj[u].push([v,c]);if(!cfg.directed)adj[v].push([u,c]);});
  for(const n in adj)adj[n].sort((a,b)=>a[0]<b[0]?-1:a[0]>b[0]?1:0);
  const H=n=>algo==='astar'?((cfg.h&&cfg.h[n])||0):0;
  const copy=o=>JSON.parse(JSON.stringify(o));
  function pathTo(n,ex){const p=[n];let c=n;while(ex[c]&&ex[c].par!=null){c=ex[c].par;p.unshift(c);}return p;}
  function build(){
    const steps=[],fr={},ex={};
    fr[cfg.start]={g:0,par:null};
    steps.push({fr:copy(fr),ex:copy(ex),cur:null,upd:{},note:`Khởi tạo: frontier chỉ chứa trạng thái bắt đầu <b>${cfg.start}</b> với g = 0${algo==='astar'?` (ưu tiên f = g + h = 0 + ${fmt(H(cfg.start))})`:''}. Explored còn rỗng. Bấm “Bước tiếp” để lấy phần tử có ưu tiên nhỏ nhất ra.`});
    for(let guard=0;guard<300;guard++){
      const keys=Object.keys(fr);
      if(!keys.length){steps.push({fr:copy(fr),ex:copy(ex),cur:null,upd:{},note:'Frontier rỗng mà chưa lấy được đích ra: không có đường đi.'});break;}
      keys.sort((a,b)=>(fr[a].g+H(a))-(fr[b].g+H(b))||(a<b?-1:1));
      const s=keys[0],rec=fr[s];delete fr[s];ex[s]=rec;
      const pri=algo==='astar'?`f = ${fmt(rec.g)} + ${fmt(H(s))} = ${fmt(rec.g+H(s))}`:`g = ${fmt(rec.g)}`;
      const tie=keys.length>1&&(fr[keys[1]].g+H(keys[1]))===(rec.g+H(s))?' (hòa điểm ưu tiên, chọn theo thứ tự chữ cái)':'';
      if(s===cfg.goal){const p=pathTo(s,ex);steps.push({fr:copy(fr),ex:copy(ex),cur:s,upd:{},done:p,note:`Lấy <b>${s}</b> ra khỏi frontier (${pri} nhỏ nhất${tie}). ${s} là đích nên dừng. Chi phí tối ưu = <b>${fmt(rec.g)}</b>, đường đi lần ngược theo cột “đến từ”: <b>${p.join(' → ')}</b>. Tổng cộng đã mở rộng <b>${Object.keys(ex).length}</b> trạng thái.`});break;}
      const upd={},parts=[];
      for(const [t,c] of adj[s]){
        if(ex[t]){parts.push(`${t} đã chốt, bỏ qua`);continue;}
        const ng=rec.g+c;
        if(!fr[t]){fr[t]={g:ng,par:s};upd[t]=1;parts.push(`thêm <b>${t}</b>: g = ${fmt(rec.g)} + ${fmt(c)} = ${fmt(ng)}`);}
        else if(ng<fr[t].g){parts.push(`<b>${t}</b> giảm từ ${fmt(fr[t].g)} xuống ${fmt(ng)} (qua ${s} rẻ hơn)`);fr[t]={g:ng,par:s};upd[t]=1;}
        else parts.push(`${t}: ${fmt(rec.g)} + ${fmt(c)} = ${fmt(ng)} không tốt hơn ${fmt(fr[t].g)}, giữ nguyên`);
      }
      steps.push({fr:copy(fr),ex:copy(ex),cur:s,upd,note:`Lấy <b>${s}</b> ra (${pri} nhỏ nhất${tie}) và chốt chi phí ${fmt(rec.g)}. Xét các bước đi từ ${s}: ${parts.length?parts.join('; '):'không có'}.`});
    }
    return steps;
  }
  const xs=Object.values(cfg.nodes).map(p=>p[0]),ys=Object.values(cfg.nodes).map(p=>p[1]);
  const pad=36,minx=Math.min(...xs)-pad,miny=Math.min(...ys)-pad-(cfg.h?12:0),W=Math.max(...xs)-minx+pad,Hh=Math.max(...ys)-miny+pad+14;
  const mid='ar'+(++UID);
  function render(step){
    const svg=newSvg(ui.viz,W,Hh);svg.setAttribute('viewBox',`${minx} ${miny} ${W} ${Hh}`);
    const defs=S('defs',null,svg);const mk=S('marker',{id:mid,viewBox:'0 0 10 10',refX:9,refY:5,markerWidth:7,markerHeight:7,orient:'auto-start-reverse'},defs);S('path',{d:'M0,0L10,5L0,10z',class:'arrow-head'},mk);
    const P=cfg.nodes,R=19;
    const pathSet=new Set();if(step.done)for(let k=1;k<step.done.length;k++)pathSet.add(step.done[k-1]+'>'+step.done[k]);
    const treeSet=new Set();for(const m of [step.ex,step.fr])for(const n in m)if(m[n].par!=null)treeSet.add(m[n].par+'>'+n);
    const ge=S('g',null,svg);
    cfg.edges.forEach(([u,v,c])=>{
      const [x1,y1]=P[u],[x2,y2]=P[v];const dx=x2-x1,dy=y2-y1,L=Math.hypot(dx,dy);
      const a=[x1+dx/L*R,y1+dy/L*R],b=[x2-dx/L*(R+(cfg.directed?3:0)),y2-dy/L*(R+(cfg.directed?3:0))];
      const on=k=>pathSet.has(k)||(!cfg.directed&&pathSet.has(k.split('>').reverse().join('>')));
      const tr=k=>treeSet.has(k)||(!cfg.directed&&treeSet.has(k.split('>').reverse().join('>')));
      const key=u+'>'+v;const cls=on(key)?'s-edge-path':tr(key)?'s-edge-tree':'s-edge';
      S('line',{x1:a[0],y1:a[1],x2:b[0],y2:b[1],class:cls,'marker-end':cfg.directed?`url(#${mid})`:null},ge);
      const mx=(x1+x2)/2-dy/L*11,my=(y1+y2)/2+dx/L*11+4;haloText(ge,mx,my,fmt(c),'t-small t-b');
    });
    for(const n in P){
      const [x,y]=P[n];const g=S('g',null,svg);
      let cls='s-node';if(step.ex[n])cls='s-node s-explored';if(step.fr[n])cls='s-node s-frontier';if(step.cur===n)cls='s-node s-current';
      S('circle',{cx:x,cy:y,r:R,class:cls},g);
      if(n===cfg.goal)S('circle',{cx:x,cy:y,r:R+5,fill:'none',class:'ln-dash'},g);
      S('text',{x,y:y+5,'text-anchor':'middle',class:'t-b'+(step.cur===n?' on-current':'')},g,n);
      const rec=step.ex[n]||step.fr[n];
      if(rec)haloText(g,x,y+R+15,'g='+fmt(rec.g),'t-small'+(step.ex[n]?' t-ok':' t-ch')+' t-b');
      if(algo==='astar'&&cfg.h)haloText(g,x,y-R-6,'h='+fmt(cfg.h[n]||0),'t-small t-muted');
    }
    // bảng
    const keys=Object.keys(step.fr).sort((a,b)=>(step.fr[a].g+H(a))-(step.fr[b].g+H(b))||(a<b?-1:1));
    let t=`<h5>Frontier · hàng đợi ưu tiên</h5><table><tr><th>Trạng thái</th><th>g</th>${algo==='astar'?'<th>h</th><th>f = g+h</th>':''}<th>đến từ</th></tr>`;
    if(!keys.length)t+=`<tr><td colspan="5" style="color:var(--muted)">(rỗng)</td></tr>`;
    keys.forEach((k,i)=>{const r=step.fr[k];t+=`<tr class="${i===0?'top':step.upd[k]?'new':''}"><td>${k}</td><td>${fmt(r.g)}</td>${algo==='astar'?`<td>${fmt(H(k))}</td><td>${fmt(r.g+H(k))}</td>`:''}<td>${r.par??'—'}</td></tr>`;});
    t+='</table><p style="margin:-4px 0 10px;color:var(--muted);font-size:.78rem">Dòng tô đậm là phần tử sẽ được lấy ra ở bước tiếp; dòng xanh vừa được thêm/cập nhật.</p>';
    t+=`<h5>Explored · đã chốt (theo thứ tự)</h5><div class="chips">${Object.keys(step.ex).map(k=>`<span class="chip${k===step.cur?' hot':''}">${k}: ${fmt(step.ex[k].g)}</span>`).join('')||'<span style="color:var(--muted)">(rỗng)</span>'}</div>`;
    ui.side.innerHTML=t;ui.note.innerHTML=step.note;
  }
  st.set(build());
}

/* ---------- bố cục cây ---------- */
function layoutTree(root,dx,dy){
  let leaf=0,id=0;const list=[];
  (function walk(n,d,par){n.id=id++;n.d=d;n.par=par;list.push(n);
    if(n.c&&n.c.length){n.c.forEach(ch=>walk(ch,d+1,n));n.x=(n.c[0].x+n.c[n.c.length-1].x)/2;}
    else{n.x=30+leaf*dx;leaf++;}
    n.y=34+d*dy;})(root,0,null);
  return {list,W:Math.max(60,30+(leaf-1)*dx+30),H:34+Math.max(...list.map(n=>n.d))*dy+40};
}

/* ---------- Duyệt cây: DFS và BFS ---------- */
function traverseSim(root,cfg){
  const algos=cfg.algos||['dfs','bfs'];let algo=cfg.algo||algos[0];
  const ui=shell(root,{title:cfg.title||'DFS và BFS',sub:cfg.sub,legend:'<span><i style="border-color:var(--chance);background:var(--chance-soft)"></i>Đang nằm trong stack/queue</span><span><i style="border-color:var(--ok);background:var(--ok-soft)"></i>Đã thăm</span><span><i style="border-color:var(--accent);background:var(--accent)"></i>Vừa lấy ra</span>'});
  seg(ui.ctl,algos.map(a=>[a,a.toUpperCase()]),algo,v=>{algo=v;st.set(build());});
  const st=stepper(ui.ctl,render);
  const L=layoutTree(cfg.tree,58,70);
  function build(){
    const steps=[];let box=[cfg.tree];const order=[];
    const dsName=algo==='dfs'?'stack':'queue';
    steps.push({box:box.map(n=>n.n),order:[],cur:null,note:`Khởi tạo: đưa gốc <b>${cfg.tree.n}</b> vào ${dsName}.`});
    while(box.length){
      const n=algo==='dfs'?box.pop():box.shift();order.push(n.n);
      if(cfg.goal&&n.n===cfg.goal){steps.push({box:box.map(x=>x.n),order:[...order],cur:n.n,done:true,note:`Lấy <b>${n.n}</b> ra: đây là đích, dừng. ${algo.toUpperCase()} đã thăm ${order.length} nút: ${order.join(', ')}.`});return steps;}
      const kids=(n.c||[]);
      if(algo==='dfs')for(let k=kids.length-1;k>=0;k--)box.push(kids[k]);else kids.forEach(k=>box.push(k));
      steps.push({box:box.map(x=>x.n),order:[...order],cur:n.n,note:`Lấy <b>${n.n}</b> ra từ ${algo==='dfs'?'<b>đỉnh stack</b> (vào sau, ra trước)':'<b>đầu queue</b> (vào trước, ra trước)'}. ${kids.length?`Đưa các con ${kids.map(k=>k.n).join(', ')} vào ${dsName}${algo==='dfs'?' theo thứ tự ngược để con trái nằm trên đỉnh':' ở cuối hàng'}.`:'Nút lá, không có con.'}`});
    }
    steps[steps.length-1].note+=' Đã duyệt hết cây.';
    return steps;
  }
  function render(step){
    const svg=newSvg(ui.viz,L.W,L.H);
    L.list.forEach(n=>{if(n.par)S('line',{x1:n.par.x,y1:n.par.y,x2:n.x,y2:n.y,class:'s-edge'},svg);});
    L.list.forEach(n=>{
      const g=S('g',null,svg);let cls='s-node';
      const oi=step.order.indexOf(n.n);
      if(oi>=0)cls+=' s-explored';if(step.box.includes(n.n))cls+=' s-frontier';if(step.cur===n.n)cls='s-node s-current';
      S('circle',{cx:n.x,cy:n.y,r:16,class:cls},g);
      if(cfg.goal===n.n)S('circle',{cx:n.x,cy:n.y,r:21,fill:'none',class:'ln-dash'},g);
      S('text',{x:n.x,y:n.y+5,'text-anchor':'middle',class:'t-b'+(step.cur===n.n?' on-current':'')},g,n.n);
      if(oi>=0)haloText(g,n.x+19,n.y-12,String(oi+1),'t-small t-acc t-b','start');
    });
    const ds=algo==='dfs'?'Stack (đỉnh ở bên phải)':'Queue (đầu hàng ở bên trái)';
    ui.side.innerHTML=`<h5>${ds}</h5><div class="chips">${step.box.map((x,i)=>`<span class="chip${(algo==='dfs'?i===step.box.length-1:i===0)?' hot':''}">${x}</span>`).join('')||'<span style="color:var(--muted)">(rỗng)</span>'}</div><h5>Thứ tự thăm</h5><div class="chips">${step.order.map((x,i)=>`<span class="chip">${i+1}. ${x}</span>`).join('')||'<span style="color:var(--muted)">(chưa có)</span>'}</div><p style="color:var(--muted);font-size:.8rem">Phần tử tô đậm là phần tử sẽ được lấy ra ở bước tiếp.</p>`;
    ui.note.innerHTML=step.note;
  }
  st.set(build());
}

/* ---------- Cây trò chơi: minimax, expectimax, expectiminimax, alpha-beta ---------- */
function gameSim(root,cfg){
  const modes=cfg.modes||['minimax'];let mode=cfg.mode||modes[0];
  const MN={minimax:'Minimax',expectimax:'Expectimax',alphabeta:'Alpha-beta',expectiminimax:'Expectiminimax'};
  const nLeaves=(function cnt(n){return 'v' in n?1:n.c.reduce((x,c)=>x+cnt(c),0);})(cfg.tree);
  const ui=shell(root,{title:cfg.title||'Cây trò chơi',sub:cfg.sub,stack:nLeaves>6,legend:'<span><i style="border-color:var(--max);background:var(--max-soft);border-radius:2px"></i>▲ MAX (agent)</span><span><i style="border-color:var(--min);background:var(--min-soft);border-radius:2px"></i>▼ MIN (đối thủ)</span><span><i style="border-color:var(--chance);background:var(--chance-soft)"></i>● Nút ngẫu nhiên</span>'});
  if(modes.length>1)seg(ui.ctl,modes.map(m=>[m,MN[m]]),mode,v=>{mode=v;st.set(build());});
  const st=stepper(ui.ctl,render);
  const L=layoutTree(cfg.tree,cfg.dx||56,cfg.dy||82);
  let lab=0;const AUTO='ABCDEFGHIJKLMNOPQRSTUVWXYZ';
  L.list.forEach(n=>{if(!('v' in n))n.label=n.n||(n.par?AUTO[lab++]:'gốc');});
  const kind=n=>('v' in n)?'leaf':n.t==='max'?'max':n.t==='chance'?'chance':(mode==='expectimax'?'chance':'min');
  const probs=n=>n.p||n.c.map(()=>1/n.c.length);
  const name=n=>n.label;
  function build(){
    const steps=[];const val={},part={},done={},pruned={},ab={};let leafCount=0;
    const snap=(cur,note,extra)=>steps.push(Object.assign({val:{...val},part:{...part},done:{...done},pruned:{...pruned},ab:JSON.parse(JSON.stringify(ab)),cur,note,leaves:leafCount},extra||{}));
    snap(null,mode==='alphabeta'?'Alpha-beta duyệt cây theo chiều sâu (DFS), từ trái sang phải, mang theo khoảng [α, β]: α là mức tốt nhất MAX đã chắc chắn có, β là mức tốt nhất MIN đã chắc chắn có trên đường từ gốc xuống.':'Giá trị ở lá đã biết. Ta tính ngược từ dưới lên: mỗi bước hoàn tất một nút khi mọi con của nó đã có giá trị.');
    if(mode!=='alphabeta'){
      (function ev(n){
        if('v' in n){val[n.id]=n.v;return n.v;}
        const vs=n.c.map(ev);const k=kind(n);let v,expr;
        if(k==='max'){v=Math.max(...vs);expr=`max(${vs.map(x=>fmt(x)).join(', ')})`;}
        else if(k==='min'){v=Math.min(...vs);expr=`min(${vs.map(x=>fmt(x)).join(', ')})`;}
        else{const p=probs(n);v=vs.reduce((s,x,i)=>s+p[i]*x,0);expr=vs.map((x,i)=>`${fmt(p[i],3)}×(${fmt(x)})`).join(' + ');}
        val[n.id]=v;done[n.id]=1;
        const who={max:'MAX — agent chọn con lớn nhất',min:'MIN — đối thủ chọn con nhỏ nhất',chance:n.t==='chance'?'ngẫu nhiên — lấy trung bình có trọng số theo xác suất':'đối thủ được mô hình hóa ngẫu nhiên — lấy trung bình theo xác suất'}[k];
        snap(n.id,`Nút <b>${name(n)}</b> (${who}): ${expr} = <b>${fmt(v)}</b>.`);
        return v;})(cfg.tree);
    }else{
      (function abv(n,a,b){
        if('v' in n){leafCount++;val[n.id]=n.v;return n.v;}
        const isMax=kind(n)==='max';let v=isMax?-Infinity:Infinity;
        ab[n.id]=[a,b];part[n.id]=v;
        snap(n.id,`Vào nút <b>${name(n)}</b> (${isMax?'MAX':'MIN'}) với α = ${fmt(a)}, β = ${fmt(b)}.`);
        for(let i=0;i<n.c.length;i++){
          const ch=n.c[i];const cv=abv(ch,a,b);
          const old=v;v=isMax?Math.max(v,cv):Math.min(v,cv);part[n.id]=v;
          if(isMax)a=Math.max(a,v);else b=Math.min(b,v);ab[n.id]=[a,b];
          let note=`${'v' in ch?`Lá ${fmt(cv)}`:`Con ${name(ch)} trả về ${fmt(cv)}`} → nút <b>${name(n)}</b>: ${isMax?'max':'min'}(${fmt(old)}, ${fmt(cv)}) = ${fmt(v)}, nên ${isMax?`<b>${name(n)} ≥ ${fmt(v)}</b>; α = ${fmt(a)}`:`<b>${name(n)} ≤ ${fmt(v)}</b>; β = ${fmt(b)}`}.`;
          if(a>=b&&i<n.c.length-1){
            const rest=n.c.slice(i+1);rest.forEach(r=>(function mark(x){pruned[x.id]=1;(x.c||[]).forEach(mark);})(r));
            note+=` Vì α = ${fmt(a)} ≥ β = ${fmt(b)}: ${isMax?`MIN phía trên đã có lựa chọn chỉ ${fmt(b)}, không bao giờ để ván đi vào nút này (nơi MAX được ít nhất ${fmt(v)})`:`MAX phía trên đã có lựa chọn ${fmt(a)}, không bao giờ chọn nút này (nơi MIN ép xuống tối đa ${fmt(v)})`}. <b>Cắt tỉa</b> ${rest.length} nhánh còn lại.`;
            snap(n.id,note);break;
          }
          snap(n.id,note);
        }
        val[n.id]=v;done[n.id]=1;delete ab[n.id];delete part[n.id];
        const last=steps[steps.length-1];last.val[n.id]=v;last.done[n.id]=1;delete last.ab[n.id];delete last.part[n.id];last.note+=` Nút ${name(n)} xong: giá trị <b>${fmt(v)}</b>${n.par?`, trả về cho ${name(n.par)}`:''}.`;
        return v;})(cfg.tree,-Infinity,Infinity);
      const total=L.list.filter(n=>'v' in n).length;
      steps[steps.length-1].note+=` Chỉ đọc <b>${leafCount}/${total}</b> lá; kết quả ở gốc giống hệt minimax.`;
    }
    const lastStep=steps[steps.length-1];lastStep.policy=policyEdges();lastStep.final=true;
    return steps;
  }
  function policyEdges(){
    const set={};
    (function walk(n){if('v' in n)return;const k=kind(n);
      if(k==='max'||k==='min'){
        let best=null,bv=null;
        n.c.forEach(ch=>{const v=evalExact(ch);if(best==null||(k==='max'?v>bv:v<bv)){best=ch;bv=v;}});
        set[best.id]=1;walk(best);
      }else n.c.forEach(walk);})(cfg.tree);
    return set;
  }
  function evalExact(n){if('v' in n)return n.v;const vs=n.c.map(evalExact);const k=kind(n);if(k==='max')return Math.max(...vs);if(k==='min')return Math.min(...vs);const p=probs(n);return vs.reduce((s,x,i)=>s+p[i]*x,0);}
  function render(step){
    const svg=newSvg(ui.viz,L.W,L.H);
    L.list.forEach(n=>{if(!n.par)return;
      const g=S('g',{class:step.pruned[n.id]?'s-pruned':null},svg);
      const pol=step.policy&&step.policy[n.id];
      S('line',{x1:n.par.x,y1:n.par.y,x2:n.x,y2:n.y,class:pol?'s-edge-path':'s-edge','stroke-dasharray':step.pruned[n.id]?'4 4':null},g);
      const idx=n.par.c.indexOf(n);let lbl='';
      if(n.par.a)lbl=n.par.a[idx];
      if(kind(n.par)==='chance')lbl=(lbl?lbl+' ':'')+(n.par.pl?n.par.pl[idx]:fmt(probs(n.par)[idx],2));
      if(lbl)haloText(g,(n.par.x*0.45+n.x*0.55)+(n.x<n.par.x?-6:n.x>n.par.x?6:8),(n.par.y*0.45+n.y*0.55),lbl,'t-small t-muted',n.x<n.par.x?'end':n.x>n.par.x?'start':'start');
    });
    L.list.forEach(n=>{
      const g=S('g',{class:step.pruned[n.id]?'s-pruned':null},svg);const k=kind(n);const {x,y}=n;
      if(step.cur===n.id)S('circle',{cx:x,cy:y,r:28,fill:'none',stroke:'var(--accent)','stroke-width':2.5,'stroke-dasharray':'5 3'},g);
      let ty=y+5;
      if(k==='max'){S('polygon',{points:`${x},${y-21} ${x-23},${y+15} ${x+23},${y+15}`,class:'nd-max'},g);ty=y+10;}
      else if(k==='min'){S('polygon',{points:`${x-23},${y-15} ${x+23},${y-15} ${x},${y+21}`,class:'nd-min'},g);ty=y+1;}
      else if(k==='chance')S('circle',{cx:x,cy:y,r:19,class:'nd-ch'},g);
      else S('rect',{x:x-19,y:y-14,width:38,height:28,rx:6,class:'nd'},g);
      let txt='',cls='t-b';
      if(k==='leaf')txt=fmt(n.v);
      else if(step.done[n.id])txt=fmt(step.val[n.id],1);
      else if(step.part[n.id]!=null&&isFinite(step.part[n.id])){txt=(k==='max'?'≥':'≤')+fmt(step.part[n.id]);cls+=' t-acc';}
      else{txt='?';cls='t-muted';}
      S('text',{x,y:ty,'text-anchor':'middle',class:cls,style:'font-size:'+(txt.length>4?'11px':'13px')},g,txt);
      if(k!=='leaf')haloText(g,x+(k==='chance'?24:27),y-14,name(n),'t-small t-muted','start');
      if(step.ab[n.id])haloText(g,x,y-(k==='max'?28:24),`[${fmt(step.ab[n.id][0])}, ${fmt(step.ab[n.id][1])}]`,'t-small t-acc t-b');
    });
    // bảng bên
    let s='';
    if(mode==='alphabeta'){
      const total=L.list.filter(n=>'v' in n).length,pr=L.list.filter(n=>('v' in n)&&step.pruned[n.id]).length;
      s+=`<h5>Đường đệ quy hiện tại</h5><table><tr><th>Nút</th><th>Loại</th><th>α</th><th>β</th></tr>`;
      const act=L.list.filter(n=>step.ab[n.id]);
      s+=act.length?act.map(n=>`<tr${n.id===step.cur?' class="top"':''}><td>${name(n)}</td><td>${kind(n).toUpperCase()}</td><td>${fmt(step.ab[n.id][0])}</td><td>${fmt(step.ab[n.id][1])}</td></tr>`).join(''):'<tr><td colspan="4" style="color:var(--muted)">(trống)</td></tr>';
      s+=`</table><h5>Thống kê</h5><p style="margin:0">Đã đọc <b>${step.leaves}</b> lá · đã cắt <b>${pr}</b>/${total} lá.</p><p style="color:var(--muted);font-size:.8rem">“≥ 3” ở nút MAX nghĩa là giá trị chắc chắn ít nhất 3; “≤ 2” ở nút MIN nghĩa là chắc chắn nhiều nhất 2.</p>`;
    }else{
      s+=`<h5>Các nút đã tính</h5><table><tr><th>Nút</th><th>Loại</th><th class="n">Giá trị</th></tr>`;
      const dn=L.list.filter(n=>step.done[n.id]);
      s+=dn.length?dn.map(n=>`<tr${n.id===step.cur?' class="top"':''}><td>${name(n)}</td><td>${{max:'MAX',min:'MIN',chance:'Kỳ vọng'}[kind(n)]}</td><td class="n">${fmt(step.val[n.id])}</td></tr>`).join(''):'<tr><td colspan="3" style="color:var(--muted)">(chưa có)</td></tr>';
      s+='</table>';
    }
    if(step.final)s+=`<p style="margin-top:8px"><b>Đường tô xanh</b>: ${mode==='minimax'||mode==='alphabeta'?'nước đi tối ưu của cả hai bên':'hành động tối ưu của agent tại các nút MAX'}.</p>`;
    ui.side.innerHTML=s;ui.note.innerHTML=step.note;
  }
  st.set(build());
}

/* ---------- Value iteration ---------- */
function viSim(root,cfg){
  const ui=shell(root,{title:cfg.title||'Value iteration',sub:cfg.sub,stack:true});
  const st=stepper(ui.ctl,render);
  const states=cfg.states,ends=new Set(cfg.end||[]),g=cfg.gamma==null?1:cfg.gamma,T=cfg.T;
  let focus=cfg.focus||states.find(s=>!ends.has(s));
  const sel=document.createElement('label');sel.innerHTML='Xem chi tiết trạng thái <select>'+states.filter(s=>!ends.has(s)).map(s=>`<option${s===focus?' selected':''}>${s}</option>`).join('')+'</select>';
  ui.ctl.prepend(sel);sel.querySelector('select').addEventListener('change',e=>{focus=e.target.value;st.go(st.i);});
  const V=[Object.fromEntries(states.map(s=>[s,0]))],PI=[{}];
  const Q=(s,a,Vp)=>T[s][a].reduce((acc,[s2,p,r])=>acc+p*(r+g*Vp[s2]),0);
  for(let t=1;t<=(cfg.iters||10);t++){
    const Vp=V[t-1],Vn={},pn={};
    states.forEach(s=>{if(ends.has(s)){Vn[s]=0;return;}let best=-Infinity,ba=null;for(const a in T[s]){const q=Q(s,a,Vp);if(q>best+1e-12){best=q;ba=a;}}Vn[s]=best;pn[s]=ba;});
    V.push(Vn);PI.push(pn);
  }
  const wrap=document.createElement('div');
  wrap.className='tbl-wrap';ui.viz.append(wrap);
  const steps=V.map((v,t)=>({t}));
  function render(step){
    const t=step.t;
    let h=`<table class="tbl"><tr><th>Vòng t</th>${states.map(s=>`<th class="n">V<sub>t</sub>(${s})</th>`).join('')}</tr>`;
    const from=Math.max(0,t-5);
    if(from>0)h+=`<tr><td colspan="${states.length+1}" style="color:var(--muted)">… (ẩn ${from} vòng đầu)</td></tr>`;
    for(let k=from;k<=t;k++)h+=`<tr class="${k===t?'hl':''}"><td>${k}</td>${states.map(s=>`<td class="n">${ends.has(s)?'0':fmt(V[k][s])}</td>`).join('')}</tr>`;
    if(t>0)h+=`<tr class="good"><td>π<sub>${t}</sub></td>${states.map(s=>`<td class="n">${ends.has(s)?'—':PI[t][s]}</td>`).join('')}</tr>`;
    wrap.innerHTML=h+'</table>';
    if(t===0){ui.side.innerHTML='<p style="margin:0">Vòng 0: chưa nhìn được bước nào về tương lai, nên mọi giá trị khởi tạo bằng 0.</p>';ui.note.innerHTML='Bấm “Bước tiếp” để thực hiện một vòng cập nhật Bellman cho mọi trạng thái.';return;}
    const Vp=V[t-1],s=focus;
    let d=`<h5>Chi tiết tại trạng thái ${s}, vòng ${t} (dùng V<sub>${t-1}</sub>)</h5>`;
    for(const a in T[s]){
      const terms=T[s][a].map(([s2,p,r])=>`${fmt(p,3)}·(${fmt(r)} + ${fmt(g,3)}·${fmt(Vp[s2])})`).join(' + ');
      d+=`<p style="margin:.3rem 0">Q(${s}, <b>${a}</b>) = ${terms} = <b>${fmt(Q(s,a,Vp))}</b></p>`;
    }
    d+=Object.keys(T[s]).length>1?`<p style="margin:.3rem 0">⇒ V<sub>${t}</sub>(${s}) = max các Q = <b>${fmt(V[t][s])}</b>, chọn <b>${PI[t][s]}</b>.</p>`:`<p style="margin:.3rem 0">⇒ V<sub>${t}</sub>(${s}) = <b>${fmt(V[t][s])}</b> (chính sách cố định chọn ${PI[t][s]}).</p>`;
    ui.side.innerHTML=d;
    const diff=Math.max(...states.map(x=>Math.abs(V[t][x]-Vp[x])));
    ui.note.innerHTML=`Vòng ${t}: mỗi trạng thái nhìn xa thêm một bước, dùng bảng giá trị của vòng trước. Thay đổi lớn nhất so với vòng trước: <b>${fmt(diff,4)}</b>${diff<1e-3?' — gần như không đổi nữa, giá trị đã hội tụ.':'.'}`;
  }
  st.set(steps);
}

/* ---------- Gradient descent cho hồi quy tuyến tính ---------- */
function gdSim(root,cfg){
  const ui=shell(root,{title:cfg.title||'Gradient descent',sub:cfg.sub});
  const pts=cfg.points,n=pts.length;let eta=cfg.eta||0.1,mode=cfg.mode||'gd';let w,hist,ptr,last;
  seg(ui.ctl,[['gd','Gradient descent'],['sgd','SGD']],mode,v=>{mode=v;reset();});
  const lab=document.createElement('label');lab.innerHTML=`η <input type="range" min="0.01" max="${cfg.etaMax||0.3}" step="0.01" value="${eta}"><output>${eta}</output>`;ui.ctl.append(lab);
  lab.querySelector('input').addEventListener('input',e=>{eta=+e.target.value;lab.querySelector('output').textContent=eta.toFixed(2);reset();});
  const bw=document.createElement('span');bw.className='sim-ctl';bw.innerHTML='<button type="button" data-a="r">⏮ Đặt lại</button><button type="button" class="primary" data-a="s">Bước tiếp ▶</button><button type="button" data-a="m">+10 bước</button>';ui.ctl.append(bw);
  bw.addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;if(b.dataset.a==='r')reset();if(b.dataset.a==='s')step(1);if(b.dataset.a==='m')step(10);});
  const loss=w=>pts.reduce((s,[x,y])=>s+Math.pow(w[0]+w[1]*x-y,2),0)/n;
  function reset(){w=(cfg.w||[0,0]).slice();hist=[{w:w.slice(),L:loss(w)}];ptr=0;last=null;draw();}
  function step(k){
    for(let i=0;i<k;i++){
      let g0=0,g1=0,used;
      if(mode==='gd'){pts.forEach(([x,y])=>{const r=w[0]+w[1]*x-y;g0+=2*r/n;g1+=2*r*x/n;});used='tất cả '+n+' điểm';}
      else{const [x,y]=pts[ptr%n];const r=w[0]+w[1]*x-y;g0=2*r;g1=2*r*x;used=`điểm (${x}, ${y})`;ptr++;}
      last={w:w.slice(),g:[g0,g1],used};
      w=[w[0]-eta*g0,w[1]-eta*g1];hist.push({w:w.slice(),L:loss(w)});
      if(!isFinite(w[0])||Math.abs(w[0])>1e6)break;
    }
    draw();
  }
  /* khi in: chạy tiếp tới lúc hội tụ (tối đa 200 bước) để giấy in ra trạng thái cuối; in xong trả lại như cũ */
  let saved=null;
  STEPPERS.push({
    toEnd(){if(saved)return;saved={w:w.slice(),hist:hist.slice(),ptr,last};
      for(let t=hist.length-1;t<200;t++){const a=hist[hist.length-1].L;step(1);const b=hist[hist.length-1].L;if(!isFinite(b)||Math.abs(a-b)<1e-7)break;}},
    restore(){if(!saved)return;({w,hist,ptr,last}=saved);w=w.slice();saved=null;draw();}});
  const xr=cfg.xr||[0,5],yr=cfg.yr||[0,5];
  function draw(){
    const Wd=420,Hd=300,ml=36,mb=30,mt=12,mr=12;
    const X=x=>ml+(x-xr[0])/(xr[1]-xr[0])*(Wd-ml-mr),Y=y=>Hd-mb-(y-yr[0])/(yr[1]-yr[0])*(Hd-mb-mt);
    const svg=newSvg(ui.viz,Wd,Hd);
    for(let x=Math.ceil(xr[0]);x<=xr[1];x++){S('line',{x1:X(x),x2:X(x),y1:Y(yr[0]),y2:Y(yr[1]),class:'grid'},svg);S('text',{x:X(x),y:Hd-mb+16,'text-anchor':'middle',class:'t-small t-muted'},svg,x);}
    for(let y=Math.ceil(yr[0]);y<=yr[1];y++){S('line',{x1:X(xr[0]),x2:X(xr[1]),y1:Y(y),y2:Y(y),class:'grid'},svg);S('text',{x:ml-8,y:Y(y)+4,'text-anchor':'end',class:'t-small t-muted'},svg,y);}
    S('text',{x:Wd-mr,y:Hd-mb-6,'text-anchor':'end',class:'t-small t-muted'},svg,'x');S('text',{x:ml+6,y:mt+10,class:'t-small t-muted'},svg,'y');
    const f=x=>w[0]+w[1]*x;
    if(isFinite(w[0])){
      pts.forEach(([x,y])=>S('line',{x1:X(x),y1:Y(y),x2:X(x),y2:Y(f(x)),class:'ln-min','stroke-dasharray':'3 3'},svg));
      const cl=v=>Math.max(-1e4,Math.min(1e4,v));
      S('line',{x1:X(xr[0]),y1:cl(Y(f(xr[0]))),x2:X(xr[1]),y2:cl(Y(f(xr[1]))),class:'ln-acc'},svg);
    }
    pts.forEach(([x,y],i)=>S('circle',{cx:X(x),cy:Y(y),r:6,class:mode==='sgd'&&last&&last.used.includes(`(${x}, ${y})`)?'f-min':'f-ink'},svg));
    // đồ thị loss nhỏ
    const L=hist.map(h=>h.L),k=L.length;
    let s=`<h5>Tham số và loss</h5><table><tr><th>t</th><th>w₀ (chặn)</th><th>w₁ (dốc)</th><th>TrainLoss</th></tr>`;
    hist.slice(-6).forEach((h,i,arr)=>{const t=k-arr.length+i;s+=`<tr${i===arr.length-1?' class="top"':''}><td>${t}</td><td>${fmt(h.w[0],3)}</td><td>${fmt(h.w[1],3)}</td><td>${fmt(h.L,3)}</td></tr>`;});
    s+='</table><h5>TrainLoss theo số bước</h5>';
    const cw=260,ch=90,mx=Math.max(...L.filter(isFinite).slice(0,200),1e-9);
    s+=`<svg viewBox="0 0 ${cw} ${ch}" style="width:100%;height:auto"><line x1="0" y1="${ch-1}" x2="${cw}" y2="${ch-1}" class="grid"/>`;
    const pl=L.slice(0,200).map((v,i)=>`${(i/Math.max(1,Math.min(199,k-1)))*(cw-4)+2},${ch-4-Math.min(1,v/mx)*(ch-10)}`).join(' ');
    s+=`<polyline points="${pl}" class="ln-acc" style="stroke-width:2"/></svg>`;
    ui.side.innerHTML=s;
    if(!last){ui.note.innerHTML=`Bắt đầu từ w = (${fmt(w[0])}, ${fmt(w[1])}): đường dự đoán ${w[1]===0&&w[0]===0?'nằm sát trục hoành':''}. Các đoạn đỏ đứt là sai số của từng điểm. Bấm “Bước tiếp” để đi một bước ngược hướng gradient.`;return;}
    const div=!isFinite(hist[hist.length-1].L)||hist[hist.length-1].L>hist[0].L*10;
    ui.note.innerHTML=`Bước vừa rồi dùng <b>${last.used}</b>: gradient = (${fmt(last.g[0],3)}, ${fmt(last.g[1],3)}). Cập nhật w ← w − η·∇ = (${fmt(last.w[0],3)} − ${eta.toFixed(2)}×${fmt(last.g[0],3)}, ${fmt(last.w[1],3)} − ${eta.toFixed(2)}×${fmt(last.g[1],3)}) = (<b>${fmt(w[0],3)}</b>, <b>${fmt(w[1],3)}</b>).${div?' <b style="color:var(--min)">Loss đang tăng vọt: η quá lớn khiến mỗi bước nhảy vượt qua đáy rồi văng xa hơn.</b>':''}`;
  }
  reset();
}

/* ---------- k-means ---------- */
function kmeansSim(root,cfg){
  const ui=shell(root,{title:cfg.title||'k-means',sub:cfg.sub});
  const st=stepper(ui.ctl,render);
  const pts=cfg.points,K=cfg.init.length;const COL=['var(--max)','var(--min)','var(--ok)','var(--violet)'];
  const d2=(a,b)=>(a[0]-b[0])**2+(a[1]-b[1])**2;
  const steps=[];let mu=cfg.init.map(m=>m.slice()),z=pts.map(()=>-1);
  const lossOf=(z,mu)=>z.reduce((s,k,i)=>k<0?s:s+d2(pts[i],mu[k]),0);
  steps.push({mu:mu.map(m=>m.slice()),z:z.slice(),phase:'init',note:`Khởi tạo ${K} tâm cụm (dấu ✕). Chưa điểm nào được gán cụm.`});
  for(let it=0;it<10;it++){
    const nz=pts.map((p,i)=>{let b=z[i]<0?0:z[i];for(let k=0;k<K;k++)if(d2(p,mu[k])<d2(p,mu[b]))b=k;return b;});
    const changed=nz.some((k,i)=>k!==z[i]);z=nz;
    steps.push({mu:mu.map(m=>m.slice()),z:z.slice(),phase:'assign',loss:lossOf(z,mu),note:`<b>Bước gán (cố định tâm, chọn z):</b> mỗi điểm về cụm có tâm gần nhất. ${changed?'Có điểm đổi cụm.':'Không điểm nào đổi cụm: thuật toán đã hội tụ.'} Loss = tổng bình phương khoảng cách = <b>${fmt(lossOf(z,mu))}</b>.`});
    if(!changed&&it>0)break;
    mu=mu.map((m,k)=>{const mem=pts.filter((p,i)=>z[i]===k);if(!mem.length)return m;return [mem.reduce((s,p)=>s+p[0],0)/mem.length,mem.reduce((s,p)=>s+p[1],0)/mem.length];});
    steps.push({mu:mu.map(m=>m.slice()),z:z.slice(),phase:'update',loss:lossOf(z,mu),note:`<b>Bước cập nhật (cố định z, chọn tâm):</b> mỗi tâm dời về trung bình cộng các điểm của cụm mình. Mất mát sau cập nhật là <b>${fmt(lossOf(z,mu))}</b>.`});
  }
  const xr=cfg.xr||[0,10],yr=cfg.yr||[0,8];
  function render(step){
    const Wd=420,Hd=300,m=26;const X=x=>m+(x-xr[0])/(xr[1]-xr[0])*(Wd-2*m),Y=y=>Hd-m-(y-yr[0])/(yr[1]-yr[0])*(Hd-2*m);
    const svg=newSvg(ui.viz,Wd,Hd);
    for(let x=xr[0];x<=xr[1];x+=2)S('line',{x1:X(x),x2:X(x),y1:Y(yr[0]),y2:Y(yr[1]),class:'grid'},svg);
    for(let y=yr[0];y<=yr[1];y+=2)S('line',{x1:X(xr[0]),x2:X(xr[1]),y1:Y(y),y2:Y(y),class:'grid'},svg);
    if(step.phase!=='init')pts.forEach((p,i)=>{const c=step.mu[step.z[i]];S('line',{x1:X(p[0]),y1:Y(p[1]),x2:X(c[0]),y2:Y(c[1]),stroke:COL[step.z[i]],'stroke-width':1.2,'stroke-dasharray':'3 3',opacity:.6},svg);});
    pts.forEach((p,i)=>S('circle',{cx:X(p[0]),cy:Y(p[1]),r:6.5,fill:step.z[i]<0?'var(--muted)':COL[step.z[i]],stroke:'var(--surface)','stroke-width':1.5},svg));
    step.mu.forEach((c,k)=>{const x=X(c[0]),y=Y(c[1]);S('path',{d:`M${x-9},${y-9}L${x+9},${y+9}M${x+9},${y-9}L${x-9},${y+9}`,stroke:COL[k],'stroke-width':4,'stroke-linecap':'round'},svg);});
    let s='<h5>Tâm cụm</h5><table><tr><th>Cụm</th><th>Tâm μ</th><th>Số điểm</th></tr>';
    step.mu.forEach((c,k)=>{s+=`<tr><td><span style="color:${COL[k]}">●</span> ${k+1}</td><td>(${fmt(c[0])}, ${fmt(c[1])})</td><td>${step.z.filter(v=>v===k).length}</td></tr>`;});
    s+='</table>';if(step.loss!=null)s+=`<p>Loss hiện tại: <b>${fmt(step.loss)}</b></p>`;
    ui.side.innerHTML=s;ui.note.innerHTML=step.note;
  }
  st.set(steps);
}

/* ---------- CSP: backtracking tô màu bản đồ (cơ bản, forward checking, MCV + LCV, AC-3) ---------- */
const CSP_COL={R:'var(--min)',G:'var(--ok)',B:'var(--max)'};
const CSP_NAME={R:'đỏ',G:'xanh lá',B:'xanh dương'};
function cspSteps(cfg,mode){
  const V=cfg.order.slice(),D=cfg.domain,E=cfg.edges;
  const nb={};V.forEach(v=>nb[v]=[]);E.forEach(([a,b])=>{nb[a].push(b);nb[b].push(a);});
  const steps=[];let nAssign=0,nBack=0;
  const snap=(x,dom,extra)=>Object.assign({x:{...x},dom:Object.fromEntries(V.map(v=>[v,dom[v].slice()])),nAssign,nBack},extra);
  const copy=dom=>{const d={};V.forEach(u=>d[u]=dom[u].slice());return d;};
  /* forward checking: bỏ v khỏi miền các hàng xóm chưa gán của X */
  const lookFC=(dom,X,v,x)=>{const d=copy(dom);d[X]=[v];const log=[];
    nb[X].forEach(u=>{if(u in x)return;if(d[u].includes(v)){d[u]=d[u].filter(c=>c!==v);log.push([u,X,[v]]);}});return {d,log};};
  /* AC-3: lan truyền tiếp hễ miền của ai co lại */
  const lookAC3=(dom,X,v)=>{const d=copy(dom);d[X]=[v];const S=[X];const log=[];
    while(S.length){const j=S.shift();for(const i of nb[j]){const rm=d[i].filter(a=>!d[j].some(b=>b!==a));
      if(rm.length){d[i]=d[i].filter(a=>!rm.includes(a));log.push([i,j,rm]);if(!S.includes(i))S.push(i);}}}
    return {d,log};};
  const look=mode!=='basic',mcv=mode==='mcv'||mode==='ac3';
  function rec(x,dom){
    const un=V.filter(v=>!(v in x));
    if(!un.length){steps.push(snap(x,dom,{done:true}));return true;}
    let X=un[0],tie=[];
    if(mcv){let best=Infinity;for(const u of un)if(dom[u].length<best){best=dom[u].length;X=u;}tie=un.filter(u=>dom[u].length===best);}
    let vals=look?dom[X].slice():D.slice(),score=null;
    if(mcv){score={};vals.forEach(v=>{const {d}=lookFC(dom,X,v,x);score[v]=nb[X].filter(u=>!(u in x)).reduce((s,u)=>s+d[u].length,0);});
      vals=vals.slice().sort((a,b)=>score[b]-score[a]);}
    steps.push(snap(x,dom,{pick:X,tie,score,vals}));
    for(const v of vals){
      const bad=nb[X].filter(u=>(u in x)&&x[u]===v);
      if(bad.length){steps.push(snap(x,dom,{cur:X,tryv:v,conflict:bad}));continue;}
      nAssign++;const x2={...x,[X]:v};let d2=dom,log=[];
      if(look){const r=mode==='ac3'?lookAC3(dom,X,v):lookFC(dom,X,v,x);d2=r.d;log=r.log;}
      const empty=V.filter(u=>!(u in x2)&&d2[u].length===0);
      steps.push(snap(x2,d2,{cur:X,assigned:v,empty,log}));
      if(empty.length)continue;
      if(rec(x2,d2))return true;
    }
    nBack++;steps.push(snap(x,dom,{back:X}));return false;
  }
  const dom0={};V.forEach(v=>dom0[v]=D.slice());
  steps.push(snap({},dom0,{init:true}));rec({},dom0);return steps;
}
function cspSim(root,cfg){
  const LAB={basic:'Cơ bản',fc:'Forward checking',mcv:'FC + MCV + LCV',ac3:'AC-3 + MCV + LCV'};
  const modes=cfg.modes||['basic','fc','mcv','ac3'];let mode=cfg.mode||modes[0];
  const ui=shell(root,{title:cfg.title||'Backtracking tô màu bản đồ',sub:cfg.sub,legend:'<span><i style="border-color:var(--accent);background:var(--accent-soft)"></i>Biến đang xét</span><span><i style="border-color:var(--min);background:var(--min-soft)"></i>Miền rỗng</span><span>Ô vuông nhỏ dưới tên vùng: các màu còn trong miền</span>'});
  seg(ui.ctl,modes.map(m=>[m,LAB[m]]),mode,v=>{mode=v;st.set(cspSteps(cfg,mode));});
  const st=stepper(ui.ctl,render);
  const R=cfg.regions,[W,H]=cfg.view||[300,240];
  const c=v=>`<b style="color:${CSP_COL[v]}">${v}</b>`;
  const list=a=>a.join(', ');
  function note(s){
    const ord=list(cfg.order);
    if(s.init)return {basic:`Phép gán rỗng, mọi vùng còn đủ ba màu. Chế độ <b>cơ bản</b>: chọn biến theo thứ tự cố định ${ord}, thử màu theo thứ tự R, G, B, không nhìn trước. Chỉ kiểm tra δ với các vùng đã tô.`,
      fc:`Phép gán rỗng. Vẫn thứ tự cố định ${ord} và thứ tự màu R, G, B, nhưng mỗi lần gán sẽ <b>forward checking</b>: xóa màu vừa dùng khỏi miền của các vùng kề chưa tô.`,
      mcv:`Phép gán rỗng. Mỗi bước chọn biến bằng <b>MCV</b> (miền nhỏ nhất, hòa thì theo thứ tự ${ord}), sắp giá trị bằng <b>LCV</b>, và forward checking sau mỗi lần gán.`,
      ac3:`Phép gán rỗng. Như chế độ trước (MCV, LCV) nhưng nhìn trước bằng <b>AC-3</b>: miền của ai co lại thì kiểm tra tiếp các hàng xóm của nó.`}[mode];
    if(s.pick){
      let t=mode==='basic'||mode==='fc'?`Chọn biến tiếp theo theo thứ tự cố định: <b>${s.pick}</b>.`
        :`MCV: <b>${s.pick}</b> có miền nhỏ nhất (${s.dom[s.pick].length} giá trị)${s.tie.length>1?`, hòa với ${list(s.tie.filter(u=>u!==s.pick))} nên lấy theo thứ tự cố định`:''}.`;
      if(s.score)t+=` LCV xếp giá trị: ${s.vals.map(v=>`${c(v)} (hàng xóm chưa tô còn tổng ${s.score[v]} giá trị)`).join(', ')}.`;
      else t+=` Thứ tự thử: ${s.vals.map(c).join(', ')}.`;
      return t;}
    if(s.conflict)return `Thử ${s.cur} = ${c(s.tryv)}: δ = 0 vì ${list(s.conflict.map(u=>`[${s.cur} ≠ ${u}] = 0`))} (${list(s.conflict)} đã là ${s.tryv}). Bỏ giá trị này, không đi xuống nhánh đó.`;
    if(s.assigned){
      let t=`Gán <b>${s.cur} = </b>${c(s.assigned)}`+(mode==='basic'?`: δ = 1, không vi phạm ràng buộc nào với các vùng đã tô.`:'.');
      if(mode==='fc')t+=s.log.length?` Forward checking: xóa ${c(s.assigned)} khỏi miền của ${list(s.log.map(l=>l[0]))}.`:' Forward checking: không vùng kề nào chưa tô còn màu này, miền không đổi.';
      if(mode==='mcv')t+=s.log.length?` Forward checking: xóa ${c(s.assigned)} khỏi miền của ${list(s.log.map(l=>l[0]))}.`:' Forward checking: miền không đổi.';
      if(mode==='ac3')t+=s.log.length?` AC-3: ${list(s.log.map(([i,j,rm])=>`${i} bỏ ${rm.map(c).join(', ')} (vì ${j})`))}.`:' AC-3: không miền nào đổi.';
      if(s.empty&&s.empty.length)t+=` Miền của <b>${list(s.empty)}</b> rỗng: phép gán này không thể mở rộng, bỏ ${s.cur} = ${s.assigned} ngay.`;
      return t;}
    if(s.back)return `Đã thử hết giá trị của <b>${s.back}</b> mà không đi tiếp được: quay lui lên biến gán trước đó.`;
    if(s.done)return `Đủ ${cfg.order.length} vùng, mọi ràng buộc đều thỏa. Mọi factor là ràng buộc nên phép gán nhất quán đầu tiên là đủ, dừng. Tổng cộng <b>${s.nAssign}</b> lần gán, <b>${s.nBack}</b> lần quay lui.`;
    return '';
  }
  function render(s){
    const svg=newSvg(ui.viz,W,H);
    const hot=s.cur||s.pick||s.back;
    for(const k in R){const r=R[k],v=s.x[k];
      S('polygon',{points:r.poly.map(p=>p.join(',')).join(' '),style:`fill:${v?CSP_COL[v]:'var(--surface-2)'};fill-opacity:${v?.42:1};stroke:${k===hot?'var(--accent)':'var(--ink-2)'};stroke-width:${k===hot?3:1.2};stroke-linejoin:round`},svg);}
    for(const k in R){const r=R[k],[lx,ly]=r.lab,emp=!(k in s.x)&&s.dom[k].length===0;
      haloText(svg,lx,ly,k,'t-b'+(emp?' t-min':''));
      const dm=s.dom[k],w=10,x0=lx-(cfg.domain.length*(w+2)-2)/2;
      cfg.domain.forEach((v,i)=>{const on=dm.includes(v);S('rect',{x:x0+i*(w+2),y:ly+5,width:w,height:w,rx:2,style:on?`fill:${CSP_COL[v]};stroke:var(--surface);stroke-width:1`:'fill:none;stroke:var(--line-2);stroke-width:1;stroke-dasharray:2 2'},svg);});
      if(emp)S('rect',{x:x0-3,y:ly+2,width:cfg.domain.length*(w+2)+4,height:w+6,rx:3,style:'fill:none;stroke:var(--min);stroke-width:1.6'},svg);
    }
    let h='<h5>Miền giá trị</h5><table><tr><th>Biến</th><th>Còn lại</th><th>Đã gán</th></tr>';
    cfg.order.forEach(k=>{const dm=s.dom[k];h+=`<tr${k===hot?' class="top"':''}><td>${k}</td><td>${dm.length?dm.map(c).join(' '):'<b style="color:var(--min)">rỗng</b>'}</td><td>${s.x[k]?c(s.x[k]):'·'}</td></tr>`;});
    h+=`</table><h5>Thống kê</h5><p style="margin:0">Số lần gán: <b>${s.nAssign}</b> · quay lui: <b>${s.nBack}</b></p>`;
    ui.side.innerHTML=h;ui.note.innerHTML=note(s);
  }
  st.set(cspSteps(cfg,mode));
}

/* ---------- Chuỗi theo dõi vật thể: factor quan sát o_i và factor chuyển t_i ---------- */
function chainModel(cfg){
  const obs=cfg.obs,near=cfg.near||[2,1,0],dom=cfg.dom||[0,1,2],n=obs.length;
  const nf=(a,b)=>{const d=Math.abs(a-b);return d<near.length?near[d]:0;};
  /* các factor đã tính được của phép gán (một phần) x theo thứ tự X1..Xk */
  const factors=x=>{const f=[];x.forEach((v,i)=>{if(i>0)f.push({nm:`t${i}`,v:nf(x[i-1],v)});f.push({nm:`o${i+1}`,v:nf(v,obs[i])});});return f;};
  const weight=x=>factors(x).reduce((p,f)=>p*f.v,1);
  let best=null;(function all(x){if(x.length===n){const w=weight(x);if(!best||w>best.w)best={x:x.slice(),w};return;}dom.forEach(v=>all([...x,v]));})([]);
  return {obs,dom,n,nf,factors,weight,best};
}
const tup=x=>'('+x.join(', ')+')';

function beamSim(root,cfg){
  const M=chainModel(cfg);const Ks=cfg.Ks||[1,2,3];let K=cfg.K||Ks[0];
  const ui=shell(root,{title:cfg.title||'Beam search',sub:cfg.sub,legend:'<span><i style="border-color:var(--chance);background:var(--chance-soft)"></i>Vừa sinh ra (C′)</span><span><i style="border-color:var(--ok);background:var(--ok-soft)"></i>Được giữ trong C</span><span><i style="opacity:.35"></i>Bị cắt</span>'});
  seg(ui.ctl,Ks.map(k=>[String(k),`K = ${k}`]),String(K),v=>{K=+v;st.set(build());});
  const st=stepper(ui.ctl,render);
  function build(){
    const nodes=[{id:0,x:[],lvl:0,w:1,par:null}];let C=[nodes[0]];const steps=[];
    const keep={0:1};
    steps.push({nodes:1,keep:{...keep},lvl:0,note:`Ứng viên ban đầu: C = [ { } ], chỉ có phép gán rỗng (trọng số 1). Beam size K = ${K}.`});
    for(let i=0;i<M.n;i++){
      const Cp=[];C.forEach(p=>M.dom.forEach(v=>{const x=[...p.x,v];const nd={id:nodes.length,x,lvl:i+1,w:M.weight(x),par:p.id};nodes.push(nd);Cp.push(nd);}));
      steps.push({nodes:nodes.length,keep:{...keep},lvl:i+1,cand:Cp.map(n=>n.id),phase:'extend',note:`<b>Mở rộng</b> tầng ${i+1}: mỗi ứng viên trong C nhận thêm X${i+1} = ${M.dom.join(', ')}, được ${Cp.length} phép gán một phần. Trọng số mới = trọng số cũ × các factor vừa tính được (${i?`t${i} và o${i+1}`:'o1'}).`});
      const sorted=Cp.slice().sort((a,b)=>b.w-a.w);const kept=sorted.slice(0,K);
      kept.forEach(n=>keep[n.id]=1);
      const cut=sorted[K];const tieNote=cut&&cut.w===kept[kept.length-1].w&&cut.w>0?` Có <b>hòa ở ranh giới</b>: ${sorted.filter(n=>n.w===cut.w).map(n=>tup(n.x)).join(', ')} cùng trọng số ${fmt(cut.w)} nhưng chỉ còn chỗ cho ${kept.filter(n=>n.w===cut.w).length}; ta giữ cái sinh ra trước.`:'';
      C=kept;
      steps.push({nodes:nodes.length,keep:{...keep},lvl:i+1,cand:Cp.map(n=>n.id),phase:'prune',note:`<b>Cắt tỉa</b>: giữ ${Math.min(K,Cp.length)} phép gán có trọng số lớn nhất: ${kept.map(n=>`${tup(n.x)} = ${fmt(n.w)}`).join(', ')}.${tieNote}`});
    }
    const top=C[0];const opt=M.best;
    const path={};for(let p=top;p;p=p.par!=null?nodes[p.par]:null)path[p.id]=1;
    steps.push({nodes:nodes.length,keep:{...keep},lvl:M.n,cand:[],path,final:true,note:`Kết quả: <b>${tup(top.x)}</b> với trọng số <b>${fmt(top.w)}</b>. ${top.w===opt.w?`Trùng với phép gán tối ưu ${tup(opt.x)}.`:`Không tối ưu: phép gán tốt nhất là ${tup(opt.x)} với trọng số ${fmt(opt.w)}, nhưng tiền tố của nó đã bị cắt ở một tầng trước.`}`});
    build.nodes=nodes;return steps;
  }
  function render(s){
    const nodes=build.nodes.slice(0,s.nodes),levels=[];nodes.forEach(n=>(levels[n.lvl]=levels[n.lvl]||[]).push(n));
    const maxW=Math.max(...levels.map(l=>l.length),3*Math.max(...Ks));const W=Math.max(420,maxW*58+40),H=M.n*86+70;
    const pos={};levels.forEach((l,d)=>l.forEach((n,i)=>{pos[n.id]=[W/2+(i-(l.length-1)/2)*Math.min(58,(W-40)/l.length),36+d*86];}));
    const svg=newSvg(ui.viz,W,H);
    for(let d=1;d<=M.n;d++)haloText(svg,8,36+d*86+4,'X'+d,'t-small t-muted t-b','start');
    const state=n=>s.keep[n.id]?'keep':(s.phase==='extend'&&s.cand.includes(n.id))?'new':'cut';
    nodes.forEach(n=>{if(n.par==null)return;const [x1,y1]=pos[n.par],[x2,y2]=pos[n.id];const st_=state(n);
      S('line',{x1,y1,x2,y2,class:s.path&&s.path[n.id]?'s-edge-path':'s-edge',opacity:st_==='cut'?.25:1},svg);
      haloText(svg,(x1+x2)/2+(x2<x1?-5:5),(y1+y2)/2,String(n.x[n.x.length-1]),'t-small t-muted',x2<x1?'end':'start');});
    nodes.forEach(n=>{const [x,y]=pos[n.id];const st_=state(n);const g=S('g',{opacity:st_==='cut'?.3:1},svg);
      S('circle',{cx:x,cy:y,r:15,class:n.par==null?'s-node':st_==='keep'?'s-explored':st_==='new'?'s-frontier':'s-node'},g);
      S('text',{x,y:y+4,'text-anchor':'middle',class:'t-small t-b'},g,n.par==null?'{ }':fmt(n.w));
    });
    let h='';
    if(s.cand&&s.cand.length){const cs=s.cand.map(id=>build.nodes[id]).slice().sort((a,b)=>b.w-a.w);
      h+=`<h5>C′ ở tầng ${s.lvl} (xếp theo trọng số)</h5><table><tr><th>Phép gán</th><th>Trọng số</th><th></th></tr>`;
      cs.forEach(n=>{const f=M.factors(n.x);h+=`<tr${s.keep[n.id]&&s.phase==='prune'?' class="top"':''}><td>${tup(n.x)}</td><td>${f.map(q=>q.v).join('·')} = <b>${fmt(n.w)}</b></td><td>${s.phase==='prune'?(s.keep[n.id]?'giữ':'cắt'):''}</td></tr>`;});
      h+='</table>';}
    else h+=`<h5>Ghi chú</h5><p style="margin:0">Số trong mỗi nút là trọng số của phép gán một phần dẫn tới nút đó; số trên cạnh là giá trị vừa gán.</p>`;
    if(s.final)h+=`<p style="margin-top:8px">Đường tô xanh: phép gán beam search trả về.</p>`;
    ui.side.innerHTML=h;ui.note.innerHTML=s.note;
  }
  st.set(build());
}

function icmSim(root,cfg){
  const M=chainModel(cfg);const inits=cfg.inits||[[0,0,1]];let ini=0;
  const ui=shell(root,{title:cfg.title||'Iterated conditional modes (ICM)',sub:cfg.sub,legend:'<span><i style="border-color:var(--accent);background:var(--accent-soft)"></i>Biến đang được gán lại và các factor chạm nó</span>'});
  seg(ui.ctl,inits.map((x,i)=>[String(i),'Bắt đầu '+tup(x)]),'0',v=>{ini=+v;st.set(build());});
  const st=stepper(ui.ctl,render);
  const touch=i=>{const f=[`o${i+1}`];if(i>0)f.unshift(`t${i}`);if(i<M.n-1)f.push(`t${i+1}`);return f;};
  function build(){
    let x=inits[ini].slice();const steps=[{x:x.slice(),note:`Khởi tạo bằng phép gán đầy đủ ${tup(x)}, trọng số ${M.factors(x).map(f=>f.v).join('·')} = <b>${fmt(M.weight(x))}</b>.`}];
    for(let pass=1;pass<=10;pass++){let changed=false;
      for(let i=0;i<M.n;i++){
        const rows=M.dom.map(v=>{const y=x.slice();y[i]=v;const f=M.factors(y);const loc=f.filter(q=>touch(i).includes(q.nm));return {v,loc,w:M.weight(y),lw:loc.reduce((p,q)=>p*q.v,1)};});
        const mx=Math.max(...rows.map(r=>r.w));const old=x[i];const nv=rows.find(r=>r.v===old).w===mx?old:rows.find(r=>r.w===mx).v;
        const ch=nv!==old;if(ch)changed=true;x[i]=nv;
        steps.push({x:x.slice(),focus:i,rows,pick:nv,pass,note:`Vòng ${pass}, gán lại <b>X${i+1}</b> (giữ nguyên các biến khác). Chỉ các factor chạm X${i+1} (${touch(i).join(', ')}) thay đổi theo v. ${ch?`Chọn X${i+1} = ${nv}: trọng số tăng lên <b>${fmt(M.weight(x))}</b>.`:mx===0?`Mọi lựa chọn đều cho trọng số 0, giữ nguyên X${i+1} = ${old}.`:`Giá trị hiện tại ${old} đã tốt nhất${rows.filter(r=>r.w===mx).length>1?' (hòa thì giữ giá trị cũ)':''}, không đổi.`}`});
      }
      if(!changed){steps.push({x:x.slice(),final:true,note:`Cả vòng ${pass} không biến nào đổi: ICM <b>hội tụ</b> ở ${tup(x)} với trọng số <b>${fmt(M.weight(x))}</b>. ${M.weight(x)===M.best.w?'Đây cũng là tối ưu toàn cục.':`Tối ưu toàn cục là ${tup(M.best.x)} với trọng số ${fmt(M.best.w)}: ICM kẹt ở một <b>cực đại địa phương</b>, vì không đổi riêng một biến nào làm trọng số tăng.`}`});break;}
    }
    return steps;
  }
  function render(s){
    const W=560,H=200,X=i=>110+i*170,yv=130,yo=46;
    const svg=newSvg(ui.viz,W,H);const hot=s.focus!=null?touch(s.focus):[];
    const f=Object.fromEntries(M.factors(s.x).map(q=>[q.nm,q.v]));
    const sq=(x,y,nm,sub)=>{const on=hot.includes(nm);S('rect',{x:x-15,y:y-15,width:30,height:30,rx:3,class:on?'nd-acc':'nd'},svg);
      S('text',{x,y:y+5,'text-anchor':'middle',class:'t-b'},svg,String(f[nm]));
      haloText(svg,x,y-21,nm+(sub||''),'t-small '+(on?'t-acc t-b':'t-muted'));};
    for(let i=0;i<M.n;i++){S('line',{x1:X(i),y1:yo,x2:X(i),y2:yv,class:'ln-ink'},svg);if(i<M.n-1)S('line',{x1:X(i),y1:yv,x2:X(i+1),y2:yv,class:'ln-ink'},svg);}
    for(let i=0;i<M.n;i++){sq(X(i),yo,`o${i+1}`,` (đo ${M.obs[i]})`);if(i<M.n-1)sq((X(i)+X(i+1))/2,yv,`t${i+1}`);}
    for(let i=0;i<M.n;i++){const on=s.focus===i;S('circle',{cx:X(i),cy:yv,r:21,class:on?'nd-acc':'nd'},svg);
      if(on)S('circle',{cx:X(i),cy:yv,r:27,fill:'none',stroke:'var(--accent)','stroke-width':2,'stroke-dasharray':'5 3'},svg);
      S('text',{x:X(i),y:yv+6,'text-anchor':'middle',class:'t-big'},svg,String(s.x[i]));haloText(svg,X(i),yv+42,'X'+(i+1),'t-small t-b');}
    haloText(svg,W-10,H-8,`Weight = ${M.factors(s.x).map(q=>q.v).join('·')} = ${fmt(M.weight(s.x))}`,'t-b','end');
    let h='';
    if(s.rows){h+=`<h5>Thử X${s.focus+1} = v</h5><table><tr><th>v</th><th>${touch(s.focus).join('·')}</th><th>Weight</th></tr>`;
      s.rows.forEach(r=>{h+=`<tr${r.v===s.pick?' class="top"':''}><td>${r.v}</td><td>${r.loc.map(q=>q.v).join('·')} = ${fmt(r.lw)}</td><td><b>${fmt(r.w)}</b></td></tr>`;});
      h+='</table><p style="color:var(--muted);font-size:.8rem">Cột giữa là tích các factor chạm biến đang xét. Các factor còn lại không đổi theo v, nên so cột giữa cũng đủ để chọn.</p>';}
    else h+=`<h5>Phép gán hiện tại</h5><p style="margin:0">${tup(s.x)}, trọng số <b>${fmt(M.weight(s.x))}</b></p>`;
    ui.side.innerHTML=h;ui.note.innerHTML=s.note;
  }
  st.set(build());
}

/* ---------- Mạng xác suất: thuật toán thuần ở probability.js, khung điều khiển như các bài cũ ---------- */
function probabilityApi(){if(!window.CSAI_probability)throw new Error('Chưa tải probability.js');return window.CSAI_probability;}
function probTable(head,rows){return '<table><tr>'+head.map(s=>'<th>'+s+'</th>').join('')+'</tr>'+rows.map(r=>'<tr>'+r.map(s=>'<td>'+s+'</td>').join('')+'</tr>').join('')+'</table>';}
function drawProbabilityChain(parent,m,x,focus){
  const svg=newSvg(parent,560,220);svg.setAttribute('aria-label','Phép gán hiện tại và các factor chạm biến đang cập nhật');
  const X=i=>100+i*180,hot=(name,i)=>focus===i||(name==='t'&&focus===i+1);
  for(let i=0;i<x.length;i++){
    const px=X(i);S('line',{x1:px,y1:55,x2:px,y2:140,class:'ln-ink'},svg);
    if(i<x.length-1)S('line',{x1:px,y1:140,x2:X(i+1),y2:140,class:'ln-ink'},svg);
    S('rect',{x:px-17,y:38,width:34,height:34,rx:3,class:hot('o',i)?'nd-acc':'nd'},svg);
    haloText(svg,px,60,m.f(x[i],m.obs[i]),'t-b');haloText(svg,px,25,'o'+(i+1)+' (đo '+m.obs[i]+')','t-small t-muted');
    if(i<x.length-1){const tx=px+90;S('rect',{x:tx-17,y:123,width:34,height:34,rx:3,class:hot('t',i)?'nd-acc':'nd'},svg);haloText(svg,tx,145,m.f(x[i],x[i+1]),'t-b');haloText(svg,tx,110,'t'+(i+1),'t-small t-muted');}
  }
  x.forEach((v,i)=>{S('circle',{cx:X(i),cy:140,r:23,class:i===focus?'nd-acc':'nd'},svg);haloText(svg,X(i),146,v,'t-big');haloText(svg,X(i),184,'X'+(i+1),'t-small t-b');});
  haloText(svg,550,214,'Weight = '+fmt(m.weight(x)),'t-small t-b','end');
}
function gibbsSim(root,cfg){
  const P=probabilityApi();let mode='gibbs',run;
  const ui=shell(root,{title:cfg.title,sub:cfg.sub,legend:'<span><i style="background:var(--accent-soft);border-color:var(--accent)"></i>Biến đang cập nhật và các factor chạm nó</span>'});
  seg(ui.ctl,[['gibbs','Gibbs'],['icm','ICM']],mode,v=>{mode=v;st.set(build());});
  const st=stepper(ui.ctl,render);
  function build(){run=P.gibbs(cfg,mode);root.dataset.exact=JSON.stringify(run.m.marginal);return run.steps;}
  function render(s,index,steps){
    drawProbabilityChain(ui.viz,run.m,s.x,s.i);
    let h='';
    if(s.probs){h+='<h5>Thử X'+(s.i+1)+' = v</h5>'+probTable(['v','Tích cục bộ','P(v | còn lại)'],run.m.dom.map((v,k)=>[k===s.k?'<b>'+v+' ←</b>':v,fmt(s.weights[k]),fmt(s.probs[k],4)]));}
    h+='<h5>'+(mode==='gibbs'?'Ước lượng biên / xác suất chính xác':'Tần suất ICM, không phải ước lượng biên')+'</h5>'+probTable(['Biến','Tần suất (0; 1; 2)','Chính xác'],s.counts.map((row,i)=>{const n=row.reduce((a,b)=>a+b,0);return ['X'+(i+1),row.map(c=>n?fmt(c/n,4):'·').join('; '),run.m.marginal[i].map(p=>fmt(p,4)).join('; ')];}));
    ui.side.innerHTML=h;
    const end=index===steps.length-1;
    if(s.initial)ui.note.innerHTML='Khởi tạo <b>'+tup(s.x)+'</b> có trọng số dương. Mỗi lần bấm cập nhật một biến, dùng ngay các giá trị mới nhất. Bộ đếm ban đầu bằng 0; chưa có ước lượng.';
    else ui.note.innerHTML='<b>Vòng '+s.pass+', sửa X'+(s.i+1)+'.</b> Giữ các biến khác ở '+tup(s.before)+'. '+(mode==='gibbs'?'Chuẩn hóa các trọng số; r = <b>'+fmt(s.r,5)+'</b> chọn giá trị <b>'+s.x[s.i]+'</b>.':'Chọn giá trị có trọng số lớn nhất; hòa thì giữ cũ. Giá trị được chọn: <b>'+s.x[s.i]+'</b>.')+' Phép gán mới '+tup(s.x)+'. Tăng bộ đếm của riêng X'+(s.i+1)+'.'+(end?(mode==='gibbs'?' <b>Đủ '+cfg.sweeps+' vòng.</b> Tần suất là ước lượng, không cần bằng hẳn xác suất chính xác.':' <b>Cả vòng không đổi: ICM dừng.</b> Tần suất của ICM không phải ước lượng Gibbs.'):'');
    root.dataset.state=JSON.stringify({x:s.x,counts:s.counts,pass:s.pass||0,mode});
  }
  st.set(build());
}
function imageGibbsSim(root,cfg){
  const P=probabilityApi();let missing=0.6,coherence=2,mode='gibbs',view='sample',run,viewButtons;
  const ui=shell(root,{title:cfg.title,sub:cfg.sub});
  const rebuild=()=>st.set(build());
  seg(ui.ctl,[['0.3','Thiếu 30%'],['0.6','Thiếu 60%'],['1','Thiếu 100%']],String(missing),v=>{missing=+v;rebuild();});
  seg(ui.ctl,[['2','Liên kết 2'],['10','Liên kết 10']],String(coherence),v=>{coherence=+v;rebuild();});
  seg(ui.ctl,[['gibbs','Gibbs'],['icm','ICM']],mode,v=>{mode=v;if(mode==='icm')view='sample';viewButtons.querySelectorAll('button').forEach(b=>{b.disabled=mode==='icm'&&b.dataset.v==='marginal';b.classList.toggle('on',b.dataset.v===view);});rebuild();});
  viewButtons=seg(ui.ctl,[['sample','Phép gán'],['marginal','Xác suất biên']],view,v=>{view=v;st.go(st.i);});
  const st=stepper(ui.ctl,render);
  function build(){run=P.image(cfg,{missing,coherence,mode});root.dataset.known=JSON.stringify(run.known);return run.steps;}
  function render(s,index,steps){
    const svg=newSvg(ui.viz,440,325);svg.setAttribute('aria-label','Ảnh hiện tại, các pixel bằng chứng và pixel đang cập nhật');
    const size=61,x0=55,y0=35;
    for(let r=0;r<run.h;r++)for(let c=0;c<run.w;c++){
      const known=run.known[r][c],n=s.visits[r][c],p=known?cfg.grid[r][c]:(n?s.counts[r][c]/n:null);
      const v=view==='sample'?s.x[r][c]:p;
      const fill=v==null?'var(--surface-2)':`color-mix(in srgb, var(--accent) ${v*100}%, var(--surface) ${100-v*100}%)`;
      S('rect',{x:x0+c*size,y:y0+r*size,width:size-4,height:size-4,rx:4,style:`fill:${fill};stroke:${r===s.r&&c===s.c?'var(--chance)':known?'var(--ink)':'var(--line)'};stroke-width:${known||r===s.r&&c===s.c?3:1}`},svg);
      haloText(svg,x0+c*size+(size-4)/2,y0+r*size+34,v==null?'?':view==='sample'?v:fmt(v,2),'t-small t-b');
    }
    const nKnown=run.known.flat().filter(Boolean).length;
    haloText(svg,220,304,'Viền đậm: '+nKnown+' pixel đã quan sát; cam: đang sửa','t-small t-muted');
    let h='<h5>Thiết lập</h5><p>Giữ '+nKnown+'/'+(run.w*run.h)+' pixel. Hệ số cùng màu: '+coherence+'.</p>';
    if(s.probs)h+='<h5>Pixel (hàng '+(s.r+1)+', cột '+(s.c+1)+')</h5>'+probTable(['v','Tích cục bộ','Xác suất'],[0,1].map(v=>[v,s.weights[v],fmt(s.probs[v],4)]));
    else h+='<p>Pixel thiếu được khởi tạo ngẫu nhiên. Pixel đã quan sát giữ đúng giá trị bằng chứng.</p>';
    ui.side.innerHTML=h;
    ui.note.innerHTML=s.initial?'Bấm để cập nhật từng pixel chưa quan sát. Tỉ lệ thiếu là xác suất ẩn mỗi pixel; số pixel thực sự bị ẩn được tính từ seed, nên không nhất thiết đúng bằng tỉ lệ đặt trước.':'<b>Vòng '+s.pass+'.</b> Dùng '+s.neighbors.length+' hàng xóm hiện tại. '+(mode==='gibbs'?'r = '+fmt(s.u,5)+'; bốc được '+s.x[s.r][s.c]+'.':'Chọn giá trị tốt nhất, hòa giữ cũ.')+' '+(view==='marginal'?'Màu là tần suất nhận 1 sau các lần cập nhật của pixel.':'Màu là giá trị của một phép gán hiện tại.')+(index===steps.length-1?(mode==='icm'?' Cả vòng không đổi, ICM dừng.':' Đã quét đủ '+cfg.sweeps+' vòng; mẫu cuối chưa phải “ảnh đúng chắc chắn”.'):'');
    root.dataset.state=JSON.stringify({x:s.x,pass:s.pass||0,view,mode,missing,coherence});
  }
  st.set(build());
}
function conditioningSim(root,cfg){
  const D=cfg.domain,F=cfg.factors,ui=shell(root,{title:cfg.title,sub:cfg.sub});
  const steps=[{initial:true}];let best=null;
  D.forEach((v,k)=>{
    const picks=F.map(f=>f[k].indexOf(Math.max(...f[k]))),values=F.map((f,j)=>f[k][picks[j]]),w=values.reduce((a,b)=>a*b,1);
    steps.push({k,picks,values,w,phase:'condition'});steps.push({k,picks,values,w,phase:'solve'});
    if(!best||w>best.w)best={k,picks,values,w};
  });steps.push({...best,phase:'done'});
  const st=stepper(ui.ctl,s=>{
    const svg=newSvg(ui.viz,540,250);svg.setAttribute('aria-label','Đồ thị hình sao trước và sau khi cố định tâm');
    const positions=[[270,45],[100,180],[440,180]];
    for(let j=1;j<3;j++){S('line',{x1:270,y1:65,x2:positions[j][0],y2:158,class:'ln-ink','stroke-dasharray':s.initial?'':'5 5'},svg);}
    positions.forEach(([x,y],i)=>{S('circle',{cx:x,cy:y,r:25,class:i===0&&!s.initial?'nd-acc':'nd'},svg);haloText(svg,x,y+5,s.initial?'X'+(i+1):i===0?D[s.k]:s.phase==='condition'?'X'+(i+1):D[s.picks[i-1]],'t-b');});
    if(!s.initial){haloText(svg,270,100,'X₁ cố định: hai lá chọn riêng','t-small t-acc');if(s.phase!=='condition')haloText(svg,270,235,s.values.join(' × ')+' = '+s.w,'t-b');}
    let h='<h5>Bảng factor</h5>'+probTable(['Tâm','f₁(tâm, X₂ = R/G/B)','f₂(tâm, X₃ = R/G/B)'],D.map((v,k)=>[s.k===k?'<b>'+v+'</b>':v,F[0][k].join(' / '),F[1][k].join(' / ')]));
    ui.side.innerHTML=h;
    ui.note.innerHTML=s.initial?'Chưa biết tâm: hai lá còn liên hệ qua tâm. Ta thử lần lượt từng giá trị của tâm.':s.phase==='condition'?'Cố định <b>X₁ = '+D[s.k]+'</b>. Mỗi factor hai ngôi thành một factor một ngôi trên lá; xem hàng tương ứng của từng bảng.':s.phase==='done'?'So kết quả qua ba giá trị tâm: <b>X₁ = '+D[s.k]+'</b> cho trọng số lớn nhất <b>'+s.w+'</b>, các lá chọn '+s.picks.map(k=>D[k]).join(', ')+'.':'Tối ưu riêng: X₂ = '+D[s.picks[0]]+' được '+s.values[0]+', X₃ = '+D[s.picks[1]]+' được '+s.values[1]+'. Ghép lại bằng phép nhân: <b>'+s.w+'</b>.';
  });st.set(steps);
}
function alarmSim(root,cfg){
  const all=probabilityApi().alarm(cfg.epsilon),ui=shell(root,{title:cfg.title,sub:cfg.sub});
  const names=['chưa biết gì','A = 1','A = 1 và E = 1'],steps=[];
  all.forEach((data,stage)=>['filter','sum','normalize'].forEach(phase=>steps.push({...data,stage,phase})));
  const st=stepper(ui.ctl,s=>{
    const svg=newSvg(ui.viz,450,240);svg.setAttribute('aria-label','Xác suất có trộm theo các bằng chứng');
    all.forEach((d,i)=>{const y=35+i*65;haloText(svg,15,y+15,names[i],'t-small','start');S('rect',{x:185,y,width:d.p*390,height:23,rx:3,style:`fill:${i===s.stage?'var(--accent)':'var(--line-2)'}`},svg);haloText(svg,435,y+16,fmt(d.p*100,2)+'%','t-small t-b','end');});
    ui.side.innerHTML='<h5>Bảng đồng thời: giữ hàng nào?</h5>'+probTable(['b e a','P gốc','Sau điều kiện'],s.rows.map(r=>[r.b+' '+r.e+' '+r.a,fmt(r.p,4),!r.keep?'loại':s.phase==='normalize'?'<b>'+fmt(r.posterior,4)+'</b>':'giữ']));
    const numerator=s.rows.filter(r=>r.keep&&r.b===1).reduce((a,r)=>a+r.p,0);
    ui.note.innerHTML='<b>Biết '+names[s.stage]+'.</b> '+(s.phase==='filter'?'Chỉ giữ các hàng khớp bằng chứng; chưa thay đổi tỉ lệ giữa các hàng còn lại.':s.phase==='sum'?'Tổng xác suất các hàng giữ lại = <b>'+fmt(s.z,4)+'</b>. Phần có B = 1 = <b>'+fmt(numerator,4)+'</b>.':'Chia các hàng còn lại cho '+fmt(s.z,4)+': <b>P(B = 1 | bằng chứng) = '+fmt(numerator,4)+' / '+fmt(s.z,4)+' = '+fmt(s.p,6)+'</b>.');
    root.dataset.state=JSON.stringify({stage:s.stage,phase:s.phase,p:s.p});
  });st.set(steps);
}
function generativePathSim(root,cfg){
  const P=probabilityApi();let alpha=0.5,evidence=false,run=0,data;
  const ui=shell(root,{title:cfg.title,sub:cfg.sub,stack:true});
  seg(ui.ctl,[['0.3','α = 0.3'],['0.5','α = 0.5'],['0.7','α = 0.7']],String(alpha),v=>{alpha=+v;run=0;st.set(build());});
  seg(ui.ctl,[['0','Chưa có bằng chứng'],['1','Biết X10 = (8, 2)']],'0',v=>{evidence=v==='1';run=0;st.set(build());});
  const more=document.createElement('button');more.type='button';more.textContent='Mẫu kế';more.addEventListener('click',()=>{run++;st.set(build());});ui.ctl.append(more);
  const st=stepper(ui.ctl,render);
  function build(){data=P.path(cfg,{alpha,evidence,run});return Array.from({length:cfg.steps+1},(_,t)=>({t}));}
  function render({t}){
    const svg=newSvg(ui.viz,720,330);svg.setAttribute('aria-label','Các bước sinh một quỹ đạo trên lưới');
    const maxX=cfg.steps,maxY=cfg.steps,dx=58,dy=23,X=v=>60+v*dx,Y=v=>40+v*dy;
    for(let i=0;i<=maxX;i++){S('line',{x1:X(i),y1:Y(0),x2:X(i),y2:Y(maxY),class:'grid'},svg);haloText(svg,X(i),Y(maxY)+25,i,'t-small t-muted');}
    for(let i=0;i<=maxY;i++)S('line',{x1:X(0),y1:Y(i),x2:X(maxX),y2:Y(i),class:'grid'},svg);
    if(evidence){const [x,y]=cfg.endpoint;S('circle',{cx:X(x),cy:Y(y),r:9,fill:'none',stroke:'var(--chance)','stroke-width':3},svg);haloText(svg,X(x)+14,Y(y)-12,'bằng chứng','t-small t-ch','start');}
    S('polyline',{points:data.points.slice(0,t+1).map(([x,y])=>X(x)+','+Y(y)).join(' '),fill:'none',class:'ln-acc','stroke-width':3},svg);
    data.points.slice(0,t+1).forEach(([x,y],i)=>{S('circle',{cx:X(x),cy:Y(y),r:4,class:'f-acc'},svg);if(i===t)haloText(svg,X(x)+12,Y(y)+16,'X'+i+' = ('+x+', '+y+')','t-small t-b','start');});
    const discarded=data.trials.length-1,p=data.draws.slice(0,t).reduce((v,r)=>v*(r<alpha?alpha:1-alpha),1);
    ui.side.innerHTML='<h5>Lệnh và lựa chọn</h5>'+probTable(['t','r','Hướng','Vị trí'],data.points.slice(0,t+1).map(([x,y],i)=>[i,i?fmt(data.draws[i-1],4):'·',i?(data.draws[i-1]<alpha?'phải':'xuống'):'bắt đầu',tup([x,y])]))+'<p>Xác suất sinh tiền tố này: <b>'+fmt(p,7)+'</b> (trước điều kiện hóa).</p>';
    ui.note.innerHTML=(evidence?'Đã bỏ <b>'+discarded+'</b> mẫu không khớp điểm cuối; đang xem mẫu đầu tiên khớp bằng chứng. ':'Mỗi lần chạy là một mẫu từ phân phối sinh. ')+(t?'Bước '+t+': r = '+fmt(data.draws[t-1],5)+(data.draws[t-1]<alpha?' < α: sang phải.':' ≥ α: xuống dưới.'):'Bắt đầu ở (0,0). Bấm để chạy từng lệnh của mẫu này.')+' Nút “Mẫu kế” đổi seed của lần chạy; đặt lại bước giữ cùng mẫu.';
    root.dataset.state=JSON.stringify({alpha,evidence,run,t,discarded,endpoint:data.points.at(-1),points:data.points});
  }
  st.set(build());
}

/* ---------- Bài 6.3: forward-backward trên lưới ---------- */
function forwardBackwardSim(root,cfg){
  const P=probabilityApi(),presets=cfg.presets||[cfg.obs];let obs=presets[0],m;
  const ui=shell(root,{title:cfg.title,sub:cfg.sub,stack:true,legend:'<span><i style="background:var(--accent-soft);border-color:var(--accent)"></i>Cột đang tính</span><span><i style="border-style:dashed"></i>Cạnh trọng số 0</span>'});
  seg(ui.ctl,presets.map((o,k)=>[String(k),'Số đo '+o.join(', ')]),'0',v=>{obs=presets[+v];st.set(build());});
  const st=stepper(ui.ctl,render);
  function build(){
    m=P.hmm({...cfg,obs});const n=m.n,steps=[{phase:'start'}];
    for(let i=0;i<n;i++)steps.push({phase:'F',i});
    for(let i=n-1;i>=0;i--)steps.push({phase:'B',i});
    for(let i=0;i<n;i++)steps.push({phase:'S',i});
    return steps;
  }
  const shown=(s,phase,i)=>{const order={F:1,B:2,S:3};if(s.phase==='start')return false;if(order[s.phase]>order[phase])return true;if(s.phase!==phase)return false;return phase==='B'?i>=s.i:i<=s.i;};
  function render(s,index,steps){
    const n=m.n,W=170+n*190,H=70+m.size*72,X=i=>145+i*190,Y=h=>58+h*72,svg=newSvg(ui.viz,W,H);
    svg.setAttribute('aria-label','Lưới forward-backward và các giá trị đã tính');
    const hotEdge=(i,a,b)=>(s.phase==='F'&&s.i===i)||(s.phase==='B'&&s.i===i-1);
    m.dom.forEach(b=>{const w=m.w(0,null,b);S('line',{x1:42,y1:H/2,x2:X(0)-60,y2:Y(b),class:w?(s.phase==='F'&&s.i===0?'ln-acc':'ln-ink'):'ln-faint','stroke-dasharray':w?null:'4 4'},svg);});
    for(let i=1;i<n;i++)m.dom.forEach(a=>m.dom.forEach(b=>{const w=m.w(i,a,b);S('line',{x1:X(i-1)+60,y1:Y(a),x2:X(i)-60,y2:Y(b),class:w?(hotEdge(i,a,b)?'ln-acc':'ln-ink'):'ln-faint','stroke-dasharray':w?null:'4 4',opacity:w?1:.6},svg);}));
    m.dom.forEach(a=>S('line',{x1:X(n-1)+60,y1:Y(a),x2:W-42,y2:H/2,class:s.phase==='B'&&s.i===n-1?'ln-acc':'ln-ink'},svg));
    [[20,'start'],[W-20,'end']].forEach(([x,l])=>{S('rect',{x:x-22,y:H/2-14,width:44,height:28,rx:5,class:'nd-soft'},svg);haloText(svg,x,H/2+5,l,'t-small t-b');});
    for(let i=0;i<n;i++){
      haloText(svg,X(i),22,'H'+(i+1)+' · đo '+obs[i],'t-small t-b');
      m.dom.forEach(h=>{
        const cur=s.i===i&&s.phase!=='start';
        S('rect',{x:X(i)-60,y:Y(h)-24,width:120,height:48,rx:6,class:cur?'nd-acc':'nd'},svg);
        haloText(svg,X(i),Y(h)-8,'H'+(i+1)+' = '+h,'t-small t-b');
        const parts=[];if(shown(s,'F',i))parts.push('F '+fmt(m.F[i][h],4));if(shown(s,'B',i))parts.push('B '+fmt(m.B[i][h],3));
        if(shown(s,'S',i))parts.splice(0,parts.length,'P = '+fmt(m.smoothing[i][h],3));
        haloText(svg,X(i),Y(h)+12,parts.join(' · ')||' ','t-small');
      });
    }
    const W_=(i,a,b)=>fmt(m.w(i,a,b),4);
    let h='';
    if(s.phase==='F')h='<h5>F'+(s.i+1)+'(h) = tổng trọng số đường từ start tới nút</h5>'+probTable(['h','Các số hạng khác 0','F'],m.dom.map(b=>[b,s.i===0?fmt(m.prior[b],4)+' · '+fmt(m.E[b][obs[0]],4):m.dom.filter(a=>m.F[s.i-1][a]*m.w(s.i,a,b)).map(a=>fmt(m.F[s.i-1][a],4)+'·'+W_(s.i,a,b)).join(' + ')||'0','<b>'+fmt(m.F[s.i][b],5)+'</b>']));
    else if(s.phase==='B')h='<h5>B'+(s.i+1)+'(h) = tổng trọng số đường từ nút tới end</h5>'+probTable(['h','Các số hạng khác 0','B'],m.dom.map(a=>[a,s.i===n-1?'gốc: 1':m.dom.filter(b=>m.B[s.i+1][b]*m.w(s.i+1,a,b)).map(b=>W_(s.i+1,a,b)+'·'+fmt(m.B[s.i+1][b],4)).join(' + ')||'0','<b>'+fmt(m.B[s.i][a],5)+'</b>']));
    else if(s.phase==='S'){const tot=m.S[s.i].reduce((a,b)=>a+b,0);h='<h5>S'+(s.i+1)+' = F · B, rồi chuẩn hóa</h5>'+probTable(['h','F · B','P(H'+(s.i+1)+' = h | E)','Lọc'],m.dom.map(v=>[v,fmt(m.F[s.i][v],5)+'·'+fmt(m.B[s.i][v],4)+' = '+fmt(m.S[s.i][v],6),'<b>'+fmt(m.smoothing[s.i][v],4)+'</b>',fmt(m.filtering[s.i][v],4)]))+'<p>Tổng ΣS = '+fmt(tot,6)+' = P(E) ở mọi cột.</p>';}
    else h='<h5>Mô hình</h5><p>H₁ đều trên {0, 1, 2}. Mỗi bước: ở yên 1/2, sang ô kề 1/4 mỗi phía; ở mép, phần ra ngoài thành ở yên. Số đo sinh từ vị trí theo cùng quy tắc.</p>';
    ui.side.innerHTML=h;
    ui.note.innerHTML=s.phase==='start'?'Mỗi đường start → end là một phép gán (H₁, H₂, H₃). Bấm để quét <b>tiến</b> (F), rồi <b>lùi</b> (B), rồi ghép.':s.phase==='F'?(s.i===0?'Cột đầu là trường hợp gốc: F₁(h) = p(h) · p(e₁ | h).':'Mỗi nút cộng F của cột trước nhân trọng số cạnh p(hᵢ | hᵢ₋₁) · p(eᵢ | hᵢ). Chỉ cần cột ngay trước, không cần liệt kê các đường.'):s.phase==='B'?(s.i===n-1?'Cột cuối là trường hợp gốc: B = 1, vì từ đây tới end không còn cạnh có trọng số.':'Mỗi nút cộng trọng số cạnh đi ra nhân B của cột sau.'):'Nhân F và B tại cùng nút được tổng trọng số mọi đường đi qua nút; chia cho tổng cột được xác suất làm mượt. Cột "Lọc" là F đã chuẩn hóa, chỉ dùng số đo tới thời điểm này.'+(index===steps.length-1?' <b>Xong:</b> '+fmt(3*n,0)+' bước tính cho mọi câu hỏi làm mượt.':'');
    root.dataset.state=JSON.stringify({obs,phase:s.phase,i:s.i,z:m.z,smoothing:m.smoothing});
  }
  st.set(build());
}

/* ---------- Bài 6.3: particle filtering ---------- */
function particleSim(root,cfg){
  const P=probabilityApi(),models=cfg.models;let mk=0,K=cfg.Ks[1]||cfg.Ks[0],run=0,res;
  const ui=shell(root,{title:cfg.title,sub:cfg.sub,stack:true,legend:'<span><i style="background:var(--accent);border-color:var(--accent)"></i>Hạt (tỉ lệ)</span><span><i style="background:var(--chance);border-color:var(--chance)"></i>Xác suất chính xác (forward)</span><span><i style="background:var(--ok);border-color:var(--ok)"></i>Số đo</span>'});
  seg(ui.ctl,models.map((x,k)=>[String(k),x.label]),'0',v=>{mk=+v;run=0;st.set(build());});
  seg(ui.ctl,cfg.Ks.map(k=>[String(k),'K = '+k]),String(K),v=>{K=+v;run=0;st.set(build());});
  const again=document.createElement('button');again.type='button';again.textContent='Chạy lại (seed khác)';again.addEventListener('click',()=>{run++;st.set(build());});ui.ctl.append(again);
  const st=stepper(ui.ctl,render);
  function build(){res=P.particle({...models[mk],seed:cfg.seed},{K,run});res.top=Math.min(1,1.25*Math.max(...res.m.filtering.flat(),...res.m.prior));return res.steps;}
  function exact(s){const m=res.m;if(s.phase==='propose')return s.t===0?m.prior:m.dom.map(b=>m.dom.reduce((a,h)=>a+m.filtering[s.t-1][h]*m.T[h][b],0));return m.filtering[s.t];}
  function render(s,index,steps){
    const m=res.m,W=720,H=250,x0=40,bw=(W-2*x0)/m.size,y0=190,hgt=150/res.top,svg=newSvg(ui.viz,W,H);
    svg.setAttribute('aria-label','Phân phối của các hạt so với xác suất chính xác');
    S('line',{x1:x0,y1:y0,x2:W-x0,y2:y0,class:'ln-thin'},svg);
    if(s.phase==='start'){haloText(svg,W/2,110,'Chưa có hạt nào. Bấm “Bước tiếp” để rải K hạt theo p(h₁).','t-small t-muted');}
    else{
      const cur=s.phase==='weight'?s.mass:s.counts.map(c=>c/K),ex=exact(s);
      m.dom.forEach(h=>{const x=x0+h*bw;
        S('rect',{x:x+bw*0.15,y:y0-Math.min(cur[h],res.top)*hgt,width:bw*0.7,height:Math.min(cur[h],res.top)*hgt,rx:2,class:'f-acc',opacity:s.phase==='weight'?.55:.85},svg);
        if(ex[h]>0)S('line',{x1:x+bw*0.05,y1:y0-ex[h]*hgt,x2:x+bw*0.95,y2:y0-ex[h]*hgt,class:'ln-ch','stroke-width':3},svg);
        if(m.size<=20)haloText(svg,x+bw/2,y0+16,h,'t-small t-muted');
      });
      const ox=x0+m.obs[s.t]*bw+bw/2;S('polygon',{points:`${ox},${y0+22} ${ox-7},${y0+36} ${ox+7},${y0+36}`,class:'f-ok'},svg);
      haloText(svg,ox,y0+52,'đo E'+(s.t+1)+' = '+m.obs[s.t],'t-small t-ok t-b');
      haloText(svg,x0,24,'t = '+(s.t+1)+' · '+({propose:'① đề xuất',weight:'② gán trọng số',resample:'③ lấy mẫu lại'})[s.phase],'t-small t-b','start');
    }
    let h='';
    if(s.phase!=='start'){
      const cur=s.phase==='weight'?s.mass:s.counts,ex=exact(s);
      const rows=m.dom.filter(v=>(cur[v]>0)||ex[v]>0.005).map(v=>[v,s.phase==='weight'?fmt(cur[v],3):cur[v]+' hạt',fmt(ex[v],3)]);
      h='<h5>'+(s.phase==='weight'?'Trọng số (đã chuẩn hóa)':'Số hạt mỗi vị trí')+'</h5>'+probTable(['Vị trí',s.phase==='weight'?'Hạt':'Đếm','Chính xác'],rows);
      if(s.phase==='resample'){const tv=0.5*m.dom.reduce((a,v)=>a+Math.abs(s.estimate[v]-ex[v]),0);h+='<p>Khoảng cách biến phân toàn phần tới đáp án: <b>'+fmt(tv,3)+'</b> (0 là trùng khớp).</p>';}
    }else h='<h5>Thiết lập</h5><p>'+m.size+' vị trí, '+m.n+' số đo: '+m.obs.join(', ')+'. Seed cố định nên mỗi lần mở trang thấy cùng kết quả.</p>';
    ui.side.innerHTML=h;
    const died=s.reset?' <b>Mọi hạt đều có trọng số 0</b>, nên rải lại hạt đều trên miền rồi cân lại.':'';
    ui.note.innerHTML=s.phase==='start'?'K = '+K+' hạt. Mỗi vòng có ba việc: đề xuất theo phép chuyển, gán trọng số theo số đo, lấy mẫu lại K hạt.':s.phase==='propose'?(s.t===0?'Lấy K vị trí ban đầu theo p(h₁). Vạch cam: phân phối chính xác trước khi thấy số đo.':'Mỗi hạt tự đi một bước theo p(hₜ | hₜ₋₁). Đây mới là đoán, chưa dùng số đo mới; vạch cam là dự đoán chính xác.'):s.phase==='weight'?'Gán cho mỗi hạt trọng số p(eₜ | hₜ): hạt ở gần số đo được trọng số lớn, hạt quá xa bị trọng số 0. Vạch cam giờ là xác suất lọc chính xác.'+died:'Lấy K lần, có hoàn lại, theo các trọng số đã chuẩn hóa. Hạt nặng có thể được nhân bản, hạt nhẹ có thể biến mất.'+(index===steps.length-1?' <b>Hết chuỗi số đo.</b> Tăng K hoặc chạy lại để thấy độ dao động của ước lượng.':'');
    root.dataset.state=JSON.stringify({model:mk,K,run,phase:s.phase,t:s.t,counts:s.counts||null});
  }
  st.set(build());
}

/* ---------- Bài 6.4: EM ---------- */
function emSim(root,cfg){
  const P=probabilityApi();let ik=0,run;
  const ui=shell(root,{title:cfg.title,sub:cfg.sub,stack:true});
  seg(ui.ctl,cfg.inits.map((x,k)=>[String(k),x.label]),'0',v=>{ik=+v;st.set(build());});
  const st=stepper(ui.ctl,render);
  function build(){run=P.em(cfg,{init:cfg.inits[ik],iters:cfg.iters});const steps=[{phase:'start',k:0}];run.forEach((r,k)=>{steps.push({phase:'E',k});steps.push({phase:'M',k});});return steps;}
  function render(s,index,steps){
    const r=run[s.k],th=s.phase==='M'?r.next:{pG:r.pG,pR:r.pR},G=cfg.G,R=cfg.R;
    const W=720,H=300,svg=newSvg(ui.viz,W,H);svg.setAttribute('aria-label','Tham số hiện tại và log-likelihood qua các vòng EM');
    G.forEach((g,gi)=>{const x0=30+gi*250;haloText(svg,x0+100,22,'Nhóm '+g+' (p_G = '+fmt(th.pG[gi],3)+')','t-small t-b');haloText(svg,x0+100,222,'p_R(r | '+g+') theo điểm r','t-small t-muted');
      R.forEach((v,k)=>{const x=x0+k*42,h=th.pR[gi][k]*140;S('rect',{x,y:185-h,width:32,height:h,rx:2,class:gi?'f-ch':'f-acc'},svg);haloText(svg,x+16,180-h,fmt(th.pR[gi][k],2),'t-small');haloText(svg,x+16,203,v,'t-small t-muted');});});
    S('line',{x1:20,y1:185,x2:500,y2:185,class:'ln-thin'},svg);
    /* log-likelihood qua các vòng đã chạy */
    const shownK=s.phase==='start'?1:s.k+1+(s.phase==='M'?1:0),ll=run.map(x=>x.loglik),lo=Math.min(...ll),hi=Math.max(...ll),gx=530,gw=170,gy=60,gh=130;
    haloText(svg,gx+gw/2,22,'log-likelihood','t-small t-b');
    S('line',{x1:gx,y1:gy+gh,x2:gx+gw,y2:gy+gh,class:'ln-thin'},svg);S('line',{x1:gx,y1:gy,x2:gx,y2:gy+gh,class:'ln-thin'},svg);
    const px=k=>gx+k/(run.length-1)*gw,py=v=>gy+gh-(hi>lo?(v-lo)/(hi-lo):0.5)*gh;
    const pts=ll.slice(0,Math.min(shownK,ll.length));
    S('polyline',{points:pts.map((v,k)=>px(k)+','+py(v)).join(' '),fill:'none',class:'ln-acc','stroke-width':2.2},svg);
    pts.forEach((v,k)=>S('circle',{cx:px(k),cy:py(v),r:3,class:'f-acc'},svg));
    haloText(svg,gx+gw,gy+gh+18,'vòng','t-small t-muted','end');haloText(svg,gx-4,py(pts.at(-1))+4,fmt(pts.at(-1),2),'t-small','end');
    haloText(svg,260,262,'Dữ liệu: '+cfg.data.map(d=>'('+d.join(', ')+')').join(' '),'t-small t-muted');
    let h='';
    if(s.phase==='E')h='<h5>E-step: q(g) = P(G = g | r₁, r₂)</h5>'+probTable(['(r₁, r₂)',...G.map(g=>'q('+g+')')],r.rows.map(x=>['('+x.ex.join(', ')+')',...x.q.map(v=>fmt(v,3))]));
    else if(s.phase==='M')h='<h5>M-step: đếm có trọng số</h5>'+probTable(['g','count_G',...R.map(v=>'r='+v)],G.map((g,gi)=>[g,fmt(r.countG[gi],2),...r.countR[gi].map(v=>fmt(v,2))]))+'<p>Chuẩn hóa từng hàng (và cột count_G) được tham số mới.</p>';
    else h='<h5>Khởi tạo</h5><p>'+cfg.inits[ik].note+'</p>';
    ui.side.innerHTML=h;
    ui.note.innerHTML=s.phase==='start'?'Thể loại G của mọi phim đều bị ẩn. EM bắt đầu từ tham số đoán trước, vẽ ở hai nhóm cột bên trái.':s.phase==='E'?'<b>Vòng '+(s.k+1)+', E-step.</b> Với tham số hiện tại, tính xác suất mỗi phim thuộc từng nhóm. Log-likelihood của tham số này: <b>'+fmt(r.loglik,4)+'</b>.':'<b>Vòng '+(s.k+1)+', M-step.</b> Coi mỗi phim như '+G.length+' bản sao đầy đủ, mỗi bản có trọng số q(g); đếm rồi chuẩn hóa như học có giám sát.'+(index===steps.length-1?' Sau '+cfg.iters+' vòng, log-likelihood là <b>'+fmt(P.em(cfg,{init:cfg.inits[ik],iters:cfg.iters+1}).at(-1).loglik,4)+'</b>.':'');
    root.dataset.state=JSON.stringify({init:ik,phase:s.phase,k:s.k,loglik:r.loglik});
  }
  st.set(build());
}

/* ---------- Logic (chương 7) ---------- */
function logicApi(){if(!window.CSAI_logic)throw new Error('Chưa tải logic.js');return window.CSAI_logic;}
const textW=(s,px)=>[...String(s)].length*(px||13)*0.56;
function boxLabel(g,x,y,w,h,label,cls,tcls){S('rect',{x,y,width:w,height:h,rx:5,class:cls},g);S('text',{x:x+w/2,y:y+h/2+4.5,'text-anchor':'middle',class:tcls||''},g,label);}

/* Trợ lý Tell/Ask: thẻ mô hình bị loại dần khi KB lớn lên */
function tellAskSim(root,cfg){
  const L=logicApi();let ops=cfg.ops.slice(),run;
  const ui=shell(root,{title:cfg.title,sub:cfg.sub,legend:'<span><i style="border-color:var(--ink-2)"></i>Còn có thể xảy ra</span><span><i style="border-color:var(--ok);background:var(--ok-soft)"></i>Câu đang xét đúng</span><span><i style="border-color:var(--min);background:var(--min-soft)"></i>Câu đang xét sai</span><span><i style="border-color:var(--line-2);opacity:.5"></i>Đã bị loại</span>'});
  const st=stepper(ui.ctl,render);
  const form=document.createElement('div');form.className='sim-input';
  form.innerHTML='<label>Câu của bạn <input type="text" spellcheck="false" autocomplete="off" placeholder="vd: Snow -> Wet, ¬Rain, Rain & Wet"></label><button type="button" data-op="tell">Tell</button><button type="button" data-op="ask">Ask</button><button type="button" data-original hidden>Về ví dụ gốc</button><span class="sim-input-msg" aria-live="polite"></span>';
  root.insertBefore(form,ui.note);
  const input=form.querySelector('input'),msg=form.querySelector('.sim-input-msg');
  const original=form.querySelector('[data-original]');
  original.addEventListener('click',()=>{
    ops=cfg.ops.slice();
    run=L.tellAsk({symbols:cfg.symbols,ops});
    st.set(run.steps);st.go(0);
    original.hidden=true;input.value='';input.focus();
  });
  form.addEventListener('click',e=>{const b=e.target.closest('button[data-op]');if(b)add(b.dataset.op);});
  input.addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();add('ask');}});
  function add(op){
    try{
      const f=L.parse(input.value),extra=L.symbols(f).filter(s=>!cfg.symbols.includes(s));
      if(extra.length)throw new Error('chỉ dùng được các ký hiệu '+cfg.symbols.join(', ')+' (gặp '+extra.join(', ')+')');
      // Chèn ngay sau bước đang xem, giữ phần còn lại của ví dụ để có thể đi tiếp.
      const at=st.i,updated=ops.slice();
      updated.splice(at,0,{op,f:L.show(f)});
      run=L.tellAsk({symbols:cfg.symbols,ops:updated});
      ops=updated;
      st.set(run.steps);st.go(at+1);
      original.hidden=false;input.value='';
      msg.textContent='Đã dùng dữ kiện ở bước '+at+'.';
    }catch(e){msg.textContent='Không đọc được: '+e.message;}
  }
  function render(s,i,steps){
    msg.textContent='';
    const all=run.all,syms=run.syms,cols=4,cw=106,chh=22+16*syms.length,gx=10,gy=12,W=cols*cw+(cols-1)*gx+16,rows=Math.ceil(all.length/cols),H=rows*chh+(rows-1)*gy+44;
    const svg=newSvg(ui.viz,W,H);svg.setAttribute('aria-label','Các mô hình của '+syms.join(', ')+' và những mô hình còn khả dĩ');
    const alive=new Set(s.op?s.before:s.models),yes=new Set(s.yes||[]);
    all.forEach((w,k)=>{
      const x=8+(k%cols)*(cw+gx),y=8+Math.floor(k/cols)*(chh+gy),g=S('g',{},svg),on=alive.has(k);
      const cls=!on?'nd-soft':!s.op?'nd':yes.has(k)?'nd-ok':'nd-min';
      S('rect',{x,y,width:cw,height:chh,rx:6,class:cls},g);
      syms.forEach((sym,j)=>S('text',{x:x+12,y:y+21+16*j,class:'t-small'+(w[sym]?' t-b':' t-muted')},g,sym+' = '+w[sym]));
      if(!on){g.setAttribute('opacity','0.38');S('line',{x1:x+8,y1:y+8,x2:x+cw-8,y2:y+chh-8,class:'ln-thin'},g);S('line',{x1:x+cw-8,y1:y+8,x2:x+8,y2:y+chh-8,class:'ln-thin'},g);}
    });
    const left=s.op?s.before.length:s.models.length;
    haloText(svg,W/2,H-12,s.op?'Đang xét '+left+' tình huống':'Cả '+left+' tình huống đều có thể xảy ra','t-small t-b');
    const kbList=s.op==='tell'&&s.rel==='contingent'?s.kb.slice(0,-1):s.kb;
    const heading=s.op==='tell'?'KB trước khi nhận tin':'Cơ sở tri thức (KB)';
    let h='<h5>'+heading+'</h5>'+(kbList.length?'<table>'+kbList.map((f,k)=>`<tr><td>${k+1}</td><td>${esc(f)}</td></tr>`).join('')+'</table>':'<p>Chưa có dữ kiện.</p>');
    let note='Bắt đầu với cả '+all.length+' tình huống. Chọn <b>Bước tiếp</b> để lần lượt nhận ba dữ kiện của bản tin.';
    if(s.op){
      const tell=s.op==='tell',a=s.yes.length,b=left-a;
      const label=(tell?'Tell':'Ask')+'['+esc(s.f)+']';
      h+=`<h5>${label}</h5><p>Đúng trong <b>${a}/${left}</b> tình huống còn lại.</p><p>Trợ lý trả lời “<b>${esc(s.response)}</b>”.</p>`;
      if(tell){
        note=s.rel==='contingent'?`Trợ lý thêm <b>${esc(s.f)}</b> vào KB. Loại ${b} ô màu đỏ, còn ${a} tình huống phù hợp.`
          :s.rel==='entail'?'Mọi tình huống còn lại đều thỏa câu này. KB đã có đủ thông tin để kết luận như vậy.'
          :'Câu này mâu thuẫn với dữ kiện đã biết. Nếu chấp nhận, ta sẽ loại hết các tình huống còn lại.';
      }else{
        note=s.rel==='entail'?'Câu được hỏi đúng trong mọi tình huống còn lại.'
          :s.rel==='contradict'?'Câu được hỏi sai trong mọi tình huống còn lại.'
          :`Câu được hỏi đúng trong ${a} tình huống và sai trong ${b} tình huống. Ta chưa biết tình huống nào đang xảy ra.`;
      }
    }
    ui.side.innerHTML=h;
    ui.note.innerHTML=note;
    root.dataset.state=JSON.stringify({i,op:s.op,rel:s.rel||null,models:s.op?s.before.length:s.models.length,kb:s.kb.length});
  }
  run=L.tellAsk({symbols:cfg.symbols,ops});st.set(run.steps);
}

/* Suy diễn tiến bằng modus ponens: đồ thị dẫn xuất mọc dần */
function forwardSim(root,cfg){
  const L=logicApi(),fc=L.forwardChain(cfg),known=fc.known;
  const ui=shell(root,{title:cfg.title,sub:cfg.sub,legend:'<span><i style="border-color:var(--accent);background:var(--accent-soft)"></i>Sự kiện có sẵn</span><span><i style="border-color:var(--ok);background:var(--ok-soft)"></i>Đã suy ra</span><span><i style="border-color:var(--line-2)"></i>Chưa suy ra</span>'});
  const st=stepper(ui.ctl,render);
  const depth=s=>known.has(s)?known.get(s).depth:null,maxD=Math.max(0,...fc.syms.map(s=>depth(s)??0));
  const never=fc.syms.filter(s=>!known.has(s)),ncol=maxD+1+(never.length?1:0);
  const cols=[...Array(ncol)].map(()=>[]);fc.syms.forEach(s=>cols[known.has(s)?depth(s):ncol-1].push(s));
  const colW=Math.max(132,...fc.syms.map(s=>textW(s)+46)),W=Math.max(360,ncol*colW+24),rowH=54,H=Math.max(...cols.map(c=>c.length))*rowH+70;
  const pos={};cols.forEach((c,ci)=>c.forEach((s,k)=>{const w=textW(s)+28;pos[s]={x:12+ci*colW+(colW-w)/2,y:44+k*rowH+(H-70-c.length*rowH)/2,w,h:32};}));
  const steps=fc.steps.map(s=>({...s}));steps.push({...steps.at(-1),done:true,fired:null,derived:null});
  function render(s,i){
    const svg=newSvg(ui.viz,W,H);svg.setAttribute('aria-label','Đồ thị dẫn xuất của suy diễn tiến');
    const have=new Set(s.known);
    cols.forEach((c,ci)=>haloText(svg,12+ci*colW+colW/2,20,ci===ncol-1&&never.length?'không suy ra được':ci===0?'đã biết':'bước '+ci,'t-small t-muted'));
    for(const sym of s.known){const r=known.get(sym);if(!r.from.length)continue;const p=pos[sym],hot=s.derived===sym;
      r.from.forEach(f=>{const q=pos[f];S('line',{x1:q.x+q.w,y1:q.y+q.h/2,x2:p.x-3,y2:p.y+p.h/2,class:hot?'ln-acc':'ln-ink'},svg);S('circle',{cx:p.x-3,cy:p.y+p.h/2,r:2.6,class:hot?'f-acc':'f-ink'},svg);});}
    fc.syms.forEach(sym=>{const p=pos[sym],on=have.has(sym),r=known.get(sym);
      const cls=on?(r.from.length?'nd-ok':'nd-acc'):'nd-soft';
      const g=S('g',{opacity:on?1:0.55},svg);
      S('rect',{x:p.x,y:p.y,width:p.w,height:p.h,rx:6,class:cls,'stroke-dasharray':on?null:'4 3','stroke-width':sym===fc.goal?2.6:null},g);
      S('text',{x:p.x+p.w/2,y:p.y+p.h/2+4.5,'text-anchor':'middle',class:on?'t-b':'t-muted'},g,sym);});
    const fired=new Map();steps.slice(1,i+1).forEach(x=>{if(x.fired!=null)fired.set(x.fired,x);});
    let h='<h5>Cơ sở tri thức</h5><table>'+fc.kb.map((r,k)=>`<tr${s.fired===k?' class="new"':''}><td>${esc(r.text)}</td><td>${!r.body.length?'sự kiện':s.fired===k?'<b>vừa dùng</b>':fired.has(k)?'đã dùng':r.body.every(p=>have.has(p))?'sẵn sàng':'thiếu '+esc(r.body.filter(p=>!have.has(p)).join(', '))}</td></tr>`).join('')+'</table>';
    h+='<h5>Đã biết</h5><div class="chips">'+s.known.map(x=>`<span class="chip${x===s.derived?' hot':''}">${esc(x)}</span>`).join('')+'</div>';
    ui.side.innerHTML=h;
    let note;
    if(i===0)note=`Bắt đầu với các sự kiện có sẵn: <b>${s.known.join(', ')}</b>. Mỗi bước tìm luật đầu tiên mà mọi tiền đề đều đã biết, áp modus ponens để thêm kết luận.`;
    else if(!s.done){const r=fc.kb[s.fired];note=`Luật <b>${esc(r.text)}</b>: tiền đề ${r.body.map(p=>'<b>'+esc(p)+'</b>').join(' và ')} đã biết, nên modus ponens cho thêm <b>${esc(s.derived)}</b>.`;}
    else note=`Không còn quy tắc nào cho kết luận mới.`+(never.length?` Không suy ra được ${never.map(x=>'<b>'+esc(x)+'</b>').join(', ')}.`:'')+(fc.goal?` ${fc.proved?'KB ⊢ '+esc(fc.goal)+'.':'Chưa suy ra được '+esc(fc.goal)+'.'}`:'')+(cfg.endNote?' '+cfg.endNote:'');
    ui.note.innerHTML=note;
    root.dataset.state=JSON.stringify({i,known:s.known.length,done:!!s.done});
  }
  st.set(steps);
}

/* Phân giải: bác bỏ KB ∪ {¬f} */
function resolutionSim(root,cfg){
  const L=logicApi();let pk=0,run;
  const ui=shell(root,{title:cfg.title,sub:cfg.sub,stack:true,legend:'<span><i style="border-color:var(--ink-2)"></i>Clause từ KB</span><span><i style="border-color:var(--violet);background:var(--violet-soft)"></i>Clause từ ¬f</span><span><i style="border-color:var(--ok);background:var(--ok-soft)"></i>Clause mới do phân giải</span>'});
  if(cfg.presets.length>1)seg(ui.ctl,cfg.presets.map((p,k)=>[String(k),p.label]),'0',v=>{pk=+v;st.set(build());});
  const st=stepper(ui.ctl,render);
  let layout;
  function build(){
    run=L.resolution(cfg.presets[pk]);
    const row=[],W=720;run.clauses.forEach((c,k)=>{row[k]=c.parents?1+Math.max(...c.parents.map(p=>row[p])):0;});
    const byRow=[];row.forEach((r,k)=>(byRow[r]=byRow[r]||[]).push(k));
    const pos=[];byRow.forEach((ks,r)=>{const ws=ks.map(k=>Math.max(54,textW(L.clauseText(run.clauses[k].lits),12)+24)),tot=ws.reduce((a,b)=>a+b,0)+(ks.length-1)*18;let x=(W-tot)/2;
      ks.forEach((k,j)=>{pos[k]={x,y:46+r*66,w:ws[j],h:30};x+=ws[j]+18;});});
    layout={W,H:46+byRow.length*66-16,pos};
    return run.steps;
  }
  function render(s,i,steps){
    const p=cfg.presets[pk],{W,H,pos}=layout,svg=newSvg(ui.viz,W,H);svg.setAttribute('aria-label','Các clause và các bước phân giải');
    const shown=s.phase==='start'?-1:s.phase==='cnf'?run.initial-1:s.phase==='resolve'?s.k:run.clauses.length-1;
    const used=new Set(s.phase==='end'&&run.entailed?run.used:[]);
    if(s.phase==='start'){
      const xs=run.sources.map(x=>textW(x.text,13)+28),tot=xs.reduce((a,b)=>a+b,0)+(xs.length-1)*16;let x=(W-tot)/2;
      haloText(svg,W/2,24,'KB và phủ định của câu hỏi','t-small t-muted');
      run.sources.forEach((src,k)=>{boxLabel(svg,x,46,xs[k],32,src.text,src.role==='neg'?'nd-violet':'nd','t-b');x+=xs[k]+16;});
    }else{
      haloText(svg,W/2,16,'clause ban đầu','t-small t-muted');
      for(let k=run.initial;k<=shown;k++){const c=run.clauses[k],q=pos[k],hot=s.phase==='resolve'&&k===s.k,dim=used.size&&!used.has(k);
        c.parents.forEach(pi=>{const a=pos[pi];S('line',{x1:a.x+a.w/2,y1:a.y+a.h,x2:q.x+q.w/2,y2:q.y,class:hot?'ln-acc':'ln-faint',opacity:dim?0.3:1},svg);});}
      for(let k=0;k<=shown;k++){const c=run.clauses[k],q=pos[k],hot=s.phase==='resolve'&&k===s.k,dim=used.size&&!used.has(k);
        const g=S('g',{opacity:dim?0.35:1},svg),cls=c.parents?(c.lits.length?'nd-ok':'nd-min'):run.sources[c.src].role==='neg'?'nd-violet':'nd';
        boxLabel(g,q.x,q.y,q.w,q.h,L.clauseText(c.lits),cls,'t-small t-b');
        if(hot)S('rect',{x:q.x-3,y:q.y-3,width:q.w+6,height:q.h+6,rx:7,class:'ln-acc'},g);
        S('text',{x:q.x-4,y:q.y-4,'text-anchor':'end',class:'t-small t-muted'},g,'('+(k+1)+')');}
    }
    const row=(k,cls)=>{const c=run.clauses[k];return `<tr${cls?` class="${cls}"`:''}><td>(${k+1})</td><td>${esc(L.clauseText(c.lits))}</td><td>${c.parents?'từ ('+(c.parents[0]+1)+'), ('+(c.parents[1]+1)+')':esc(run.sources[c.src].text)}</td></tr>`;};
    let h='';
    if(s.phase==='start')h='<h5>Câu hỏi</h5><p>KB ⊨ '+esc(L.show(p.query))+'?</p><p>Thêm ¬('+esc(L.show(p.query))+') vào KB rồi tìm mâu thuẫn.</p>';
    else{h='<h5>Các clause</h5><table><tr><th>#</th><th>clause</th><th>nguồn</th></tr>';for(let k=0;k<=shown;k++)h+=row(k,s.phase==='resolve'&&k===s.k?'new':'');h+='</table>';}
    if(s.phase==='end'&&!run.entailed)h+='<h5>Mô hình thỏa KB ∪ {¬f}</h5><p>'+run.syms.map(x=>esc(x)+' = '+run.witness[x]).join(', ')+'</p>';
    ui.side.innerHTML=h;
    let note;
    if(s.phase==='start')note=`Muốn biết KB có kéo theo <b>${esc(L.show(p.query))}</b> không, ta chứng minh phản chứng: thêm phủ định <b>${esc(run.sources.at(-1).text)}</b> vào KB. KB ⊨ f khi và chỉ khi KB ∪ {¬f} không thỏa được.`;
    else if(s.phase==='cnf')note=`Chuyển từng công thức sang CNF rồi tách thành ${run.initial} clause. Từ đây chỉ còn một luật duy nhất: phân giải hai clause có cặp literal đối nhau.`;
    else if(s.phase==='resolve'){const c=run.clauses[s.k],[a,b]=c.parents;note=`Phân giải (${a+1}) <b>${esc(L.clauseText(run.clauses[a].lits))}</b> và (${b+1}) <b>${esc(L.clauseText(run.clauses[b].lits))}</b> trên cặp ${esc(c.lit)} / ${esc(L.neg(c.lit))}: bỏ cặp này, gộp phần còn lại thành <b>${esc(L.clauseText(c.lits))}</b>.`+(c.lits.length?'':' Clause rỗng nghĩa là false: hai clause cha mâu thuẫn trực tiếp.');}
    else note=run.entailed?`Đã suy ra false, nên KB ∪ {¬f} không thỏa được. Vậy <b>KB ⊨ ${esc(L.show(p.query))}</b>. Các clause mờ không tham gia chứng minh.`
      :`Đã xét hết các cặp mà không thu được clause rỗng. Do đó <b>KB không kéo theo ${esc(L.show(p.query))}</b>. Phần kiểm tra mô hình cho ta một phản ví dụ.`;
    ui.note.innerHTML=note+(s.phase==='end'&&p.endNote?' '+p.endNote:'');
    root.dataset.state=JSON.stringify({preset:pk,phase:s.phase,clauses:shown+1,entailed:run.entailed});
  }
  st.set(build());
}

/* Hợp nhất: so khớp hai hạng thức từ trái sang phải */
function unifySim(root,cfg){
  const L=logicApi();let pk=cfg.presets.findIndex(p=>p.then),run,A,B;
  if(pk<0)pk=0;
  const ui=shell(root,{title:cfg.title,sub:cfg.sub});
  seg(ui.ctl,cfg.presets.map((p,k)=>[String(k),p.label]),String(pk),v=>{pk=+v;st.set(build());});
  const st=stepper(ui.ctl,render);
  function build(){const p=cfg.presets[pk];A=[].concat(p.a).map(L.parseTerm);B=[].concat(p.b).map(L.parseTerm);run=L.unify(p.a,p.b);return [{start:true},...run.trace.map(t=>({t})),{end:true}];}
  const pathEq=(x,y)=>x&&x.length===y.length&&x.every((v,k)=>v===y[k]);
  function html(t,path,hl){
    const inner=t.t==='fn'?esc(t.n)+'('+t.args.map((a,k)=>html(a,[...path,k],hl)).join(', ')+')':esc(t.n);
    const cls=t.t==='var'?' class="uni-var"':'';
    return pathEq(hl,path)?`<mark>${t.t==='var'?`<span${cls}>${inner}</span>`:inner}</mark>`:t.t==='var'?`<span${cls}>${inner}</span>`:inner;
  }
  /* Đường dẫn có thể đi sâu hơn cây gốc (khi biến đã bị thế): tô nút sâu nhất còn tồn tại. */
  function clip(ts,p){if(!p)return null;let t=ts[p[0]],out=[p[0]];for(const k of p.slice(1)){if(t.t!=='fn')break;t=t.args[k];out.push(k);}return out;}
  const exprs=(ts,hl)=>ts.map((t,k)=>html(t,[k],hl)).join(' <span class="uni-op">∧</span> ');
  const ACT={same:'giống hệt, bỏ qua',bind:'gán biến',split:'cùng tên, so từng đối số',clash:'khác tên: thất bại',occurs:'biến nằm trong chính hạng thức: thất bại',arity:'số nguyên tử khác nhau: thất bại'};
  function render(s,i,steps){
    const p=cfg.presets[pk],t=s.t,th=t?t.theta:(s.end?run.theta:{});
    const ha=t?clip(A,t.pa):null,hb=t?clip(B,t.pb):null;
    let v=`<div class="uni"><div class="uni-row"><span class="uni-k">f</span><span class="uni-e">${exprs(A,ha)}</span></div><div class="uni-row"><span class="uni-k">g</span><span class="uni-e">${exprs(B,hb)}</span></div>`;
    v+=`<div class="uni-row"><span class="uni-k">θ</span><span class="uni-e">${esc(L.showTheta(th))}</span></div>`;
    if(s.end&&run.ok){const sub=ts=>ts.map(x=>L.showTerm(L.substTerm(run.theta,x))).join(' ∧ ');v+=`<div class="uni-row"><span class="uni-k">Subst</span><span class="uni-e">${esc(sub(A))}<br>${esc(sub(B))}</span></div>`;
      if(p.then)v+=`<div class="uni-row"><span class="uni-k">⇒</span><span class="uni-e">Subst[θ, ${esc(p.then)}] = <b>${esc(L.showTerm(L.substTerm(run.theta,p.then)))}</b></span></div>`;}
    ui.viz.innerHTML=v+'</div>';
    const upto=s.start?0:s.end?run.trace.length:i;
    let h='<h5>Các lần so khớp</h5><table><tr><th>#</th><th>cặp</th><th>thao tác</th></tr>';
    run.trace.slice(0,upto).forEach((x,k)=>{h+=`<tr${k===upto-1&&!s.end?' class="new"':''}><td>${k+1}</td><td>${esc(x.x)} ≟ ${esc(x.y)}</td><td>${ACT[x.action]}${x.action==='bind'?' '+esc(x.v+'/'+x.t):''}</td></tr>`;});
    ui.side.innerHTML=h+'</table>';
    let note;
    if(s.start)note=`Tìm phép thế θ để hai dòng trùng nhau. Ở đây <span class="uni-var">x</span>, <span class="uni-var">y</span> là biến, còn alice và cs221 là hằng. ${p.note?esc(p.note):''}`;
    else if(s.end)note=run.ok?`Hợp nhất thành công với θ = <b>${esc(L.showTheta(run.theta))}</b>: áp θ vào hai vế cho cùng một biểu thức.`+(p.then?` Thế θ vào kết luận của luật cho <b>${esc(L.showTerm(L.substTerm(run.theta,p.then)))}</b>.`:''):`Hợp nhất thất bại: không có phép thế nào làm hai vế giống nhau.`;
    else{const x=t;note=`So <b>${esc(x.x)}</b> với <b>${esc(x.y)}</b> (đã áp θ hiện tại): `+(x.action==='bind'?`một vế là biến, gán <b>${esc(x.v)}/${esc(x.t)}</b> và thế luôn vào các phần đã gán trước.`:x.action==='split'?`cùng vị từ/hàm <b>${esc(x.n)}</b> với cùng số đối số, nên so lần lượt từng cặp đối số.`:x.action==='same'?'hai vế đã giống hệt nhau, không cần làm gì.':x.action==='clash'?'hai hằng hoặc hai tên hàm khác nhau, không phép thế nào sửa được: thất bại.':x.action==='arity'?'cùng tên nhưng khác số đối số, không thể giống nhau: thất bại.':`không được gán <b>${esc(x.v)}/${esc(x.t)}</b> vì ${esc(x.v)} nằm ngay trong ${esc(x.t)}; thế vào nhau mãi sẽ thành một hạng thức vô hạn. Thất bại (kiểm tra xuất hiện, occurs check).`);}
    ui.note.innerHTML=note;
    root.dataset.state=JSON.stringify({preset:pk,step:i,ok:run.ok});
  }
  st.set(build());
}


/* Hai ví dụ tính tay: giữ lại các hàng trước để người học đối chiếu từng bước. */
function traceRows(ui,heads,rows,step){
  const visible=rows.filter(([from])=>from<=step);
  const tr=(cells,tag)=>cells.map(v=>`<${tag}>${v}</${tag}>`).join('');
  ui.side.innerHTML=`<table class="trace"><thead><tr>${tr(heads,'th')}</tr></thead><tbody>${
    visible.map(([from,...cells])=>`<tr class="${from===step?'top':''}">${tr(cells,'td')}</tr>`).join('')
  }</tbody></table>`;
}

function backpropSim(root){
  const ui=shell(root,{title:'Lan truyền ngược qua một nơ-ron',sub:'x = 2 · y = 3 · w = 0.5 · η = 0.05',stack:true});
  const x=2, y=3, w=0.5, eta=0.05;
  const modes=[['1.5','v = 1.5'],['-1','v = −1'],['0','v = 0']];
  seg(ui.ctl,modes,'1.5',value=>run(Number(value)));
  const st=stepper(ui.ctl,render);
  let nodes,rows;
  const f=n=>fmt(n,4);
  function run(v){
    const z=v*x, h=Math.max(0,z), pred=w*h, r=pred-y, loss=r*r;
    const dr=2*r, df=dr, dw=df*h, dh=df*w, dz=dh*(z>0?1:0), dv=dz*x;
    const w1=w-eta*dw, v1=v-eta*dv, next=w1*Math.max(0,v1*x);
    nodes=[['z',z,dz],['h',h,dh],['f',pred,df],['r',r,dr],['L',loss,1]];
    rows=[
      [0,'Đầu vào','v và x',f(v)+' và '+x],
      [1,'Lớp ẩn','z = vx, h = ReLU(z)',`z = ${f(z)}, h = ${f(h)}`],
      [2,'Dự đoán','f = wh, r = f − y',`f = ${f(pred)}, r = ${f(r)}`],
      [3,'Mất mát','L = r²',f(loss)],
      [4,'Sai số','∂L/∂r = 2r',f(dr)],
      [5,'Đầu ra','∂L/∂f = 2r × 1',f(df)],
      [6,'Trọng số w','∂L/∂w = 2r × h',f(dw)],
      [6,'Lớp ẩn','∂L/∂h = 2r × w',f(dh)],
      [7,'Qua ReLU','∂L/∂z = '+f(dh)+' × '+(z>0?1:0),f(dz)],
      [8,'Trọng số v','∂L/∂v = '+f(dz)+' × '+x,f(dv)],
      [9,'Cập nhật','w và v mới',`w = ${f(w1)}, v = ${f(v1)}`]
    ];
    st.set([
      'Nhân v với x. Kết quả dương hay âm? Hãy đoán trước giá trị đi qua ReLU.',
      'ReLU giữ phần dương và đưa phần còn lại về 0. Nhân h với w để dự đoán.',
      'Lấy dự đoán trừ đáp án. Bình phương phần dư r để tính mất mát.',
      'Kết thúc lượt xuôi. Bắt đầu từ ∂L/∂L = 1 và đi ngược từ phải sang trái.',
      'Đạo hàm của r² là 2r. Đây là tín hiệu đầu tiên truyền từ hàm mất mát về dự đoán.',
      'Vì r = f − y nên ∂r/∂f = 1. Tín hiệu đi ngược tới f giữ nguyên.',
      'Phép nhân f = wh tách thành hai nhánh. Nhánh về w nhân với h, nhánh về h nhân với w.',
      z>0?'z dương nên đạo hàm ReLU bằng 1. Tín hiệu truyền nguyên vẹn.':z<0?'z âm nên ReLU có đạo hàm bằng 0. Tín hiệu dừng ở đây.':'ReLU có điểm gấp tại 0. Ở đây ta chọn hệ số truyền ngược bằng 0.',
      'Vì z = vx nên nhân tín hiệu vừa nhận với x. Đã có đủ hai gradient để cập nhật cùng lúc.',
      `Dự đoán mới là <b>${f(next)}</b>. Mất mát ban đầu là ${f(loss)}, sau cập nhật ${next===pred?'vẫn là':'giảm xuống'} <b>${f((next-y)**2)}</b>. ${z<=0?'Cả hai gradient đều bằng 0 dù dự đoán còn sai.':'Thử v = −1 và so sánh.'}`
    ]);
  }
  function render(note,i){
    ui.viz.innerHTML=`<div class="trace-stage">${i<3?'Lượt xuôi →':i===9?'Cập nhật trọng số':'← Lượt ngược'}</div><div class="trace-nodes">${
      nodes.map(([name,value,grad],k)=>{
        const shown=i>=[1,1,2,2,3][k], back=i>=7-k;
        return `<div class="${i===7-k||i===[1,1,2,2,3][k]?'active':''}"><span>${name}</span><b>${shown?f(value):'…'}</b><small>${back?f(grad):'—'}</small></div>`;
      }).join('')
    }</div>`;
    ui.viz.insertAdjacentHTML('beforeend','<div class="trace-key">Hàng trên ghi giá trị, hàng dưới ghi đạo hàm của L theo từng ô.</div>');
    traceRows(ui,['Bước','Phép tính','Kết quả'],rows,i);
    ui.note.innerHTML=note;
  }
  run(1.5);
}

function tdCompareSim(root){
  const ui=shell(root,{title:'SARSA và Q-learning trên cùng một bước đi',sub:'Vừa chơi tiếp, nhận 4 đô và vẫn ở trong ván. Chọn hành động kế tiếp.',stack:true});
  const q={stay:3,quit:5}, reward=4, gamma=1, eta=0.5;
  let action='stay';
  seg(ui.ctl,[['stay','Chơi tiếp (stay)'],['quit','Dừng (quit)']],action,v=>{action=v;st.go(0);});
  const st=stepper(ui.ctl,render);
  st.set(['Cả hai cùng cập nhật Q(in, stay). Hành động kế tiếp sẽ ảnh hưởng tới thuật toán nào?',
    'SARSA dùng giá trị của hành động sắp làm. Q-learning dùng giá trị lớn nhất trong hai lựa chọn.',
    'Cộng phần thưởng vừa nhận với giá trị ở bước sau nhân γ. Đây là mục tiêu, chưa phải giá trị mới.',
    'Với η = 0.5, giá trị mới nằm giữa giá trị cũ và mục tiêu.']);
  function render(note,i){
    const actual=q[action], best=Math.max(...Object.values(q));
    const target=v=>reward+gamma*v, update=v=>q.stay+eta*(target(v)-q.stay);
    const calc=v=>`${reward} + ${gamma} × ${v} = ${target(v)}`;
    const mix=v=>`(${q.stay} + ${target(v)}) / 2 = <b>${update(v)}</b>`;
    ui.viz.innerHTML=`<div class="trace-stage">Q hiện tại · γ = ${gamma} · η = ${eta}</div><div class="trace-nodes">${
      Object.entries(q).map(([a,val])=>`<div class="${a===action?'active':''}"><span>${a}</span><b>${val}</b><small>${a===action?'Sắp chọn':'Còn lại'}</small></div>`).join('')
    }</div>`;
    traceRows(ui,['Đại lượng','SARSA','Q-learning'],[
      [0,'Q cũ',q.stay,q.stay],
      [1,'Bước sau',`Q(${action}) = ${actual}`,`max(${q.stay}, ${q.quit}) = ${best}`],
      [2,'Mục tiêu',calc(actual),calc(best)],
      [3,'Q mới',mix(actual),mix(best)]
    ],i);
    ui.note.innerHTML=note+(i===3?(actual===best?' Hai kết quả trùng nhau vì hành động đã chọn có Q lớn nhất.':' Thử đổi sang dừng để thấy khi nào hai kết quả trùng nhau.'):'');
  }
}


const REG={backprop:backpropSim,'td-compare':tdCompareSim,'tell-ask':tellAskSim,forward:forwardSim,resolution:resolutionSim,unify:unifySim,graph:graphSim,traverse:traverseSim,game:gameSim,vi:viSim,gd:gdSim,kmeans:kmeansSim,csp:cspSim,beam:beamSim,icm:icmSim,gibbs:gibbsSim,'image-gibbs':imageGibbsSim,conditioning:conditioningSim,alarm:alarmSim,'generative-path':generativePathSim,'forward-backward':forwardBackwardSim,particle:particleSim,em:emSim};
/* Bài tập chương 7. Giữ nguyên câu hỏi và lời giải trong HTML để in cả chương. */
function initLogicPractice(scope){
  scope.querySelectorAll('.logic-practice').forEach(root=>{
    const questions=[...root.querySelectorAll('fieldset')];
    const controls=root.querySelector('.practice-controls');
    let current=0;
    function show(index,focus){
      current=index;
      questions.forEach((q,i)=>q.classList.toggle('current',i===current));
      if(controls){
        controls.querySelector('output').textContent='Câu '+(index+1)+' / '+questions.length;
        controls.querySelector('[data-move="-1"]').disabled=index===0;
        controls.querySelector('[data-move="1"]').disabled=index===questions.length-1;
      }
      if(focus)questions[index].querySelector('button').focus({preventScroll:true});
    }
    root.addEventListener('click',e=>{
      const btn=e.target.closest('button');
      if(!btn)return;
      if(btn.dataset.move){
        show(current+Number(btn.dataset.move),true);
        return;
      }
      const q=questions[current],reply=q.querySelector('.practice-reply');
      if(btn.hasAttribute('data-again')){
        root.querySelectorAll('[aria-pressed]').forEach(b=>b.setAttribute('aria-pressed','false'));
        root.querySelectorAll('.practice-reply').forEach(r=>{r.textContent='';delete r.dataset.verdict;});
        show(0,true);
        return;
      }
      const ok=btn.hasAttribute('data-correct');
      q.querySelectorAll('button').forEach(b=>b.setAttribute('aria-pressed',String(b===btn)));
      reply.dataset.verdict=ok?'ok':'retry';
      reply.textContent=ok?'Đúng. '+q.querySelector('.practice-answer').textContent:'Thử lại. '+btn.dataset.hint;
    });
    show(0,false);
    root.classList.add('ready');
  });
  scope.querySelectorAll('.logic-witness').forEach(root=>{
    const L=logicApi(),result=root.querySelector('output');
    const rules=['Rain ∨ Snow','Snow → Wet'];
    const inputs=[...root.querySelectorAll('input')];
    function show(check){
      const w=Object.fromEntries(inputs.map(i=>[i.value,Number(i.checked)]));
      inputs.forEach(i=>i.nextElementSibling.textContent=i.checked?'Có':'Không');
      result.dataset.verdict='';
      result.textContent='';
      if(!check)return;
      const missing=rules.find(f=>!L.evaluate(f,w));
      const hint=missing===rules[0]?'Bản tin yêu cầu có mưa hoặc tuyết. Tình huống này chưa thỏa bản tin.'
        :missing?'Nếu có tuyết thì đường phải ướt. Thử kiểm tra lại hai lựa chọn này.'
        :w.Wet?'Cả hai dữ kiện đều đúng, nhưng đường đang ướt. Phản ví dụ cần có đường khô.'
        :'Đúng. Chỉ có mưa và đường khô vẫn thỏa cả hai dữ kiện. Không còn quy tắc nào buộc đường phải ướt khi mưa.';
      result.dataset.verdict=missing||w.Wet?'retry':'ok';
      result.textContent=hint;
    }
    root.addEventListener('change',()=>show(false));
    root.querySelector('[data-check]').addEventListener('click',()=>show(true));
    root.querySelector('[data-again]').addEventListener('click',()=>{
      inputs.forEach(i=>i.checked=i.defaultChecked);show(false);
    });
    show(false);
  });
}

function initSims(scope){
  initLogicPractice(scope);
  scope.querySelectorAll('.sim[data-sim]').forEach(root=>{
    const sc=root.querySelector('script[type="application/json"]');
    try{const cfg=sc?JSON.parse(sc.textContent):{};REG[root.dataset.sim](root,cfg);}
    catch(e){console.error(e);root.insertAdjacentHTML('beforeend','<p class="sim-note">Không tải được mô phỏng: '+esc(e.message)+'</p>');}
  });
}
window.CSAI_initSims=initSims;  /* trang in cả chương gọi lại sau khi ghép bài */
document.addEventListener('DOMContentLoaded',()=>{initSims(document);window.CSAI_enableReading?.(document);});
})();
