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
import ServicioRenovaciones from './ServicioRenovaciones.jsx';

const secciones=['Resumen','Servicio y renovaciones','Actividades','RFI','Licitación','Contratos y pagos'];

export default function Expediente({proceso,volver,abrir}) {
  const [datos,setDatos]=useState(null),[error,setError]=useState('');
  const [actual,setActual]=useState(proceso),[rol,setRol]=useState('lector'),[mensaje,setMensaje]=useState('');
  const [seccion,setSeccion]=useState('Resumen');
  useEffect(()=>{let vigente=true;const id=encodeURIComponent(proceso.id);Promise.all([consultar('/api/records?process='+id),consultar('/api/me')]).then(([r,u])=>{if(vigente){setDatos({registros:r.records});setRol(u.role)}}).catch(e=>{if(vigente)setError(e.message)});return()=>{vigente=false}},[proceso.id]);
  async function editar(event){event.preventDefault();let campos=Object.fromEntries(new FormData(event.currentTarget));try{await guardar('/api/process-update',{process_id:actual.id,...campos});setActual(prev=>({...prev,...campos}));setError('');setMensaje('Datos actualizados.')}catch(e){setError(e.message)}}
  async function actualizarRegistros(){const r=await consultar('/api/records?process='+encodeURIComponent(actual.id));setDatos(prev=>({...prev,registros:r.records}))}
  return <section>
    <button type="button" onClick={volver}>Volver a la cartera</button>
    <h2>{actual.name}</h2><p>{actual.service} · {actual.id} · {actual.stage}</p>
    <p>El expediente reúne solo los registros de este proceso. Las operaciones son internas de desarrollo.</p>
    <nav aria-label="Secciones del expediente" className="navegacion-expediente">
      {secciones.map(nombre=><button key={nombre} type="button" aria-pressed={seccion===nombre} onClick={()=>setSeccion(nombre)}>{nombre}</button>)}
    </nav>
    {error&&<Estado mensaje={error} error/>}
    {!datos&&!error?<Estado mensaje="Cargando expediente…"/>:datos&&<>
      {seccion==='Resumen'&&<>
        <EtapaProceso proceso={actual} rol={rol} actualizar={stage=>setActual(prev=>({...prev,stage}))}/>
        <Identificadores proceso={actual} rol={rol} actualizar={campos=>setActual(prev=>({...prev,...campos}))}/>
        {mensaje&&<Estado mensaje={mensaje}/>}
        {rol!=='lector'&&<details><summary>Editar datos del proceso</summary><form onSubmit={editar}><label>Nombre <input name="name" defaultValue={actual.name} maxLength={200} required/></label><label>Responsable <input name="responsible" defaultValue={actual.responsible} maxLength={200}/></label><button>Guardar cambios</button></form></details>}
      </>}
      {seccion==='Actividades'&&<Actividades proceso={actual} rol={rol} registros={datos.registros} actualizar={actualizarRegistros}/>}
      {seccion==='Servicio y renovaciones'&&<ServicioRenovaciones proceso={actual} abrir={abrir}/>}
      {seccion==='RFI'&&<><Consultas proceso={actual} rol={rol} categoriaFija="rfi"/><Revisiones proceso={actual} rol={rol} categoriaFija="rfi"/></>}
      {seccion==='Licitación'&&<><Consultas proceso={actual} rol={rol} categoriaFija="licitacion"/><Revisiones proceso={actual} rol={rol} categoriaFija="licitacion"/><Ofertas proceso={actual} rol={rol}/></>}
      {seccion==='Contratos y pagos'&&<Contratos proceso={actual} rol={rol}/>}
    </>}
  </section>;
}
