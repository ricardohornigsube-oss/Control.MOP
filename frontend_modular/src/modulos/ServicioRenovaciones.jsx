import {useEffect,useState} from 'react';
import {consultar} from '../servicios/api.js';
import {procesosDelServicio} from '../servicios/servicioProcesos.js';
import Estado from '../componentes/Estado.jsx';

export default function ServicioRenovaciones({proceso,abrir}) {
  const [procesos,setProcesos]=useState(null),[error,setError]=useState('');
  useEffect(()=>{let activo=true;setProcesos(null);setError('');consultar('/api/processes').then(r=>{if(activo)setProcesos(r.processes)}).catch(e=>{if(activo)setError(e.message)});return()=>{activo=false}},[proceso.id]);
  const relacionados=procesosDelServicio(procesos,proceso);
  return <section aria-label="Procesos del mismo servicio"><h3>Servicio y renovaciones</h3>
    <p>{proceso.service||'Servicio'}: cada proceso mantiene sus propios documentos, contratos y pagos. Registrar un sucesor no garantiza continuidad efectiva.</p>
    {error&&<Estado mensaje={error} error/>}
    {!procesos&&!error?<Estado mensaje="Cargando procesos del servicio…"/>:!relacionados.length?<p>No se encontraron procesos para este servicio.</p>:<div className="tabla"><table><thead><tr><th>Proceso</th><th>RFI</th><th>Licitación</th><th>Etapa</th><th>Proceso anterior</th><th>Expediente</th></tr></thead><tbody>
      {relacionados.map(p=><tr key={p.id}><td>{p.id} · {p.name}</td><td>{p.rfi_id||'Sin ID'} · {p.rfi_year||'Sin año'}</td><td>{p.tender_id||'Sin ID'} · {p.tender_year||'Sin año'}</td><td>{p.stage}</td><td>{p.predecessor_id||'No informado'}</td><td>{p.id===proceso.id?'Actual':<button type="button" onClick={()=>abrir(p)}>Abrir proceso</button>}</td></tr>)}
    </tbody></table></div>}
  </section>;
}
