import {useState} from 'react';
import {guardar} from '../servicios/api.js';
import Estado from '../componentes/Estado.jsx';

export default function Identificadores({proceso,rol,actualizar}){
  const [error,setError]=useState(''),[mensaje,setMensaje]=useState(''),[guardando,setGuardando]=useState(false);
  async function enviar(evento,ruta){
    evento.preventDefault(); const campos=Object.fromEntries(new FormData(evento.currentTarget));
    setError('');setMensaje('');setGuardando(true);
    try{
      await guardar(ruta,{...campos,process_id:proceso.id});
      actualizar(campos);setMensaje('Datos guardados en este proceso.');
    }catch(e){setError(e.message)}finally{setGuardando(false)}
  }
  return <section aria-label="Identificadores del proceso"><h3>RFI y licitación</h3>
    <p>Los identificadores y años son independientes. Este registro no publica en Mercado Público.</p>
    <p>RFI: {proceso.rfi_id||'Sin ID'} · Año: {proceso.rfi_year||'Sin año'}<br/>Licitación: {proceso.tender_id||'Sin ID'} · Año: {proceso.tender_year||'Sin año'}</p>
    {mensaje&&<Estado mensaje={mensaje}/>} {error&&<Estado mensaje={error} error/>}
    {rol!=='lector'&&<details><summary>Actualizar identificadores y años</summary>
      <form onSubmit={e=>enviar(e,'/api/process-rfi')}><label>Identificador RFI<input name="rfi_id" defaultValue={proceso.rfi_id||''} maxLength={200} required/></label><button disabled={guardando}>Guardar ID RFI</button></form>
      <form onSubmit={e=>enviar(e,'/api/process-tender')}><label>Identificador licitación<input name="tender_id" defaultValue={proceso.tender_id||''} maxLength={200} required/></label><button disabled={guardando}>Guardar ID licitación</button></form>
      <form onSubmit={e=>enviar(e,'/api/process-years')}><label>Año RFI<input type="number" name="rfi_year" min="1900" max="2100" defaultValue={proceso.rfi_year||''}/></label><label>Año licitación<input type="number" name="tender_year" min="1900" max="2100" defaultValue={proceso.tender_year||''}/></label><button disabled={guardando}>Guardar años</button></form>
    </details>}
  </section>;
}
