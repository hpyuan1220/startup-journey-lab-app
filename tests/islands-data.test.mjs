import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
// 12/5 島 10 被鎖事件後加：資料與找島按鈕的基本一致性
test('群島資料：15 家都在 1–10 島、答案索引在選項範圍內、估價答案在區間內', async()=>{
 const {COMPANIES,ISLANDS}=await import('../islands-data.mjs');
 assert.equal(COMPANIES.length,15);
 for(const c of COMPANIES){
  assert.ok(ISLANDS.some(i=>i.id===c.island),c.id+' 的島不存在');
  assert.ok(ISLANDS.find(i=>i.id===c.island).dir===c.dir,c.id+' 的方向和島不一致');
  assert.equal(c.questions.length,3,c.id);
  for(const q of c.questions)assert.ok(Number.isInteger(q.answer)&&q.answer>=0&&q.answer<q.opts.length,c.id+' 答案索引超出選項');
  if(c.estimate)for(const a of c.estimate.answer)assert.ok(a>=0&&a<c.estimate.ranges.length,c.id+' 估價答案超出區間');
  assert.equal(c.islandHints?.length,2,c.id+' 找島提示要兩層');
 }
 for(const i of ISLANDS)assert.ok(COMPANIES.some(c=>c.island===i.id),`島 ${i.id} 沒有公司`);
});
test('找島按鈕：程式碼裡沒有把某座島寫死成 disabled', ()=>{
 const s=fs.readFileSync(new URL('../islands.js',import.meta.url),'utf8');
 assert.ok(!/if\(i\.id===\d+\)\{ib\.disabled=true/.test(s));
});
