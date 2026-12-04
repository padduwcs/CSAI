/* CSAI — phép tính logic cho chương 7: cú pháp, ngữ nghĩa, kiểm tra mô hình, suy diễn tiến,
   chuyển sang CNF, phân giải, hợp nhất. Dùng được cả trong trình duyệt và Node. */
(function(root,factory){
  const api=factory();
  if(typeof module==='object'&&module.exports)module.exports=api;
  else root.CSAI_logic=api;
})(typeof window!=='undefined'?window:globalThis,function(){
  'use strict';

  /* ---------- Cú pháp logic mệnh đề ---------- */
  function tokenize(s){
    const out=[];let i=0;
    while(i<s.length){
      const c=s[i];
      if(/\s/.test(c)){i++;continue;}
      if(s.startsWith('<->',i)){out.push('↔');i+=3;continue;}
      if(s.startsWith('->',i)){out.push('→');i+=2;continue;}
      if('¬!~'.includes(c)){out.push('¬');i++;continue;}
      if('∧&'.includes(c)){out.push('∧');i++;continue;}
      if('∨|'.includes(c)){out.push('∨');i++;continue;}
      if('→↔(),'.includes(c)){out.push(c);i++;continue;}
      const m=/^[\p{L}_][\p{L}\p{N}_]*/u.exec(s.slice(i));
      if(m){out.push(m[0]);i+=m[0].length;continue;}
      throw new Error(`Ký tự không hợp lệ “${c}”`);
    }
    return out;
  }
  /* Thứ tự ưu tiên: ¬ > ∧ > ∨ > → > ↔; → kết hợp phải. */
  function parse(src){
    if(typeof src!=='string')return src;
    const toks=tokenize(src);let i=0;
    const peek=()=>toks[i];
    function iff(){let a=imp();while(peek()==='↔'){i++;a={t:'iff',a,b:imp()};}return a;}
    function imp(){const a=or();if(peek()==='→'){i++;return {t:'imp',a,b:imp()};}return a;}
    function or(){let a=and();while(peek()==='∨'){i++;a={t:'or',a,b:and()};}return a;}
    function and(){let a=un();while(peek()==='∧'){i++;a={t:'and',a,b:un()};}return a;}
    function un(){
      const t=peek();
      if(t==='¬'){i++;return {t:'not',a:un()};}
      if(t==='('){i++;const f=iff();if(peek()!==')')throw new Error('Thiếu dấu “)”');i++;return f;}
      if(t===undefined)throw new Error('Công thức kết thúc giữa chừng');
      if(/^[\p{L}_]/u.test(t)){i++;return t==='true'||t==='false'?{t:'const',v:t==='true'}:{t:'sym',n:t};}
      throw new Error(`Không mong đợi “${t}”`);
    }
    if(!toks.length)throw new Error('Công thức rỗng');
    const f=iff();
    if(i<toks.length)throw new Error(`Thừa “${toks[i]}” ở cuối công thức`);
    return f;
  }
  const BIN={and:'∧',or:'∨',imp:'→',iff:'↔'};
  const TEXBIN={and:'\\land',or:'\\lor',imp:'\\to',iff:'\\leftrightarrow'};
  /* Con là phép nối hai ngôi khác loại thì luôn có ngoặc, cho người mới dễ đọc; ∧ trong ∧, ∨ trong ∨ thì không. */
  const needParen=(c,p)=>!!BIN[c.t]&&!(c.t===p.t&&(p.t==='and'||p.t==='or'));
  function show(f){
    f=parse(f);
    if(f.t==='sym')return f.n;
    if(f.t==='const')return f.v?'true':'false';
    if(f.t==='not')return '¬'+(BIN[f.a.t]?'('+show(f.a)+')':show(f.a));
    const side=c=>needParen(c,f)?'('+show(c)+')':show(c);
    return side(f.a)+' '+BIN[f.t]+' '+side(f.b);
  }
  const texSym=n=>n.length===1?n:'\\text{'+n+'}';
  function tex(f){
    f=parse(f);
    if(f.t==='sym')return texSym(f.n);
    if(f.t==='const')return '\\text{'+(f.v?'true':'false')+'}';
    if(f.t==='not')return '\\lnot '+(BIN[f.a.t]?'('+tex(f.a)+')':tex(f.a));
    const side=c=>needParen(c,f)?'('+tex(c)+')':tex(c);
    return side(f.a)+' '+TEXBIN[f.t]+' '+side(f.b);
  }
  function symbols(fs,out){
    out=out||[];
    for(const f0 of [].concat(fs)){
      const f=parse(f0);
      (function walk(g){if(g.t==='sym'){if(!out.includes(g.n))out.push(g.n);}else{if(g.a)walk(g.a);if(g.b)walk(g.b);}})(f);
    }
    return out;
  }

  /* ---------- Ngữ nghĩa ---------- */
  function evaluate(f,w){
    f=parse(f);
    switch(f.t){
      case 'sym':if(!(f.n in w))throw new Error('Mô hình chưa gán giá trị cho '+f.n);return w[f.n]?1:0;
      case 'const':return f.v?1:0;
      case 'not':return 1-evaluate(f.a,w);
      case 'and':return evaluate(f.a,w)&evaluate(f.b,w);
      case 'or':return evaluate(f.a,w)|evaluate(f.b,w);
      case 'imp':return (1-evaluate(f.a,w))|evaluate(f.b,w);
      case 'iff':return evaluate(f.a,w)===evaluate(f.b,w)?1:0;
    }
    throw new Error('Nút lạ: '+f.t);
  }
  /* Cây diễn giải: mỗi nút là một công thức con và giá trị của nó trong mô hình w. */
  function trace(f,w){
    f=parse(f);
    const kids=f.t==='not'?[trace(f.a,w)]:BIN[f.t]?[trace(f.a,w),trace(f.b,w)]:[];
    return {text:show(f),tex:tex(f),v:evaluate(f,w),kids};
  }
  /* Mọi mô hình trên các ký hiệu, ký hiệu đầu là bit cao nhất: 000, 001, …, 111. */
  function worlds(syms){
    const n=syms.length,out=[];
    for(let k=0;k<1<<n;k++){const w={};syms.forEach((s,j)=>{w[s]=(k>>(n-1-j))&1;});out.push(w);}
    return out;
  }
  const satisfies=(w,fs)=>fs.every(f=>evaluate(f,w));
  /* Quan hệ giữa KB và f, quy về hai lần kiểm tra thỏa được như CS221. */
  function relation(kb,f,syms){
    kb=kb.map(parse);f=parse(f);syms=syms||symbols([...kb,f]);
    const all=worlds(syms),mk=all.filter(w=>satisfies(w,kb));
    const yes=mk.filter(w=>evaluate(f,w)),no=mk.filter(w=>!evaluate(f,w));
    return {rel:!no.length?'entail':!yes.length?'contradict':'contingent',syms,all,mk,yes,no,
      satNotF:no.length>0,satF:yes.length>0};
  }
  const RESPONSE={
    tell:{entail:'Đã biết rồi',contradict:'Không tin',contingent:'Đã ghi nhận'},
    ask:{entail:'Có',contradict:'Không',contingent:'Không biết'},
  };
  /* Trợ lý Tell/Ask: mỗi thao tác là một bước; Tell chỉ thêm vào KB khi f bất định. */
  function tellAsk(cfg){
    const syms=cfg.symbols,all=worlds(syms),idx=ws=>ws.map(w=>all.findIndex(a=>syms.every(s=>a[s]===w[s])));
    const kb=[],steps=[{op:null,kb:[],models:all.map((_,i)=>i)}];
    for(const o of cfg.ops){
      const f=parse(o.f);
      const extra=symbols(f).filter(s=>!syms.includes(s));
      if(extra.length)throw new Error('Ký hiệu chưa khai báo: '+extra.join(', '));
      const r=relation(kb,f,syms);
      const before=idx(r.mk);
      if(o.op==='tell'&&r.rel==='contingent')kb.push(f);
      steps.push({op:o.op,f:show(f),tex:tex(f),rel:r.rel,response:RESPONSE[o.op][r.rel],before,yes:idx(r.yes),
        models:o.op==='tell'&&r.rel==='contingent'?idx(r.yes):before,kb:kb.map(show),satNotF:r.satNotF,satF:r.satF});
    }
    return {syms,all,steps};
  }

  /* ---------- Mệnh đề Horn và suy diễn tiến ---------- */
  function conj(f,out){if(f.t==='sym'){out.push(f.n);return true;}if(f.t==='and')return conj(f.a,out)&&conj(f.b,out);return false;}
  /* Trả {body, head} nếu f là sự kiện p hoặc (p1 ∧ … ∧ pk) → q; head = 'false' cho mệnh đề mục tiêu. */
  function hornParts(f){
    f=parse(f);
    if(f.t==='sym')return {body:[],head:f.n};
    if(f.t==='imp'){
      const body=[];
      const head=f.b.t==='sym'?f.b.n:(f.b.t==='const'&&!f.b.v?'false':null);
      if(head&&conj(f.a,body))return {body,head};
    }
    return null;
  }
  /* Suy diễn tiến: mỗi bước áp modus ponens cho luật đầu tiên (theo thứ tự trong KB) còn dùng được. */
  function forwardChain(cfg){
    const kb=cfg.kb.map(s=>{const f=parse(s),h=hornParts(f);if(!h)throw new Error('Không phải mệnh đề Horn xác định: '+show(f));return {f,text:show(f),tex:tex(f),...h};});
    const known=new Map();
    kb.forEach((r,i)=>{if(!r.body.length&&!known.has(r.head))known.set(r.head,{depth:0,rule:i,from:[]});});
    const steps=[{known:[...known.keys()],fired:null}];
    for(let guard=0;guard<500;guard++){
      const i=kb.findIndex(r=>r.body.length&&!known.has(r.head)&&r.body.every(p=>known.has(p)));
      if(i<0)break;
      const r=kb[i];
      known.set(r.head,{depth:1+Math.max(...r.body.map(p=>known.get(p).depth)),rule:i,from:r.body.slice()});
      steps.push({known:[...known.keys()],fired:i,derived:r.head});
    }
    const syms=symbols(kb.map(r=>r.f)).filter(s=>s!=='false');
    return {kb,known,steps,syms,goal:cfg.goal||null,proved:cfg.goal?known.has(cfg.goal):null};
  }

  /* ---------- Dạng chuẩn hội (CNF) ---------- */
  const N=a=>({t:'not',a}),A=(a,b)=>({t:'and',a,b}),O=(a,b)=>({t:'or',a,b}),I=(a,b)=>({t:'imp',a,b});
  const RULE={
    iff:{name:'Bỏ ↔',test:f=>f.t==='iff',apply:f=>A(I(f.a,f.b),I(f.b,f.a))},
    imp:{name:'Bỏ →',test:f=>f.t==='imp',apply:f=>O(N(f.a),f.b)},
    demAnd:{name:'Đưa ¬ vào trong',test:f=>f.t==='not'&&f.a.t==='and',apply:f=>O(N(f.a.a),N(f.a.b))},
    demOr:{name:'Đưa ¬ vào trong',test:f=>f.t==='not'&&f.a.t==='or',apply:f=>A(N(f.a.a),N(f.a.b))},
    dneg:{name:'Bỏ phủ định kép',test:f=>f.t==='not'&&f.a.t==='not',apply:f=>f.a.a},
    distR:{name:'Phân phối ∨ vào ∧',test:f=>f.t==='or'&&f.b.t==='and',apply:f=>A(O(f.a,f.b.a),O(f.a,f.b.b))},
    distL:{name:'Phân phối ∨ vào ∧',test:f=>f.t==='or'&&f.a.t==='and',apply:f=>A(O(f.a.a,f.b),O(f.a.b,f.b))},
  };
  /* Viết lại một chỗ: duyệt tiền thứ tự, nút ngoài cùng bên trái được viết lại trước. */
  function rewriteOnce(f,rules){
    const r=rules.find(r=>r.test(f));
    if(r)return {f:r.apply(f),rule:r.name};
    for(const k of ['a','b'])if(f[k]){const s=rewriteOnce(f[k],rules);if(s)return {f:{...f,[k]:s.f},rule:s.rule};}
    return null;
  }
  function cnfSteps(f,limit=20000){
    f=parse(f);const steps=[{rule:null,f}];
    for(const group of [[RULE.iff],[RULE.imp],[RULE.demAnd,RULE.demOr,RULE.dneg],[RULE.distL,RULE.distR]]){
      for(;;){
        const s=rewriteOnce(f,group);if(!s)break;
        if(steps.length>limit)throw new Error('Công thức quá dài để đổi sang CNF từng bước');
        f=s.f;steps.push({rule:s.rule,f});
      }
    }
    return steps;
  }
  const neg=l=>l[0]==='¬'?l.slice(1):'¬'+l;
  const key=c=>c.slice().sort().join('|');
  /* Chuẩn hóa một clause: bỏ literal lặp; trả null nếu là hằng đúng (chứa cả p và ¬p). */
  function normClause(lits){const u=[...new Set(lits)];return u.some(l=>u.includes(neg(l)))?null:u;}
  function clausesOf(f){
    f=parse(f);const out=[];
    const parts=[];(function c(g){if(g.t==='and'){c(g.a);c(g.b);}else parts.push(g);})(f);
    for(const g of parts){
      const lits=[];let isTrue=false;
      (function d(h){
        if(h.t==='or'){d(h.a);d(h.b);}
        else if(h.t==='sym')lits.push(h.n);
        else if(h.t==='not'&&h.a.t==='sym')lits.push('¬'+h.a.n);
        else if(h.t==='const'){if(h.v)isTrue=true;}
        else throw new Error('Chưa ở dạng CNF: '+show(h));
      })(g);
      const c=isTrue?null:normClause(lits);
      if(c&&!out.some(x=>key(x)===key(c)))out.push(c);
    }
    return out;
  }
  const clauseText=c=>c.length?c.join(' ∨ '):'false';
  const clauseTex=c=>c.length?c.map(l=>l[0]==='¬'?'\\lnot '+texSym(l.slice(1)):texSym(l)).join(' \\lor '):'\\text{false}';
  const clauseFormula=c=>c.length?parse(c.join(' ∨ ')):{t:'const',v:false};

  /* ---------- Phân giải ---------- */
  function resolvents(c1,c2){
    const out=[];
    for(const l of c1)if(c2.includes(neg(l))){
      const r=normClause([...c1.filter(x=>x!==l),...c2.filter(x=>x!==neg(l))]);
      if(r)out.push({lit:l,res:r});
    }
    return out;
  }
  /* Bác bỏ: thêm ¬f, chuyển mọi công thức sang CNF, lặp phân giải.
     Mỗi bước chọn clause mới ngắn nhất (ưu tiên clause đơn vị); hòa thì lấy cặp xuất hiện trước. */
  function resolution(cfg){
    const kb=cfg.kb.map(parse),q=parse(cfg.query);
    const sources=[...kb.map(f=>({f,text:show(f),tex:tex(f),role:'kb'})),{f:N(q),text:show(N(q)),tex:tex(N(q)),role:'neg'}];
    const clauses=[];
    sources.forEach((s,si)=>{
      s.cnf=cnfSteps(s.f).at(-1).f;s.clauses=clausesOf(s.cnf);
      for(const c of s.clauses)if(!clauses.some(x=>key(x.lits)===key(c)))clauses.push({lits:c,src:si,parents:null});
    });
    const initial=clauses.length,steps=[{phase:'start'},{phase:'cnf'}];
    let empty=false;
    for(let guard=0;guard<(cfg.limit||300)&&!empty;guard++){
      let best=null;
      for(let j=0;j<clauses.length;j++)for(let i=0;i<j;i++)for(const r of resolvents(clauses[i].lits,clauses[j].lits)){
        if(clauses.some(x=>key(x.lits)===key(r.res)))continue;
        if(!best||r.res.length<best.res.length)best={i,j,...r};
      }
      if(!best)break;
      clauses.push({lits:best.res,src:null,parents:[best.i,best.j],lit:best.lit});
      steps.push({phase:'resolve',k:clauses.length-1});
      if(!best.res.length)empty=true;
    }
    steps.push({phase:'end'});
    const syms=symbols([...kb,q]);
    const witness=empty?null:worlds(syms).find(w=>satisfies(w,[...kb,N(q)]))||null;
    /* Những clause thật sự dùng để ra false (để tô cây bác bỏ). */
    const used=new Set();
    if(empty)(function mark(k){used.add(k);const p=clauses[k].parents;if(p)p.forEach(mark);})(clauses.length-1);
    return {sources,clauses,initial,steps,entailed:empty,witness,used:[...used].sort((a,b)=>a-b),syms};
  }

  /* ---------- Logic bậc nhất: hạng thức, phép thế, hợp nhất ---------- */
  /* Biến: một chữ thường, có thể kèm số (x, y, z1). Tên đi kèm ngoặc là vị từ/hàm. Còn lại là hằng. */
  function parseTerm(src){
    if(typeof src!=='string')return src;
    const toks=src.match(/[\p{L}_][\p{L}\p{N}_]*|[(),]|\S/gu)||[];let i=0;
    function term(){
      const t=toks[i++];
      if(!t||!/^[\p{L}_]/u.test(t))throw new Error('Hạng thức không hợp lệ gần “'+(t||'cuối')+'”');
      if(toks[i]==='('){
        i++;const args=[term()];
        while(toks[i]===','){i++;args.push(term());}
        if(toks[i++]!==')')throw new Error('Thiếu “)” sau đối số của '+t);
        return {t:'fn',n:t,args};
      }
      return /^[a-z][0-9]*$/.test(t)?{t:'var',n:t}:{t:'const',n:t};
    }
    const r=term();if(i<toks.length)throw new Error('Thừa “'+toks[i]+'”');return r;
  }
  const showTerm=t=>t.t==='fn'?t.n+'('+t.args.map(showTerm).join(', ')+')':t.n;
  function substTerm(theta,t){
    t=parseTerm(t);
    if(t.t==='var')return theta[t.n]?theta[t.n]:t;
    if(t.t==='fn')return {t:'fn',n:t.n,args:t.args.map(a=>substTerm(theta,a))};
    return t;
  }
  const occurs=(v,t)=>t.t==='var'?t.n===v:t.t==='fn'&&t.args.some(a=>occurs(v,a));
  const sameTerm=(a,b)=>showTerm(a)===showTerm(b);
  const showTheta=th=>'{'+Object.entries(th).map(([v,t])=>v+'/'+showTerm(t)).join(', ')+'}';
  /* Hợp nhất a với b (hoặc hai dãy nguyên tử từng cặp). θ luôn được giữ ở dạng đã thế xong.
     Khi cả hai phía là biến, biến bên trái được gán. Mỗi lần so sánh là một bước trong trace. */
  function unify(A0,B0){
    const As=[].concat(A0).map(parseTerm),Bs=[].concat(B0).map(parseTerm);
    const theta={},trace=[];
    if(As.length!==Bs.length)return {ok:false,theta,trace:[{action:'arity'}]};
    const queue=As.map((a,k)=>({a,b:Bs[k],pa:[k],pb:[k]}));
    const bind=(v,t)=>{for(const k in theta)theta[k]=substTerm({[v]:t},theta[k]);theta[v]=t;};
    while(queue.length){
      const {a,b,pa,pb}=queue.shift(),x=substTerm(theta,a),y=substTerm(theta,b);
      const step={pa,pb,x:showTerm(x),y:showTerm(y)};
      if(sameTerm(x,y))step.action='same';
      else if(x.t==='var'||y.t==='var'){
        const [v,t]=x.t==='var'?[x,y]:[y,x];
        if(occurs(v.n,t)){step.action='occurs';step.v=v.n;step.t=showTerm(t);trace.push({...step,theta:{...theta}});return {ok:false,theta,trace};}
        bind(v.n,t);step.action='bind';step.v=v.n;step.t=showTerm(t);
      }
      else if(x.t==='fn'&&y.t==='fn'&&x.n===y.n&&x.args.length===y.args.length){
        step.action='split';step.n=x.n;
        const sa=a.t==='fn'?a.args:x.args,sb=b.t==='fn'?b.args:y.args;
        queue.unshift(...sa.map((u,k)=>({a:u,b:sb[k],pa:[...pa,k],pb:[...pb,k]})));
      }
      else{step.action='clash';trace.push({...step,theta:{...theta}});return {ok:false,theta,trace};}
      trace.push({...step,theta:{...theta}});
    }
    return {ok:true,theta,trace};
  }

  return {tokenize,parse,show,tex,symbols,evaluate,trace,worlds,satisfies,relation,tellAsk,RESPONSE,
    hornParts,forwardChain,cnfSteps,clausesOf,clauseText,clauseTex,clauseFormula,neg,resolvents,resolution,
    parseTerm,showTerm,substTerm,unify,showTheta};
});
