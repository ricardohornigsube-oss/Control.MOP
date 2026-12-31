import {useEffect,useState} from 'react';
import {backendPrueba} from '../servicios/awsPrueba.js';
import {cargarRfiPrueba,guardarRfiPrueba} from '../servicios/rfiAws.js';

export default function RfiAWS({iniciativa,volver}) {
  const [rfi,setRfi]=useState(null),[mensaje,setMensaje]=useState(''),[ocupado,setOcupado]=useState(false);
  useEffect(()=>{let activo=true;cargarRfiPrueba(backendPrueba(),iniciativa.id).then(x=>{if(activo)setRfi(x)}).catch(e=>{if(activo)setMensaje(e.message)});return()=>{activo=false}},[iniciativa.id]);
  async function guardar(event){
    event.preventDefault();setOcupado(true);setMensaje('');
    const form=event.currentTarget,datos=new FormData(form);
    try{
      await guardarRfiPrueba(backendPrueba(),{iniciativaId:iniciativa.id,identificador:datos.get('identificador'),estado:datos.get('estado'),descripcion:datos.get('descripcion')});
      form.reset();
      try{setRfi(await cargarRfiPrueba(backendPrueba(),iniciativa.id));setMensaje('RFI de prueba guardado.');}
      catch{setMensaje('El RFI se guardó, pero no se pudo actualizar la lista. Recarga antes de ingresar otro.');}
    }catch(e){setMensaje(e.message)}finally{setOcupado(false)}
  }
  return <section><h3>RFI de prueba · {iniciativa.nombre}</h3><p>Registro interno por cuenta. No publica ni verifica información en Mercado Público. Usa solo datos ficticios.</p>
    <button type="button" onClick={volver} disabled={ocupado}>Volver a iniciativas</button>{mensaje&&<p role="status">{mensaje}</p>}
    <form onSubmit={guardar}><label>Identificador RFI <input name="identificador" maxLength={120} required /></label><label>Estado declarado <select name="estado" defaultValue="en preparación"><option value="en preparación">En preparación</option><option value="publicada">Publicada</option><option value="cerrada">Cerrada</option></select></label><label>Descripción <textarea name="descripcion" maxLength={2000} /></label><button disabled={ocupado}>Guardar RFI de prueba</button></form>
    <h4>RFI registrados</h4>{rfi===null?<p>No se ha podido confirmar la lista todavía.</p>:rfi.length?<ul>{rfi.map(x=><li key={x.id}>{x.identificador} · {x.estado}{x.descripcion?` · ${x.descripcion}`:''}</li>)}</ul>:<p>Esta iniciativa aún no tiene RFI registrados.</p>}
  </section>;
}
