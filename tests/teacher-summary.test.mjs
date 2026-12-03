import test from 'node:test';
import assert from 'node:assert/strict';
test('學期總表：參考總分依權重換算成 100 分；權重合計 0 回 null', async()=>{
 const {refTotal,loadWeights}=await import('../teacher-summary.js');
 assert.equal(refTotal({attPct:100,mid:80,fin:90},{att:20,mid:40,fin:40}),88);
 assert.equal(refTotal({attPct:50,mid:60,fin:70},{att:1,mid:1,fin:1}),60);
 assert.equal(refTotal({attPct:50,mid:60,fin:70},{att:0,mid:0,fin:0}),null);
 assert.deepEqual(loadWeights(),{att:20,mid:40,fin:40});
});

test('學期總表：不及格標記只認 SUMMARY|fail=1', async()=>{
 const {isFailNote}=await import('../teacher-summary.js');
 assert.equal(isFailNote('SUMMARY|fail=1'),true);assert.equal(isFailNote(''),false);assert.equal(isFailNote('RH1|x'),false);assert.equal(isFailNote(null),false);
});
