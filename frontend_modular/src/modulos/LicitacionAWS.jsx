import {useEffect,useState} from 'react';
import {backendPrueba} from '../servicios/awsPrueba.js';
import {cargarLicitacionesPrueba,guardarLicitacionPrueba} from '../servicios/licitacionAws.js';
import ContratoAWS from './ContratoAWS.jsx';

export default function LicitacionAWS({iniciativa,volver}){
  const [filas,setFilas]=useState(null),[mensaje,setMensaje]=useState(''),[ocupado,setOcupado]=useState(false);
  const [contrato,setContrato]=useState(null);
  useEffect(()=>{let activo=true;cargarLicitacionesPrueba(backendPrueba(),iniciativa.id).then(x=>{if(activo)setFilas(x)}).catch(e=>{if(activo)setMensaje(e.message)});return()=>{activo=false}},[iniciativa.id]);
  async function guardar(event){
    event.preventDefault();setOcupado(true);setMensaje('');const form=event.currentTarget,datos=new FormData(form);
    try{
      await guardarLicitacionPrueba(backendPrueba(),{iniciativaId:iniciativa.id,identificador:datos.get('identificador'),estado:datos.get('estado'),descripcion:datos.get('descripcion')});
      form.reset();
      try{setFilas(await cargarLicitacionesPrueba(backendPrueba(),iniciativa.id));setMensaje('Licitación de prueba guardada.');}
      catch{setMensaje('La licitación se guardó, pero no se pudo actualizar la lista. Recarga antes de ingresar otra.');}
    }catch(e){setMensaje(e.message)}finally{setOcupado(false)}
  }
  if(contrato)return <ContratoAWS key={contrato.id} licitacion={contrato} volver={()=>setContrato(null)}/>;
  return <section><h3>Licitaciones de prueba · {iniciativa.nombre}</h3><p>Registro interno por cuenta. No publica, adjudica ni verifica información en Mercado Público. Usa solo datos ficticios.</p><button type="button" onClick={volver} disabled={ocupado}>Volver a iniciativas</button>{mensaje&&<p role="status">{mensaje}</p>}
    <form onSubmit={guardar}><label>Identificador de licitación <input name="identificador" maxLength={120} required /></label><label>Estado declarado <select name="estado" defaultValue="en preparación"><option value="en preparación">En preparación</option><option value="publicada">Publicada</option><option value="adjudicada">Adjudicada</option><option value="desierta">Desierta</option><option value="cerrada">Cerrada</option></select></label><label>Descripción <textarea name="descripcion" maxLength={2000} /></label><button disabled={ocupado}>Guardar licitación de prueba</button></form>
    <h4>Licitaciones registradas</h4>{filas===null?<p>No se ha podido confirmar la lista todavía.</p>:filas.length?<ul>{filas.map(x=><li key={x.id}>{x.identificador} · {x.estado}{x.descripcion?` · ${x.descripcion}`:''} <button type="button" disabled={ocupado} onClick={()=>setContrato(x)} aria-label={`Contratos de ${x.identificador}`}>Contratos</button></li>)}</ul>:<p>Esta iniciativa aún no tiene licitaciones registradas.</p>}
  </section>;
}
