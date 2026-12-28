import assert from 'node:assert/strict';
import {test} from 'node:test';
import {emptyCounts,recordUsage,selectWidgets,monthCells,makeTasks,sets,completedThisWeek,complexComplete,taskLimit,finalizeMeasurement,isSimpleTarget,TODAY} from '../src/study.js';

test('adaptation counts distinct meaningful interactions and resolves ties deterministically',()=>{
  const seen=new Set();
  let counts=emptyCounts();
  for(let i=0;i<20;i++) counts=recordUsage(counts,seen,'calendar','2027-01-12');
  counts=recordUsage(counts,seen,'priority',1);
  counts=recordUsage(counts,seen,'navigation','calendar');
  assert.deepEqual(counts,{calendar:1,priority:1,deadlines:0,statistics:0});
  assert.deepEqual(selectWidgets(counts),['calendar','priority']);
  counts=recordUsage(counts,seen,'statistics','done');
  counts=recordUsage(counts,seen,'statistics','pending');
  assert.deepEqual(selectWidgets(counts),['statistics','calendar']);
  assert.deepEqual(selectWidgets(emptyCounts()),['calendar','priority']);
});

test('month grid uses Monday first, leap years and year rollover',()=>{
  assert.deepEqual(monthCells(2027,0).slice(0,5),[null,null,null,null,'2027-01-01']);
  assert.equal(monthCells(2027,1).filter(Boolean).length,28);
  assert.equal(monthCells(2028,1).filter(Boolean).length,29);
  assert.equal(monthCells(2026,11).filter(Boolean).at(-1),'2026-12-31');
  assert.equal(monthCells(2027,7)[6],'2027-08-01');
});

for(const setNo of [1,2,3]) {
  test(`dataset ${setNo} resets independently with comparable tasks and populated today`,()=>{
    const tasks=makeTasks(setNo), baseline=makeTasks(setNo), s=sets[setNo];
    assert.equal(tasks.length,15);
    assert.equal(tasks.filter(t=>t.due===s.day).length,3);
    assert.equal(completedThisWeek(tasks),s.completed);
    assert.equal(tasks.filter(t=>t.due===TODAY).length,2);
    assert.equal(tasks.filter(t=>t.due===TODAY&&t.done).length,1);
    tasks[0].done=true;
    tasks.splice(1,1);
    assert.deepEqual(makeTasks(setNo),baseline);
  });
  test(`complex task ${setNo} requires every step and the final state, not stale flags`,()=>{
    const baseline=makeTasks(setNo), s=sets[setNo];
    const tasks=baseline.map(t=>t.id===2?{...t,due:'2027-01-18'}:{...t});
    tasks.push({id:'new',title:s.C,category:'Faks',priority:'visoki',due:'2027-01-18',done:false});
    assert.equal(complexComplete(tasks,baseline,s,true,String(s.completed)),true);
    assert.equal(complexComplete(tasks,baseline,s,false,String(s.completed)),false);
    assert.equal(complexComplete(tasks,baseline,s,true,''),false);
    assert.equal(complexComplete(tasks,baseline,s,true,String(s.completed+1)),false);
    assert.equal(complexComplete(tasks.slice(0,-1),baseline,s,true,String(s.completed)),false);
    tasks[1].due=s.day;
    assert.equal(complexComplete(tasks,baseline,s,true,String(s.completed)),false);
    tasks[1].due='2027-01-18';
    tasks[0].done=true;
    assert.equal(complexComplete(tasks,baseline,s,true,String(s.completed)),false);
  });
}

test('measurement limits remain 30 seconds and 180 seconds',()=>{
  assert.equal(taskLimit('simple'),30000);
  assert.equal(taskLimit('complex'),180000);
});

test('measurement stores real success duration and finalizes only once',()=>{
  const run={start:1000,kind:'simple'};
  assert.deepEqual(finalizeMeasurement(run,2345,true),{success:true,timeout:false,actualSeconds:1.345,recordedSeconds:1.345});
  assert.equal(finalizeMeasurement(run,99999,false),null);
  assert.equal(finalizeMeasurement(null,1000,true),null);
});

test('a late success is timeout, even before a delayed timer callback',()=>{
  const result=finalizeMeasurement({start:1000,kind:'simple'},31500,true);
  assert.deepEqual(result,{success:false,timeout:true,actualSeconds:30.5,recordedSeconds:30});
  assert.equal(finalizeMeasurement({start:0,kind:'complex'},180000,true).success,false);
  assert.equal(finalizeMeasurement({start:0,kind:'simple'},29999,true).success,true);
});

test('simple task requires the original target with its correct parameters',()=>{
  const baseline=makeTasks(1),task=baseline[0];
  assert.equal(isSimpleTarget(task,baseline),true);
  assert.equal(isSimpleTarget(baseline[1],baseline),false);
  assert.equal(isSimpleTarget({...task,title:'Pogrešan naziv'},baseline),false);
  assert.equal(isSimpleTarget({...task,priority:'nizak'},baseline),false);
  assert.equal(isSimpleTarget({...task,done:true},baseline),false);
});
