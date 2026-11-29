import test from 'node:test';
import assert from 'node:assert/strict';

test('上台場次：依組碼前一半 12/11、後一半 12/18；單數時 12/11 多一組', async()=>{
 const {stageOf,stageMap,STAGES}=await import('../final-core.mjs');
 assert.equal(stageOf(0,13).week,11);assert.equal(stageOf(6,13).week,11);assert.equal(stageOf(7,13).week,12);assert.equal(stageOf(12,13).week,12);
 assert.equal(stageOf(0,2).week,11);assert.equal(stageOf(1,2).week,12);
 const m=stageMap([{code:'ZZZZ'},{code:'AAAA'},{code:'MMMM'}]);
 assert.equal(m.get('AAAA').label,'12/11 第一場');assert.equal(m.get('MMMM').label,'12/11 第一場');assert.equal(m.get('ZZZZ').label,'12/18 第二場');
 assert.equal(STAGES[12].date,'12/18');
});
