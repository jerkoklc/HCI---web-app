export const TODAY = '2027-01-11';
export const PROTOCOL = '2';
export const WIDGET_ORDER = ['calendar', 'priority', 'deadlines', 'statistics'];
export const emptyCounts = () => Object.fromEntries(WIDGET_ORDER.map(key => [key, 0]));
export const selectWidgets = counts => [...WIDGET_ORDER].sort((a,b) =>
  (counts[b] || 0) - (counts[a] || 0) || WIDGET_ORDER.indexOf(a) - WIDGET_ORDER.indexOf(b)).slice(0,2);

export function recordUsage(counts, seen, feature, entity) {
  const key = `${feature}:${entity}`;
  if (!WIDGET_ORDER.includes(feature) || seen.has(key)) return counts;
  seen.add(key);
  return {...counts, [feature]:counts[feature] + 1};
}

export function monthCells(year, month) {
  const offset = (new Date(year, month, 1).getDay() + 6) % 7;
  return [...Array(offset).fill(null), ...Array.from({length:new Date(year, month + 1, 0).getDate()}, (_,i) =>
    `${year}-${String(month+1).padStart(2,'0')}-${String(i+1).padStart(2,'0')}`)];
}

export const completedThisWeek = tasks => tasks.filter(t => t.done && t.due >= TODAY && t.due <= '2027-01-17').length;
export const taskLimit = kind => kind === 'simple' ? 30000 : 180000;
export const isSimpleTarget = (task,baseline) => task?.id===1 && !task.done
  && ['title','category','priority','due'].every(key=>task[key]===baseline[0][key]);
export function finalizeMeasurement(run,now,requestedSuccess) {
  if(!run || run.finished) return null;
  run.finished=true;
  const elapsed=Math.max(0,now-run.start);
  const timeout=elapsed>=taskLimit(run.kind);
  return {
    success:requestedSuccess && !timeout,
    timeout,
    actualSeconds:Number((elapsed/1000).toFixed(3)),
    recordedSeconds:Number(((timeout?taskLimit(run.kind):elapsed)/1000).toFixed(3)),
  };
}
export function complexComplete(tasks, baseline, scenario, visited, answer) {
  const moved = tasks.find(t => t.id === 2);
  const added = tasks.filter(t => t.title === scenario.C);
  return visited && moved?.title === scenario.B && moved.due === '2027-01-18'
    && moved.priority === 'visoki' && moved.category === 'Faks' && !moved.done
    && added.length === 1 && added[0].category === 'Faks' && added[0].priority === 'visoki'
    && added[0].due === '2027-01-18' && !added[0].done
    && String(answer).trim() !== '' && Number(answer) === completedThisWeek(baseline)
    && tasks.length===baseline.length+1
    && baseline.every(original => original.id === 2 || tasks.some(t =>
      t.id === original.id && ['title','due','priority','category','done'].every(key => t[key] === original[key])));
}

export const setMap = { M1: { F:1,C:2,A:3 }, M2: { F:2,C:3,A:1 }, M3: { F:3,C:1,A:2 } };

export const sets = {
  1: {
    A:'Poslati izvještaj', day:'2027-01-15', dayLabel:'petak 15. 1.', B:'Predati seminar', C:'Pripremiti prezentaciju', completed:4,
  },
  2: {
    A:'Platiti račun', day:'2027-01-14', dayLabel:'četvrtak 14. 1.', B:'Prijaviti ispit', C:'Napisati sažetak', completed:5,
  },
  3: {
    A:'Nazvati mentora', day:'2027-01-13', dayLabel:'srijeda 13. 1.', B:'Vratiti knjigu', C:'Ispraviti dokumentaciju', completed:6,
  },
};


export function makeTasks(setNo) {
  const s = sets[setNo];
  const taskNames = [
    s.A, s.B,
    'Učiniti pripremu za Faks', 'Pohraniti dokumente', 'Odgovoriti na poruku',
    'Zakazati sastanak', 'Kupiti potrebne materijale', 'Pregledati bilješke',
    'Vježbati prezentaciju', 'Pospremiti radni stol', 'Naručiti fotokopije',
    'Rezervirati termin', 'Provjeriti obavijesti', 'Dostaviti potvrdu', 'Potvrditi prisustvo',
  ];
  const categories = ['Faks','Posao','Privatno'];
  const priorities = ['nizak','srednji','visoki'];
  return taskNames.map((title, i) => {
    let due = i===0 ? '2027-01-12' : i===1 || i===2 || i===3 ? s.day :
      `2027-01-${String(12 + (i % 6)).padStart(2,'0')}`;
    if(i>3&&due===s.day){
      const day=Number(due.slice(-2));
      due=`2027-01-${String(day<17?day+1:day-1).padStart(2,'0')}`;
    }
    if (i===4 || i===10) due=TODAY;
    let category = i === 0 || i === 1 ? 'Faks' : categories[i % 3];
    let priority = i <= 1 ? 'visoki' : priorities[i % 3];
    if (i===2) priority='srednji';
    if (i===3) priority='nizak';
    return { id:i+1, title, category, priority, due, done:i>=2 && i<2+s.completed };
  });
}

