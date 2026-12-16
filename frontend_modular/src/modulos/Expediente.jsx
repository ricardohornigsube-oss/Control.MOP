import {useEffect,useState} from 'react';
import {consultar,guardar} from '../servicios/api.js';
import Estado from '../componentes/Estado.jsx';
import Consultas from './Consultas.jsx';
import Revisiones from './Revisiones.jsx';
import Contratos from './Contratos.jsx';
import Ofertas from './Ofertas.jsx';
import Actividades from './Actividades.jsx';
import Identificadores from './Identificadores.jsx';
import EtapaProceso from './EtapaProceso.jsx';

export default function Expediente({proceso,volver}){
  const [datos,setDatos]=useState(null),[error,setError]=useState('');
  const [actual,setActual]=useState(proceso),[rol,setRol]=useState('lector'),[mensaje,setMensaje]=useState('');
  useEffect(()=>{let vigente=true;const id=encodeURIComponent(proceso.id);Promise.all([consultar('/api/records?process='+id),consultar('/api/contracts?process='+id),consultar('/api/me')]).then(([r,c,u])=>{if(vigente){setDatos({registros:r.records,contratos:c.contracts});setRol(u.role)}}).catch(e=>{if(vigente)setError(e.message)});return()=>{vigente=false}},[proceso.id]);
  async function editar(event){event.preventDefault();let campos=Object.fromEntries(new FormData(event.currentTarget));try{await guardar('/api/process-update',{process_id:actual.id,...campos});setActual({...actual,...campos});setError('');setMensaje('Datos actualizados.')}catch(e){setError(e.message)}}
  async function actualizarRegistros(){const r=await consultar('/api/records?process='+encodeURIComponent(actual.id));setDatos(prev=>({...prev,registros:r.records}))}
  return <section><button type="button" onClick={volver}>Volver a la cartera</button><h2>{actual.name}</h2><p>{actual.service} · {actual.id} · {actual.stage}</p><EtapaProceso proceso={actual} rol={rol} actualizar={stage=>setActual(prev=>({...prev,stage}))}/><Identificadores proceso={actual} rol={rol} actualizar={campos=>setActual(prev=>({...prev,...campos}))}/><p>Vista modular en construcción; para las funciones aún no trasladadas utiliza la aplicación actual.</p>{mensaje&&<Estado mensaje={mensaje}/>} {rol!=='lector'&&<details><summary>Editar datos del proceso</summary><form onSubmit={editar}><label>Nombre <input name="name" defaultValue={actual.name} maxLength={200} required/></label><label>Responsable <input name="responsible" defaultValue={actual.responsible} maxLength={200}/></label><button>Guardar cambios</button></form></details>}{error?<Estado mensaje={error} error/>:!datos?<Estado mensaje="Cargando expediente…"/>:<><Actividades proceso={actual} rol={rol} registros={datos.registros} actualizar={actualizarRegistros}/><h3>Contratos</h3>{datos.contratos.length?<ul>{datos.contratos.map(c=><li key={c.id}>{c.reference} · {c.provider || 'Proveedor sin informar'} · {c.continuity.message}</li>)}</ul>:<p>No hay contratos registrados.</p>}<Consultas proceso={actual} rol={rol}/><Revisiones proceso={actual} rol={rol}/><Ofertas proceso={actual} rol={rol}/><Contratos proceso={actual} rol={rol}/></>}</section>;
}
