/* Kiểm tra toán và thuật toán, độc lập với mã vẽ SVG. node tools/check_probability.cjs */
'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const P=require('../assets/probability.js');
const close=(a,b,tol=1e-12)=>assert.ok(Math.abs(a-b)<tol,`${a} != ${b}`);
const config=(name,type)=>{
  const html=fs.readFileSync(path.join(__dirname,'..',name),'utf8');
  const re=new RegExp(`<div class="sim" data-sim="${type}"><script type="application/json">([^<]+)</script>`);
  return JSON.parse(html.match(re)[1]);
};
const cfg=config('mn-1-markov-gibbs.html','gibbs'),m=P.chain(cfg);
assert.equal(m.z,26);assert.equal(m.all.filter(a=>a.w>0).length,6);
[[4/13,9/13,0],[0,8/13,5/13],[0,5/13,8/13]].forEach((row,i)=>row.forEach((v,j)=>close(m.marginal[i][j],v)));
for(const a of m.all.filter(a=>a.w>0))for(let i=0;i<3;i++){
  const full=cfg.dom.map(v=>{const x=a.x.slice();x[i]=v;return m.weight(x);});
  const local=cfg.dom.map(v=>m.local(a.x,i,v));
  P.normalize(full).forEach((p,k)=>close(p,P.normalize(local)[k]));
}
// Một cập nhật Gibbs phải giữ nguyên phân phối đích: tính phép chuyển trên mọi trạng thái.
for(let i=0;i<3;i++){
  const after=new Map(m.all.map(a=>[a.x.join(','),0]));
  for(const a of m.all.filter(a=>a.w>0)){
    const probs=P.normalize(cfg.dom.map(v=>m.local(a.x,i,v)));
    cfg.dom.forEach((v,k)=>{const x=a.x.slice();x[i]=v;const key=x.join(',');after.set(key,after.get(key)+a.w/m.z*probs[k]);});
  }
  for(const a of m.all)close(after.get(a.x.join(',')),a.w/m.z);
}
const positive=m.all.filter(a=>a.w>0),seen=new Set([positive[0].x.join(',')]);
for(let pass=0;pass<positive.length;pass++)for(const a of positive)if(positive.some(b=>seen.has(b.x.join(','))&&a.x.filter((v,i)=>v!==b.x[i]).length===1))seen.add(a.x.join(','));
assert.equal(seen.size,positive.length,'Support của ví dụ phải liên thông');
assert.throws(()=>P.normalize([0,0,0]));assert.throws(()=>P.gibbs({...cfg,init:[2,2,2]}));
const trace=P.gibbs(cfg),end=trace.steps.at(-1);
assert.equal(trace.steps.length,1+cfg.sweeps*cfg.obs.length);
assert.deepEqual(trace.steps,P.gibbs(cfg).steps,'Seed phải tái tạo toàn bộ bước');
for(const s of trace.steps){assert.ok(m.weight(s.x)>0);if(s.probs)close(s.probs.reduce((a,b)=>a+b,0),1);}
end.counts.forEach((row,i)=>{assert.equal(row.reduce((a,b)=>a+b,0),cfg.sweeps);row.forEach((n,k)=>close(n/cfg.sweeps,m.marginal[i][k],0.035));});
assert.deepEqual(P.gibbs(cfg,'icm').steps.at(-1).x,[0,1,1]);
const img=config('mn-1-markov-gibbs.html','image-gibbs');
for(const mode of ['gibbs','icm'])for(const missing of [0.3,0.6,1])for(const coherence of [2,10]){
  const run=P.image(img,{mode,missing,coherence});
  for(const s of run.steps){
    run.known.forEach((row,r)=>row.forEach((known,c)=>{if(known)assert.equal(s.x[r][c],img.grid[r][c]);}));
    if(s.probs){close(s.probs[0]+s.probs[1],1);assert.ok(s.weights.every(Number.isFinite));}
  }
}
const a=P.alarm(0.05);close(a[0].p,0.05);close(a[1].p,20/39);close(a[2].p,0.05);
a.forEach(s=>close(s.rows.reduce((v,r)=>v+r.posterior,0),1));
const pcfg=config('bn-1-mo-hinh-lap-trinh.html','generative-path');
for(const alpha of [0.3,0.5,0.7])for(const evidence of [false,true]){
  const result=P.path(pcfg,{alpha,evidence});assert.deepEqual(result,P.path(pcfg,{alpha,evidence}));
  assert.equal(result.points.length,pcfg.steps+1);
  result.points.slice(1).forEach(([x,y],i)=>assert.equal(x+y,result.points[i][0]+result.points[i][1]+1));
  if(evidence){assert.deepEqual(result.points.at(-1),pcfg.endpoint);assert.ok(result.trials.slice(0,-1).every(t=>!t.match));}
}
// Bài 6.3: forward-backward phải khớp liệt kê mọi quỹ đạo, với mọi chuỗi số đo của mô phỏng.
const fbcfg=config('bn-2-suy-luan-hmm.html','forward-backward');
for(const obs of fbcfg.presets){
  const h=P.hmm({...fbcfg,obs});
  h.T.concat(h.E).forEach(row=>close(row.reduce((a,b)=>a+b,0),1));
  const paths=P.assignments(obs.map(()=>h.dom)).map(x=>({x,w:x.reduce((p,v,i)=>p*(i?h.T[x[i-1]][v]:h.prior[v])*h.E[v][obs[i]],1)}));
  const z=paths.reduce((a,p)=>a+p.w,0);close(h.z,z,1e-15);
  h.S.forEach(col=>close(col.reduce((a,b)=>a+b,0),z,1e-15));
  for(let i=0;i<obs.length;i++)h.dom.forEach(v=>{
    close(h.smoothing[i][v],paths.filter(p=>p.x[i]===v).reduce((a,p)=>a+p.w,0)/z);
    // lọc = làm mượt trên HMM cắt ở thời điểm i
    const cut=P.hmm({...fbcfg,obs:obs.slice(0,i+1)});close(h.filtering[i][v],cut.smoothing[i][v]);
  });
}
const fb=P.hmm({...fbcfg,obs:[0,2,2]});
close(fb.z,55/3072,1e-15);[[3/11,8/11,0],[0,5/11,6/11],[0,13/55,42/55]].forEach((r,i)=>r.forEach((v,j)=>close(fb.smoothing[i][j],v)));
[0,5/8,3/8].forEach((v,j)=>close(fb.filtering[1][j],v));
// Particle filtering: tái tạo được theo seed, đúng số hạt, hạt sau khi lấy lại có trọng số dương, K lớn thì gần đáp án.
const pfcfg=config('bn-2-suy-luan-hmm.html','particle');
for(const model of pfcfg.models)for(const K of pfcfg.Ks){
  const run=P.particle({...model,seed:pfcfg.seed},{K});
  assert.deepEqual(run.steps,P.particle({...model,seed:pfcfg.seed},{K}).steps);
  assert.equal(run.steps.length,1+3*model.obs.length);
  run.steps.forEach((s,k)=>{
    if(s.particles.length)assert.equal(s.particles.length,K);
    if(s.phase==='weight')close(s.mass.reduce((a,b)=>a+b,0),1,1e-9);
    if(s.phase==='resample'){const w=run.steps[k-1];s.particles.forEach(h=>assert.ok(w.particles.includes(h)&&run.m.E[h][model.obs[s.t]]>0));}
  });
  if(K===500)run.steps.filter(s=>s.phase==='resample').forEach(s=>{const tv=0.5*run.m.dom.reduce((a,v)=>a+Math.abs(s.estimate[v]-run.m.filtering[s.t][v]),0);assert.ok(tv<0.15,'K = 500 phải gần đáp án lọc: '+tv);});
}
// Bài 6.4: EM không làm giảm log-likelihood; khởi tạo đối xứng giữ nguyên đối xứng; một vòng CS221 khớp phân số chính xác.
const emcfg=config('bn-3-hoc-tham-so-em.html','em');
for(const init of emcfg.inits){
  const run=P.em(emcfg,{init,iters:40});
  run.forEach((r,k)=>{if(k)assert.ok(r.loglik>=run[k-1].loglik-1e-12,'EM giảm likelihood');r.rows.forEach(x=>close(x.q.reduce((a,b)=>a+b,0),1));
    r.next.pR.forEach(row=>close(row.reduce((a,b)=>a+b,0),1));});
}
const sym=P.em(emcfg,{init:emcfg.inits[1],iters:5});sym.forEach(r=>r.rows.forEach(x=>close(x.q[0],0.5)));
const one=P.em({G:['c','d'],R:[1,2],data:[[2,2],[1,2]]},{init:{pG:[0.5,0.5],pR:[[0.4,0.6],[0.6,0.4]]},iters:1})[0];
close(one.rows[0].q[0],9/13);close(one.next.pG[0],31/52);close(one.next.pR[0][1],49/62);
console.log('PASS: exact marginals, locality, stationarity, connectivity, seeded Gibbs, ICM, image evidence, alarm queries, generative paths, forward-backward, particle filtering, EM.');
console.log('Gibbs first update:',JSON.stringify(trace.steps[1]));
console.log('Gibbs final counts:',JSON.stringify(end.counts));
