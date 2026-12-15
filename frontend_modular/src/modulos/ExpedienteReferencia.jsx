import {useEffect,useState} from 'react';
import {leerRegistrosReferencia} from '../servicios/carteraReferencia.js';

export default function ExpedienteReferencia({proceso,volver}){
  const [registros,setRegistros]=useState(null),[error,setError]=useState(''),[tipo,setTipo]=useState('');
  useEffect(()=>{let vigente=true;setRegistros(null);setError('');setTipo('');leerRegistrosReferencia(proceso.id).then(datos=>{if(vigente)setRegistros(datos)}).catch(e=>{if(vigente)setError(e.message)});return()=>{vigente=false}},[proceso.id]);
  const tipos=[...new Set((registros||[]).map(r=>r.type).filter(Boolean))].sort((a,b)=>a.localeCompare(b,'es'));
  const visibles=(registros||[]).filter(r=>!tipo||r.type===tipo).sort((a,b)=>String(b.date||'').localeCompare(String(a.date||'')));
  return <section><button type="button" onClick={volver}>Volver a la cartera</button>
    <h2>{proceso.name}</h2><p>{proceso.service} · {proceso.id} · {proceso.stage||'Sin etapa'}</p>
    <p>Responsable: {proceso.responsible||'Sin asignar'}</p>
    <p>RFI: {proceso.rfi_id||'Sin ID'} · Año: {proceso.rfi_year||'Sin año'}<br/>Licitación: {proceso.tender_id||'Sin ID'} · Año: {proceso.tender_year||'Sin año'}</p>
    <h3>Bitácora del proceso</h3><p>Consulta de registros existentes en este navegador. Para crear o editar registros, utiliza el sistema de referencia.</p>
    {error&&<p role="alert">{error}</p>}
    {!error&&registros===null&&<p role="status">Cargando registros…</p>}
    {registros!==null&&<><label>Tipo de registro <select value={tipo} onChange={e=>setTipo(e.target.value)}><option value="">Todos</option>{tipos.map(t=><option key={t} value={t}>{t}</option>)}</select></label><p role="status">{visibles.length} de {registros.length} registros</p>{visibles.length===0?<p>No hay registros para mostrar.</p>:<div className="tabla"><table><thead><tr><th>Fecha</th><th>Tipo</th><th>Detalle</th><th>Referencia</th><th>Monto registrado</th></tr></thead><tbody>{visibles.map(r=><tr key={r.id}><td>{r.date||'Sin fecha'}</td><td>{r.type||'Sin tipo'}</td><td>{r.detail||'Sin detalle'}</td><td>{r.reference||'—'}</td><td>{r.amount!==undefined&&r.amount!==''?String(r.amount):'—'}</td></tr>)}</tbody></table></div>}</>}
    <p>La consulta no representa una aprobación oficial ni acredita pagos o disponibilidad de documentos.</p>
  </section>;
}
