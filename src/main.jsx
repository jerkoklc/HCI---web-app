import React, { useEffect, useMemo, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import './styles.css';

const TODAY = '2027-01-11';
const STORAGE = 'dayplanner-hci';

const introSteps = [
  ['Kalendar', 'calendar', 'Otvori Kalendar i klikni na označeni dan'],
  ['Visoki prioritet', 'priority', 'Otvori Visoki prioritet i označi jedan zadatak'],
  ['Rokovi', 'deadlines', 'Otvori Rokovi i klikni na jedan zadatak'],
  ['Kalendar', 'calendar', 'Otvori Kalendar i klikni na označeni dan'],
  ['Visoki prioritet', 'priority', 'Otvori Visoki prioritet i označi jedan zadatak'],
  ['Statistika', 'statistics', 'Otvori Statistika i klikni na označenu kartu'],
  ['Kalendar', 'calendar', 'Otvori Kalendar i klikni na označeni dan'],
  ['Visoki prioritet', 'priority', 'Otvori Visoki prioritet i označi jedan zadatak'],
];

const setMap = { M1: { F:1,C:2,A:3 }, M2: { F:2,C:3,A:1 }, M3: { F:3,C:1,A:2 } };

const sets = {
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

  function Landing({participant,setParticipant,consent,setConsent,begin,resume,reset,openAdmin}) {
    return (
      <main className="landing">
        <section className="landing-card">
          <span className="kicker">HCI istraživanje</span>
          <h1>Day Planner</h1>
          <p className="lead">Ispitni sustav za usporedbu korisničkog sučelja.</p>
          <label className="field">Šifra ispitanika
            <input value={participant} onChange={e=>setParticipant(e.target.value)} placeholder="P01–P12" autoFocus />
          </label>
          <label className="consent"><input type="checkbox" checked={consent} onChange={e=>setConsent(e.target.checked)} />
            <span>Čitam i potvrđujem informirani pristanak za sudjelovanje u istraživanju.</span>
          </label>
          <div className="landing-actions">
            <button className="secondary" onClick={resume}>Nastavi prekinutu sesiju</button>
            <button className="primary" onClick={begin} disabled={!participant.trim() || !consent}>Započni</button>
          </div>
          <button className="reset-link" onClick={reset}>Ponovno pokreni eksperiment</button>
          <button className="reset-link" onClick={openAdmin}>Voditeljski izvoz podataka</button>
        </section>
      </main>
    );
  }

  function Demographics({participant,initialData,onSave}) {
    function submit(event) {
      event.preventDefault();
      const data=Object.fromEntries(new FormData(event.currentTarget));
      onSave({
        dob:Number(data.dob),
        spol:data.spol,
        iskustvo:Number(data.iskustvo),
        svakodnevno:data.svakodnevno,
      });
    }
    return <main className="adapt-page"><form className="adapt-card demographics-form" onSubmit={submit}>
      <span className="kicker">Podaci za istraživanje</span><h1>O ispitaniku</h1>
      <p>Unesite samo dob i podatke potrebne za istraživanje. Koristite šifru ispitanika umjesto imena.</p>
      <label>Šifra ispitanika<input value={participant} readOnly /></label>
      <label>Dob<input name="dob" type="number" min="18" max="120" defaultValue={initialData?.dob||''} required /></label>
      <label>Spol<select name="spol" defaultValue={initialData?.spol||''} required><option value="" disabled>Odaberite</option><option value="ženski">Ženski</option><option value="muški">Muški</option><option value="drugo">Drugo</option><option value="bez_odgovora">Ne želim odgovoriti</option></select></label>
      <label>Iskustvo s planerima (1–5)<select name="iskustvo" defaultValue={initialData?.iskustvo||''} required><option value="" disabled>Odaberite</option>{[1,2,3,4,5].map(x=><option key={x} value={x}>{x}</option>)}</select></label>
      <label>Koristite li planer svakodnevno?<select name="svakodnevno" defaultValue={initialData?.svakodnevno||''} required><option value="" disabled>Odaberite</option><option value="da">Da</option><option value="ne">Ne</option></select></label>
      <button className="primary">Nastavi na zagrijavanje</button>
    </form></main>;
  }

  function AdminPanel({participantCount,exports,back}) {
    const [serverFiles,setServerFiles]=useState([]);
    const [serverParticipantCount,setServerParticipantCount]=useState(null);
    const [filesError,setFilesError]=useState('');
    useEffect(()=>{
      requestServer('/api/files')
        .then(result=>{setServerFiles(result.files);setServerParticipantCount(result.participantCount);})
        .catch(error=>{setFilesError(`CSV datoteke na poslužitelju nisu dostupne. (${error.message})`);});
    },[]);
    const buttons=[
      ['Izvezi sudionici_wide.csv',exports[0]],
      ['Izvezi zadaci_long.csv',exports[1]],
      ['Izvezi sus_odgovori.csv',exports[2]],
      ['Izvezi dogadaji.csv',exports[3]],
      ['Izvezi backup.json',exports[4]],
    ];
    return <main className="adapt-page"><section className="adapt-card admin-card">
      <span className="kicker">Voditeljski zaslon</span><h1>Podaci istraživanja</h1>
      <p>Dodijeljena mjesta: {serverParticipantCount ?? participantCount} / 12. Izvezene datoteke sadrže stvarne podatke, osim odvojeno označenog probnog skupa.</p>
      <div className="admin-exports">{buttons.map(([label,action])=><button className="secondary" key={label} onClick={action}>{label}</button>)}</div>
      <h2>CSV datoteke spremljene na poslužitelju</h2>
      <p>Datoteke se automatski ažuriraju nakon spremanja mjerenja.</p>
      {filesError&&<p role="alert">{filesError}</p>}
      <div className="admin-exports">{serverFiles.map(file=><a className="secondary" key={file.name} href={`/api/download/${file.name.split('/').map(encodeURIComponent).join('/')}`}>{file.name} ({file.rows} zapisa)</a>)}</div>
      <button className="trial-button" onClick={exports[5]}>Preuzmi 12 probnih ispitanika (PROBNO)</button>
      <button className="primary" onClick={back}>Povratak</button>
    </section></main>;
  }

  function Warmup({warmStep,setWarmStep,tasks,setTasks,participant,placeInfo,start}) {
    const [name,setName] = useState('');
    function add() {
      setTasks(old=>[...old,{id:Date.now(),title:name||'Zagrijna obveza',category:'Posao',priority:'nizak',due:TODAY,done:false}]);
      setWarmStep(2); setName('');
    }
    return (
      <main className="simple-page warmup-page">
        <section className="study-header">
          <div><span>Pripremna faza</span><h1>Zagrijavanje</h1></div>
          <strong>{participant}</strong>
        </section>
        <section className="warmup-card">
          <aside>
            <span>KORAK {warmStep} OD 3</span>
            {warmStep===1 && <p>Dodajte zadatak. Unesite naziv i pritisnite „Dodaj”.</p>}
            {warmStep===2 && <p>Promijenite naziv zadatka koji ste upravo dodali.</p>}
            {warmStep===3 && <p>Obrišite zadatak iz prethodnog koraka.</p>}
          </aside>
          <div className="warmup-main">
            {warmStep===1 && <div className="warmup-add"><input value={name} onChange={e=>setName(e.target.value)} placeholder="Naziv zadatka" /><button onClick={add}>Dodaj</button></div>}
            {tasks.map(task=>task.title.toLowerCase().includes('zagrij') || warmStep>1 ? (
              <div className="task-line" key={task.id}>
                {warmStep===2 ? <input defaultValue={task.title} onBlur={e=>setTasks(old=>old.map(t=>t.id===task.id?{...t,title:e.target.value}:t))} /> : <strong>{task.title}</strong>}
                {warmStep===2 && <button onClick={()=>setWarmStep(3)}>Potvrdi naziv</button>}
                {warmStep===3 && <button className="danger" onClick={()=>{setTasks(old=>old.filter(t=>t.id!==task.id));start();}}>Obriši</button>}
              </div>
            ):null)}
            {warmStep===1 && tasks.length===0 && <p className="empty">Zadatci će se prikazati ovdje.</p>}
          </div>
        </section>
      </main>
    );
  }

  function WarmupReady({tasks,setTasks,warmStep,setWarmStep,finish}) {
    return (
      <main className="simple-page warmup-page">
        <section className="warmup-card">
          <aside><span>ZAGRIJAVANJE</span><p>Dodavanje, uređivanje i brisanje su uspješno odrađeni.</p></aside>
          <div className="warmup-main"><button className="primary" onClick={finish}>Nastavi na prvo sučelje</button></div>
        </section>
      </main>
    );
  }

  function AdaptScreen({variant,counts,customChoice,setCustomChoice,finish}) {
    if (variant==='C') {
      const widgets=[['calendar','Kalendar'],['priority','Visoki prioritet'],['deadlines','Rokovi'],['statistics','Statistika']];
      return (
        <main className="adapt-page">
          <section className="adapt-card">
            <span className="kicker">Prilagodba</span><h1>Odaberite točno 2 widgeta</h1>
            <div className="widget-options">
              {widgets.map(([id,label])=><label key={id} className={customChoice.includes(id)?'selected':''}>
                <input type="checkbox" checked={customChoice.includes(id)} onChange={e=>{
                  if(e.target.checked && customChoice.length<2) setCustomChoice([...customChoice,id]);
                  if(!e.target.checked) setCustomChoice(customChoice.filter(x=>x!==id));
                }}/><span>{label}</span>
              </label>)}
            </div>
            <button className="primary" disabled={customChoice.length!==2} onClick={()=>finish(customChoice)}>Potvrdi izgled</button>
          </section>
        </main>
      );
    }
    if (variant==='A') {
      const order=['calendar','priority','deadlines','statistics'];
      const sorted=[...order].sort((a,b)=>counts[b]-counts[a]);
      return (
        <main className="adapt-page">
          <section className="adapt-card"><span className="kicker">Početni zaslon</span><h1>Odabrani pregledi za vaš početni zaslon</h1>
            <div className="adapt-widgets">{sorted.slice(0,2).map(id=><div key={id}><strong>{({calendar:'Kalendar',priority:'Visoki prioritet',deadlines:'Rokovi',statistics:'Statistika'})[id]}</strong><span>{counts[id]} otvaranja</span></div>)}</div>
            <button className="primary" onClick={()=>finish(sorted.slice(0,2))}>Nastavi</button>
          </section>
        </main>
      );
    }
    return <main className="adapt-page"><section className="adapt-card"><h1>Početni zaslon</h1><p>Kalendar i statistika su unaprijed postavljeni.</p><button className="primary" onClick={()=>finish([])}>Nastavi</button></section></main>;
  }

  function ExperimentLayout(props) {
    const {variant,setView,view,tasks,participant,placeInfo,intro, introStep, markIntroElement,taskKind,taskActive,taskResult,remaining,startTask,toggleTask,openTaskModal,deleteTask,selectedDay,setSelectedDay,widgets=[],complexAnswer,setComplexAnswer,submitComplexAnswer,filter,setFilter,setNo} = props;
    const s = sets[setNo];
    const nav=[['dashboard','Dashboard','dashboard'],['tasks','Zadaci','tasks'],['calendar','Kalendar','calendar'],['deadlines','Rokovi','deadlines'],['priority','Visoki prioritet','priority'],['statistics','Statistika','statistics']];
    const instruction = taskKind==='simple'
      ? `Označite zadatak visokog prioriteta "${s?.A}" kao izvršen.`
      : `1. U kalendaru pronađite obveze za ${s?.dayLabel}.\n2. Obvezu visokog prioriteta "${s?.B}" prebacite na ponedjeljak 18. 1.\n3. Dodajte zadatak "${s?.C}": kategorija Faks, visoki prioritet, rok 18. 1.\n4. Upišite koliko je zadataka izvršeno ovaj tjedan.`;
    return (
      <main className="experiment-shell">
        <aside className="sidebar">
          <div className="brand"><span>✓</span><strong>Day<span>Planner</span></strong></div>
          <nav>{nav.map(([id,label,icon])=><button key={id} className={view===id?'active':''} onClick={()=>setView(id)}><Icon name={icon}/><span>{label}</span></button>)}</nav>
          <div className="variant-label">Sučelje {props.variantIndex+1}</div>
        </aside>
        <section className="workspace">
          <header className="topbar">
            <div><span>Ponedjeljak, 11. 1. 2027.</span><h1>{view==='dashboard'?'Dashboard':nav.find(n=>n[0]==view)?.[1]}</h1></div>
            {screenNoForProps(props)!=='intro' && <button className="primary" onClick={()=>openTaskModal()}>+ Novi zadatak</button>}
          </header>
          {taskActive && <aside className="task-instruction"><div><span>{taskKind==='simple'?'JEDnostavni zadatak':'SLOŽENI ZADATAK'}</span><strong>{remaining/1000 | 0}s</strong></div><p style={{whiteSpace:'pre-line'}}>{instruction}</p>
            {taskKind==='complex' && <form onSubmit={submitComplexAnswer}><label>Koliko je zadataka izvršeno ovaj tjedan?<input type="number" value={complexAnswer} onChange={e=>setComplexAnswer(e.target.value)} /></label><button className="primary">Potvrdi odgovor</button></form>}
          </aside>}
          {intro && <aside className="intro-instruction"><span>UPOZNAVANJE {introStep+1}/8</span><p>{introSteps[ introStep ]?.[2]}</p></aside>}
          <div className="workspace-content">
            {view==='dashboard' && <Dashboard tasks={tasks} widgets={widgets} toggleTask={toggleTask} openTaskModal={openTaskModal} setView={setView} intro={intro} introStep={introStep} markIntroElement={markIntroElement} setNo={setNo} variant={variant}/>}
            {view==='tasks' && <TasksView tasks={tasks} toggleTask={toggleTask} openTaskModal={openTaskModal} deleteTask={deleteTask} filter={filter} setFilter={setFilter}/>}
            {view==='calendar' && <CalendarView tasks={tasks} selectedDay={selectedDay} setSelectedDay={setSelectedDay} openTaskModal={openTaskModal} toggleTask={toggleTask} intro={intro} introStep={introStep} markIntroElement={markIntroElement}/>}
            {view==='priority' && <PriorityView tasks={tasks} toggleTask={toggleTask} intro={intro} introStep={introStep} markIntroElement={markIntroElement}/>}
            {view==='deadlines' && <DeadlinesView tasks={tasks} openTaskModal={openTaskModal} intro={intro} introStep={introStep} markIntroElement={markIntroElement}/>}
            {view==='statistics' && <StatisticsView tasks={tasks} setNo={setNo} intro={intro} introStep={introStep} markIntroElement={markIntroElement}/>}
          </div>
        </section>
        {taskKind && !taskActive && taskResult && !intro && <aside className="start-panel">
          <button className="primary" onClick={()=>startTask(taskKind)}>Start</button>
        </aside>}
        {taskKind && !taskActive && !taskResult && <aside className="start-panel"><button className="primary" onClick={()=>startTask(taskKind)}>Start</button></aside>}
      </main>
    );
  }

  function screenNoForProps(props){ return props.intro?'intro':'task'; }

  function introStepsLocalStep(props) { return props.introStep; }

  function Dashboard({tasks,widgets,toggleTask,openTaskModal,setView,intro,introStep,markIntroElement,setNo,variant}) {
    const today=tasks.filter(t=>t.due===TODAY);
    const done=today.filter(t=>t.done).length;
    const pct=today.length?Math.round(done/today.length*100):0;
    return (
      <div className="dashboard">
        <section className="quick-card">
          <div><span>Brzo dodavanje</span><small>Dodaj zadatak za danas</small></div>
          <button className="primary" onClick={()=>openTaskModal()}>+ Novi zadatak</button>
        </section>
        <section className="fixed-grid">
          <div className="fixed-card">
            <span className="card-kicker">Današnji zadaci</span>
            <h2>Danas</h2>
            {today.map(task=><TaskLine key={task.id} task={task} toggleTask={toggleTask} openTaskModal={openTaskModal}/>)}
          </div>
          <div className="fixed-card progress-card">
            <span className="card-kicker">Dnevni napredak</span>
            <div className="progress-ring" style={{'--pct':`${pct*3.6}deg`}}><strong>{pct}%</strong><span>{done}/{today.length}</span></div>
          </div>
        </section>
        <section className="widget-grid">
          {widgets.map((id,index)=><Widget key={id} id={id} index={index} tasks={tasks} toggleTask={toggleTask} openTaskModal={openTaskModal} setView={setView} setNo={setNo} variant={variant}/>)}
        </section>
        {intro && introStep===5 && <button className="marked-action" onClick={()=>markIntroElement('statistics')}>Označena karta statistike</button>}
      </div>
    );
  }

  function Widget({id,index,tasks,toggleTask,openTaskModal,setView,setNo,variant}) {
    if(id==='calendar') return (
      <section className="widget"><div className="widget-head"><div><span className="card-kicker">Widget {index+1}</span><h2>Kalendar</h2></div><button onClick={()=>setView('calendar')}>Otvori</button></div><MiniCalendar tasks={tasks}/></section>
    );
    if(id==='deadlines') return (
      <section className="widget"><div className="widget-head"><div><span className="card-kicker">Widget {index+1}</span><h2>Rokovi</h2></div><button onClick={()=>setView('deadlines')}>Otvori</button></div>
        {tasks.filter(t=>t.due>=TODAY&&t.due<=`2027-01-18`).sort((a,b)=>a.due.localeCompare(b.due)).slice(0,5).map(t=><TaskLine key={t.id} task={t} toggleTask={toggleTask} openTaskModal={openTaskModal}/>)}
      </section>
    );
    if(id==='priority') return (
      <section className="widget"><div className="widget-head"><div><span className="card-kicker">Widget {index+1}</span><h2>Visoki prioritet</h2></div><button onClick={()=>setView('priority')}>Otvori</button></div>
        {tasks.filter(t=>t.priority==='visoki'&&!t.done).map(t=><TaskLine key={t.id} task={t} toggleTask={toggleTask} openTaskModal={openTaskModal}/>)}
      </section>
    );
    const s=sets[setNo];
    const done=tasks.filter(t=>t.done).length;
    return <section className="widget"><div className="widget-head"><div><span className="card-kicker">Widget {index+1}</span><h2>Statistika</h2></div><button onClick={()=>setView('statistics')}>Otvori</button></div><div className="stats-widget"><strong>{done}</strong><span>izvršenih zadataka ovaj tjedan</span><b>{tasks.length?Math.round(done/tasks.length*100):0}% napretka</b></div></section>;
  }

  function MiniCalendar({tasks}) {
    const days=['11','12','13','14','15','16','17'];
    return <div className="week-calendar">{days.map((day,i)=><button key={day} className={i===0?'today':''}><strong>{day}</strong><span>{['P','U','S','Č','P','S','N'][i]}</span>{tasks.filter(t=>t.due===`2027-01-${day}`).length>0&&<i/>}</button>)}</div>;
  }

  function TaskLine({task,toggleTask,openTaskModal}) {
    return <div className={`task-line ${task.done?'done':''}`}><button className="check" onClick={()=>toggleTask(task.id)}>{task.done?'✓':''}</button><button className="task-name" onClick={()=>openTaskModal(task)}><strong>{task.title}</strong><span>{task.category} · {task.due}</span></button><span className={`priority ${task.priority}`}>{task.priority}</span></div>;
  }

  function TasksView({tasks,toggleTask,openTaskModal,deleteTask,filter,setFilter}) {
    let rows=tasks.filter(t=>(filter.category==='Sve'||t.category===filter.category)&&(filter.priority==='Sve'||t.priority===filter.priority));
    if(filter.sort==='Prioritet'){const rank={visoki:0,srednji:1,nizak:2};rows=[...rows].sort((a,b)=>rank[a.priority]-rank[b.priority]);}
    else rows=[...rows].sort((a,b)=>a.due.localeCompare(b.due));
    return <section className="card-page"><div className="toolbar">
      <select value={filter.category} onChange={e=>setFilter({...filter,category:e.target.value})}><option>Sve</option><option>Faks</option><option>Posao</option><option>Privatno</option></select>
      <select value={filter.priority} onChange={e=>setFilter({...filter,priority:e.target.value})}><option>Sve</option><option>nizak</option><option>srednji</option><option>visoki</option></select>
      <select value={filter.sort} onChange={e=>setFilter({...filter,sort:e.target.value})}><option>Rok</option><option>Prioritet</option></select>
    </div>{rows.map(task=><div className="task-line" key={task.id}><button className="check" onClick={()=>toggleTask(task.id)}>{task.done?'✓':''}</button><button className="task-name" onClick={()=>openTaskModal(task)}><strong>{task.title}</strong><span>{task.category} · {task.due}</span></button><span className={`priority ${task.priority}`}>{task.priority}</span><button className="delete-small" onClick={()=>deleteTask(task.id)}>Obriši</button></div>)}</section>;
  }

  function CalendarView({tasks,selectedDay,setSelectedDay,openTaskModal,toggleTask,intro,introStep,markIntroElement}) {
    const monthDays=31;
    const offsets=[null,null,null,null,null,'1'];
    const start=[null,null,null,null,null,null];
    return <section className="calendar-page"><div className="month-head"><button>‹</button><h2>siječanj 2027.</h2><button>›</button></div><div className="calendar-grid">
      {['P','U','S','Č','P','S','N'].map((day,index)=><span className="weekday" key={`${day}-${index}`}>{day}</span>)}
      {Array.from({length:31},(_,i)=>i+1).map(day=>{
        const iso=`2027-01-${String(day).padStart(2,'0')}`;
        return <button key={day} className={`day ${selectedDay===iso?'selected':''} ${iso===TODAY?'today':''}`} onClick={()=>setSelectedDay(iso)}><strong>{day}</strong>{tasks.filter(t=>t.due===iso).slice(0,2).map(t=><span key={t.id}>{t.title}</span>)}</button>;
      })}
    </div><div className="agenda"><h3>Zadaci {selectedDay}</h3>{tasks.filter(t=>t.due===selectedDay).map(t=><TaskLine key={t.id} task={t} toggleTask={toggleTask} openTaskModal={openTaskModal}/>)}</div>
    {intro && introSteps[introStep]?.[1]==='calendar' && <button className="marked-action" onClick={()=>markIntroElement('calendar')}>Označeni dan</button>}
    </section>;
  }

  function PriorityView({tasks,toggleTask,intro,introStep,markIntroElement}) {
    return <section className="card-page"><h2>Zadaci visokog prioriteta</h2>{tasks.filter(t=>t.priority==='visoki'&&!t.done).map(t=><TaskLine key={t.id} task={t} toggleTask={toggleTask} />)}
    {intro && introSteps[introStep]?.[1]==='priority' && <button className="marked-action" onClick={()=>markIntroElement('priority')}>Označeni zadatak</button>}
    </section>;
  }

  function DeadlinesView({tasks,openTaskModal,intro,introStep,markIntroElement}) {
    return <section className="card-page"><h2>Nadolazeći zadaci</h2>{tasks.filter(t=>t.due>=TODAY&&t.due<= '2027-01-18').sort((a,b)=>a.due.localeCompare(b.due)).map(t=><div className="deadline-line" key={t.id}><time>{t.due}</time><button onClick={()=>openTaskModal(t)}>{t.title}</button></div>)}
    {intro && introSteps[introStep]?.[1]==='deadlines' && <button className="marked-action" onClick={()=>markIntroElement('deadlines')}>Označeni zadatak</button>}
    </section>;
  }

  function StatisticsView({tasks,setNo,intro,introStep,markIntroElement}) {
    const done=tasks.filter(t=>t.done).length;
    return <section className="statistics-page"><div className="stat-card"><span>Izvršeno ovaj tjedan</span><strong>{done}</strong></div><div className="stat-card"><span>Napredak</span><strong>{tasks.length?Math.round(done/tasks.length*100):0}%</strong></div>
    {intro && introSteps[introStep]?.[1]==='statistics' && <button className="marked-action" onClick={()=>markIntroElement('statistics')}>Označena karta</button>}
    </section>;
  }

  function TaskModal({modal,setModal,saveTask,deleteTask}) {
    const task=modal.task;
    return <div className="modal-backdrop" onMouseDown={e=>e.target===e.currentTarget&&setModal(null)}><form className="modal" onSubmit={saveTask}>
      <button type="button" className="modal-close" onClick={()=>setModal(null)}>×</button>
      <span className="kicker">{task?'Uredi zadatak':'Novi zadatak'}</span><h2>{task?'Uredi obvezu':'Dodaj obvezu'}</h2>
      <label>Naziv<input name="title" defaultValue={task?.title||''} required /></label>
      <div className="form-grid"><label>Kategorija<select name="category" defaultValue={task?.category||'Faks'}><option>Faks</option><option>Posao</option><option>Privatno</option></select></label>
      <label>Prioritet<select name="priority" defaultValue={task?.priority||'srednji'}><option>nizak</option><option>srednji</option><option>visoki</option></select></label>
      <label>Rok<input name="due" type="date" defaultValue={task?.due||TODAY} required /></label></div>
      {task&&<button type="button" className="delete-link" onClick={()=>{deleteTask(task.id);setModal(null)}}>Obriši zadatak</button>}
      <div className="modal-actions"><button type="button" className="secondary" onClick={()=>setModal(null)}>Odustani</button><button className="primary">{task?'Spremi':'Dodaj zadatak'}</button></div>
    </form></div>;
  }

  function TaskResult({taskResult,next}) {
    return <main className="result-page"><section className="result-card"><span className={taskResult?.success?'success':'failure'}>{taskResult?.success?'USPJEŠNO':'NIJE USPJEŠNO'}</span><h1>{taskResult?.success?'Zadatak je završen':'Zadatak je prekinut'}</h1>
      {taskResult?.row&&<div className="result-metrics"><div><span>Vrijeme</span><strong>{Number(taskResult.row.vrijeme_s).toFixed(1)} s</strong></div><div><span>Klikovi</span><strong>{taskResult.row.klikovi}</strong></div><div><span>Pogreške</span><strong>{taskResult.row.pogreske}</strong></div></div>}
      <button className="primary" onClick={next}>Nastavi</button>
    </section></main>;
  }

  function SusWaiting({variant}) {
    return <main className="result-page"><section className="result-card"><span className="kicker">SUS upitnik</span><h1>Upitnik je otvoren u zasebnoj kartici</h1><p>Isključivo odgovore dovršite u toj kartici. Nakon izvoza podataka vratite se na ovu stranicu.</p></section></main>;
  }

  function SusDone({next}) {
    return <main className="result-page"><section className="result-card"><span className="success">SPREMLjeno</span><h1>SUS upitnik je dovršen</h1><button className="primary" onClick={next}>Nastavi</button></section></main>;
  }

  function ResumeSus({onContinue}) {
    return <main className="result-page"><section className="result-card"><span className="kicker">Nastavak sesije</span><h1>Preostao je SUS upitnik za ovo sučelje</h1><button className="primary" onClick={onContinue}>Otvori SUS upitnik</button></section></main>;
  }

  function NextScreen({position,continueNext}) {
    return <main className="result-page"><section className="result-card"><span className="kicker">Završeno za trenutno sučelje</span><h1>Sučelje {position}</h1><button className="primary" onClick={continueNext}>Nastavi na sljedeće sučelje</button></section></main>;
  }

  function dashboardSvgImage(widgetIds) {
    const labels={calendar:'Kalendar',deadlines:'Rokovi',priority:'Visoki prioritet',statistics:'Statistika'};
    const widgets=widgetIds||['calendar','statistics'];
    const widgetText=widgets.map((id,index)=>`<rect x="${16+(index%2)*159}" y="${168+Math.floor(index/2)*94}" width="145" height="82" rx="8" fill="#ffffff" stroke="#e5ebe6"/><text x="${27+(index%2)*159}" y="${193+Math.floor(index/2)*94}" font-size="12" font-family="Arial" fill="#253238">${labels[id]||'Widget'}</text>`).join('');
    const svg=`<svg xmlns="http://www.w3.org/2000/svg" width="340" height="360" viewBox="0 0 340 360"><rect width="340" height="360" rx="14" fill="#f5f7f4"/><rect x="14" y="14" width="312" height="34" rx="7" fill="#ffffff" stroke="#e5ebe6"/><text x="25" y="36" font-size="14" font-family="Arial" fill="#253238">Dashboard</text><rect x="16" y="62" width="194" height="88" rx="8" fill="#ffffff" stroke="#e5ebe6"/><text x="27" y="85" font-size="12" font-family="Arial" fill="#253238">Današnji zadaci</text><text x="27" y="111" font-size="11" font-family="Arial" fill="#738079">Zadatak · Faks · 11. 1.</text><rect x="220" y="62" width="106" height="88" rx="8" fill="#ffffff" stroke="#e5ebe6"/><text x="231" y="85" font-size="11" font-family="Arial" fill="#253238">Napredak</text><circle cx="273" cy="113" r="20" fill="none" stroke="#7fa48d" stroke-width="7"/><text x="261" y="117" font-size="10" font-family="Arial" fill="#253238">50%</text><rect x="16" y="157" width="312" height="32" rx="7" fill="#edf2ed"/><text x="27" y="178" font-size="12" font-family="Arial" fill="#253238">Brzo dodavanje</text>${widgetText}</svg>`;
    return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
  }

  function FinalScreen({placeInfo,participant,shots,rank,setRank,comment,setComment,saveRanking,rankingSaved,back}) {
    const labels=['Sučelje 1','Sučelje 2','Sučelje 3'];
    function setRankValue(index,value){setRank(old=>old.map((x,i)=>i===index?value:x));}
    return <main className="final-page"><header><span>Istraživačka sesija</span><h1>Završni rangiranje</h1></header>
      <section className="ranking-grid">{[1,2,3].map((n,i)=>{
        const code=rank[i]?placeInfo.order[Number(rank[i])-1]:null;
        const widgets=code?(shots[code]?.widgets||(code==='F'?['calendar','statistics']:[])):null;
        return <div className="rank-card" key={n}><h2>{n}. mjesto</h2>{widgets?<img className="dashboard-shot" src={dashboardSvgImage(widgets)} alt={`Dashboard ${labels[Number(rank[i])-1]}`} />:<div className="shot-placeholder">Odaberite sučelje za prikaz Dashboarda</div>}<select value={rank[i]} onChange={e=>setRankValue(i,e.target.value)}><option value="">Odaberi sučelje</option>{labels.map((label,j)=><option key={label} value={String(j+1)}>{label}</option>)}</select></div>;
      })}</section>
      <label className="comment">Komentar<textarea value={comment} onChange={e=>setComment(e.target.value)} /></label>
      <div className="final-actions"><button className="secondary" onClick={back}>Povratak voditelju</button><button className="primary" onClick={saveRanking}>{rankingSaved?'Rangiranje spremljeno':'Spremi rangiranje'}</button></div>
    </main>;
  }

  const root=createRoot(document.getElementById('root'));
  root.render(<App />);
  if(import.meta.hot) import.meta.hot.dispose(()=>root.unmount());

function makeTasks(setNo) {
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
    let category = i === 0 || i === 1 ? 'Faks' : categories[i % 3];
    let priority = i <= 1 ? 'visoki' : priorities[i % 3];
    if (i===2) priority='srednji';
    if (i===3) priority='nizak';
    return { id:i+1, title, category, priority, due, done:i>=2 && i<2+s.completed };
  });
}

function readJson(key, fallback) {
  try { return JSON.parse(localStorage.getItem(key)) ?? fallback; } catch { return fallback; }
}

function saveJson(key, value) { localStorage.setItem(key, JSON.stringify(value)); }

async function requestServer(path, payload) {
  const response = await fetch(path, {
    method:payload === undefined ? 'GET' : 'POST',
    headers:payload === undefined ? undefined : { 'content-type':'application/json' },
    body:payload === undefined ? undefined : JSON.stringify(payload),
  });
  const result = await response.json();
  if (!response.ok) throw new Error(result.error || `HTTP ${response.status}`);
  return result;
}

function csvEscape(value) {
  const text = String(value ?? '');
  return /[",;\n]/.test(text) ? `"${text.replaceAll('"','""')}"` : text;
}

function downloadCsv(filename, rows) {
  const csv = rows.map(row => row.map(csvEscape).join(',')).join('\n');
  const blob = new Blob(['\uFEFF' + csv], { type:'text/csv;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.click();
  URL.revokeObjectURL(url);
}

function Icon({name}) {
  const paths = {
    dashboard:'<rect x="3" y="3" width="7" height="7" rx="2"/><rect x="14" y="3" width="7" height="7" rx="2"/><rect x="3" y="14" width="7" height="7" rx="2"/><rect x="14" y="14" width="7" height="7" rx="2"/>',
    tasks:'<circle cx="12" cy="12" r="9"/><path d="m8 12 2.5 2.5L16 9"/>',
    calendar:'<rect x="3" y="5" width="18" height="16" rx="3"/><path d="M8 3v4M16 3v4M3 10h18"/>',
    deadlines:'<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
    priority:'<path d="M12 3l3 6 6 .9-4.5 4.4 1 6.2-5.5-2.9-5.5 2.9 1-6.2L3 9.9l6-.9Z"/>',
    statistics:'<path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/>',
  };
  return <svg viewBox="0 0 24 24" aria-hidden="true" dangerouslySetInnerHTML={{__html:paths[name] || paths.dashboard}} />;
}

function App() {
  const [screen,setScreen] = useState('landing');
  const [participant,setParticipant] = useState('');
  const [consent,setConsent] = useState(false);
  const [demographics,setDemographics] = useState(readJson(`${STORAGE}-participants`, {}));
  const [placeInfo,setPlaceInfo] = useState(null);
  const [variantIndex,setVariantIndex] = useState(0);
  const [variant,setVariant] = useState('F');
  const [setNo,setSetNo] = useState(1);
  const [tasks,setTasks] = useState([]);
  const [view,setView] = useState('dashboard');
  const [introStep,setIntroStep] = useState(0);
  const [visitCounts,setVisitCounts] = useState({ calendar:0,priority:0,deadlines:0,statistics:0 });
  const [widgets,setWidgets] = useState(['calendar','statistics']);
  const [customChoice,setCustomChoice] = useState(['calendar','statistics']);
  const [warmStep,setWarmStep] = useState(1);
  const [taskKind,setTaskKind] = useState(null);
  const [taskActive,setTaskActive] = useState(false);
  const [taskResult,setTaskResult] = useState(null);
  const [taskRows,setTaskRows] = useState(readJson(`${STORAGE}-rows`, []));
  const [susRows,setSusRows] = useState(readJson(`${STORAGE}-sus`, []));
  const [eventRows,setEventRows] = useState(readJson(`${STORAGE}-events`, []));
  const [rankingRows,setRankingRows] = useState(readJson(`${STORAGE}-rankings`, []));
  const [sessionValid,setSessionValid] = useState(true);
  const [sessionNote,setSessionNote] = useState('');
  const [susAnswers,setSusAnswers] = useState(null);
  const [startTime,setStartTime] = useState(0);
  const [startIso,setStartIso] = useState('');
  const [clicks,setClicks] = useState(0);
  const [errors,setErrors] = useState(0);
  const clicksRef=useRef(0);
  const errorsRef=useRef(0);
  const [remaining,setRemaining] = useState(0);
  const [complexMoved,setComplexMoved] = useState(false);
  const [complexAdded,setComplexAdded] = useState(false);
  const [complexAnswer,setComplexAnswer] = useState('');
  const [modal,setModal] = useState(null);
  const [selectedDay,setSelectedDay] = useState(TODAY);
  const [filter,setFilter] = useState({category:'Sve',priority:'Sve',sort:'Rok'});
  const [rank,setRank] = useState(['','','']);
  const [comment,setComment] = useState('');
  const [rankingSaved,setRankingSaved] = useState(false);
  const [dashboardShots,setDashboardShots] = useState(readJson(`${STORAGE}-shots`, {}));
  const [syncError,setSyncError] = useState('');
  const pendingSync = useRef(readJson(`${STORAGE}-pending-sync`, []));
  const syncRunning = useRef(false);

  const placeByParticipant = useMemo(() => readJson(`${STORAGE}-assignments`, {}), [screen]);

  async function flushPendingSync() {
    if (syncRunning.current) return;
    syncRunning.current = true;
    try {
      while (pendingSync.current.length) {
        const [item] = pendingSync.current;
        try {
          await requestServer(item.path,item.payload);
          pendingSync.current = pendingSync.current.filter(pending => pending.id !== item.id);
          saveJson(`${STORAGE}-pending-sync`,pendingSync.current);
          setSyncError('');
        } catch (error) {
          console.error('Study data could not be synced:',error);
          setSyncError(`Podaci se trenutačno ne mogu spremiti na poslužitelj. Ostali su sačuvani u ovom pregledniku i čekaju sinkronizaciju. (${error.message})`);
          return;
        }
      }
    } finally {
      syncRunning.current = false;
    }
  }

  function persistServer(path,payload) {
    const item = { id:crypto.randomUUID(),path,payload };
    pendingSync.current = [...pendingSync.current,item];
    saveJson(`${STORAGE}-pending-sync`,pendingSync.current);
    void flushPendingSync();
  }

  useEffect(() => {
    const snapshot = {
      assignments:readJson(`${STORAGE}-assignments`,{}),
      participants:readJson(`${STORAGE}-participants`,{}),
      tasks:readJson(`${STORAGE}-rows`,[]),
      sus:readJson(`${STORAGE}-sus`,[]),
      events:readJson(`${STORAGE}-events`,[]),
      rankings:readJson(`${STORAGE}-rankings`,[]),
    };
    const hasOldData = Object.keys(snapshot.assignments).length || snapshot.tasks.length
      || snapshot.sus.length || snapshot.events.length || snapshot.rankings.length;
    if (hasOldData) persistServer('/api/import',snapshot);
    else void flushPendingSync();
    window.addEventListener('online',flushPendingSync);
    const retryTimer = window.setInterval(flushPendingSync,15000);
    return () => {
      window.removeEventListener('online',flushPendingSync);
      window.clearInterval(retryTimer);
    };
  }, []);

  function recordEvent(action, element='', error=false) {
    const row = {
      event_id:crypto.randomUUID(),
      pid: participant,
      sucelje: variant,
      faza: screen,
      zadatak: taskKind === 'simple' ? 'J' : taskKind === 'complex' ? 'S' : '',
      vrijeme_ms: taskActive ? Math.round(performance.now()-startTime) : '',
      akcija: action,
      element,
      pogreska: error ? 1 : 0,
      at: new Date().toISOString(),
    };
    setEventRows(old => {
      const next = [...old,row];
      saveJson(`${STORAGE}-events`,next);
      return next;
    });
    persistServer('/api/events',row);
  }

  useEffect(() => {
    if (!taskActive) return;
    const limit = taskKind === 'simple' ? 30000 : 180000;
    const timer = setInterval(() => {
      const elapsed = performance.now() - startTime;
      setRemaining(Math.max(0, limit - elapsed));
      if (elapsed >= limit) finishTask(false, 'timeout');
    }, 100);
    return () => clearInterval(timer);
  }, [taskActive, taskKind, startTime]);

  useEffect(() => {
    if (screen === 'sus') {
      const timer = setInterval(() => {
        const result = readJson(`${STORAGE}-current-sus`, null);
        if (result && result.participant === participant && result.variant === variant && String(result.set) === String(setNo)) {
          setSusAnswers(result.answers);
          setSusRows(old => {
            const next = [...old.filter(r => !(r.participant === participant && r.variant === variant)), result];
            saveJson(`${STORAGE}-sus`, next);
            return next;
          });
          localStorage.removeItem(`${STORAGE}-current-sus`);
          setScreen('afterSus');
          clearInterval(timer);
        }
      }, 300);
      return () => clearInterval(timer);
    }
  }, [screen, variant, participant]);

  async function getAssignment(code) {
    const assignment = await requestServer('/api/assignment',{pid:code});
    const info = { ...assignment, order:assignment.order };
    const assignments = readJson(`${STORAGE}-assignments`,{});
    saveJson(`${STORAGE}-assignments`,{...assignments,[code]:info});
    return info;
  }

  async function begin() {
    if (!participant.trim() || !consent) return;
    if (!/^P(0[1-9]|1[0-2])$/.test(participant.trim())) {
      alert('Unesite šifru ispitanika u formatu P01–P12.');
      return;
    }
    const code = participant.trim();
    setParticipant(code);
    try {
      const info = await getAssignment(code);
      setPlaceInfo(info);
      setScreen('demographics');
    } catch (error) {
      setSyncError(`Nije moguće dodijeliti ispitanika: ${error.message}`);
    }
  }

  async function resume() {
    const code = participant.trim();
    if (!/^P(0[1-9]|1[0-2])$/.test(code)) { alert('Unesite šifru ispitanika u formatu P01–P12.'); return; }
    try {
      const study = await requestServer(`/api/study?pid=${encodeURIComponent(code)}`);
      if (study.ranking) {
        setSyncError('Ova sesija je već dovršena. Za novog ispitanika unesite sljedeću šifru.');
        return;
      }
      const info = study.assignment;
      const assignments = readJson(`${STORAGE}-assignments`,{});
      saveJson(`${STORAGE}-assignments`,{...assignments,[code]:{...info,order:info.order}});
      setPlaceInfo({...info,order:info.order});
      setParticipant(code);
      setConsent(true);
      const savedDemo = study.participant?.dob ? {
        dob:Number(study.participant.dob),
        spol:study.participant.spol,
        iskustvo:Number(study.participant.iskustvo),
        svakodnevno:study.participant.svakodnevno,
      } : demographics[code];
      if (savedDemo) {
        const nextDemographics={...demographics,[code]:savedDemo};
        setDemographics(nextDemographics);
        saveJson(`${STORAGE}-participants`,nextDemographics);
      }
      const allTasks=[
        ...readJson(`${STORAGE}-rows`,[]).filter(row=>row.pid!==code),
        ...study.tasks,
      ];
      const allSus=[
        ...readJson(`${STORAGE}-sus`,[]).filter(row=>row.participant!==code),
        ...study.sus.map(row=>({
          ...row,
          answers:Array.from({length:10},(_,index)=>Number(row[`q${index+1}`])),
          susScore:Number(row.susScore),
        })),
      ];
      setTaskRows(allTasks);
      saveJson(`${STORAGE}-rows`,allTasks);
      setSusRows(allSus);
      saveJson(`${STORAGE}-sus`,allSus);
      setRank(['','','']);
      setComment('');
      setRankingSaved(false);
      if (!savedDemo) {
        setScreen('demographics');
        return;
      }
      if (!allTasks.some(row=>row.pid===code)) {
        setScreen('warmup');
        return;
      }
      for (let index=0;index<info.order.length;index++) {
        const ui=info.order[index];
        const variantTasks=study.tasks.filter(row=>row.sucelje===ui);
        const simple=variantTasks.find(row=>row.slozenost==='J');
        const complex=variantTasks.find(row=>row.slozenost==='S');
        const hasSus=study.sus.some(row=>row.variant===ui);
        const widgetList=simple?.widgeti ? simple.widgeti.split('+') : null;
        if (!simple) {
          prepareVariant(info,index,'intro');
          return;
        }
        if (!complex) {
          prepareVariant(info,index,'complex',widgetList);
          return;
        }
        if (!hasSus) {
          prepareVariant(info,index,'resumeSus',widgetList);
          return;
        }
      }
      setScreen('final');
    } catch (error) {
      setSyncError(`Nije moguće nastaviti sesiju: ${error.message}`);
    }
  }

  function saveDemographics(formData) {
    const updated = {...demographics,[participant.trim()]:formData};
    setDemographics(updated);
    saveJson(`${STORAGE}-participants`,updated);
    persistServer('/api/participants',{pid:participant.trim(),demographics:formData});
    setScreen('warmup');
  }

  function resetExperiment() {
    localStorage.removeItem(`${STORAGE}-session`);
    localStorage.removeItem(`${STORAGE}-assignments`);
    localStorage.removeItem(`${STORAGE}-shuffle`);
    localStorage.removeItem(`${STORAGE}-rows`);
    localStorage.removeItem(`${STORAGE}-sus`);
    localStorage.removeItem(`${STORAGE}-events`);
    localStorage.removeItem(`${STORAGE}-participants`);
    localStorage.removeItem(`${STORAGE}-rankings`);
    localStorage.removeItem(`${STORAGE}-shots`);
    localStorage.removeItem(`${STORAGE}-current-sus`);
    setParticipant('');
    setConsent(false);
    setPlaceInfo(null);
    setTaskRows([]);
    setSusRows([]);
    setEventRows([]);
    setRankingRows([]);
    setDemographics({});
    setDashboardShots({});
    setRankingSaved(false);
  }

  function startWarmupUI() {
    setVariant('F');
    setSetNo(1);
    setTasks(makeTasks(1));
    setVariantIndex(0);
  }

  function prepareVariant(assignment,index,targetScreen='intro',widgetOverride=null) {
    const variantCode = assignment.order[index];
    const setNumber = setMap[assignment.method][variantCode];
    setPlaceInfo(assignment);
    setVariantIndex(index);
    setVariant(variantCode);
    setSetNo(setNumber);
    setTasks(makeTasks(setNumber));
    setView('dashboard');
    setIntroStep(0);
    setVisitCounts({calendar:0,priority:0,deadlines:0,statistics:0});
    setWidgets(widgetOverride ?? (variantCode === 'F' ? ['calendar','statistics'] : []));
    setCustomChoice(['calendar','statistics']);
    setTaskKind(null);
    setTaskActive(false);
    setTaskResult(null);
    setTaskKind(targetScreen==='complex'?'complex':null);
    setScreen(targetScreen);
  }

  function enterVariant(index) {
    prepareVariant(placeInfo,index);
  }

  function completeIntroAction() {
    setVisitCounts(old => ({...old}));
    setIntroStep(old => {
      const next = old + 1;
      if (next >= introSteps.length) {
        if(variant==='F'){
          setWidgets(['calendar','statistics']);
          setView('dashboard');
          setScreen('simple');
        }else setScreen('adapt');
      }
      return next;
    });
  }

  function openNav(viewName) {
    if (taskActive) {
      const allowed = taskKind === 'simple'
        ? ['dashboard','priority','tasks']
        : ['dashboard','calendar','tasks'];
      if (!allowed.includes(viewName)) addError();
    }
    setView(viewName);
    recordEvent('otvori_pogled',viewName,taskActive && !(['dashboard','priority','tasks'].includes(viewName) && taskKind==='simple') && !(['dashboard','calendar','tasks'].includes(viewName) && taskKind==='complex'));
    if (variant === 'A' && screen === 'intro') {
      const key = viewName === 'priority' ? 'priority' : viewName === 'calendar' ? 'calendar' : viewName === 'deadlines' ? 'deadlines' : viewName === 'statistics' ? 'statistics' : null;
      if (key) setVisitCounts(old => ({...old,[key]:old[key]+1}));
    }
  }

  function onAppClickCapture(event) {
    if (taskActive && !event.target.closest('[data-no-click-count]')) {
      clicksRef.current+=1;
      setClicks(clicksRef.current);
      recordEvent('klik',event.target.closest('button')?.innerText || event.target.tagName);
    }
  }

  function addError() {
    if (taskActive) {
      errorsRef.current+=1;
      setErrors(errorsRef.current);
      recordEvent('klik','pogrešna_radnja',true);
    }
  }

  function markIntroElement(kind) {
    const expected = introSteps[introStep]?.[1];
    if (kind === expected) completeIntroAction();
  }

  function finishAdaptation(choice) {
    let selectedWidgets=choice;
    if (variant === 'C') {
      setWidgets([...choice]);
    } else if (variant === 'A') {
      const sorted = [['calendar','Kalendar'],['priority','Visoki prioritet'],['deadlines','Rokovi'],['statistics','Statistika']]
        .sort((a,b) => visitCounts[b[0]] - visitCounts[a[0]]);
      selectedWidgets=sorted.slice(0,2).map(x=>x[0]);
      setWidgets(selectedWidgets);
    } else {
      setWidgets(['calendar','statistics']);
      selectedWidgets=['calendar','statistics'];
    }
    if(variant!=='F') recordEvent('widget_odabir',selectedWidgets.join('+'));
    setView('dashboard');
    setScreen('simple');
  }

  function startTask(kind) {
    if (taskActive) return;
    setTaskKind(kind);
    setTaskActive(true);
    setTaskResult(null);
    setStartTime(performance.now());
    setStartIso(new Date().toISOString());
    clicksRef.current=0;
    errorsRef.current=0;
    setClicks(0);
    setErrors(0);
    setRemaining(kind === 'simple' ? 30000 : 180000);
    setComplexMoved(false);
    setComplexAdded(false);
    setComplexAnswer('');
    recordEvent('start',kind === 'simple' ? 'J' : 'S');
  }

  function finishTask(success, reason='') {
    if (!taskActive) return;
    const elapsed = Math.max(0,performance.now() - startTime);
    const limit = taskKind === 'simple' ? 30000 : 180000;
    const endedAt = new Date().toISOString();
    const row = {
      pid:participant, place:placeInfo.place, order:placeInfo.order.join(''),
      position:variantIndex+1, sucelje:variant, set:setNo,
      slozenost:taskKind==='simple'?'J':'S', start:startIso, kraj:endedAt,
      vrijeme_s:Number(((success ? elapsed : limit)/1000).toFixed(3)),
      klikovi:clicksRef.current, pogreske:errorsRef.current, uspjeh:success?1:0, isteklo:reason==='timeout'?1:0,
      odgovor:taskKind==='complex'?complexAnswer:'',
      tocan_odgovor:taskKind==='complex'?tasks.filter(t=>t.done).length:'',
      widgeti:(variant==='F'?['calendar','statistics']:widgets).join('+'),
      valjano:sessionValid?1:0, napomena:reason || '',
    };
    setTaskActive(false);
    setTaskResult({success,reason,row});
    setTaskRows(old => {
      const next = [...old.filter(r=>!(r.pid===participant && r.sucelje===variant && r.slozenost===row.slozenost)), row];
      saveJson(`${STORAGE}-rows`,next);
      return next;
    });
    persistServer('/api/tasks',row);
    recordEvent(reason==='timeout'?'isteklo':'kraj',taskKind==='simple'?'J':'S');
    setScreen(taskKind === 'simple' ? 'afterSimple' : 'afterComplex');
  }

  function toggleTask(id) {
    const s = sets[setNo];
    const task = tasks.find(t=>t.id===id);
    if (taskActive && taskKind === 'simple') {
      if (task.title !== s.A) addError();
      recordEvent('oznaci_izvrsen',task.title,task.title!==s.A);
      setTasks(old=>old.map(t=>t.id===id ? {...t,done:!t.done}:t));
      if (task.title === s.A) {
        setTimeout(()=>finishTask(true), 50);
      }
    } else {
      setTasks(old=>old.map(t=>t.id===id ? {...t,done:!t.done}:t));
    }
  }

  function openTaskModal(task=null) {
    setModal({task});
  }

  function saveTask(event) {
    event.preventDefault();
    const data = Object.fromEntries(new FormData(event.currentTarget));
    const s = sets[setNo];
    const task = modal.task;
    if (task) {
      const changed = {...task,...data};
      if (taskActive && taskKind === 'complex') {
        if (task.title === s.B) {
          if (changed.due === '2027-01-18' && changed.priority === 'visoki' && changed.category===task.category && changed.title===task.title) setComplexMoved(true);
          else addError();
        } else addError();
      }
      setTasks(old=>old.map(t=>t.id===task.id ? changed:t));
      recordEvent('spremi',task.title,taskActive && taskKind==='complex' && task.title!==s.B);
    } else {
      if (taskActive && taskKind === 'complex') {
        if (data.title === s.C && data.category === 'Faks' && data.priority === 'visoki' && data.due === '2027-01-18') setComplexAdded(true);
        else addError();
      }
      setTasks(old=>[...old,{id:Date.now(),...data,done:false}]);
      recordEvent('spremi',data.title,taskActive && taskKind==='complex' && data.title!==s.C);
    }
    setModal(null);
  }

  function deleteTask(id) {
    const task=tasks.find(t=>t.id===id);
    if (taskActive && taskKind === 'complex') addError();
    recordEvent('obrisi',task?.title || id,taskActive && taskKind==='complex');
    setTasks(old=>old.filter(t=>t.id!==id));
  }

  function submitComplexAnswer(event) {
    event.preventDefault();
    if (!taskActive) return;
    const s = sets[setNo];
    const count = tasks.filter(t=>t.done&&t.due>='2027-01-11'&&t.due<='2027-01-17').length;
    const correct = count === Number(complexAnswer);
    recordEvent('odgovor',complexAnswer,!correct);
    if (!complexMoved || !complexAdded) addError();
    if (!correct) addError();
    if (complexMoved && complexAdded && correct) finishTask(true);
  }

  function openSus() {
    saveJson(`${STORAGE}-sus-context`, {participant,variant,place:placeInfo.place,set:setNo});
    localStorage.removeItem(`${STORAGE}-current-sus`);
    setScreen('sus');
    window.open(`/sus.html?participant=${encodeURIComponent(participant)}&variant=${encodeURIComponent(variant)}&position=${variantIndex+1}&set=${setNo}`,'sus','noopener');
  }

  function continueAfterSus() {
    setSusAnswers(null);
    setScreen('next');
  }

  function nextVariant() {
    const nextIndex = variantIndex + 1;
    if (nextIndex < 3) enterVariant(nextIndex);
    else setScreen('final');
  }

  function saveShotAndContinue() {
    setDashboardShots(old => {
      const next = {...old,[variant]:{widgets:(variant==='F'?['calendar','statistics']:widgets), variant}};
      saveJson(`${STORAGE}-shots`,next);
      return next;
    });
  }

  function exportTaskCsv() {
    const header=['pid','mjesto','redoslijed','pozicija','sucelje','set','slozenost','start','kraj','vrijeme_s','klikovi','pogreske','uspjeh','isteklo','odgovor','tocan_odgovor','widgeti','valjano','napomena'];
    const rows=[header,...taskRows.map(r=>header.map(key=>r[key]??''))];
    downloadCsv('zadaci_long.csv',rows);
  }

  function exportSusCsv() {
    const header=['pid','sucelje',...Array.from({length:10},(_,i)=>`q${i+1}`),'sus'];
    const rows=[header,...susRows.map(r=>[r.participant,r.variant,...r.answers,r.susScore])];
    downloadCsv('sus_odgovori.csv',rows);
  }

  function getWideHeader() {
    const ids=['F','C','A'];
    const columns=['pid','mjesto','redoslijed','dob','spol','iskustvo','svakodnevno'];
    for (const variantCode of ids) for (const complexity of ['J','S']) columns.push(`t_${variantCode}_${complexity}`);
    for (const variantCode of ids) for (const complexity of ['J','S']) columns.push(`lnt_${variantCode}_${complexity}`);
    for (const metric of ['klik','pog']) for (const variantCode of ids) for (const complexity of ['J','S']) columns.push(`${metric}_${variantCode}_${complexity}`);
    for (const variantCode of ids) for (const complexity of ['J','S']) columns.push(`usp_${variantCode}_${complexity}`);
    for (const variantCode of ids) columns.push(`sus_${variantCode}`);
    for (const variantCode of ids) columns.push(`rang_${variantCode}`);
    for (const variantCode of ids) columns.push(`set_${variantCode}`,`widgeti_${variantCode}`);
    columns.push('lnt_poz1','lnt_poz2','lnt_poz3','komentar','valjano');
    return columns;
  }

  function exportParticipantsWide() {
    const header=getWideHeader();
    const assignments=readJson(`${STORAGE}-assignments`,{});
    const participants=Object.keys(assignments).filter(pid=>rankingRows.some(r=>r.pid===pid));
    const rows=[header];
    for (const pid of participants) {
      const assignment=assignments[pid];
      const demo=demographics[pid]||{};
      const participantTasks=taskRows.filter(r=>r.pid===pid);
      const participantSus=susRows.filter(r=>r.participant===pid);
      const ranking=rankingRows.find(r=>r.pid===pid);
      const values={pid,mjesto:assignment.place,redoslijed:assignment.order.join(''),dob:demo.dob,spol:demo.spol,iskustvo:demo.iskustvo,svakodnevno:demo.svakodnevno,komentar:ranking?.comment||'',valjano:ranking?.valid===false?0:1};
      const variantForPosition=assignment.order;
      for (const variantCode of ['F','C','A']) {
        const rowsForUi=participantTasks.filter(r=>r.sucelje===variantCode);
        for (const complexity of ['J','S']) {
          const task=rowsForUi.find(r=>r.slozenost===complexity);
                const time=task?.vrijeme_s;
          values[`t_${variantCode}_${complexity}`]=time??'';
          values[`lnt_${variantCode}_${complexity}`]=time>0?Math.log(time):'';
          values[`klik_${variantCode}_${complexity}`]=task?.klikovi??'';
          values[`pog_${variantCode}_${complexity}`]=task?.pogreske??'';
          values[`usp_${variantCode}_${complexity}`]=task?.uspjeh??'';
        }
        const sus=participantSus.find(r=>r.variant===variantCode);
        values[`sus_${variantCode}`]=sus?.susScore??'';
        const assignedPosition=assignment.order.indexOf(variantCode);
        const rankedPosition=ranking?.rank?.indexOf(String(assignedPosition+1));
        values[`rang_${variantCode}`]=rankedPosition>=0?rankedPosition+1:'';
        const row=rowsForUi[0];
        values[`set_${variantCode}`]=row?.set??'';
        values[`widgeti_${variantCode}`]=row?.widgeti??'';
      }
      for(let pos=1;pos<=3;pos++){
        const ui=variantForPosition[pos-1];
        const vals=participantTasks.filter(r=>r.sucelje===ui).map(r=>r.vrijeme_s).filter(t=>t>0).map(Math.log);
        values[`lnt_poz${pos}`]=vals.length?vals.reduce((a,b)=>a+b,0)/vals.length:'';
      }
      rows.push(header.map(key=>values[key]??''));
    }
    downloadCsv('sudionici_wide.csv',rows);
  }

  function exportEventsCsv() {
    const header=['pid','sucelje','faza','zadatak','vrijeme_ms','akcija','element','pogreska'];
    downloadCsv('dogadaji.csv',[header,...eventRows.map(r=>header.map(key=>r[key]??''))]);
  }

  function exportBackup() {
    const backup={
      exportedAt:new Date().toISOString(),
      assignments:readJson(`${STORAGE}-assignments`,{}),
      shuffle:readJson(`${STORAGE}-shuffle`,[]),
      participants:demographics,
      tasks:taskRows,
      sus:susRows,
      events:eventRows,
      rankings:rankingRows,
      dashboardShots,
    };
    const link=document.createElement('a');
    const url=URL.createObjectURL(new Blob([JSON.stringify(backup,null,2)],{type:'application/json'}));
    link.href=url;link.download='backup.json';link.click();URL.revokeObjectURL(url);
  }

  function exportTrialData() {
    const header=getWideHeader();
    const rows=[header];
    for(let i=1;i<=12;i++){
      const values={pid:`PROBNO${String(i).padStart(2,'0')}`,mjesto:i,redoslijed:['FCA','FAC','CFA','CAF','AFC','ACF'][((i-1)%6)],dob:20+i%10,spol:i%2?'ženski':'muški',iskustvo:1+i%5,svakodnevno:i%2?'da':'ne',komentar:'PROBNO — izmišljeni podaci',valjano:1};
      for(const ui of ['F','C','A']){
        for(const complexity of ['J','S']){
          const time=complexity==='J'?8+i%7:58+i*2;
          values[`t_${ui}_${complexity}`]=time;
          values[`lnt_${ui}_${complexity}`]=Math.log(time);
          values[`klik_${ui}_${complexity}`]=complexity==='J'?2+i%3:7+i%5;
          values[`pog_${ui}_${complexity}`]=i%3===0?1:0;
          values[`usp_${ui}_${complexity}`]=i%5===0?0:1;
        }
        values[`sus_${ui}`]=60+(i*7+ui.charCodeAt(0))%40;
        values[`rang_${ui}`]=ui==='A'?1:ui==='F'?2:3;
        values[`set_${ui}`]=1+(i+ui.charCodeAt(0))%3;
        values[`widgeti_${ui}`]='kalendar+statistika';
      }
      for(let pos=1;pos<=3;pos++) values[`lnt_poz${pos}`]=(Math.log(8+i%7)+Math.log(58+i*2))/2;
      rows.push(header.map(key=>values[key]??''));
    }
    downloadCsv('PROBNO_sudionici_wide_12.csv',rows);
  }

  function saveRanking() {
    if(rank.some(value=>!value)||new Set(rank).size!==3){alert('Rangirajte svako sučelje jednom.');return;}
    const participantTaskRows=taskRows.filter(row=>row.pid===participant);
    const participantSusRows=susRows.filter(row=>row.participant===participant);
    if(participantTaskRows.length!==6||participantSusRows.length!==3){
      alert('Za završetak sesije potrebno je spremiti svih 6 zadataka i sva 3 SUS upitnika.');
      return;
    }
    const row={pid:participant,place:placeInfo.place,rank:[...rank],comment,valid:sessionValid};
    setRankingRows(old=>{
      const next=[...old.filter(r=>r.pid!==participant),row];
      saveJson(`${STORAGE}-rankings`,next);
      return next;
    });
    persistServer('/api/rankings',row);
    setRankingSaved(true);
  }

  function startNextStage() {
    saveShotAndContinue();
  }

  return (
    <div className="app" onClickCapture={onAppClickCapture}>
      {syncError && <div role="alert" style={{position:'fixed',zIndex:1000,top:12,left:'50%',transform:'translateX(-50%)',maxWidth:'min(700px, 92vw)',padding:'12px 16px',borderRadius:10,background:'#fff1f0',color:'#9b1c1c',boxShadow:'0 4px 20px #0002'}}>{syncError}</div>}
      {screen === 'landing' && <Landing participant={participant} setParticipant={setParticipant} consent={consent} setConsent={setConsent} begin={begin} resume={resume} reset={resetExperiment} openAdmin={()=>setScreen('admin')} />}
      {screen === 'admin' && <AdminPanel participantCount={Object.keys(readJson(`${STORAGE}-assignments`,{})).length} exports={[exportParticipantsWide,exportTaskCsv,exportSusCsv,exportEventsCsv,exportBackup,exportTrialData]} back={()=>setScreen('landing')} />}
      {screen === 'demographics' && <Demographics participant={participant} initialData={demographics[participant]} onSave={saveDemographics} />}
      {screen === 'warmup' && <Warmup warmStep={warmStep} setWarmStep={setWarmStep} tasks={tasks} setTasks={setTasks} participant={participant} placeInfo={placeInfo} start={()=>{
        startWarmupUI();
        setWarmStep(1);
        setScreen('warmupReady');
      }} />}
      {screen === 'warmupReady' && <WarmupReady tasks={tasks} setTasks={setTasks} warmStep={warmStep} setWarmStep={setWarmStep} finish={()=>{setWarmStep(1);enterVariant(0);}} />}
      {screen === 'intro' && <ExperimentLayout variant={variant} setView={openNav} view={view} tasks={tasks} setTasks={setTasks} participant={participant} placeInfo={placeInfo}
        intro introStep={introStep} visitCounts={visitCounts} markIntroElement={markIntroElement} openTaskModal={openTaskModal} toggleTask={toggleTask}
        selectedDay={selectedDay} setSelectedDay={setSelectedDay} filter={filter} setFilter={setFilter} setNo={setNo} variantIndex={variantIndex} />}
      {screen === 'adapt' && <AdaptScreen variant={variant} counts={visitCounts} customChoice={customChoice} setCustomChoice={setCustomChoice} finish={finishAdaptation} />}
      {screen === 'simple' && <ExperimentLayout variant={variant} setView={openNav} view={view} tasks={tasks} setTasks={setTasks} participant={participant} placeInfo={placeInfo}
        taskKind="simple" taskActive={taskActive} taskResult={taskResult} remaining={remaining} startTask={startTask} toggleTask={toggleTask}
        selectedDay={selectedDay} setSelectedDay={setSelectedDay} openTaskModal={openTaskModal} filter={filter} setFilter={setFilter} setNo={setNo} variantIndex={variantIndex}
        widgets={variant==='F'?['calendar','statistics']:widgets} finishTask={finishTask} />}
      {screen === 'afterSimple' && <TaskResult taskResult={taskResult} next={()=>setScreen('complex')} />}
      {screen === 'complex' && <ExperimentLayout variant={variant} setView={openNav} view={view} tasks={tasks} setTasks={setTasks} participant={participant} placeInfo={placeInfo}
        taskKind="complex" taskActive={taskActive} taskResult={taskResult} remaining={remaining} startTask={startTask} toggleTask={toggleTask}
        selectedDay={selectedDay} setSelectedDay={setSelectedDay} openTaskModal={openTaskModal} deleteTask={deleteTask} filter={filter} setFilter={setFilter} setNo={setNo} variantIndex={variantIndex}
        widgets={variant==='F'?['calendar','statistics']:widgets} complexAnswer={complexAnswer} setComplexAnswer={setComplexAnswer} submitComplexAnswer={submitComplexAnswer} finishTask={finishTask} />}
      {screen === 'afterComplex' && <TaskResult taskResult={taskResult} next={openSus} />}
      {screen === 'sus' && <SusWaiting variant={variant} />}
      {screen === 'afterSus' && <SusDone next={continueAfterSus} />}
      {screen === 'resumeSus' && <ResumeSus onContinue={openSus} />}
      {screen === 'next' && <NextScreen position={variantIndex+1} continueNext={()=>{ startNextStage(); nextVariant(); }} />}
      {screen === 'final' && <FinalScreen placeInfo={placeInfo} participant={participant} shots={dashboardShots} rank={rank} setRank={setRank} comment={comment} setComment={setComment} saveRanking={saveRanking} rankingSaved={rankingSaved} back={()=>setScreen('admin')} />}
      {modal && <TaskModal modal={modal} setModal={setModal} saveTask={saveTask} deleteTask={deleteTask} />}
    </div>
  );
}
