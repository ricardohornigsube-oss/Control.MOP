import {useEffect,useState} from 'react';
import {backendPrueba} from '../servicios/awsPrueba.js';
import {cargarContratosPrueba,guardarContratoPrueba} from '../servicios/contratoAws.js';

export default function ContratoAWS({licitacion,volver}){
  const [filas,setFilas]=useState(null),[mensaje,setMensaje]=useState(''),[ocupado,setOcupado]=useState(false);
  useEffect(()=>{let activo=true;cargarContratosPrueba(backendPrueba(),licitacion.id).then(x=>{if(activo)setFilas(x)}).catch(e=>{if(activo)setMensaje(e.message)});return()=>{activo=false}},[licitacion.id]);
  async function guardar(event){
    event.preventDefault();setOcupado(true);setMensaje('');const form=event.currentTarget,datos=new FormData(form);
    try{
      await guardarContratoPrueba(backendPrueba(),{licitacionId:licitacion.id,identificador:datos.get('identificador'),proveedor:datos.get('proveedor'),monto:datos.get('monto'),inicio:datos.get('inicio'),termino:datos.get('termino')});form.reset();
      try{setFilas(await cargarContratosPrueba(backendPrueba(),licitacion.id));setMensaje('Contrato de prueba guardado.');}catch{setMensaje('El contrato se guardó, pero no se pudo actualizar la lista. Recarga antes de ingresar otro.');}
    }catch(e){setMensaje(e.message)}finally{setOcupado(false)}
  }
  const moneda=new Intl.NumberFormat('es-CL',{style:'currency',currency:'CLP',maximumFractionDigits:0});
  return <section><h3>Contratos de prueba · {licitacion.identificador}</h3><p>Registro interno ficticio; no formaliza contratos ni acredita pagos o aprobaciones.</p><button type="button" onClick={volver} disabled={ocupado}>Volver a licitaciones</button>{mensaje&&<p role="status">{mensaje}</p>}
    <form onSubmit={guardar}><label>Identificador <input name="identificador" maxLength={120} required /></label><label>Proveedor <input name="proveedor" maxLength={200} required /></label><label>Monto total CLP <input name="monto" type="number" min="0" max="9007199254740991" step="1" required /></label><label>Inicio <input name="inicio" type="date" required /></label><label>Término <input name="termino" type="date" required /></label><button disabled={ocupado}>Guardar contrato de prueba</button></form>
    <h4>Contratos registrados</h4>{filas===null?<p>No se ha podido confirmar la lista todavía.</p>:filas.length?<ul>{filas.map(x=><li key={x.id}>{x.identificador} · {x.proveedor} · {moneda.format(x.monto_clp)} · {x.fecha_inicio} a {x.fecha_termino}</li>)}</ul>:<p>Esta licitación aún no tiene contratos registrados.</p>}
  </section>;
}
