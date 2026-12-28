import assert from 'node:assert/strict';
import {test} from 'node:test';
import {SyncQueue} from '../src/sync.js';

test('idle retries do not prevent future uploads; concurrent flushes await pending uploads',async()=>{
  const sent=[],saved=[];
  let release;
  const gate=new Promise(resolve=>{release=resolve;});
  const queue=new SyncQueue([],items=>saved.push([...items]),async(path,payload)=>{await gate;sent.push(payload);},()=>{});
  await queue.flush();
  await queue.flush();
  const first=queue.enqueue('/one',1);
  const second=queue.enqueue('/two',2);
  assert.equal(first,second);
  assert.equal(queue.items.length,2);
  release();
  await Promise.all([first,second,queue.flush()]);
  assert.deepEqual(sent,[1,2]);
  assert.equal(queue.items.length,0);
  assert.equal(queue.running,null);
  await queue.flush();
  await queue.enqueue('/three',3);
  assert.deepEqual(sent,[1,2,3]);
  assert.equal(saved.at(-1).length,0);
});

test('failed uploads retain the same record for an idempotent retry',async()=>{
  let fail=true;
  const failures=[];
  const queue=new SyncQueue([],()=>{},async()=>{if(fail) throw Error('offline');},error=>failures.push(error?.message));
  await queue.enqueue('/tasks',{id:1});
  const original=queue.items[0];
  assert.equal(queue.items.length,1);
  await queue.flush();
  assert.equal(queue.items[0],original);
  fail=false;
  await queue.flush();
  assert.equal(queue.items.length,0);
  assert.deepEqual(failures,['offline','offline',undefined]);
});
