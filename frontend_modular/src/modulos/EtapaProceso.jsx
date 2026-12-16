import {useEffect,useState} from 'react';
import {consultar,guardar} from '../servicios/api.js';
import Estado from '../componentes/Estado.jsx';

export default function EtapaProceso({proceso,rol,actualizar}) {
  const [etapas,setEtapas]=useState(null),[seleccion,setSeleccion]=useState(proceso.stage),[error,setError]=useState(''),[mensaje,setMensaje]=useState(''),[guardando,setGuardando]=useState(false);
  useEffect(()=>{let activo=true;consultar('/api/process-stages').then(data=>{if(activo)setEtapas(data.stages)}).catch(err=>{if(activo)setError(err.message)});return()=>{activo=false}},[]);
  async function enviar(evento){
    evento.preventDefault();setError('');setMensaje('');setGuardando(true);
    try {await guardar('/api/process-stage',{process_id:proceso.id,stage:seleccion});actualizar(seleccion);setMensaje('Etapa interna actualizada.');}
    catch(err){setError(err.message)} finally{setGuardando(false)}
  }
  return <section aria-label="Etapa interna del proceso"><h3>Etapa del proceso</h3>
    <p>Etapa interna actual: <strong>{proceso.stage}</strong>. El cambio no publica documentos ni reemplaza autorizaciones institucionales.</p>
    {error&&<Estado mensaje={error} error/>}{mensaje&&<Estado mensaje={mensaje}/>}
    {rol!=='lector'&&etapas&&<form onSubmit={enviar}><label>Nueva etapa <select value={seleccion} onChange={e=>setSeleccion(e.target.value)} required>
      {!etapas.includes(seleccion)&&<option value={seleccion}>{seleccion} (etapa anterior)</option>}
      {etapas.map(etapa=><option key={etapa} value={etapa}>{etapa}</option>)}
    </select></label><button type="submit" disabled={guardando||seleccion===proceso.stage||!etapas.includes(seleccion)}>{guardando?'Guardando…':'Actualizar etapa'}</button></form>}
    {!etapas&&!error&&<Estado mensaje="Cargando etapas…"/>}
  </section>;
}
