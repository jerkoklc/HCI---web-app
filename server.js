import { createServer } from 'node:http';
import { spawn } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { mkdir, readFile, rename, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { setTimeout as delay } from 'node:timers/promises';
import { setMap, WIDGET_ORDER } from './src/study.js';

const ROOT = path.dirname(fileURLToPath(import.meta.url));
const DATA_DIR = path.resolve(process.env.DAYPLANNER_DATA_DIR || path.join(ROOT, 'data'));
const PARTICIPANT_PATTERN = /^P(?:0[1-9]|1[0-2])$/;
const VARIANTS = ['F', 'C', 'A'];
const TASK_FIELDS = [
  'pid','place','order','position','sucelje','set','slozenost','start','kraj',
  'vrijeme_s','klikovi','pogreske','uspjeh','isteklo','odgovor','tocan_odgovor',
  'widgeti','valjano','napomena','protokol','koristenje','stvarno_trajanje_s',
];
const SUS_FIELDS = [
  'participant','variant','set','position','place',
  ...Array.from({ length: 10 }, (_, index) => `q${index + 1}`),
  'susScore','completedAt','protokol',
];
const EVENT_FIELDS = [
  'event_id','pid','sucelje','faza','zadatak','vrijeme_ms','akcija','element','pogreska','at',
];
const PARTICIPANT_FIELDS = [
  'pid','place','order','dob','spol','iskustvo','svakodnevno',
  'rank_F','rank_C','rank_A','komentar','valjano','updatedAt',
];
const ASSIGNMENT_FIELDS = ['pid','place','order','method','assignedAt'];
const RANKING_FIELDS = ['pid','place','rank','comment','valid','updatedAt'];
const WIDE_FIELDS = [
  'pid','mjesto','redoslijed','dob','spol','iskustvo','svakodnevno',
  ...VARIANTS.flatMap(variant => ['J','S'].map(complexity => `t_${variant}_${complexity}`)),
  ...VARIANTS.flatMap(variant => ['J','S'].map(complexity => `lnt_${variant}_${complexity}`)),
  ...['klik','pog'].flatMap(metric => VARIANTS.flatMap(variant => ['J','S'].map(complexity => `${metric}_${variant}_${complexity}`))),
  ...VARIANTS.flatMap(variant => ['J','S'].map(complexity => `usp_${variant}_${complexity}`)),
  ...VARIANTS.map(variant => `sus_${variant}`),
  ...VARIANTS.map(variant => `rang_${variant}`),
  ...VARIANTS.flatMap(variant => [`set_${variant}`,`widgeti_${variant}`]),
  'lnt_poz1','lnt_poz2','lnt_poz3','komentar','valjano',
  ...VARIANTS.flatMap(variant => ['J','S'].flatMap(complexity => [`isteklo_${variant}_${complexity}`,`valjano_${variant}_${complexity}`])),
  ...VARIANTS.map(variant => `protokol_${variant}`),
];
const UI_SUMMARY_FIELDS = [
  'pid','sucelje',
  'jednostavni_vrijeme_s','jednostavni_klikovi','jednostavni_pogreske','jednostavni_uspjeh',
  'kompleksni_vrijeme_s','kompleksni_klikovi','kompleksni_pogreske','kompleksni_uspjeh',
];
const SUS_MEAN_FIELDS = ['pid','sus_F','sus_C','sus_A','sus_prosjek_3_sucelja'];
const EXPORTS = [
  'zadaci_long.csv',
  'zadaci_po_sucelju.csv',
  'sus_odgovori.csv',
  'sus_prosjek_sudionika.csv',
  'dogadaji.csv',
  'sudionici.csv',
  'sudionici_wide.csv',
  'dodjele.csv',
  'rangiranja.csv',
];
const PLACES = [
  { place:1, order:['F','C','A'], method:'M1' },
  { place:2, order:['F','A','C'], method:'M1' },
  { place:3, order:['C','F','A'], method:'M2' },
  { place:4, order:['C','A','F'], method:'M2' },
  { place:5, order:['A','F','C'], method:'M3' },
  { place:6, order:['A','C','F'], method:'M3' },
  { place:7, order:['F','C','A'], method:'M2' },
  { place:8, order:['F','A','C'], method:'M2' },
  { place:9, order:['C','F','A'], method:'M3' },
  { place:10, order:['C','A','F'], method:'M3' },
  { place:11, order:['A','F','C'], method:'M1' },
  { place:12, order:['A','C','F'], method:'M1' },
];

function csvEscape(value) {
  const text = String(value ?? '');
  return /[",\r\n]/.test(text) ? `"${text.replaceAll('"', '""')}"` : text;
}

function encodeCsv(fields, rows) {
  return [fields, ...rows.map(row => fields.map(field => row[field] ?? ''))]
    .map(row => row.map(csvEscape).join(','))
    .join('\r\n') + '\r\n';
}

export function decodeCsv(text) {
  const rows = [];
  let row = [];
  let field = '';
  let quoted = false;
  const source = text.replace(/^\uFEFF/, '');
  for (let index = 0; index < source.length; index += 1) {
    const char = source[index];
    if (quoted) {
      if (char === '"' && source[index + 1] === '"') {
        field += '"';
        index += 1;
      } else if (char === '"') {
        quoted = false;
      } else {
        field += char;
      }
    } else if (char === '"' && field === '') {
      quoted = true;
    } else if (char === ',') {
      row.push(field);
      field = '';
    } else if (char === '\n' || char === '\r') {
      if (char === '\r' && source[index + 1] === '\n') index += 1;
      row.push(field);
      if (row.some(value => value !== '')) rows.push(row);
      row = [];
      field = '';
    } else {
      field += char;
    }
  }
  if (field !== '' || row.length) {
    row.push(field);
    if (row.some(value => value !== '')) rows.push(row);
  }
  if (!rows.length) return [];
  const [headers, ...records] = rows;
  return records.map(record => Object.fromEntries(headers.map((header, index) => [header, record[index] ?? ''])));
}

async function readRows(dataDir, filename) {
  try {
    return decodeCsv(await readFile(path.join(dataDir, filename), 'utf8'));
  } catch (error) {
    if (error.code === 'ENOENT') return [];
    throw error;
  }
}

async function writeRows(dataDir, filename, fields, rows) {
  const destination = path.join(dataDir, filename);
  await mkdir(path.dirname(destination), { recursive: true });
  const temporary = `${destination}.${randomUUID()}.tmp`;
  await writeFile(temporary, encodeCsv(fields, rows), 'utf8');
  // Windows may briefly lock CSVs during indexing or antivirus scans.
  // Retry the atomic replacement; never delete the original as a fallback.
  for(let attempt=0;;attempt++) {
    try {await rename(temporary,destination);break;}
    catch(error) {
      if(attempt>=5 || !['EPERM','EACCES','EBUSY'].includes(error.code)) throw error;
      await delay(50 * 2 ** attempt);
    }
  }
}

function validPid(value) {
  return typeof value === 'string' && PARTICIPANT_PATTERN.test(value);
}

function asRecord(value, fields) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return null;
  return Object.fromEntries(fields.map(field => [field, value[field] ?? '']));
}

function upsert(rows, row, keyFields) {
  const key = candidate => keyFields.map(field => String(candidate[field] ?? '')).join('\u0000');
  const match = key(row);
  const index = rows.findIndex(existing => key(existing) === match);
  if (index < 0) return [...rows, row];
  return rows.map((existing, rowIndex) => rowIndex === index ? row : existing);
}

function sameValues(existing, incoming, fields) {
  return fields.every(field => String(existing[field] ?? '') === String(incoming[field] ?? ''));
}

function wideParticipantRow(pid, assignment, participant, tasks, sus, ranking) {
  const values = {
    pid,
    mjesto: assignment.place,
    redoslijed: assignment.order,
    dob: participant.dob,
    spol: participant.spol,
    iskustvo: participant.iskustvo,
    svakodnevno: participant.svakodnevno,
    komentar: ranking.comment,
    valjano: ranking.valid === '' ? '' : ranking.valid,
  };
  const participantTasks = tasks.filter(row => row.pid === pid);
  for (const variant of VARIANTS) {
    const variantTasks = participantTasks.filter(row => row.sucelje === variant);
    for (const complexity of ['J','S']) {
      const task = variantTasks.find(row => row.slozenost === complexity);
      const time = Number(task?.vrijeme_s);
      values[`t_${variant}_${complexity}`] = task?.vrijeme_s ?? '';
      values[`lnt_${variant}_${complexity}`] = time > 0 ? Math.log(time) : '';
      values[`klik_${variant}_${complexity}`] = task?.klikovi ?? '';
      values[`pog_${variant}_${complexity}`] = task?.pogreske ?? '';
      values[`usp_${variant}_${complexity}`] = task?.uspjeh ?? '';
      values[`isteklo_${variant}_${complexity}`] = task?.isteklo ?? '';
      values[`valjano_${variant}_${complexity}`] = task?.valjano ?? '';
    }
    const susRow = sus.find(row => row.participant === pid && row.variant === variant);
    values[`sus_${variant}`] = susRow?.susScore ?? '';
    const positionIndex = assignment.order.split('').indexOf(variant);
    const rank = ranking.rank ? ranking.rank.split(',') : [];
    values[`rang_${variant}`] = rank.includes(String(positionIndex+1)) ? rank.indexOf(String(positionIndex+1))+1 : '';
    values[`set_${variant}`] = variantTasks[0]?.set ?? '';
    values[`widgeti_${variant}`] = variantTasks[0]?.widgeti ?? '';
    values[`protokol_${variant}`] = variantTasks[0]?.protokol ?? '';
  }
  for (let position = 1; position <= 3; position += 1) {
    const variant = assignment.order[position - 1];
    const times = participantTasks
      .filter(row => row.sucelje === variant && Number(row.vrijeme_s) > 0)
      .map(row => Math.log(Number(row.vrijeme_s)));
    values[`lnt_poz${position}`] = times.length ? times.reduce((sum, value) => sum + value, 0) / times.length : '';
  }
  return values;
}

async function refreshExports(dataDir) {
  const [tasks, sus, participants, assignments, rankings] = await Promise.all([
    readRows(dataDir, 'zadaci_long.csv'),
    readRows(dataDir, 'sus_odgovori.csv'),
    readRows(dataDir, 'sudionici.csv'),
    readRows(dataDir, 'dodjele.csv'),
    readRows(dataDir, 'rangiranja.csv'),
  ]);
  const assignmentByPid = Object.fromEntries(assignments.map(row => [row.pid, row]));
  const participantByPid = Object.fromEntries(participants.map(row => [row.pid, row]));
  const rankingByPid = Object.fromEntries(rankings.map(row => [row.pid, row]));
  const pids = [...new Set(assignments.map(row => row.pid))].sort();
  const taskSummary = [];
  const susMeans = [];
  const wideRows = [];
  for (const pid of pids) {
    for (const variant of VARIANTS) {
      const row = { pid, sucelje: variant };
      for (const [complexity, label] of [['J','jednostavni'],['S','kompleksni']]) {
        const task = tasks.find(item => item.pid === pid && item.sucelje === variant && item.slozenost === complexity);
        row[`${label}_vrijeme_s`] = task?.vrijeme_s ?? '';
        row[`${label}_klikovi`] = task?.klikovi ?? '';
        row[`${label}_pogreske`] = task?.pogreske ?? '';
        row[`${label}_uspjeh`] = task?.uspjeh ?? '';
      }
      taskSummary.push(row);
    }
    const scores = Object.fromEntries(VARIANTS.map(variant => {
      const score = sus.find(item => item.participant === pid && item.variant === variant)?.susScore ?? '';
      return [variant, score];
    }));
    const presentScores = VARIANTS.map(variant => scores[variant]).filter(value => value !== '');
    susMeans.push({
      pid,
      sus_F: scores.F,
      sus_C: scores.C,
      sus_A: scores.A,
      sus_prosjek_3_sucelja: presentScores.length === 3
        ? presentScores.reduce((sum, value) => sum + Number(value), 0) / 3
        : '',
    });
    const wide = wideParticipantRow(
      pid,
      assignmentByPid[pid],
      participantByPid[pid] ?? {},
      tasks,
      sus,
      rankingByPid[pid] ?? {},
    );
    wideRows.push(wide);
    await writeRows(dataDir, path.join('participants', `${pid}.csv`), WIDE_FIELDS, [wide]);
  }
  for (let index = 1; index <= 12; index += 1) {
    const pid = `P${String(index).padStart(2,'0')}`;
    if (!pids.includes(pid)) await writeRows(dataDir,path.join('participants',`${pid}.csv`),WIDE_FIELDS,[]);
  }
  await writeRows(dataDir, 'zadaci_po_sucelju.csv', UI_SUMMARY_FIELDS, taskSummary);
  await writeRows(dataDir, 'sus_prosjek_sudionika.csv', SUS_MEAN_FIELDS, susMeans);
  await writeRows(dataDir, 'sudionici_wide.csv', WIDE_FIELDS, wideRows);
}

export async function initializeStorage(dataDir) {
  await mkdir(dataDir, { recursive: true });
  const tables = [
    ['zadaci_long.csv', TASK_FIELDS],
    ['sus_odgovori.csv', SUS_FIELDS],
    ['dogadaji.csv', EVENT_FIELDS],
    ['sudionici.csv', PARTICIPANT_FIELDS],
    ['dodjele.csv', ASSIGNMENT_FIELDS],
    ['rangiranja.csv', RANKING_FIELDS],
    ['redoslijed_dodjele.csv', ['position','place']],
  ];
  for (const [filename, fields] of tables) {
    try {
      await readFile(path.join(dataDir, filename));
    } catch (error) {
      if (error.code !== 'ENOENT') throw error;
      await writeRows(dataDir, filename, fields, []);
    }
  }
  const allocation = await readRows(dataDir, 'redoslijed_dodjele.csv');
  if (!allocation.length) {
    const places = PLACES.map(item => item.place);
    for (let index = places.length - 1; index > 0; index -= 1) {
      const swapIndex = Math.floor(Math.random() * (index + 1));
      [places[index], places[swapIndex]] = [places[swapIndex], places[index]];
    }
    await writeRows(dataDir, 'redoslijed_dodjele.csv', ['position','place'], places.map((place, index) => ({ position:index + 1, place })));
  }
  await refreshExports(dataDir);
}

function sendJson(response, status, value) {
  response.writeHead(status, { 'content-type':'application/json; charset=utf-8', 'cache-control':'no-store' });
  response.end(JSON.stringify(value));
}

async function readBody(request) {
  let body = '';
  for await (const chunk of request) {
    body += chunk;
    if (body.length > 5_000_000) throw Object.assign(new Error('Zahtjev je prevelik.'), { status:413 });
  }
  try {
    return body ? JSON.parse(body) : {};
  } catch {
    throw Object.assign(new Error('Tijelo zahtjeva nije valjani JSON.'), { status:400 });
  }
}

function validateTask(value) {
  const row = asRecord(value, TASK_FIELDS);
  if (!row || !validPid(row.pid) || !VARIANTS.includes(row.sucelje) || !['J','S'].includes(row.slozenost)) {
    throw Object.assign(new Error('Zapis zadatka nije valjan.'), { status:400 });
  }
  for (const field of ['vrijeme_s','klikovi','pogreske','uspjeh','isteklo']) {
    if (row[field] !== '' && !Number.isFinite(Number(row[field]))) {
      throw Object.assign(new Error(`Nevaljana vrijednost za ${field}.`), { status:400 });
    }
  }
  if(row.protokol==='2') {
    const widgets=String(row.widgeti).split('+');
    if(widgets.length!==2 || new Set(widgets).size!==2 || widgets.some(w=>!WIDGET_ORDER.includes(w))
      || ['klikovi','pogreske'].some(key=>!Number.isInteger(Number(row[key])) || Number(row[key])<0)
      || ![0,1].includes(Number(row.uspjeh)) || ![0,1].includes(Number(row.isteklo))
      || Number(row.vrijeme_s)<0 || Number(row.vrijeme_s)>(row.slozenost==='J'?30:180)
      || (Number(row.uspjeh)===1 && Number(row.isteklo)===1)) {
      throw Object.assign(new Error('Mjerenje ili odabir widgeta nije valjan.'),{status:400});
    }
  }
  return row;
}

function validateSus(value) {
  const row = asRecord(value, SUS_FIELDS);
  if (!row || !validPid(row.participant) || !VARIANTS.includes(row.variant)) {
    throw Object.assign(new Error('SUS zapis nije valjan.'), { status:400 });
  }
  const answers = Array.from({ length:10 }, (_, index) => Number(value.answers?.[index] ?? row[`q${index + 1}`]));
  if (answers.some(answer => !Number.isInteger(answer) || answer < 1 || answer > 5)) {
    throw Object.assign(new Error('SUS odgovori moraju biti ocjene od 1 do 5.'), { status:400 });
  }
  const score = answers.reduce((sum, answer, index) => sum + (index % 2 === 0 ? answer - 1 : 5 - answer), 0) * 2.5;
  return { ...row, ...Object.fromEntries(answers.map((answer, index) => [`q${index + 1}`, answer])), susScore:score };
}

function validateParticipant(value) {
  if (!value || !validPid(value.pid) || !value.demographics || typeof value.demographics !== 'object') {
    throw Object.assign(new Error('Podaci ispitanika nisu valjani.'), { status:400 });
  }
  const demographics = value.demographics;
  const dob = Number(demographics.dob);
  const experience = Number(demographics.iskustvo);
  if (!Number.isInteger(dob) || dob < 18 || dob > 120 || !Number.isInteger(experience) || experience < 1 || experience > 5) {
    throw Object.assign(new Error('Dob ili iskustvo ispitanika nije valjano.'), { status:400 });
  }
  return {
    pid:value.pid,
    dob,
    spol:String(demographics.spol ?? ''),
    iskustvo:experience,
    svakodnevno:String(demographics.svakodnevno ?? ''),
    updatedAt:new Date().toISOString(),
  };
}

export function createApiServer({ dataDir = DATA_DIR } = {}) {
  let writeQueue = Promise.resolve();
  const serializeWrite = operation => {
    const result = writeQueue.then(operation);
    writeQueue = result.catch(() => {});
    return result;
  };

  async function checkContext(row,isSus=false) {
    if(row.protokol!=='2') return; // Legacy imports retain their original format.
    const pid=isSus?row.participant:row.pid, variant=isSus?row.variant:row.sucelje;
    const assignment=(await readRows(dataDir,'dodjele.csv')).find(a=>a.pid===pid);
    if(!assignment || Number(row.place)!==Number(assignment.place)
      || Number(row.position)!==assignment.order.indexOf(variant)+1
      || Number(row.set)!==setMap[assignment.method]?.[variant]) {
      throw Object.assign(new Error('Rezultat ne odgovara dodijeljenom eksperimentalnom uvjetu.'),{status:400});
    }
    if(isSus) {
      const tasks=await readRows(dataDir,'zadaci_long.csv');
      if(!['J','S'].every(kind=>tasks.some(t=>t.pid===pid && t.sucelje===variant && t.slozenost===kind)))
        throw Object.assign(new Error('Prije SUS upitnika spremite oba zadatka.'),{status:409});
    }
  }

  async function handle(request, response) {
    const url = new URL(request.url, 'http://localhost');
    if (!url.pathname.startsWith('/api/')) {
      sendJson(response,404,{ error:'Endpoint nije pronađen.' });
      return;
    }
    try {
      if (request.method === 'GET' && url.pathname === '/api/health') {
        sendJson(response,200,{ ok:true });
        return;
      }
      if (request.method === 'GET' && url.pathname === '/api/assignment') {
        const pid = url.searchParams.get('pid');
        if (!validPid(pid)) throw Object.assign(new Error('Šifra ispitanika nije valjana.'), { status:400 });
        const assignments = await readRows(dataDir,'dodjele.csv');
        const assignment = assignments.find(row => row.pid === pid);
        if (!assignment) { sendJson(response,404,{ error:'Dodjela za ispitanika nije pronađena.' }); return; }
        sendJson(response,200,{ ...assignment, place:Number(assignment.place), order:assignment.order.split('') });
        return;
      }
      if (request.method === 'GET' && url.pathname === '/api/study') {
        const pid = url.searchParams.get('pid');
        if (!validPid(pid)) throw Object.assign(new Error('Šifra ispitanika nije valjana.'), { status:400 });
        const [assignments,participants,tasks,sus,rankings,events] = await Promise.all([
          readRows(dataDir,'dodjele.csv'),
          readRows(dataDir,'sudionici.csv'),
          readRows(dataDir,'zadaci_long.csv'),
          readRows(dataDir,'sus_odgovori.csv'),
          readRows(dataDir,'rangiranja.csv'),
          readRows(dataDir,'dogadaji.csv'),
        ]);
        const assignment = assignments.find(row => row.pid === pid);
        if (!assignment) { sendJson(response,404,{ error:'Dodjela za ispitanika nije pronađena.' }); return; }
        sendJson(response,200,{
          assignment:{ ...assignment,place:Number(assignment.place),order:assignment.order.split('') },
          participant:participants.find(row => row.pid === pid) ?? null,
          tasks:tasks.filter(row => row.pid === pid),
          sus:sus.filter(row => row.participant === pid),
          ranking:rankings.find(row => row.pid === pid) ?? null,
          events:events.filter(row => row.pid === pid && ['widget_odabir','start','kraj','isteklo','prekid'].includes(row.akcija)),
        });
        return;
      }
      if (request.method === 'POST' && url.pathname === '/api/assignment') {
        const body = await readBody(request);
        if (!validPid(body.pid)) throw Object.assign(new Error('Šifra ispitanika nije valjana.'), { status:400 });
        const assignment = await serializeWrite(async () => {
          const assignments = await readRows(dataDir,'dodjele.csv');
          const existing = assignments.find(row => row.pid === body.pid);
          if (existing) {
            const [tasks,sus] = await Promise.all([
              readRows(dataDir,'zadaci_long.csv'),
              readRows(dataDir,'sus_odgovori.csv'),
            ]);
            if (tasks.some(row => row.pid === body.pid) || sus.some(row => row.participant === body.pid)) {
              throw Object.assign(new Error('Ova šifra već ima spremljene rezultate. Za prekidanu sesiju odaberite „Nastavi prekinutu sesiju”; za novog ispitanika koristite sljedeću šifru.'), { status:409 });
            }
            return existing;
          }
          const allocation = await readRows(dataDir,'redoslijed_dodjele.csv');
          const used = new Set(assignments.map(row => Number(row.place)));
          const next = allocation.find(item => !used.has(Number(item.place)));
          if (!next) throw Object.assign(new Error('Sva su mjesta već dodijeljena.'), { status:409 });
          const place = PLACES.find(item => item.place === Number(next.place));
          const row = { pid:body.pid, place:place.place, order:place.order.join(''), method:place.method, assignedAt:new Date().toISOString() };
          await writeRows(dataDir,'dodjele.csv',ASSIGNMENT_FIELDS,[...assignments,row]);
          const participants = await readRows(dataDir,'sudionici.csv');
          const participant = participants.find(item => item.pid === body.pid) ?? { pid:body.pid };
          await writeRows(dataDir,'sudionici.csv',PARTICIPANT_FIELDS,upsert(participants,{
            ...participant,place:row.place,order:row.order,updatedAt:participant.updatedAt || row.assignedAt,
          },['pid']));
          await refreshExports(dataDir);
          return row;
        });
        sendJson(response,200,{ ...assignment, place:Number(assignment.place), order:assignment.order.split('') });
        return;
      }
      if (request.method === 'POST' && url.pathname === '/api/tasks') {
        const row = validateTask(await readBody(request));
        await serializeWrite(async () => {
          await checkContext(row);
          const rows = await readRows(dataDir,'zadaci_long.csv');
          const existing = rows.find(item => item.pid === row.pid && item.sucelje === row.sucelje && item.slozenost === row.slozenost);
          if (existing && !sameValues(existing,row,TASK_FIELDS)) {
            throw Object.assign(new Error('Mjerenje za ovaj zadatak već postoji i nije prepisano.'), { status:409 });
          }
          if (!existing) await writeRows(dataDir,'zadaci_long.csv',TASK_FIELDS,[...rows,row]);
          await refreshExports(dataDir);
        });
        sendJson(response,200,{ saved:true });
        return;
      }
      if (request.method === 'POST' && url.pathname === '/api/sus') {
        const row = validateSus(await readBody(request));
        await serializeWrite(async () => {
          await checkContext(row,true);
          const rows = await readRows(dataDir,'sus_odgovori.csv');
          const existing = rows.find(item => item.participant === row.participant && item.variant === row.variant);
          if (existing && !sameValues(existing,row,SUS_FIELDS)) {
            throw Object.assign(new Error('SUS odgovor za ovo sučelje već postoji i nije prepisan.'), { status:409 });
          }
          if (!existing) await writeRows(dataDir,'sus_odgovori.csv',SUS_FIELDS,[...rows,row]);
          await refreshExports(dataDir);
        });
        sendJson(response,200,{ saved:true, susScore:row.susScore });
        return;
      }
      if (request.method === 'POST' && url.pathname === '/api/events') {
        const body = await readBody(request);
        if (!validPid(body.pid) || typeof body.akcija !== 'string') {
          throw Object.assign(new Error('Zapis događaja nije valjan.'), { status:400 });
        }
        const row = asRecord({ ...body, event_id:body.event_id || randomUUID() },EVENT_FIELDS);
        await serializeWrite(async () => {
          const rows = await readRows(dataDir,'dogadaji.csv');
          const existing = rows.find(item => item.event_id === row.event_id);
          if (existing && !sameValues(existing,row,EVENT_FIELDS)) {
            throw Object.assign(new Error('ID događaja već postoji s drugim sadržajem.'), { status:409 });
          }
          if (!existing) await writeRows(dataDir,'dogadaji.csv',EVENT_FIELDS,[...rows,row]);
        });
        sendJson(response,200,{ saved:true, event_id:row.event_id });
        return;
      }
      if (request.method === 'POST' && url.pathname === '/api/participants') {
        const body = await readBody(request);
        const validated = validateParticipant(body);
        await serializeWrite(async () => {
          const rows = await readRows(dataDir,'sudionici.csv');
          const old = rows.find(row => row.pid === body.pid) ?? {};
          const demographicFields = ['dob','spol','iskustvo','svakodnevno'];
          if (demographicFields.some(field => old[field] !== undefined && old[field] !== ''
            && String(old[field]) !== String(validated[field]))) {
            throw Object.assign(new Error('Demografski podaci za ovu šifru već postoje i nisu prepisani.'), { status:409 });
          }
          const assignment = (await readRows(dataDir,'dodjele.csv')).find(row => row.pid === body.pid);
          const updated = {
            ...old,
            ...validated,
            place:old.place || assignment?.place || '',
            order:old.order || assignment?.order || '',
          };
          await writeRows(dataDir,'sudionici.csv',PARTICIPANT_FIELDS,upsert(rows,updated,['pid']));
          await refreshExports(dataDir);
        });
        sendJson(response,200,{ saved:true });
        return;
      }
      if (request.method === 'POST' && url.pathname === '/api/rankings') {
        const body = await readBody(request);
        if (!validPid(body.pid) || !Array.isArray(body.rank) || body.rank.length !== 3 || new Set(body.rank.map(String)).size!==3 || body.rank.some(value=>!['1','2','3'].includes(String(value)))) {
          throw Object.assign(new Error('Rangiranje nije valjano.'), { status:400 });
        }
        const ranking = {
          pid:body.pid,
          place:body.place ?? '',
          rank:body.rank.map(String).join(','),
          comment:String(body.comment ?? ''),
          valid:body.valid ? 1 : 0,
          updatedAt:new Date().toISOString(),
        };
        await serializeWrite(async () => {
          const rows = await readRows(dataDir,'rangiranja.csv');
          const tasks=await readRows(dataDir,'zadaci_long.csv'), sus=await readRows(dataDir,'sus_odgovori.csv');
          if(!VARIANTS.every(ui=>['J','S'].every(kind=>tasks.some(t=>t.pid===body.pid&&t.sucelje===ui&&t.slozenost===kind)) && sus.some(s=>s.participant===body.pid&&s.variant===ui)))
            throw Object.assign(new Error('Za rangiranje je potrebno svih šest mjerenja i tri SUS upitnika.'),{status:409});
          const existingRanking = rows.find(row => row.pid === body.pid);
          if (existingRanking && !sameValues(existingRanking,ranking,['pid','place','rank','comment','valid'])) {
            throw Object.assign(new Error('Završno rangiranje već postoji i nije prepisano.'), { status:409 });
          }
          if (!existingRanking) await writeRows(dataDir,'rangiranja.csv',RANKING_FIELDS,[...rows,ranking]);
          const participants = await readRows(dataDir,'sudionici.csv');
          const participant = participants.find(row => row.pid === body.pid) ?? { pid:body.pid };
          const assignment = (await readRows(dataDir,'dodjele.csv')).find(row => row.pid === body.pid);
          const rankByVariant = {};
          if (assignment) {
            const order = assignment.order.split('');
            body.rank.forEach((value,index) => { rankByVariant[order[Number(value)-1]] = String(index+1); });
          }
          const updatedParticipant = {
            ...participant,
            place:body.place ?? assignment?.place ?? '',
            rank_F:rankByVariant.F ?? '',
            rank_C:rankByVariant.C ?? '',
            rank_A:rankByVariant.A ?? '',
            komentar:String(body.comment ?? ''),
            valjano:body.valid ? 1 : 0,
            updatedAt:ranking.updatedAt,
          };
          await writeRows(dataDir,'sudionici.csv',PARTICIPANT_FIELDS,upsert(participants,updatedParticipant,['pid']));
          await refreshExports(dataDir);
        });
        sendJson(response,200,{ saved:true });
        return;
      }
      if (request.method === 'POST' && url.pathname === '/api/import') {
        const body = await readBody(request);
        await serializeWrite(async () => {
          const assignments = await readRows(dataDir,'dodjele.csv');
          const participants = await readRows(dataDir,'sudionici.csv');
          const tasks = await readRows(dataDir,'zadaci_long.csv');
          const sus = await readRows(dataDir,'sus_odgovori.csv');
          const events = await readRows(dataDir,'dogadaji.csv');
          const rankings = await readRows(dataDir,'rangiranja.csv');
          let nextAssignments = assignments;
          let nextParticipants = participants;
          let nextTasks = tasks;
          let nextSus = sus;
          let nextEvents = events;
          let nextRankings = rankings;
          for (const [pid, item] of Object.entries(body.assignments ?? {})) {
            if (!validPid(pid) || !item || assignments.some(row => row.pid === pid)) continue;
            const order = Array.isArray(item.order) ? item.order.join('') : String(item.order ?? '');
            const placeNumber = Number(item.place);
            if (!/^(?=.*F)(?=.*C)(?=.*A)[FCA]{3}$/.test(order) || !Number.isInteger(placeNumber)
              || !PLACES.some(place => place.place === placeNumber)
              || nextAssignments.some(row => Number(row.place) === placeNumber)) continue;
            nextAssignments = upsert(nextAssignments,{
              pid,place:placeNumber,order,method:String(item.method ?? ''),
              assignedAt:new Date().toISOString(),
            },['pid']);
          }
          for (const [pid, demographic] of Object.entries(body.participants ?? {})) {
            if (!validPid(pid) || !demographic || participants.some(row => row.pid === pid)) continue;
            nextParticipants = upsert(nextParticipants,{
              pid,place:'',order:'',dob:demographic.dob ?? '',spol:demographic.spol ?? '',
              iskustvo:demographic.iskustvo ?? '',svakodnevno:demographic.svakodnevno ?? '',
              rank_F:'',rank_C:'',rank_A:'',komentar:'',valjano:'',updatedAt:new Date().toISOString(),
            },['pid']);
          }
          for (const item of Array.isArray(body.tasks) ? body.tasks : []) {
            const row = validateTask(item);
            if (!tasks.some(existing => existing.pid === row.pid && existing.sucelje === row.sucelje && existing.slozenost === row.slozenost)) {
              nextTasks = upsert(nextTasks,row,['pid','sucelje','slozenost']);
            }
          }
          for (const item of Array.isArray(body.sus) ? body.sus : []) {
            const row = validateSus(item);
            if (!sus.some(existing => existing.participant === row.participant && existing.variant === row.variant)) {
              nextSus = upsert(nextSus,row,['participant','variant']);
            }
          }
          for (const item of Array.isArray(body.events) ? body.events : []) {
            if (!validPid(item?.pid) || typeof item.akcija !== 'string') continue;
            const event = asRecord({
              ...item,
              event_id:item.event_id || `legacy:${item.pid}:${item.at}:${item.akcija}:${item.element}`,
            },EVENT_FIELDS);
            if (!events.some(existing => existing.event_id === event.event_id)) nextEvents = [...nextEvents,event];
          }
          for (const item of Array.isArray(body.rankings) ? body.rankings : []) {
            if (!validPid(item?.pid) || rankings.some(existing => existing.pid === item.pid)) continue;
            const row = {
              pid:item.pid,place:item.place ?? '',rank:Array.isArray(item.rank)?item.rank.join(','):'',
              comment:String(item.comment ?? ''),valid:item.valid ? 1 : 0,updatedAt:new Date().toISOString(),
            };
            nextRankings = upsert(nextRankings,row,['pid']);
          }
          for (const assignment of nextAssignments) {
            const existing = nextParticipants.find(row => row.pid === assignment.pid) ?? { pid:assignment.pid };
            nextParticipants = upsert(nextParticipants,{
              ...existing,
              place:assignment.place,
              order:assignment.order,
              updatedAt:existing.updatedAt || assignment.assignedAt,
            },['pid']);
          }
          for (const ranking of nextRankings) {
            const existing = nextParticipants.find(row => row.pid === ranking.pid) ?? { pid:ranking.pid };
            const assignment = nextAssignments.find(row => row.pid === ranking.pid);
            const order = assignment?.order?.split('') ?? [];
            const rank = ranking.rank ? ranking.rank.split(',') : [];
            const rankByVariant = Object.fromEntries(order.map((variant,index) => [variant,rank.includes(String(index+1)) ? rank.indexOf(String(index+1))+1 : '']));
            nextParticipants = upsert(nextParticipants,{
              ...existing,
              rank_F:rankByVariant.F ?? '',
              rank_C:rankByVariant.C ?? '',
              rank_A:rankByVariant.A ?? '',
              komentar:ranking.comment,
              valjano:ranking.valid,
              updatedAt:ranking.updatedAt || existing.updatedAt,
            },['pid']);
          }
          await writeRows(dataDir,'dodjele.csv',ASSIGNMENT_FIELDS,nextAssignments);
          await writeRows(dataDir,'sudionici.csv',PARTICIPANT_FIELDS,nextParticipants);
          await writeRows(dataDir,'zadaci_long.csv',TASK_FIELDS,nextTasks);
          await writeRows(dataDir,'sus_odgovori.csv',SUS_FIELDS,nextSus);
          await writeRows(dataDir,'dogadaji.csv',EVENT_FIELDS,nextEvents);
          await writeRows(dataDir,'rangiranja.csv',RANKING_FIELDS,nextRankings);
          await refreshExports(dataDir);
        });
        sendJson(response,200,{ imported:true });
        return;
      }
      if (request.method === 'GET' && url.pathname === '/api/files') {
        const names = [...EXPORTS,...Array.from({length:12},(_,index)=>`participants/P${String(index+1).padStart(2,'0')}.csv`)];
        const files = await Promise.all(names.map(async name => {
          const rows = await readRows(dataDir,name);
          return { name, rows:rows.length };
        }));
        const assignments = await readRows(dataDir,'dodjele.csv');
        sendJson(response,200,{ files, participantCount:assignments.length });
        return;
      }
      if (request.method === 'GET' && url.pathname.startsWith('/api/download/')) {
        const name = decodeURIComponent(url.pathname.slice('/api/download/'.length));
        const allowed = EXPORTS.includes(name) || /^participants\/P(?:0[1-9]|1[0-2])\.csv$/.test(name);
        if (!allowed) { sendJson(response,404,{ error:'Datoteka nije pronađena.' }); return; }
        const contents = await readFile(path.join(dataDir,name));
        response.writeHead(200,{
          'content-type':'text/csv; charset=utf-8',
          'content-disposition':`attachment; filename="${path.basename(name)}"`,
          'cache-control':'no-store',
        });
        response.end(contents);
        return;
      }
      sendJson(response,404,{ error:'Endpoint nije pronađen.' });
    } catch (error) {
      sendJson(response,error.status ?? 500,{ error:error.message ?? 'Greška pri spremanju podataka.' });
    }
  }

  return createServer((request,response) => { void handle(request,response); });
}

async function start() {
  const production = process.env.NODE_ENV === 'production' || process.argv.includes('--production');
  await initializeStorage(DATA_DIR);
  const port = Number(process.env.API_PORT ?? 5174);
  const apiServer = createApiServer({ dataDir:DATA_DIR });
  await new Promise((resolve,reject) => {
    apiServer.once('error',reject);
    apiServer.listen(port,'127.0.0.1',resolve);
  });
  console.log(`Day Planner API listening on http://localhost:${port}`);
  {
    const viteArgs = process.argv.slice(2).filter(argument => argument !== '--production');
    const args = production
      ? ['node_modules/vite/bin/vite.js','preview','--host','0.0.0.0',...viteArgs]
      : ['node_modules/vite/bin/vite.js','--host','0.0.0.0',...viteArgs];
    const vite = spawn(process.execPath,args,{ stdio:'inherit' });
    let shuttingDown = false;
    vite.on('error',error => {
      console.error('Could not start Vite:',error);
      apiServer.close();
      process.exitCode = 1;
    });
    vite.on('exit',(code,signal) => {
      if (!shuttingDown && code !== 0) {
        console.error(`Vite exited unexpectedly (${signal ?? code}).`);
        apiServer.close();
        process.exitCode = code || 1;
      }
    });
    const shutdown = () => {
      shuttingDown = true;
      vite.kill('SIGTERM');
      apiServer.close();
    };
    process.once('SIGINT',shutdown);
    process.once('SIGTERM',shutdown);
  }
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  start().catch(error => {
    console.error('Could not start Day Planner:',error);
    process.exitCode = 1;
  });
}
