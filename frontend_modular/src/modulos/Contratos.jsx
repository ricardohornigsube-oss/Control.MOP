import {useEffect,useRef,useState} from 'react';
import {consultar,guardar} from '../servicios/api.js';
import Estado from '../componentes/Estado.jsx';
import LibroImplementacion from './LibroImplementacion.jsx';
import MovimientosCuota from './MovimientosCuota.jsx';
const dinero=n=>new Intl.NumberFormat('es-CL',{style:'currency',currency:'CLP',maximumFractionDigits:0}).format(n);

function Movimiento({cuota,actualizar}){
  const [tipo,setTipo]=useState('factura'),[error,setError]=useState(''),[guardando,setGuardando]=useState(false);
  const envioEnCurso=useRef(false);
  const fuentes=cuota.movements.filter(m=>m.type===(tipo==='reverso'?'pago':'factura'));
  async function enviar(e){
    e.preventDefault();
    if(envioEnCurso.current)return;
    envioEnCurso.current=true;setGuardando(true);setError('');
    const form=e.currentTarget;
    let registrado=false;
    try{
      await guardar('/api/financial-movements',{...Object.fromEntries(new FormData(form)),installment_id:cuota.id});
      registrado=true;form.reset();setTipo('factura');
      await actualizar();
    }catch(err){setError(registrado?'Movimiento guardado, pero no se pudo actualizar la vista. Recarga antes de volver a registrar.':err.message)}
    finally{envioEnCurso.current=false;setGuardando(false)}
  }
  return <form onSubmit={enviar}><label>Tipo <select name="type" value={tipo} onChange={e=>setTipo(e.target.value)}><option value="factura">Factura</option><option value="nota_credito">Nota de crédito</option><option value="pago">Pago</option><option value="reverso">Reverso</option></select></label>{tipo!=='factura'&&<label>Documento de origen <select name="source_id" required defaultValue=""><option value="">Selecciona un documento</option>{fuentes.map(m=><option key={m.id} value={m.id}>{m.reference} · {dinero(m.amount)}</option>)}</select></label>}<label>Monto CLP <input name="amount" type="number" min="1" step="1" required/></label><label>Folio o referencia <input name="reference" required maxLength={200}/></label><button disabled={guardando}>{guardando?'Guardando…':'Registrar movimiento'}</button>{error&&<Estado mensaje={error} error/>}</form>;
}

export default function Contratos({proceso,rol}){
  const [contratos,setContratos]=useState(null),[error,setError]=useState(''),[mensaje,setMensaje]=useState(''),[creando,setCreando]=useState(false);
  const creacionEnCurso=useRef(false);
  async function cargar(){let d=await consultar('/api/contracts?process='+encodeURIComponent(proceso.id));setContratos(d.contracts)}
  useEffect(()=>{let activo=true;setContratos(null);consultar('/api/contracts?process='+encodeURIComponent(proceso.id)).then(d=>{if(activo)setContratos(d.contracts)}).catch(e=>{if(activo)setError(e.message)});return()=>{activo=false}},[proceso.id]);
  async function crear(e){
    e.preventDefault();
    if(creacionEnCurso.current)return;
    creacionEnCurso.current=true;setCreando(true);setError('');setMensaje('');
    const form=e.currentTarget;let registrado=false;
    try{
      await guardar('/api/contracts',{...Object.fromEntries(new FormData(form)),process_id:proceso.id});
      registrado=true;form.reset();setMensaje('Contrato y cuotas registrados.');
      await cargar();
    }catch(err){setError(registrado?'Contrato guardado, pero no se pudo actualizar la vista. Recarga antes de volver a registrar.':err.message)}
    finally{creacionEnCurso.current=false;setCreando(false)}
  }
  return <section><h3>Contratos y pagos</h3><p>Registro local en pesos chilenos; no autoriza ni ejecuta pagos oficiales.</p>{mensaje&&<Estado mensaje={mensaje}/>} {error&&<Estado mensaje={error} error/>}{contratos===null&&!error?<Estado mensaje="Cargando contratos…"/>:contratos?.length?contratos.map(c=><article key={c.id}><h4>{c.reference} · {c.provider||'Proveedor sin informar'}</h4><p>Monto inicial {dinero(c.initial_amount)} · Monto vigente {dinero(c.current_amount)} · {c.continuity.message}</p><div className="tabla"><table><thead><tr><th>Cuota / fecha</th><th>Planificado</th><th>Facturado neto</th><th>Pagado neto</th><th>Saldo facturado</th></tr></thead><tbody>{c.installments.map(q=><tr key={q.id}><td>{q.installment_number} · {q.due_date}</td><td>{dinero(q.planned_amount)}</td><td>{dinero(q.net_invoiced)}</td><td>{dinero(q.net_paid)}</td><td>{dinero(q.balance)}</td></tr>)}</tbody></table></div>{c.installments.map(q=><MovimientosCuota key={q.id} cuota={q}/>)}{rol!=='lector'&&c.installments.map(q=><details key={q.id}><summary>Registrar movimiento en cuota {q.installment_number}</summary><Movimiento cuota={q} actualizar={cargar}/></details>)}<LibroImplementacion contrato={c} rol={rol} actualizar={cargar}/></article>):<p>No hay contratos registrados.</p>}
    {rol!=='lector'&&<details><summary>Crear contrato</summary><form onSubmit={crear}><p>El proceso debe tener un identificador de licitación. Las cuotas se distribuyen mensualmente desde la fecha de inicio.</p><label>Referencia <input name="reference" maxLength={200} required/></label><label>Proveedor <input name="provider" maxLength={200}/></label><label>Inicio <input name="start_date" type="date" required/></label><label>Duración en meses <input name="months" type="number" min="1" max="240" step="1" required/></label><label>Fecha de término <input name="end_date" type="date"/></label><label>Servicio recurrente <select name="recurring"><option value="no">No</option><option value="si">Sí</option></select></label><label>Anticipación para renovación en meses <input name="lead_months" type="number" min="0" max="120" defaultValue="12" required/></label><label>Monto inicial CLP <input name="initial_amount" type="number" min="0" step="1" required/></label><button disabled={creando}>{creando?'Guardando…':'Crear contrato y cuotas'}</button></form></details>}
  </section>;
}
