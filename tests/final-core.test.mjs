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

test('個人期末與不及格標記：只認 SUMMARY|solo=1／SUMMARY|fail=1；SOLO 鍵', async()=>{
 const {isSoloNote,isFailNote,soloKey,FLAG_WEEK,SOLO_NOTE,FAIL_NOTE}=await import('../final-core.mjs');
 assert.equal(FLAG_WEEK,11);assert.equal(isSoloNote(SOLO_NOTE),true);assert.equal(isFailNote(FAIL_NOTE),true);
 assert.equal(isSoloNote(FAIL_NOTE),false);assert.equal(isFailNote(SOLO_NOTE),false);assert.equal(isSoloNote(''),false);
 assert.equal(soloKey('a113270099'),'SOLOA113270099');assert.ok(/^[A-Za-z0-9]{5,20}$/.test(soloKey('A1132700999')));
});
