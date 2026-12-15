import {useEffect,useState} from 'react';
import {consultar} from '../servicios/api.js';
import Estado from '../componentes/Estado.jsx';

const dinero=n=>new Intl.NumberFormat('es-CL',{style:'currency',currency:'CLP',maximumFractionDigits:0}).format(n);

export default function Finanzas(){
  const [servicios,setServicios]=useState([]),[servicio,setServicio]=useState(''),[datos,setDatos]=useState(null),[error,setError]=useState('');
  useEffect(()=>{let activo=true;consultar('/api/services').then(x=>{if(activo)setServicios(x.services)}).catch(e=>{if(activo)setError(e.message)});return()=>{activo=false}},[]);
  useEffect(()=>{let activo=true;setDatos(null);setError('');consultar('/api/financial-dashboard'+(servicio?'?service='+encodeURIComponent(servicio):'')).then(x=>{if(activo)setDatos(x)}).catch(e=>{if(activo)setError(e.message)});return()=>{activo=false}},[servicio]);
  if(import.meta.env.VITE_GITHUB_PREVIEW === 'true') return <section><h2>Finanzas por contrato</h2><p>Vista pública sin conexión: no muestra montos ni permite registrar pagos.</p></section>;
  return <section><h2>Finanzas por contrato</h2><p>Seguimiento local de prueba en pesos chilenos. No autoriza ni ejecuta pagos.</p>
    <label>Servicio <select value={servicio} onChange={e=>setServicio(e.target.value)}><option value="">Todos los servicios</option>{servicios.map(s=><option key={s.id} value={s.id}>{s.name}</option>)}</select></label>
    {error?<Estado mensaje={error} error/>:!datos?<Estado mensaje="Cargando información financiera…"/>:<>
      <p>Alcance: {datos.scope} · corte: {datos.as_of} · {datos.contracts.length} contratos</p>
      {datos.excluded_missing_tender.length>0&&<p role="status">Hay {datos.excluded_missing_tender.length} contratos sin identificador de licitación que no se incluyen en los totales.</p>}
      <div className="indicadores">{[['Monto vigente','current'],['Planificado','planned'],['Facturado neto','invoiced'],['Pagado neto','paid'],['Saldo facturado','balance']].map(([label,key])=><article key={key}><span>{label}</span><strong>{dinero(datos.totals[key])}</strong></article>)}</div>
      <details><summary>Cómo se calculan los montos</summary><p>Vigente: inicial más modificaciones registradas como aprobadas. Facturado neto: facturas menos notas de crédito. Pagado neto: pagos menos reversos. Saldo facturado: facturado neto menos pagado neto. Estos registros no sustituyen conciliación institucional.</p></details>
      {datos.contracts.length===0?<Estado mensaje="No hay contratos para este filtro."/>:<div className="tabla"><table><thead><tr><th>Servicio y proceso</th><th>Licitación</th><th>Contrato</th><th>Vigente</th><th>Pagado neto</th><th>Saldo facturado</th><th>Continuidad</th></tr></thead><tbody>{datos.contracts.map(c=><tr key={c.contract_id}><td>{c.service_name} · {c.process_name}</td><td>{c.tender_id}</td><td>{c.reference}</td><td>{dinero(c.current)}</td><td>{dinero(c.paid)}</td><td>{dinero(c.balance)}</td><td>{c.continuity.message}</td></tr>)}</tbody></table></div>}
    </>}
  </section>;
}
