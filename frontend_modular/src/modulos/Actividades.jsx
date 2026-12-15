import {useState} from 'react';
import {guardar} from '../servicios/api.js';
import Estado from '../componentes/Estado.jsx';

export default function Actividades({proceso,rol,registros,actualizar}){
  const [error,setError]=useState(''),[mensaje,setMensaje]=useState(''),[guardando,setGuardando]=useState(false);
  async function registrar(evento){
    evento.preventDefault();const formulario=evento.currentTarget;
    setError('');setMensaje('');setGuardando(true);
    try{await guardar('/api/records',{...Object.fromEntries(new FormData(formulario)),process_id:proceso.id});
      formulario.reset();setMensaje('Actividad registrada en este proceso.');
      try{await actualizar()}catch{setError('La actividad se guardó, pero no se pudo actualizar la lista. Vuelve a abrir el expediente.')}
    }catch(e){setError(e.message)}finally{setGuardando(false)}
  }
  return <section aria-label="Actividades del proceso"><h3>Actividades del proceso</h3>
    <p>Registro interno asociado al proceso {proceso.id}; no constituye aprobación ni publicación oficial.</p>
    {mensaje&&<Estado mensaje={mensaje}/>} {error&&<Estado mensaje={error} error/>}
    {registros.length?<div className="tabla"><table><thead><tr><th>Etapa</th><th>Actividad</th><th>Descripción</th><th>Fecha</th><th>Responsable</th><th>Estado</th></tr></thead><tbody>{registros.map(r=><tr key={r.id}><td>{r.category}</td><td>{r.kind}</td><td>{r.description}</td><td>{r.event_date||'Sin fecha'}</td><td>{r.responsible||'Sin asignar'}</td><td>{r.status||'Sin estado'}</td></tr>)}</tbody></table></div>:<p>No hay actividades registradas.</p>}
    {rol!=='lector'&&<details><summary>Registrar actividad</summary><form onSubmit={registrar}>
      <label>Etapa<select name="category" required><option value="rfi">RFI</option><option value="licitacion">Licitación</option><option value="contrato">Contrato</option><option value="implementacion">Implementación</option><option value="continuidad">Continuidad</option></select></label>
      <label>Tipo de actividad<input name="kind" required maxLength={200}/></label>
      <label>Descripción<textarea name="description" required maxLength={2000}/></label>
      <label>Fecha<input name="event_date" type="date"/></label><label>Responsable<input name="responsible" maxLength={200}/></label>
      <label>Estado<input name="status" maxLength={200}/></label><button disabled={guardando}>{guardando?'Guardando…':'Guardar actividad'}</button>
    </form></details>}
  </section>;
}
