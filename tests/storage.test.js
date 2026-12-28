import assert from 'node:assert/strict';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { test } from 'node:test';
import { createApiServer, initializeStorage, decodeCsv } from '../server.js';
import { setMap } from '../src/study.js';

test('CSV API saves idempotent study records and exports participant files', async t => {
  const dataDir = await mkdtemp(path.join(tmpdir(),'day-planner-test-'));
  await initializeStorage(dataDir);
  const server = createApiServer({ dataDir });
  await new Promise((resolve,reject) => {
    server.once('error',reject);
    server.listen(0,'127.0.0.1',resolve);
  });
  const { port } = server.address();
  const api = `http://127.0.0.1:${port}`;
  t.after(async () => {
    await new Promise(resolve => server.close(resolve));
    await rm(dataDir,{recursive:true,force:true});
  });

  const post = async (endpoint,payload) => {
    const response = await fetch(`${api}${endpoint}`,{
      method:'POST',
      headers:{'content-type':'application/json'},
      body:JSON.stringify(payload),
    });
    const result = await response.json();
    assert.equal(response.ok,true,result.error);
    return result;
  };
  const postConflict = async (endpoint,payload) => {
    const response = await fetch(`${api}${endpoint}`,{
      method:'POST',
      headers:{'content-type':'application/json'},
      body:JSON.stringify(payload),
    });
    const result = await response.json();
    assert.equal(response.status,409,result.error);
    return result;
  };
  const get = async endpoint => {
    const response = await fetch(`${api}${endpoint}`);
    assert.equal(response.ok,true);
    return response;
  };

  const assignment = await post('/api/assignment',{pid:'P01'});
  assert.equal(assignment.order.length,3);
  assert.deepEqual(await post('/api/assignment',{pid:'P01'}),assignment);
  const secondAssignment = await post('/api/assignment',{pid:'P02'});
  assert.notEqual(secondAssignment.place,assignment.place);

  const task = {
    pid:'P01',place:assignment.place,order:assignment.order.join(''),position:1,sucelje:'F',set:1,
    slozenost:'J',start:'2027-01-11T09:00:00.000Z',kraj:'2027-01-11T09:00:08.000Z',
    vrijeme_s:8,klikovi:2,pogreske:0,uspjeh:1,isteklo:0,odgovor:'',tocan_odgovor:'',
    widgeti:'calendar+statistics',valjano:1,napomena:'',
  };
  await post('/api/tasks',task);
  await post('/api/tasks',task);
  await postConflict('/api/tasks',{...task,vrijeme_s:9});
  await postConflict('/api/assignment',{pid:'P01'});
  const taskCsv = await readFile(path.join(dataDir,'zadaci_long.csv'),'utf8');
  assert.equal(taskCsv.trim().split('\n').length,2);
  assert.match(taskCsv,/8\.000|,8,/);

  const answers = Array(10).fill(5);
  const susPayload = {
    participant:'P01',variant:'F',set:1,position:1,place:assignment.place,answers,
    completedAt:'2027-01-11T09:01:00.000Z',
  };
  const firstSus = await post('/api/sus',susPayload);
  assert.equal(firstSus.susScore,50);
  await post('/api/sus',susPayload);
  await postConflict('/api/sus',{
    ...susPayload,answers:[5,1,5,1,5,1,5,1,5,1],
    completedAt:'2027-01-11T09:02:00.000Z',
  });
  const susCsv = await readFile(path.join(dataDir,'sus_odgovori.csv'),'utf8');
  assert.equal(susCsv.trim().split('\n').length,2);
  assert.match(susCsv,/50/);
  const incompleteMeanCsv = await readFile(path.join(dataDir,'sus_prosjek_sudionika.csv'),'utf8');
  assert.equal(incompleteMeanCsv.split('\r\n').find(row => row.startsWith('P01,')),'P01,50,,,');
  await post('/api/sus',{
    participant:'P01',variant:'C',set:1,position:2,place:assignment.place,answers:[5,1,5,1,5,1,5,1,5,1],
    completedAt:'2027-01-11T09:02:30.000Z',
  });
  await post('/api/sus',{
    participant:'P01',variant:'A',set:1,position:3,place:assignment.place,answers:[1,5,1,5,1,5,1,5,1,5],
    completedAt:'2027-01-11T09:02:45.000Z',
  });
  const completeMeanCsv = await readFile(path.join(dataDir,'sus_prosjek_sudionika.csv'),'utf8');
  assert.match(completeMeanCsv,/P01,50,100,0,50/);
  const uiSummary = await readFile(path.join(dataDir,'zadaci_po_sucelju.csv'),'utf8');
  assert.match(uiSummary,/jednostavni_vrijeme_s,.*kompleksni_vrijeme_s/);
  assert.equal(uiSummary.trim().split('\n').length,7);

  const event = {
    event_id:'event-1',pid:'P01',sucelje:'F',faza:'simple',zadatak:'J',vrijeme_ms:1000,
    akcija:'open',element:'task, "important"\nsecond line',pogreska:0,at:'2027-01-11T09:03:00.000Z',
  };
  await post('/api/events',event);
  await post('/api/events',event);
  await Promise.all(Array.from({length:10},(_,index)=>post('/api/events',{
    ...event,event_id:`parallel-${index}`,element:`action ${index}`,
  })));
  const eventCsv = await readFile(path.join(dataDir,'dogadaji.csv'),'utf8');
  assert.equal((eventCsv.match(/event-1/g) ?? []).length,1);
  for (let index = 0; index < 10; index += 1) assert.match(eventCsv,new RegExp(`parallel-${index}`));
  assert.match(eventCsv,/"task, ""important""\nsecond line"/);

  const participantFile = await get('/api/download/participants/P01.csv');
  const participantCsv = await participantFile.text();
  assert.match(participantCsv,/sus_F/);
  assert.match(participantCsv,/P01/);
  const resumedStudy = await (await get('/api/study?pid=P01')).json();
  assert.equal(resumedStudy.tasks.length,1);
  assert.equal(resumedStudy.sus.length,3);
  assert.equal(resumedStudy.ranking,null);
  const wideCsv = await readFile(path.join(dataDir,'sudionici_wide.csv'),'utf8');
  assert.match(wideCsv,/P01/);
  const files = await (await get('/api/files')).json();
  assert.equal(files.participantCount,2);
  assert.ok(files.files.some(file => file.name === 'zadaci_po_sucelju.csv'));
  assert.ok(files.files.some(file => file.name === 'sudionici_wide.csv'));
  await initializeStorage(dataDir);
  const retainedTasks = await readFile(path.join(dataDir,'zadaci_long.csv'),'utf8');
  assert.equal(retainedTasks.trim().split('\n').length,2);
});

test('12 participants preserve counterbalancing, 72 measurements, 36 SUS rows and inverse ranks',async t=>{
  const dataDir=await mkdtemp(path.join(tmpdir(),'day-planner-protocol-'));
  await initializeStorage(dataDir);
  const server=createApiServer({dataDir});
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
  t.after(async()=>{await new Promise(resolve=>server.close(resolve));await rm(dataDir,{recursive:true,force:true});});
  const base=`http://127.0.0.1:${server.address().port}`;
  async function post(endpoint,payload,status=200){
    const response=await fetch(base+endpoint,{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(payload)});
    const body=await response.json();
    assert.equal(response.status,status,body.error);
    return body;
  }
  const allocations=[];
  let firstTask;
  for(let n=1;n<=12;n++){
    const pid=`P${String(n).padStart(2,'0')}`;
    const assignment=await post('/api/assignment',{pid});
    allocations.push(assignment);
    if(n===1) await post('/api/rankings',{pid,rank:['2','3','1'],valid:true},409);
    for(let i=0;i<3;i++){
      const ui=assignment.order[i], set=setMap[assignment.method][ui];
      const sus={participant:pid,variant:ui,set,position:i+1,place:assignment.place,answers:[5,1,5,1,5,1,5,1,5,1],completedAt:'2027-01-11T09:05:00Z',protokol:'2'};
      if(n===1 && i===0) await post('/api/sus',sus,409);
      for(const kind of ['J','S']){
        const timeout=n===1&&i===0&&kind==='J';
        const row={pid,place:assignment.place,order:assignment.order.join(''),position:i+1,sucelje:ui,set,slozenost:kind,
          start:'2027-01-11T09:00:00Z',kraj:'2027-01-11T09:00:30Z',vrijeme_s:timeout?30:8,klikovi:3,pogreske:0,
          uspjeh:timeout?0:1,isteklo:timeout?1:0,widgeti:'calendar+statistics',valjano:1,napomena:timeout?'timeout':'',
          protokol:'2',koristenje:'{"calendar":3,"priority":3,"deadlines":1,"statistics":1}',stvarno_trajanje_s:timeout?30.09:8};
        if(n===1&&i===0&&kind==='J'){
          firstTask=row;
          await post('/api/tasks',{...row,position:4},400);
          await post('/api/tasks',{...row,widgeti:'calendar+calendar'},400);
          await post('/api/tasks',{...row,klikovi:-1},400);
        }
        await post('/api/tasks',row);
      }
      await post('/api/sus',sus);
      await post('/api/sus',sus);
      if(n===1&&i===0) await post('/api/sus',{...sus,set:99},400);
    }
    await post('/api/rankings',{pid,place:assignment.place,rank:['2','3','1'],comment:'PROBNO',valid:true});
  }
  await post('/api/tasks',firstTask);
  await post('/api/tasks',{...firstTask,klikovi:4},409);
  await post('/api/rankings',{pid:'P01',rank:['1','1','2']},400);
  const counts={};
  for(const a of allocations) counts[a.order.join('')]=(counts[a.order.join('')]||0)+1;
  assert.equal(Object.keys(counts).length,6);
  assert.ok(Object.values(counts).every(n=>n===2));
  const tasks=decodeCsv(await readFile(path.join(dataDir,'zadaci_long.csv'),'utf8'));
  const sus=decodeCsv(await readFile(path.join(dataDir,'sus_odgovori.csv'),'utf8'));
  const wide=decodeCsv(await readFile(path.join(dataDir,'sudionici_wide.csv'),'utf8'));
  assert.equal(tasks.length,72);
  assert.equal(sus.length,36);
  assert.equal(wide.length,12);
  assert.ok(sus.every(row=>row.susScore==='100'));
  for(let i=0;i<12;i++){
    const a=allocations[i], row=wide[i];
    assert.equal(row[`rang_${a.order[0]}`],'3');
    assert.equal(row[`rang_${a.order[1]}`],'1');
    assert.equal(row[`rang_${a.order[2]}`],'2');
    assert.equal(row[`protokol_${a.order[0]}`],'2');
  }
  assert.equal(wide[0][`isteklo_${allocations[0].order[0]}_J`],'1');
  const event={event_id:'adaptation-test',pid:'P01',sucelje:'A',faza:'adapt',akcija:'widget_odabir',element:'{"widgets":["calendar","priority"],"counts":{"calendar":3},"protocol":"2"}'};
  await post('/api/events',event);
  const restored=await(await fetch(base+'/api/study?pid=P01')).json();
  assert.equal(restored.tasks.length,6);
  assert.equal(restored.sus.length,3);
  assert.equal(restored.events[0].event_id,'adaptation-test');
  await initializeStorage(dataDir);
  assert.equal(decodeCsv(await readFile(path.join(dataDir,'zadaci_long.csv'),'utf8')).length,72);
});
