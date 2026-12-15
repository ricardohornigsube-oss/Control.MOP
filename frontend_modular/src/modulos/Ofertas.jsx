import {useEffect,useState} from 'react';
import {consultar,guardar} from '../servicios/api.js';
import Estado from '../componentes/Estado.jsx';

const dinero=n=>new Intl.NumberFormat('es-CL',{style:'currency',currency:'CLP',maximumFractionDigits:0}).format(n);
export default function Ofertas({proceso,rol}){
  const [data,setData]=useState(null),[error,setError]=useState(''),[mensaje,setMensaje]=useState('');
  async function cargar(){const resultado=await consultar('/api/tender-offers?process='+encodeURIComponent(proceso.id));setData(resultado)}
  useEffect(()=>{let activo=true;setData(null);consultar('/api/tender-offers?process='+encodeURIComponent(proceso.id)).then(x=>{if(activo)setData(x)}).catch(e=>{if(activo)setError(e.message)});return()=>{activo=false}},[proceso.id]);
  async function enviar(event,ruta){event.preventDefault();let form=event.currentTarget;try{await guardar(ruta,{...Object.fromEntries(new FormData(form)),process_id:proceso.id});form.reset();setError('');setMensaje(ruta==='/api/tender-offers'?'Oferta registrada.':'Recomendación local registrada.');await cargar()}catch(e){setError(e.message)}}
  return <section><h3>Ofertas y recomendaciones</h3><p>Registro local en CLP. Una recomendación no constituye adjudicación oficial ni vincula automáticamente un contrato.</p>{error&&<Estado mensaje={error} error/>}{mensaje&&<Estado mensaje={mensaje}/>}
    {!data&&!error?<Estado mensaje="Cargando ofertas…"/>:data&&<>{data.offers.length?<div className="tabla"><table><thead><tr><th>Proveedor</th><th>Referencia</th><th>Licitación</th><th>Monto</th><th>Puntaje técnico</th><th>Comentario</th></tr></thead><tbody>{data.offers.map(o=><tr key={o.id}><td>{o.provider}</td><td>{o.reference}</td><td>{o.tender_id}</td><td>{dinero(o.amount)}</td><td>{o.technical_score==null?'Sin evaluar':o.technical_score+' / 100'}</td><td>{o.comment||'—'}</td></tr>)}</tbody></table></div>:<p>Sin ofertas registradas.</p>}
    <h4>Recomendaciones</h4>{data.recommendations.length?<ul>{data.recommendations.map(r=><li key={r.id}>{r.provider} · {r.reference} · {r.rationale} · {r.author} · {r.created_at}</li>)}</ul>:<p>Sin recomendaciones registradas.</p>}
    {rol!=='lector'&&<><details><summary>Registrar oferta</summary><form onSubmit={e=>enviar(e,'/api/tender-offers')}><p>El proceso debe tener un identificador de licitación.</p><label>Proveedor <input name="provider" required maxLength={200}/></label><label>Referencia <input name="reference" required maxLength={200}/></label><label>Monto en CLP <input type="number" name="amount" min="0" step="1" required/></label><label>Puntaje técnico de 0 a 100 (opcional) <input type="number" name="technical_score" min="0" max="100" step="1"/></label><label>Comentario <input name="comment" maxLength={2000}/></label><button>Guardar oferta</button></form></details>{data.offers.length>0&&<details><summary>Registrar recomendación</summary><form onSubmit={e=>enviar(e,'/api/tender-recommendation')}><label>Oferta <select name="offer_id" defaultValue="" required><option value="">Selecciona una oferta</option>{data.offers.map(o=><option key={o.id} value={o.id}>{o.provider} · {o.reference}</option>)}</select></label><label>Fundamento <input name="rationale" required maxLength={4000}/></label><button>Guardar recomendación local</button></form></details>}</>}
    </>}
  </section>;
}
