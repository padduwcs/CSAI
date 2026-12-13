/* Kiểm tra logic chương 7, độc lập với mã vẽ: node tools/check_logic.cjs
   Mọi thuật toán cú pháp (CNF, phân giải, suy diễn tiến, hợp nhất) được đối chiếu với ngữ nghĩa (liệt kê mô hình). */
'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const L=require('../assets/logic.js');
const P=require('../assets/probability.js');
const configs=(name,type)=>{
  const html=fs.readFileSync(path.join(__dirname,'..',name),'utf8');
  const re=new RegExp(`<div class="sim" data-sim="${type}"><script type="application/json">([^<]+)</script>`,'g');
  return [...html.matchAll(re)].map(m=>JSON.parse(m[1]));
};
const equivalent=(f,g)=>{const s=L.symbols([f,g]);return L.worlds(s).every(w=>L.evaluate(f,w)===L.evaluate(g,w));};
const entails=(kb,f)=>L.relation(kb,f).rel==='entail';

// Cú pháp: in ra rồi đọc lại phải được cùng một công thức.
for(const s of ['(¬A ∧ B) <-> C','¬A ∧ (¬B -> C) ∨ (¬B ∨ D)','¬¬A','A -> B -> C','(A -> B) -> C','Wet & Weekday -> Traffic'])
  assert.equal(L.show(L.parse(L.show(s))),L.show(s));
for(const bad of ['A ¬B','A + B','(A ∧ B','','A ∧'])assert.throws(()=>L.parse(bad),'Phải từ chối: '+bad);
assert.equal(L.show('A -> B -> C'),'A → (B → C)','→ kết hợp phải');

// Bảng chân trị và cây diễn giải của ví dụ CS221.
const tt=[[0,0,1,0,0,1,1],[0,1,1,0,1,1,0],[1,0,0,0,1,0,0],[1,1,0,1,1,1,1]];
for(const [f,g,...want] of tt)assert.deepEqual(['¬f','f ∧ g','f ∨ g','f → g','f ↔ g'].map(s=>L.evaluate(s,{f,g})),want);
const tree=L.trace('(¬A ∧ B) ↔ C',{A:1,B:1,C:0});
assert.equal(tree.v,1);assert.deepEqual(tree.kids.map(k=>k.v),[0,0]);assert.equal(tree.kids[0].kids[0].v,0);

// Tell/Ask: quan hệ phải khớp định nghĩa tập hợp M(KB) ⊆ M(f), M(KB) ∩ M(f) = ∅.
const ta=configs('logic-1-menh-de.html','tell-ask')[0];
const run=L.tellAsk(ta);
assert.deepEqual(run.steps.slice(1).map(s=>s.response),['Đã ghi nhận','Đã ghi nhận','Đã ghi nhận','Có','Không biết','Không tin','Đã ghi nhận','Có','Không','Đã biết rồi']);
for(const s of run.steps.slice(1)){
  const inF=new Set(s.yes);
  if(s.rel==='entail')assert.ok(s.before.every(i=>inF.has(i)));
  if(s.rel==='contradict')assert.equal(s.yes.length,0);
  if(s.rel==='contingent')assert.ok(s.yes.length>0&&s.yes.length<s.before.length);
  assert.equal(s.satNotF,s.rel!=='entail');assert.equal(s.satF,s.rel!=='contradict');
}
assert.deepEqual(run.steps.map(s=>s.models.length),[8,6,4,3,3,3,3,1,1,1,1]);
// Chỉ số mô hình mà mô phỏng tô phải đúng là các mô hình thỏa KB hiện tại (và f).
{const kb=[];for(const [k,o] of ta.ops.entries()){const s=run.steps[k+1];
  assert.deepEqual(s.before,run.all.map((w,i)=>i).filter(i=>L.satisfies(run.all[i],kb.map(L.parse))));
  assert.deepEqual(s.yes,s.before.filter(i=>L.evaluate(o.f,run.all[i])));
  if(o.op==='tell'&&s.rel==='contingent')kb.push(o.f);}}

// CNF: mỗi bước viết lại giữ nguyên tập mô hình; kết quả cuối thật sự là hội của các clause.
const rnd=P.rng(2212025);
function randomFormula(depth,syms){
  if(depth===0||rnd()<0.25)return syms[Math.floor(rnd()*syms.length)];
  const op=['¬','∧','∨','→','↔'][Math.floor(rnd()*5)];
  return op==='¬'?'¬('+randomFormula(depth-1,syms)+')':'('+randomFormula(depth-1,syms)+' '+op+' '+randomFormula(depth-1,syms)+')';
}
const SYMS=['A','B','C','D'];
let cnfChecked=0;
for(let k=0;k<400;k++){
  const f=L.parse(randomFormula(3,SYMS)),steps=L.cnfSteps(f);
  steps.forEach(s=>assert.ok(equivalent(f,s.f),'CNF phải giữ nghĩa: '+L.show(f)));
  const cls=L.clausesOf(steps.at(-1).f);
  const s=L.symbols(f);
  for(const w of L.worlds(s))assert.equal(L.evaluate(f,w),cls.every(c=>c.some(l=>l[0]==='¬'?!w[l.slice(1)]:w[l]))?1:0);
  cnfChecked++;
}
assert.deepEqual(L.cnfSteps('(Summer -> Snow) -> Bizarre').map(s=>L.show(s.f)),
  ['(Summer → Snow) → Bizarre','¬(Summer → Snow) ∨ Bizarre','¬(¬Summer ∨ Snow) ∨ Bizarre','(¬¬Summer ∧ ¬Snow) ∨ Bizarre','(Summer ∧ ¬Snow) ∨ Bizarre','(Summer ∨ Bizarre) ∧ (¬Snow ∨ Bizarre)']);

// Phân giải: mỗi clause mới được kéo theo bởi hai clause cha (đúng đắn);
// kết luận khớp kiểm tra mô hình (với ví dụ ngẫu nhiên, đây là kiểm tra thực nghiệm của tính đầy đủ).
function checkResolution(cfg){
  const r=L.resolution(cfg);
  for(const c of r.clauses)if(c.parents){
    const [a,b]=c.parents.map(i=>L.clauseFormula(r.clauses[i].lits));
    assert.ok(entails([a,b],L.clauseFormula(c.lits)),'Phân giải phải đúng đắn');
  }
  assert.equal(r.entailed,entails(cfg.kb,cfg.query),'Phân giải phải khớp kiểm tra mô hình');
  if(!r.entailed)assert.ok(L.satisfies(r.witness,[...cfg.kb.map(L.parse),L.parse('¬('+L.show(cfg.query)+')')]));
  return r;
}
const res=configs('logic-2-phan-giai-bac-nhat.html','resolution')[0];
const verdicts=res.presets.map(p=>checkResolution(p).entailed);
assert.deepEqual(verdicts,[true,true,false]);
const weather=L.resolution(res.presets[0]);
assert.deepEqual(weather.clauses.slice(weather.initial).map(c=>L.clauseText(c.lits)),['¬Rain','¬Snow','Snow','false']);
assert.deepEqual(L.resolution(res.presets[2]).witness,{Rain:1,Snow:0,Wet:0});
const cs=L.resolution(res.presets.find(p=>p.query==='C'));
assert.deepEqual(cs.clauses.slice(cs.initial).map(c=>L.clauseText(c.lits)),['B ∨ C','C','false']);
let resChecked=0;
for(let k=0;k<250;k++){
  const kb=[0,1,2].map(()=>randomFormula(2,['A','B','C']));
  checkResolution({kb,query:randomFormula(2,['A','B','C'])});resChecked++;
}

// Modus ponens trên mệnh đề Horn: suy diễn tiến suy ra đúng những ký hiệu được kéo theo (đúng đắn và đầy đủ).
function checkHorn(cfg){
  const fc=L.forwardChain(cfg);
  for(const s of fc.syms)assert.equal(fc.known.has(s),entails(cfg.kb,s),'Horn: '+s);
  return fc;
}
const fwd=[...configs('logic-1-menh-de.html','forward'),...configs('logic-2-phan-giai-bac-nhat.html','forward')];
assert.equal(fwd.length,2);
const f1=checkHorn(fwd[0]),f2=checkHorn(fwd[1]);
assert.deepEqual([...f1.known.keys()],['Rain','Wet','Slippery']);
assert.deepEqual([...f2.known.keys()],['Rain','Weekday','Wet','Traffic']);assert.equal(f2.proved,true);
assert.ok(!entails(fwd[0].kb,'¬Wet')&&entails(fwd[0].kb,'Rain -> Slippery'),'Rain → Slippery được kéo theo dù modus ponens không suy ra');
assert.ok(entails(['Rain','Rain | Snow -> Wet'],'Wet')&&L.hornParts('Rain | Snow -> Wet')===null,'Ví dụ modus ponens không đầy đủ');
let hornChecked=0;
for(let k=0;k<300;k++){
  const S=['A','B','C','D','E'],kb=[];
  for(let j=0;j<6;j++){
    const head=S[Math.floor(rnd()*S.length)],n=Math.floor(rnd()*3);
    const body=[...new Set(Array.from({length:n},()=>S[Math.floor(rnd()*S.length)]))].filter(x=>x!==head);
    kb.push(body.length?body.join(' ∧ ')+' → '+head:head);
  }
  checkHorn({kb});hornChecked++;
}

// Hợp nhất: thành công thì Subst[θ, a] = Subst[θ, b]; thất bại đúng lý do.
const un=configs('logic-2-phan-giai-bac-nhat.html','unify')[0];
const sub=(th,x)=>[].concat(x).map(t=>L.showTerm(L.substTerm(th,t))).join(' ∧ ');
const want=['{x/alice}','{x/alice, y/z}',null,'{x/alice, y/F(alice)}',null,'{x/alice, y/cs221, z/mdp}'];
un.presets.forEach((p,k)=>{
  const u=L.unify(p.a,p.b);
  assert.equal(u.ok?L.showTheta(u.theta):null,want[k],p.label);
  if(u.ok)assert.equal(sub(u.theta,p.a),sub(u.theta,p.b));
  else assert.ok(['clash','occurs'].includes(u.trace.at(-1).action));
});
assert.equal(L.unify('Knows(x,x)','Knows(y,F(y))').trace.at(-1).action,'occurs');
assert.equal(L.showTerm(L.substTerm(L.unify(un.presets[5].a,un.presets[5].b).theta,'Knows(x,z)')),'Knows(alice, mdp)');
const fo=L.unify('Loves(u,v)','Loves(Z(x),x)');
assert.equal(L.showTheta(fo.theta),'{u/Z(x), v/x}');

// Đáp án các câu tự kiểm tra.
const hornChoices=['¬A ∨ ¬B','¬A ∨ B ∨ C','A ∨ ¬B ∨ ¬C'];
assert.deepEqual(hornChoices.map(c=>L.clausesOf(L.parse(c))[0].filter(lit=>!lit.startsWith('¬')).length),[0,2,1]);
assert.equal(L.relation(['A','B'],hornChoices[0]).rel,'contradict');
for(const w of L.worlds(['Rain','Snow','Wet'])){
  assert.equal(L.evaluate('(Rain ∨ Snow) → Wet',w),L.evaluate('(Rain → Wet) ∧ (Snow → Wet)',w));
}
assert.equal(L.worlds(['A','B']).filter(w=>L.evaluate('A -> B',w)).length,3);
assert.equal(L.relation(['Rain | Snow','¬Snow'],'Rain').rel,'entail');
assert.ok(!entails(['A | B'],'A'));
assert.equal(L.relation(['A','¬A'],'B').rel,'entail','KB rỗng mô hình kéo theo mọi thứ');
assert.deepEqual(L.resolvents(['A','B'],['¬A','¬B']).map(r=>r.res),[],'Phân giải A ∨ B với ¬A ∨ ¬B chỉ cho hằng đúng');
assert.ok(L.satisfies({A:1,B:0},['A | B','¬A | ¬B'].map(L.parse)));
const q4=L.unify('Knows(x,F(x))','Knows(G(y),y)');assert.equal(q4.ok,false);assert.equal(q4.trace.at(-1).action,'occurs');
assert.equal(L.clausesOf(L.cnfSteps('(A1 & B1) | (A2 & B2) | (A3 & B3) | (A4 & B4)').at(-1).f).length,16);

console.log(`PASS: syntax, truth table, Tell/Ask, CNF (${cnfChecked} random formulas), resolution soundness and agreement with model checking (${resChecked} random KBs), Horn forward chaining (${hornChecked} random KBs), unification.`);
