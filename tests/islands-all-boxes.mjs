// 群島 15 箱全部走一遍（12/5：島 10 鎖住事件後加）：每箱用一個合成學生，從港口選方向 → 寶箱清單「開這一箱」→ 找島（直接點正確的島）→ 店家＋研究屋 → 三題全對 → 開箱，確認七格卡出現、分數 30/30、雲端存到 opened。
// 先啟動：SJL_WRITE_OPEN_AT=2000-01-01T00:00:00Z PORT=4261 node tests/serve-acceptance.mjs
import pw from '/home/claude/node_modules/playwright/index.js';const {chromium}=pw;
import {COMPANIES} from '../islands-data.mjs';
const BASE=process.env.BASE||'http://127.0.0.1:4261';
const post=(path,body)=>fetch(`${BASE}/functions/v1/${path}`,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)}).then(async r=>({status:r.status,...(await r.json())}));
const b=await chromium.launch();const R=[];const ok=(n,c,d)=>R.push((c?'✅ ':'❌ ')+n+(d?' '+JSON.stringify(d).slice(0,300):''));
const W=ms=>new Promise(r=>setTimeout(r,ms));
const viewports=[{width:900,height:1200},{width:390,height:844}];// 電腦＋手機各跑一半
let k=Number(process.env.OFFSET||0);// OFFSET=1 時電腦／手機寬度互換，兩次跑完每箱兩種寬度都測過
for(const c of COMPANIES){
 const SID='A11399'+String(Date.now()%10000).padStart(4,'0');await W(5);
 const login=await post('Student-api',{action:'login',student_id:SID,invite_code:'GOOD-CODE',confirm_new:true});const TOKEN=login.token;
 const vp=viewports[k++%2];const ctx=await b.newContext({viewport:vp});const errs=[];
 await ctx.addInitScript(([t,s])=>{localStorage.setItem('sjl-student-session',JSON.stringify({token:t,class_id:'class-a',student_id:s}));},[TOKEN,SID]);
 const p=await ctx.newPage();p.on('pageerror',e=>errs.push(String(e)));
 const step=[];const fail=m=>{throw Error(m);};
 try{
  await p.goto(`${BASE}/islands.html`);await W(1200);
  // 開場說明：跳過
  await p.evaluate(()=>{const x=[...document.querySelectorAll('#overlay .ui')].find(b=>/跳過|開始尋寶/.test(b.textContent));if(x)x.click();});await W(300);
  // 選方向
  const dirOk=await p.evaluate(d=>{const x=[...document.querySelectorAll('#choices .ui')].find(b=>new RegExp('方向'+['一','二','三'][d-1]).test(b.textContent));if(!x)return false;x.click();return true;},c.dir);
  if(!dirOk)fail('找不到方向按鈕');step.push('方向');await W(400);
  // 寶箱清單：這家的「開這一箱」
  await p.evaluate(()=>{const x=[...document.querySelectorAll('.top-actions button,.top-actions .ui')].find(b=>/寶箱清單/.test(b.textContent));if(x)x.click();});await W(400);
  const open=await p.evaluate(clue=>{const card=[...document.querySelectorAll('.treasure')].find(t=>t.textContent.includes(clue));if(!card)return 'nocard';const btn=[...card.querySelectorAll('.ui,button')].find(b=>/開這一箱|出發找島/.test(b.textContent));if(!btn)return 'nobtn';if(btn.disabled)return 'disabled';btn.click();return 'ok';},c.clues[0]);
  if(open!=='ok')fail('寶箱清單：'+open);step.push('開箱按鈕');await W(500);
  // 找島：正確的島要按得到
  const pick=await p.evaluate(isl=>{if(document.querySelector('#view-find').hidden)return 'nofind';const btn=[...document.querySelectorAll('#find-map .island-btn')].find(b=>new RegExp('^島 '+isl+' ').test(b.textContent));if(!btn)return 'noisland';if(btn.disabled)return 'disabled';btn.click();return 'ok';},c.island);
  if(pick!=='ok')fail('找島：島 '+c.island+' '+pick);step.push('找島');await W(2200);
  const onIsland=await p.evaluate(()=>!document.querySelector('#view-island').hidden&&document.querySelector('#chapter-title').textContent);
  if(onIsland!==c.name)fail('沒進到島上：'+onIsland);step.push('進島');
  // 店家故事 → 研究屋 → 答三題
  await p.evaluate(()=>document.querySelector('[data-destination="shop"]').click());await W(2600);
  await p.evaluate(()=>[...document.querySelectorAll('#choices .ui')].find(b=>/去 Irene/.test(b.textContent))?.click());await W(2600);
  const qOpen=await p.evaluate(()=>{const x=[...document.querySelectorAll('#choices .ui')].find(b=>/答三題/.test(b.textContent));if(!x)return false;x.click();return true;});
  if(!qOpen)fail('研究屋沒有「答三題」');step.push('材料');await W(400);
  for(let n=0;n<3;n++){
   const ans=c.questions[n].answer;
   const r=await p.evaluate(a=>{const o=document.querySelectorAll('#overlay .opt');if(o.length<2)return 'noopts';o[a].click();return 'ok';},ans);if(r!=='ok')fail(`第 ${n+1} 題：${r}`);
   if(await p.$('#q-url'))await p.fill('#q-url','https://example.com/'+c.id);
   await p.evaluate(()=>[...document.querySelectorAll('#overlay .ui')].find(b=>/送出答案/.test(b.textContent)).click());await W(400);
   const err=await p.evaluate(()=>document.querySelector('#overlay:not([hidden]) .err')?.textContent||'');if(err)fail(`第 ${n+1} 題答對卻被擋：${err}`);
   if(n<2){const nx=await p.evaluate(()=>{const x=[...document.querySelectorAll('#choices .ui')].find(b=>/下一題/.test(b.textContent));if(!x)return false;x.click();return true;});if(!nx)fail(`第 ${n+1} 題後沒有「下一題」`);await W(300);}
  }
  step.push('三題');
  const score=await p.evaluate(()=>document.querySelector('#box-score').textContent);if(score!=='30/30')fail('分數不是 30/30：'+score);
  // 有估價題的公司：輪流走「先估價（選正確區間）再開箱」和「直接開寶箱」兩條路
  let estNote='';
  if(c.estimate&&k%2===1){
   const eo=await p.evaluate(()=>{const x=[...document.querySelectorAll('#choices .ui')].find(b=>/估價加分/.test(b.textContent));if(!x)return false;x.click();return true;});if(!eo)fail('沒有「估價加分」按鈕');await W(400);
   await p.evaluate(a=>document.querySelectorAll('#overlay .opt')[a].click(),c.estimate.answer[0]);
   await p.evaluate(()=>[...document.querySelectorAll('#overlay .ui')].find(b=>/送出估價/.test(b.textContent)).click());await W(400);
   const okEst=await p.evaluate(()=>/估得準/.test(document.querySelector('#d-title').textContent));if(!okEst)fail('估價選正確區間卻沒有「估得準」');step.push('估價');estNote='估價';
  }
  const go=await p.evaluate(()=>{const x=[...document.querySelectorAll('#choices .ui')].find(b=>/去開寶箱|走到寶箱|直接開寶箱/.test(b.textContent));if(!x)return [...document.querySelectorAll('#choices .ui')].map(b=>b.textContent).join('/');x.click();return true;});if(go!==true)fail('沒有開寶箱按鈕：'+go);await W(2800);
  // 有估價題的公司：先跳過估價（選填），再看七格卡
  const facts=await p.evaluate(()=>document.querySelectorAll('#overlay .facts dt').length);
  let seven=facts;
  if(seven!==7){const est=await p.evaluate(()=>{const x=[...document.querySelectorAll('#overlay .ui,#choices .ui')].find(b=>/跳過|先不估|直接開箱|先開箱/.test(b.textContent));if(!x)return 'none:'+[...document.querySelectorAll('#overlay .ui,#choices .ui')].map(b=>b.textContent.trim()).join('/');x.click();return 'ok';});
   await W(2500);seven=await p.evaluate(()=>document.querySelectorAll('#overlay .facts dt').length);if(seven!==7)fail('開箱後沒有七格卡（估價：'+est+'）');}
  step.push('開箱');
  await W(1500);const cloud=await post('week2-api',{action:'islands_load',token:TOKEN});
  if(!cloud.row?.data?.boxes?.[c.id]?.opened)fail('雲端沒存到 opened');step.push('雲端');
  ok(`${c.name}（島 ${c.island}，${vp.width}px）：${step.join('→')}`,errs.length===0,errs.length?errs:undefined);
 }catch(e){await p.screenshot({path:`/tmp/box-fail-${c.id}.png`}).catch(()=>{});ok(`${c.name}（島 ${c.island}，${vp.width}px）卡在「${step.at(-1)||'開始'}」之後：${e.message}`,false,errs);}
 await ctx.close();
}
await b.close();console.log(R.join('\n'));console.log(`${R.filter(x=>x.startsWith('✅')).length}/${COMPANIES.length} 箱通過`);process.exit(R.some(x=>x.startsWith('❌'))?1:0);
