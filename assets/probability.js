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
  return {rng,normalize,pick,assignments,chain,gibbs,image,alarm,path};
});
