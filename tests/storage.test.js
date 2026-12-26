import assert from 'node:assert/strict';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { after, test } from 'node:test';
import { createApiServer, initializeStorage } from '../server.js';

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
