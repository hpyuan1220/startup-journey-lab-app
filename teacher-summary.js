import {resolveQuestions,attendance,stampLabel,questionKeys,normalizeWeek4,industryName,CLASSQ_WEEKS} from './week4-core.mjs?v=20261203-win';
import {normalizeWeek5} from './week5-core.mjs?v=20261104-rb';
import {parseScore,completion,scoreTotal,C_MAX as MT_C_MAX,P_EACH,B_EACH} from './teacher-midterm.js?v=20261112-mt2';
import {FLAG_WEEK,FAIL_NOTE,isFailNote,isSoloNote,soloKey,GROUP_ITEMS,PERSONAL_ITEMS,teamKey,parseGroup,parsePersonal,groupSum,personalCompletion,finalTotal,stageMap,C_MAX as FN_C_MAX} from './final-core.mjs?v=20261203-solo';
import {COMPANY_NAME,normalizeReps,teamReps} from './islands-core.mjs?v=20261112-w10';
import {normalizeCompare} from './compare-core.mjs?v=20261114-fin2';
import {findRemark,listenRemarks} from './teacher-remarks.mjs?v=20261025-w5';
// 教師洞察 · 學期總表（參考用，不是正式成績）。老師 11/29 要求：把 Week 4、5、課堂兩題、期中、期末所有紀錄收在一張表，給一個參考總分，但每一筆都要看得到細節。
// 這裡不存任何分數：所有數字都從既有紀錄算出來（期中存 week 7、期末存 week 11／12 的 teacher_remarks；出席從各週課堂題的存檔時間）。權重只存在這台電腦的瀏覽器（localStorage），學生看不到這一區。
const ATT_WEEKS=[4,5,...CLASSQ_WEEKS];// 4,5,6,8,9,10
// 老師 12/3：從沒出現的學生直接不及格、總表不再顯示。標記存在 teacher_remarks 的 week 11 個人列（week 11 的組評語用 TEAM 開頭的鍵，不會撞），note＝「SUMMARY|fail=1」。學號不寫進程式碼。
const FAIL_WEEK=FLAG_WEEK;
export {isFailNote};
const WKEY='sjl-summary-weights';
const DEFAULT_W={att:20,mid:40,fin:40};
export function loadWeights(){try{const o=JSON.parse(localStorage.getItem(WKEY)||'null');if(o&&['att','mid','fin'].every(k=>Number.isFinite(Number(o[k]))))return {att:+o.att,mid:+o.mid,fin:+o.fin};}catch(e){}return {...DEFAULT_W};}
export function refTotal({attPct,mid,fin},w){const s=w.att+w.mid+w.fin;if(!s)return null;return Math.round((attPct*w.att+mid*w.mid+fin*w.fin)/s*10)/10;}
const dashboard=typeof document!=='undefined'?document.getElementById('teacher-dashboard'):null;
if(dashboard){
const el=(tag,text,parent,cls)=>{const e=document.createElement(tag);if(text!=null)e.textContent=text;if(cls)e.className=cls;if(parent)parent.append(e);return e;};
const root=document.createElement('section');root.id='teacher-summary';root.className='tw4';(dashboard.querySelector('.statusbar')||dashboard).after(root);
el('h2','學期總表（參考用）：Week 4／5、課堂兩題出席、期中、期末全部收在一張表',root);
el('p','這一區不存分數、不是正式成績：每個數字都從既有紀錄算出來——出席＝六週課堂兩題（Week 4、5、6、8、9、10）課中答完的週數；期中＝Week 7 評分表（完成度 30＋PDF 20＋上台 50）；期末＝期末評分表（組分 50＋上台 30＋完成度 20）。「參考總分」用下面三個權重算，權重只存在你這台電腦。點學號展開看每一筆細節。',root,'tw2-intro');
const status=el('p','',root);status.setAttribute('role','status');
const bar=el('div','',root,'w4-row');
const reloadBtn=el('button','重新載入總表',bar,'quiet');reloadBtn.type='button';
const csvBtn=el('button','匯出學期總表 CSV',bar,'quiet');csvBtn.type='button';
const wbox=el('div','',root,'w4-row');el('span','參考總分權重（%）：',wbox);
let weights=loadWeights();
const winp={};for(const [k,label] of [['att','出席'],['mid','期中'],['fin','期末']]){const l=el('label','',wbox);l.append(label+' ');const i=el('input','',l);i.type='number';i.min='0';i.max='100';i.step='5';i.style.width='4.5em';i.value=String(weights[k]);i.setAttribute('aria-label',`${label}權重`);i.addEventListener('change',()=>{weights[k]=Math.max(0,Number(i.value)||0);try{localStorage.setItem(WKEY,JSON.stringify(weights));}catch(e){}render();});winp[k]=i;}
const wsum=el('span','',wbox,'w4-hint');
const body=el('div','',root);
let data=null;const open=new Set();
async function call(b,retry=true){let token=sessionStorage.getItem('sjl-teacher-token');const cfg=window.STARTUP_JOURNEY_CONFIG;const r=await fetch(cfg.supabaseUrl+'/functions/v1/week2-api',{method:'POST',headers:{apikey:cfg.supabaseAnonKey,Authorization:'Bearer '+token,'Content-Type':'application/json'},body:JSON.stringify(b)});const j=await r.json();if(r.status===401&&retry&&typeof window.refreshTeacherToken==='function'&&await window.refreshTeacherToken())return call(b,false);if(!r.ok)throw Error(j.error||'請重新登入教師帳號。');return j;}
let tries=0;
async function load(){status.textContent='正在載入總表…';try{data=await call({action:'teacher_load'});render();status.textContent='';}catch(e){status.textContent=e.message;if(!data&&tries++<2)setTimeout(load,1500);}}
function rowsFor(c){
 const roster=(data.roster||[]).filter(r=>r.class_id===c.id),w1=(data.week1||[]).filter(r=>r.class_id===c.id),w4=(data.week4||[]).filter(r=>r.class_id===c.id),w5=(data.week5||[]).filter(r=>r.class_id===c.id);
 const wc=(data.week_class||[]).filter(r=>r.class_id===c.id);const isl=(data.islands||[]).filter(r=>r.class_id===c.id);
 const teams=(data.teams||[]).filter(t=>t.class_id===c.id);const members=(data.team_members||[]).filter(m=>m.class_id===c.id);const stages=stageMap(teams);
 const ids=[...new Set([...roster.map(r=>r.student_id),...w1.map(r=>r.student_id),...w4.map(r=>r.student_id),...w5.map(r=>r.student_id)])].sort();
 const nameOf=id=>roster.find(r=>r.student_id===id)?.student_name||w1.find(r=>r.student_id===id)?.student_name||'';
 const qkeys=week=>{if(week===4||week===5)return ['q1','q2'];const qrow=(data.week_questions||[]).find(r=>r.class_id===c.id&&r.week===week);return questionKeys(resolveQuestions(week,qrow));};
 return ids.map((id,i)=>{
  const r4=w4.find(x=>x.student_id===id),r5=w5.find(x=>x.student_id===id);
  const d4=r4?normalizeWeek4(r4.data):null,d5=r5?normalizeWeek5(r5.data):null;
  // 出席：每週 {week, present, state:'課中'|'課後'|'沒答'}
  const att=ATT_WEEKS.map(week=>{const st=week===4?(r4?.stamps||{}):week===5?(r5?.stamps||{}):(wc.find(x=>x.student_id===id&&Number(x.week)===week)?.stamps||{});const keys=qkeys(week);const present=attendance(st,week,keys);const answered=keys.length>0&&keys.every(k=>st[k]);const any=keys.some(k=>st[k]);return {week,present,state:present?'課中':answered?'課後':any?'答一半':'沒答',last:keys.map(k=>st[k]).filter(Boolean).sort().pop()||''};});
  const attN=att.filter(a=>a.present).length;const attPct=Math.round(attN/ATT_WEEKS.length*1000)/10;
  // 期中（week 7）
  const sc=parseScore(findRemark(data.remarks,c.id,id,7)?.note);const comp=completion(d4,r4?.stamps,d5,r5?.stamps);const mid=scoreTotal(comp,sc);const midDone=sc.c!==null;
  // 期末（week 12）：組分看組、個人上台看本人、完成度電腦算
  const m=members.find(x=>x.student_id===id);const t=m?teams.find(tt=>tt.id===m.team_id):null;
  const solo=isSoloNote(findRemark(data.remarks,c.id,id,FLAG_WEEK)?.note);
  const g=solo?parseGroup(findRemark(data.remarks,c.id,soloKey(id),12)?.note):t?parseGroup(findRemark(data.remarks,c.id,teamKey(t.code),12)?.note):null;const gsum=g?groupSum(g):0;const gDone=!!g&&g.g.every(x=>x!==null);
  const p=parsePersonal(findRemark(data.remarks,c.id,id,12)?.note);
  const prog=isl.find(r=>r.student_id===id)?.data||null;const q=w=>att.find(a=>a.week===w)?.present||false;
  const fcomp=personalCompletion({prog,reps:normalizeReps(m?.reps),classq9:q(9),classq10:q(10)});
  const fin=finalTotal(g||{g:[]},p.c,fcomp.total);const finDone=gDone&&p.c!==null;
  let pick='';if(t&&!solo){const ms=members.filter(x=>x.team_id===t.id);const reps=teamReps(ms);pick=normalizeCompare(t.compare||{},[1,2,3].map(k=>reps[k]?.company).filter(Boolean)).pick.company||'';}
  const failed=isFailNote(findRemark(data.remarks,c.id,id,FAIL_WEEK)?.note);
  return {solo,failed,n:i+1,id,name:nameOf(id),ind:d4?industryName(d4):'',att,attN,attPct,sc,comp,mid,midDone,team:t,stage:t?stages.get(t.code):null,pick,g,gsum,gDone,p,fcomp,fin,finDone,ref:refTotal({attPct,mid,fin},weights)};
 });
}
function render(){body.replaceChildren();if(!data)return;
 const ws=weights.att+weights.mid+weights.fin;wsum.textContent=ws===100?'合計 100':`合計 ${ws}（不是 100 也可以，會按比例換算成 100 分）`;
 for(const c of data.classes){const sec=el('section','',body,'tw2-class');el('h3',c.name,sec);const ALL=rowsFor(c);const R=ALL.filter(r=>!r.failed);const F=ALL.filter(r=>r.failed);R.forEach((r,i)=>{r.n=i+1;});
  const live=el('div','',sec,'tw4-live');const stat=(n,l)=>{const b=el('div','',live);el('b',String(n),b);el('span',l,b);};
  stat(R.length,'人（不含不及格）');if(F.length)stat(F.length,'已標不及格');stat(R.filter(r=>r.midDone).length,'期中上台已打分');stat(R.filter(r=>r.finDone).length,'期末打完（組分＋上台）');
  const avg=a=>a.length?Math.round(a.reduce((s,x)=>s+x,0)/a.length*10)/10:'—';
  stat(avg(R.map(r=>r.attN)),'平均出席週數 /6');stat(avg(R.filter(r=>r.midDone).map(r=>r.mid)),'期中平均（已打分）');stat(avg(R.filter(r=>r.finDone).map(r=>r.fin)),'期末平均（已打完）');
  const wrap=el('div','',sec,'tw4-wrap');const table=el('table','',wrap,'tm-table');const tr=el('tr','',el('thead','',table));
  for(const h of ['#','學號／姓名','出席 /6','期中 /100','期末 /100','參考總分','組／場次／選定'])el('th',h,tr);const tb=el('tbody','',table);
  for(const r of R){const row=el('tr','',tb);el('td',String(r.n),row);
   const td=el('td','',row);const btn=el('button',(open.has(r.id)?'▾ ':'▸ ')+r.id+'　'+(r.name||''),td,'quiet');btn.type='button';btn.style.padding='2px 6px';btn.addEventListener('click',()=>{if(open.has(r.id))open.delete(r.id);else open.add(r.id);render();});
   el('td',`${r.attN}　${r.att.map(a=>a.present?'●':a.state==='課後'?'◐':'○').join('')}`,row).title=r.att.map(a=>`W${a.week} ${a.state}`).join('、');
   el('td',r.midDone?String(r.mid):`${r.mid}（上台未打）`,row,r.midDone?'':'w4-hint');
   el('td',r.finDone?String(r.fin):`${r.fin}（${r.solo?(r.gDone?'上台未打':'報告未打'):r.team?(r.gDone?'上台未打':'組分未打'):'沒組'}）`,row,r.finDone?'':'w4-hint');
   const tdr=el('td',r.ref===null?'—':String(r.ref),row);tdr.style.fontWeight='700';if(!(r.midDone&&r.finDone)){tdr.style.color='#8a847a';tdr.title='期中或期末還沒打完，這個數字會變';}
   el('td',r.solo?'個人期末（不分組）':r.team?`${r.team.name}（${r.team.code}）／${r.stage?r.stage.label:''}／${r.pick?(COMPANY_NAME[r.pick]||r.pick):'未選定'}`:'沒組',row,r.solo||r.team?'':'tw4-no');
   if(open.has(r.id)){const dr=el('tr','',tb);const dtd=el('td','',dr);dtd.colSpan=7;const box=el('div','',dtd,'tw4-detail');
    const sect=(title)=>{const d=el('div','',box);d.style.margin='6px 0';el('b',title,d);return d;};
    const s1=sect(`出席（六週課堂兩題，課中答完才算）：${r.attN} / 6 ＝ ${r.attPct}%`);const ul1=el('ul','',s1);for(const a of r.att)el('li',`Week ${a.week}：${a.state}${a.last?'（最後存檔 '+new Date(a.last).toLocaleString('zh-TW',{month:'numeric',day:'numeric',hour:'2-digit',minute:'2-digit'})+'）':''}`,ul1);
    const s2=sect(`期中 ${r.mid} / 100 ＝ 完成度 ${r.comp.total*B_EACH} / 30 ＋ PDF ${(r.sc.p[0]?P_EACH:0)+(r.sc.p[1]?P_EACH:0)} / 20 ＋ 上台 ${r.sc.c===null?'未打':r.sc.c} / ${MT_C_MAX}`);const ul2=el('ul','',s2);
    const w4n=['Week 4 產業線','卡 1','卡 2','卡 3','Week 4 課堂兩題'],w5n=['Week 5 計分表','選一個','反方 ≥1 回合','一頁六段','Week 5 課堂兩題'];
    el('li','完成度 Week 4：'+r.comp.w4.map((ok,i)=>(ok?'✓':'✗')+w4n[i]).join('　')+(r.ind?`　｜產業線：${r.ind}`:''),ul2);
    el('li','完成度 Week 5：'+r.comp.w5.map((ok,i)=>(ok?'✓':'✗')+w5n[i]).join('　'),ul2);
    el('li',`PDF（TronClass）：Week 4 ${r.sc.p[0]?'已交':'未交'}、Week 5 ${r.sc.p[1]?'已交':'未交'}`,ul2);
    const s3=sect(`期末 ${r.fin} / 100 ＝ ${r.solo?'個人報告':'組分'} ${r.gsum} / 50 ＋ 上台 ${r.p.c===null?'未打':r.p.c} / ${FN_C_MAX} ＋ 完成度 ${r.fcomp.total} / 20`);const ul3=el('ul','',s3);
    if(r.solo){el('li','個人期末（不分組）：報告五項打他自己的報告：'+GROUP_ITEMS.map((it,i)=>`${it[0]} ${r.g.g[i]===null?'—':r.g.g[i]}`).join('　')+`　｜PDF ${r.g.pdf?'已交':'未交'}`,ul3);}else if(r.team){el('li',`組：${r.team.name}（${r.team.code}）　場次：${r.stage?r.stage.label:''}　選定：${r.pick?(COMPANY_NAME[r.pick]||r.pick):'未選定'}`,ul3);el('li','組分五項：'+GROUP_ITEMS.map((it,i)=>`${it[0]} ${r.g.g[i]===null?'—':r.g.g[i]}`).join('　')+`　｜PDF 五段 ${r.g.pdf?'已交':'未交'}`,ul3);}else el('li','還沒有組：組分與上台都算 0。',ul3);
    el('li','個人完成度：'+PERSONAL_ITEMS.map((it,i)=>`${r.fcomp.items[i]?'✓':'✗'}${it[0]}（${it[1]}）`).join('　')+`　｜開過 ${r.fcomp.boxes} 箱`,ul3);
    {const fb=el('button','標為不及格，從總表隱藏',box,'quiet');fb.type='button';fb.addEventListener('click',()=>setFail(c,r,true,fb));}
    const s4=sect(`參考總分 ${r.ref===null?'—':r.ref} ＝ 出席 ${r.attPct}% × ${weights.att} ＋ 期中 ${r.mid} × ${weights.mid} ＋ 期末 ${r.fin} × ${weights.fin}，除以 ${weights.att+weights.mid+weights.fin}`);el('p','只供參考：期中或期末還沒打完的人，這個數字會隨著你打分而變。',s4,'w4-hint');
   }}
  if(!R.length)el('p','還沒有學生。',sec,'w4-hint');
  if(F.length){const det=el('details','',sec,'tw4-detail');el('summary',`已標不及格（不列入總表、不算平均）：${F.length} 人`,det);
   for(const r of F){const line=el('div','',det,'w4-row');el('span',`${r.id}　${r.name||''}　不及格（老師定）`,line);const ub=el('button','取消，放回總表',line,'quiet');ub.type='button';ub.addEventListener('click',()=>setFail(c,r,false,ub));}}
 }
}
async function setFail(c,r,on,btn){btn.disabled=true;try{const res=await call({action:'teacher_remark',class_id:c.id,student_id:r.id,week:FAIL_WEEK,tag:'',note:on?FAIL_NOTE:''});data.remarks=(data.remarks||[]).filter(x=>!(x.class_id===c.id&&x.student_id===r.id));data.remarks.push(...(res.remarks||[]));open.delete(r.id);render();status.textContent=on?`${r.name||r.id} 已標不及格，不再顯示。`:`${r.name||r.id} 已放回總表。`;}catch(e){status.textContent=e.message;btn.disabled=false;}}
csvBtn.addEventListener('click',()=>{if(!data)return;const q=v=>'"'+String(v??'').replace(/"/g,'""')+'"';
 const lines=[['班級','#','學號','姓名','產業線',...ATT_WEEKS.map(w=>`W${w} 課堂`),'出席週數','出席%','期中完成度/30','期中PDF/20','期中上台/50','期中/100','組','組碼','場次','選定','組分/50','期末上台/30','期末完成度/20','期末/100',`參考總分（出席${weights.att}/期中${weights.mid}/期末${weights.fin}）`].join(',')];
 for(const c of data.classes)for(const r of rowsFor(c))lines.push([c.name,r.failed?'不及格':r.n,r.id,r.name,r.ind,...r.att.map(a=>a.state),r.attN,r.attPct,r.comp.total*B_EACH,(r.sc.p[0]?P_EACH:0)+(r.sc.p[1]?P_EACH:0),r.sc.c??'',r.mid,r.solo?'個人期末':(r.team?.name||''),r.solo?'':(r.team?.code||''),r.stage?.label||'',r.pick?(COMPANY_NAME[r.pick]||r.pick):'',r.gsum,r.p.c??'',r.fcomp.total,r.fin,r.failed?'不及格（老師定）':(r.ref??'')].map(q).join(','));
 const blob=new Blob(['﻿'+lines.join('\n')],{type:'text/csv;charset=utf-8'});const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download='semester-summary-'+new Date().toISOString().slice(0,10)+'.csv';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000);});
reloadBtn.addEventListener('click',load);
// 期中／期末評分表存了分數會廣播 sjl-remarks：總表跟著更新，不用自己按重新載入。
listenRemarks(()=>data,()=>load());window.addEventListener('sjl-remarks',()=>{if(data)render();});
const obs=new MutationObserver(()=>{if(!dashboard.hidden&&!data)load();});obs.observe(dashboard,{attributes:true,attributeFilter:['hidden']});
if(!dashboard.hidden)load();
}
