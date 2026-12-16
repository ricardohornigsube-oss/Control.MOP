import {useEffect,useState} from 'react';
import {consultar,guardar} from '../servicios/api.js';
import Estado from '../componentes/Estado.jsx';

function Respuesta({consulta,alGuardar}) {
  const [error,setError]=useState('');
  async function enviar(event){event.preventDefault();const form=event.currentTarget;try{await guardar('/api/market-answer',{...Object.fromEntries(new FormData(form)),question_id:consulta.id});setError('');await alGuardar()}catch(e){setError(e.message)}}
  return <form onSubmit={enviar}><label>Respuesta <input name="answer" maxLength={4000} required/></label><label>Responsable declarado <input name="answered_by" maxLength={200} required/></label><label>Fecha de respuesta <input name="answer_date" type="date" min={consulta.question_date} required/></label><button>Registrar respuesta</button>{error&&<Estado mensaje={error} error/>}</form>;
}

export default function Consultas({proceso,rol,categoriaFija}) {
  const [categoria,setCategoria]=useState(categoriaFija||'rfi'),[consultas,setConsultas]=useState(null),[error,setError]=useState(''),[mensaje,setMensaje]=useState('');
  async function cargar(){const data=await consultar('/api/market-questions?process='+encodeURIComponent(proceso.id)+'&category='+encodeURIComponent(categoria));setConsultas(data.questions)}
  useEffect(()=>{let activo=true;setConsultas(null);setError('');consultar('/api/market-questions?process='+encodeURIComponent(proceso.id)+'&category='+encodeURIComponent(categoria)).then(data=>{if(activo)setConsultas(data.questions)}).catch(e=>{if(activo)setError(e.message)});return()=>{activo=false}},[proceso.id,categoria]);
  async function crear(event){event.preventDefault();let form=event.currentTarget;try{await guardar('/api/market-question',{...Object.fromEntries(new FormData(form)),process_id:proceso.id,category:categoria});form.reset();setError('');setMensaje('Consulta registrada.');await cargar()}catch(e){setError(e.message)}}
  return <section><h3>Consultas y respuestas · {categoria==='rfi'?'RFI':'Licitación'}</h3><p>Registro local de seguimiento; no publica respuestas en el canal oficial.</p>{!categoriaFija&&<label>Etapa <select value={categoria} onChange={e=>{setCategoria(e.target.value);setMensaje('')}}><option value="rfi">RFI</option><option value="licitacion">Licitación</option></select></label>}{mensaje&&<Estado mensaje={mensaje}/>} {error&&<Estado mensaje={error} error/>}
    {consultas===null&&!error?<Estado mensaje="Cargando consultas…"/>:consultas?.length?consultas.map(q=><article key={q.id}><h4>{q.provider} · {q.question_date}</h4><p>{q.question}</p><p>{q.answer?'Respuesta: '+q.answer+' · '+q.answered_by+' · '+q.answer_date:'Pendiente de respuesta'}</p>{!q.answer&&rol!=='lector'&&<details><summary>Registrar respuesta</summary><Respuesta consulta={q} alGuardar={cargar}/></details>}</article>):<p>No hay consultas registradas en esta etapa.</p>}
    {rol!=='lector'&&<details><summary>Registrar consulta</summary><form onSubmit={crear}><label>Empresa o participante <input name="provider" maxLength={200} required/></label><label>Pregunta <input name="question" maxLength={4000} required/></label><label>Fecha de consulta <input type="date" name="question_date" required/></label><button>Guardar consulta</button></form></details>}
  </section>;
}
