import React, {useEffect,useRef,useState} from 'react';
import {createRoot} from 'react-dom/client';
import './sus.css';

const questions=[
  'Mislim da bih ovaj sustav rado često koristio/la.',
  'Sustav mi se činio nepotrebno složenim.',
  'Sustav je bio jednostavan za korištenje.',
  'Mislim da bi mi trebala pomoć tehničke osobe za korištenje ovog sustava.',
  'Različite funkcije sustava bile su dobro povezane.',
  'U sustavu je bilo previše nedosljednosti.',
  'Vjerujem da bi većina ljudi vrlo brzo naučila koristiti ovaj sustav.',
  'Sustav mi je bio vrlo nespretan za korištenje.',
  'Osjećao/la sam se vrlo sigurno dok sam koristio/la sustav.',
  'Morao/la sam puno toga naučiti prije nego što sam mogao/la koristiti sustav.'
];

function Sus() {
  const params=new URLSearchParams(location.search);
  const participant=params.get('participant')||'';
  const variant=params.get('variant')||'';
  const position=params.get('position')||'';
  const setNo=params.get('set')||'';
  const [answers,setAnswers]=useState(Array(10).fill(0));
  const [done,setDone]=useState(false);
  const [saveError,setSaveError]=useState('');
  const [saving,setSaving]=useState(false);
  const pending=useRef(null);
  const sending=useRef(false);
  useEffect(()=>{
    fetch(`/api/study?pid=${encodeURIComponent(participant)}`).then(r=>r.json()).then(study=>{
      const saved=study.sus?.find(row=>row.variant===variant && String(row.set)===setNo);
      if(saved){
        const payload={...saved,answers:Array.from({length:10},(_,i)=>Number(saved[`q${i+1}`])),susScore:Number(saved.susScore)};
        localStorage.setItem('dayplanner-hci-current-sus',JSON.stringify(payload));
        setDone(true);
      }
    }).catch(()=>{});
  },[participant,variant,setNo]);
  function answer(index,value){setAnswers(old=>old.map((x,i)=>i===index?value:x));}
  async function submit(e){
    e.preventDefault();
    if(sending.current || done) return;
    if(answers.some(x=>x===0)){alert('Odgovorite na svih 10 tvrdnji.');return;}
    const score=answers.reduce((sum,x,i)=>sum+(i%2===0?x-1:5-x),0)*2.5;
    const context=JSON.parse(localStorage.getItem('dayplanner-hci-sus-context')||'{}');
    if(context.participant!==participant || context.variant!==variant || String(context.set)!==setNo){setSaveError('Otvorite upitnik iz odgovarajuće sesije aplikacije.');return;}
    if(!pending.current) pending.current={participant,variant,set:setNo,position,place:context.place,answers,susScore:score,completedAt:new Date().toISOString(),protokol:'2'};
    const payload=pending.current;
    sending.current=true;
    setSaving(true);
    try {
      const response=await fetch('/api/sus',{
        method:'POST',
        headers:{'content-type':'application/json'},
        body:JSON.stringify(payload),
      });
      const result=await response.json();
      if(!response.ok) throw new Error(result.error||`HTTP ${response.status}`);
      localStorage.setItem('dayplanner-hci-current-sus',JSON.stringify(payload));
      setSaveError('');
      setDone(true);
    } catch(error) {
      console.error('SUS response could not be saved:',error);
      setSaveError(`Odgovori nisu spremljeni na poslužitelj. Pokušajte ponovno. (${error.message})`);
    } finally {
      sending.current=false;
      setSaving(false);
    }
  }
  if(done)return <main className="sus-page"><section className="sus-card done"><span>UPITNIK DOVRŠEN</span><h1>Hvala na odgovorima.</h1><p>Odgovori su spremljeni. Vratite se u Day Planner i nastavite istraživanje.</p><button onClick={()=>window.close()}>Zatvori karticu</button></section></main>;
  return <main className="sus-page"><header><span>SUS upitnik</span><h1>System Usability Scale</h1><div><b>Ispitanik:</b> {participant || '-'} &nbsp; <b>Sučelje:</b> {position ? `Sučelje ${position}` : '-'}</div></header>
    <form className="sus-card" onSubmit={submit}>
      <p className="instruction">Ocijenite sučelje koje ste upravo koristili. Za svaku tvrdnju odaberite ocjenu od 1 do 5.<br/><strong>1 — Uopće se ne slažem · 5 — U potpunosti se slažem</strong></p>
      {saveError&&<p role="alert">{saveError}</p>}
      {questions.map((q,i)=><fieldset disabled={saving || !!pending.current} key={i}><legend>{i+1}. {q}</legend><div className="scale">{[1,2,3,4,5].map(v=><label key={v}><input type="radio" name={`q${i}`} value={v} checked={answers[i]===v} onChange={()=>answer(i,v)} required /><b>{v}</b></label>)}</div></fieldset>)}
      <div className="sus-actions"><button type="submit" disabled={saving}>{saving?'Spremanje…':pending.current?'Ponovi spremanje istih odgovora':'Spremi odgovore'}</button></div>
    </form>
  </main>;
}

const root=createRoot(document.getElementById('sus-root'));
root.render(<Sus />);
if(import.meta.hot) import.meta.hot.dispose(()=>root.unmount());
