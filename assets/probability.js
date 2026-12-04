/* CSAI — phép tính thuần cho mô phỏng chương 6; dùng được cả trong trình duyệt và Node. */
(function(root,factory){
  const api=factory();
  if(typeof module==='object'&&module.exports)module.exports=api;
  else root.CSAI_probability=api;
})(typeof window!=='undefined'?window:globalThis,function(){
  'use strict';
  function rng(seed){let a=seed>>>0;return ()=>{a=(a+0x6D2B79F5)>>>0;let t=a;t=Math.imul(t^(t>>>15),t|1);t^=t+Math.imul(t^(t>>>7),t|61);return ((t^(t>>>14))>>>0)/4294967296;};}
  function normalize(weights){const z=weights.reduce((a,b)=>a+b,0);if(!(z>0)||!Number.isFinite(z)||weights.some(w=>w<0||!Number.isFinite(w)))throw new Error('Không thể chuẩn hóa các trọng số này');return weights.map(w=>w/z);}
  function pick(probs,r){let c=0;for(let i=0;i<probs.length;i++){c+=probs[i];if(r<c)return i;}return probs.length-1;}
  function assignments(domains){return domains.reduce((xs,d)=>xs.flatMap(x=>d.map(v=>[...x,v])),[[]]);}
  function chain(cfg){
    const obs=cfg.obs,near=cfg.near||[2,1,0],dom=cfg.dom||[0,1,2];
    const f=(a,b)=>near[Math.abs(a-b)]||0;
    const weight=x=>x.reduce((w,v,i)=>w*f(v,obs[i])*(i?f(x[i-1],v):1),1);
    const local=(x,i,v)=>f(v,obs[i])*(i?f(x[i-1],v):1)*(i+1<x.length?f(v,x[i+1]):1);
    const all=assignments(obs.map(()=>dom)).map(x=>({x,w:weight(x)}));
    const z=all.reduce((s,a)=>s+a.w,0);
    if(!z)throw new Error('Factor graph không có phép gán trọng số dương');
    const marginal=obs.map((_,i)=>dom.map(v=>all.filter(a=>a.x[i]===v).reduce((s,a)=>s+a.w,0)/z));
    return {obs,dom,f,weight,local,all,z,marginal};
  }
  function gibbs(cfg,mode='gibbs'){
    const m=chain(cfg),random=rng(cfg.seed),x=cfg.init.slice(),counts=m.obs.map(()=>m.dom.map(()=>0));
    if(!(m.weight(x)>0))throw new Error('Gibbs cần khởi tạo có trọng số dương');
    const copy=a=>a.map(r=>r.slice());
    const steps=[{x:x.slice(),counts:copy(counts),initial:true}];
    for(let pass=1;pass<=(mode==='gibbs'?cfg.sweeps:20);pass++){
      let changed=false;
      for(let i=0;i<x.length;i++){
        const before=x.slice(),weights=m.dom.map(v=>m.local(x,i,v)),probs=normalize(weights);
        const r=mode==='gibbs'?random():null,old=m.dom.indexOf(x[i]);
        const k=mode==='gibbs'?pick(probs,r):(weights[old]===Math.max(...weights)?old:weights.indexOf(Math.max(...weights)));
        x[i]=m.dom[k];changed||=x[i]!==before[i];counts[i][k]++;
        steps.push({x:x.slice(),before,i,weights,probs,r,k,pass,counts:copy(counts)});
      }
      if(mode==='icm'&&!changed)break;
    }
    return {m,steps};
  }
  function image(cfg,{missing=0.6,coherence=2,mode='gibbs'}={}){
    const random=rng(cfg.seed),h=cfg.grid.length,w=cfg.grid[0].length;
    const known=cfg.grid.map(row=>row.map(()=>random()>=missing));
    const x=cfg.grid.map((row,r)=>row.map((v,c)=>known[r][c]?v:(random()<0.5?0:1)));
    const counts=x.map(row=>row.map(()=>0)),visits=x.map(row=>row.map(()=>0));
    const copy=a=>a.map(row=>row.slice());
    const steps=[{x:copy(x),counts:copy(counts),visits:copy(visits),initial:true}];
    for(let pass=1;pass<=cfg.sweeps;pass++){
      let changed=false;
      for(let r=0;r<h;r++)for(let c=0;c<w;c++){
        if(known[r][c])continue;
        const neighbors=[[r-1,c],[r+1,c],[r,c-1],[r,c+1]].filter(([a,b])=>a>=0&&a<h&&b>=0&&b<w);
        const weights=[0,1].map(v=>neighbors.reduce((p,[a,b])=>p*(x[a][b]===v?coherence:1),1));
        const probs=normalize(weights),u=mode==='gibbs'?random():null,old=x[r][c];
        const value=mode==='gibbs'?pick(probs,u):(weights[old]===Math.max(...weights)?old:weights.indexOf(Math.max(...weights)));
        x[r][c]=value;changed||=value!==old;visits[r][c]++;counts[r][c]+=value;
        steps.push({x:copy(x),counts:copy(counts),visits:copy(visits),r,c,pass,weights,probs,u,neighbors});
      }
      if(mode==='icm'&&!changed)break;
    }
    return {steps,known,h,w};
  }
  function alarm(epsilon){
    const rows=assignments([[0,1],[0,1],[0,1]]).map(([b,e,a])=>({b,e,a,p:(b?epsilon:1-epsilon)*(e?epsilon:1-epsilon)*Number(a===Number(Boolean(b||e)))}));
    const stages=[()=>true,r=>r.a===1,r=>r.a===1&&r.e===1];
    return stages.map(filter=>{
      const z=rows.filter(filter).reduce((s,r)=>s+r.p,0);
      return {rows:rows.map(r=>({...r,keep:filter(r),posterior:filter(r)?r.p/z:0})),z,p:rows.filter(r=>filter(r)&&r.b===1).reduce((s,r)=>s+r.p,0)/z};
    });
  }
  function path(cfg,{alpha=0.5,evidence=false,run=0}={}){
    const random=rng(cfg.seed+run),trials=[];
    for(let attempt=1;attempt<=10000;attempt++){
      const points=[[0,0]],draws=[];
      for(let t=1;t<=cfg.steps;t++){
        const u=random(),[x,y]=points.at(-1);draws.push(u);points.push(u<alpha?[x+1,y]:[x,y+1]);
      }
      const match=points.at(-1).every((v,i)=>v===cfg.endpoint[i]);
      trials.push({points,draws,match});
      if(!evidence||match)return {trials,points,draws};
    }
    throw new Error('Chưa sinh được mẫu khớp bằng chứng');
  }
  /* Bảng chuyển/quan sát của bài 6.3: kernel[d] là xác suất lệch đúng d ô về mỗi phía.
     Phần xác suất rơi ra ngoài đường ray được dồn vào việc đứng yên, nên mỗi hàng cộng thành 1. */
  function track(size,kernel){
    const rows=[];
    for(let a=0;a<size;a++){
      const row=Array(size).fill(0);
      for(let d=-(kernel.length-1);d<kernel.length;d++){const b=a+d,p=kernel[Math.abs(d)];if(b<0||b>=size)row[a]+=p;else row[b]+=p;}
      rows.push(row);
    }
    return rows;
  }
  function hmm(cfg){
    const obs=cfg.obs,n=obs.length,size=cfg.size,dom=[...Array(size).keys()];
    const prior=cfg.prior||dom.map(()=>1/size),T=cfg.trans||track(size,cfg.move),E=cfg.emit||track(size,cfg.sense);
    /* trọng số cạnh đi vào nút H_i = b của lưới (lattice) */
    const w=(i,a,b)=>(i===0?prior[b]:T[a][b])*E[b][obs[i]];
    const F=[dom.map(b=>w(0,null,b))];
    for(let i=1;i<n;i++)F.push(dom.map(b=>dom.reduce((s,a)=>s+F[i-1][a]*w(i,a,b),0)));
    const B=Array(n);B[n-1]=dom.map(()=>1);
    for(let i=n-2;i>=0;i--)B[i]=dom.map(a=>dom.reduce((s,b)=>s+B[i+1][b]*w(i+1,a,b),0));
    const S=F.map((f,i)=>f.map((v,h)=>v*B[i][h])),z=F[n-1].reduce((a,b)=>a+b,0);
    if(!(z>0))throw new Error('Chuỗi quan sát có xác suất 0 dưới mô hình');
    return {obs,n,size,dom,prior,T,E,w,F,B,S,z,filtering:F.map(normalize),smoothing:S.map(r=>r.map(v=>v/z))};
  }
  function particle(cfg,{K=30,run=0}={}){
    const m=hmm(cfg),random=rng(cfg.seed+1000*run+K),draw=probs=>pick(probs,random());
    const count=xs=>m.dom.map(v=>xs.filter(x=>x===v).length);
    let particles=[];const steps=[{phase:'start',t:-1,particles:[]}];
    for(let t=0;t<m.n;t++){
      const proposed=t===0?particles.concat(Array.from({length:K},()=>draw(m.prior))):particles.map(h=>draw(m.T[h]));
      steps.push({phase:'propose',t,particles:proposed,counts:count(proposed)});
      let base=proposed,weights=base.map(h=>m.E[h][m.obs[t]]),reset=false;
      if(!(weights.reduce((a,b)=>a+b,0)>0)){
        /* mọi hạt đều mâu thuẫn với số đo: rải lại hạt đều trên miền rồi cân lại (như demo CS221) */
        reset=true;
        for(let tries=0;tries<100;tries++){base=Array.from({length:K},()=>Math.floor(random()*m.size));weights=base.map(h=>m.E[h][m.obs[t]]);if(weights.some(x=>x>0))break;}
      }
      const probs=normalize(weights),mass=m.dom.map(v=>base.reduce((s,h,k)=>s+(h===v?probs[k]:0),0));
      steps.push({phase:'weight',t,particles:base,weights,probs,mass,reset});
      particles=Array.from({length:K},()=>base[draw(probs)]);
      steps.push({phase:'resample',t,particles:particles.slice(),counts:count(particles),estimate:count(particles).map(c=>c/K)});
    }
    return {m,steps,K};
  }
  /* EM cho G → R1, R2 với một bảng p_R dùng chung (ví dụ phim của CS221). */
  function em(cfg,{init,iters=8,lambda=0}={}){
    const G=cfg.G.length,R=cfg.R,idx=r=>R.indexOf(r);
    let pG=init.pG.slice(),pR=init.pR.map(r=>r.slice());const out=[];
    for(let it=0;it<iters;it++){
      const rows=cfg.data.map(ex=>{const joint=[...Array(G).keys()].map(g=>ex.reduce((p,r)=>p*pR[g][idx(r)],pG[g]));const like=joint.reduce((a,b)=>a+b,0);return {ex,joint,like,q:joint.map(j=>j/like)};});
      const countG=[...Array(G).keys()].map(g=>lambda+rows.reduce((s,r)=>s+r.q[g],0));
      const countR=[...Array(G).keys()].map(g=>R.map(v=>lambda+rows.reduce((s,r)=>s+r.q[g]*r.ex.filter(x=>x===v).length,0)));
      const next={pG:normalize(countG),pR:countR.map(normalize)};
      out.push({it,pG,pR,rows,countG,countR,next,loglik:rows.reduce((s,r)=>s+Math.log(r.like),0)});
      pG=next.pG;pR=next.pR;
    }
    return out;
  }
  return {rng,normalize,pick,assignments,chain,gibbs,image,alarm,path,track,hmm,particle,em};
});
