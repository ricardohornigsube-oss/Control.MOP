import {useEffect,useState} from 'react';
import {leerCarteraReferencia,leerRegistrosReferencia} from '../servicios/carteraReferencia.js';
import {carteraFinanciera,filtrarFinanzas} from '../servicios/carteraFinanciera.js';
import Estado from '../componentes/Estado.jsx';
const dinero=n=>new Intl.NumberFormat('es-CL',{style:'currency',currency:'CLP',maximumFractionDigits:0}).format(n);

export default function FinanzasReferencia({abrir}){
  const [datos,setDatos]=useState(null),[error,setError]=useState(''),[servicio,setServicio]=useState('');
  useEffect(()=>{let activo=true;(async()=>{try{const cartera=await leerCarteraReferencia();const filas=await carteraFinanciera(cartera.processes,leerRegistrosReferencia);if(activo)setDatos({filas,servicios:cartera.services})}catch(e){if(activo)setError(e.message)}})();return()=>{activo=false}},[]);
  const visibles=filtrarFinanzas(datos?.filas||[],servicio);
  return <section><h2>Finanzas por proceso</h2><p>Datos internos de este navegador. Las cifras no están conciliadas ni representan pagos oficiales. Abre el expediente para ver sus registros.</p>
    {error?<Estado error mensaje={error}/>:!datos?<Estado mensaje="Consultando procesos y movimientos…"/>:<><label>Servicio <select value={servicio} onChange={e=>setServicio(e.target.value)}><option value="">Todos</option>{datos.servicios.map(s=><option key={s.id} value={s.id}>{s.name}</option>)}</select></label><p>{visibles.length} procesos seleccionados. Los procesos sin licitación o monto válido se muestran sin importes.</p>{!visibles.length?<Estado mensaje="No hay procesos para este filtro."/>:<div className="tabla"><table><thead><tr><th>Servicio / proceso</th><th>Licitación</th><th>Monto contractual</th><th>Facturado neto</th><th>Pagado neto</th><th>Saldo facturado</th><th>Expediente</th></tr></thead><tbody>{visibles.map(({proceso:p,resumen:r})=><tr key={p.id}><td>{p.service} · {p.name}</td><td>{p.tender_id||'Sin identificar'}</td>{r.disponible?<><td>{dinero(r.contrato)}</td><td>{dinero(r.facturado)}</td><td>{dinero(r.pagado)}</td><td>{dinero(r.saldo)}</td></>:<td colSpan={4}>{r.motivo}</td>}<td><button type="button" onClick={()=>abrir(p)}>Abrir</button></td></tr>)}</tbody></table></div>}</>}
  </section>;
}
