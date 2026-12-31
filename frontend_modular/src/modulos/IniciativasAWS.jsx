import {useEffect, useState} from 'react';
import {backendPrueba} from '../servicios/awsPrueba.js';
import RfiAWS from './RfiAWS.jsx';
import LicitacionAWS from './LicitacionAWS.jsx';

export default function IniciativasAWS() {
  const [usuario, setUsuario] = useState(null);
  const [comprobando, setComprobando] = useState(true);
  const [registros, setRegistros] = useState([]);
  const [mensaje, setMensaje] = useState('');
  const [ocupado, setOcupado] = useState(false);
  const [recuperar, setRecuperar] = useState(false);
  const [editando, setEditando] = useState(null);
  const [iniciativaRfi, setIniciativaRfi] = useState(null);
  const [iniciativaLicitacion, setIniciativaLicitacion] = useState(null);
  const [tokenReset, setTokenReset] = useState(() => new URLSearchParams(window.location.search).get('token') || '');

  async function cargar() {
    const {data, error} = await backendPrueba().from('iniciativas_prueba').select('id,nombre,servicio,responsable,created_at').order('created_at', {ascending:false});
    if (error) throw new Error('No fue posible cargar las iniciativas de prueba.');
    setRegistros(data || []);
  }
  useEffect(() => {
    let activo = true;
    (async () => {
      try {
        const {data, error} = await backendPrueba().auth.getSession();
        if (error) throw error;
        if (activo && data.session?.user) { setUsuario(data.session.user); await cargar(); }
      } catch { if (activo) setMensaje('No fue posible comprobar la sesión de prueba.'); }
      finally { if (activo) setComprobando(false); }
    })();
    return () => { activo = false; };
  }, []);
  async function ingresar(event) {
    event.preventDefault(); setOcupado(true); setMensaje('');
    const form = event.currentTarget;
    try {
      const {data, error} = await backendPrueba().auth.signIn.email({email:form.elements.email.value, password:form.elements.password.value});
      form.elements.password.value = '';
      if (error || !data?.user) throw new Error('No fue posible iniciar sesión. Revisa tus datos o solicita una cuenta de prueba.');
      setUsuario(data.user); await cargar();
    } catch (error) { form.elements.password.value = ''; setMensaje(error.message); }
    finally { setOcupado(false); }
  }
  async function guardar(event) {
    event.preventDefault(); setOcupado(true); setMensaje('');
    const form = event.currentTarget, valores = new FormData(form);
    try {
      const {error} = await backendPrueba().from('iniciativas_prueba').insert({nombre:String(valores.get('nombre')).trim(),servicio:String(valores.get('servicio')).trim(),responsable:String(valores.get('responsable')).trim()});
      if (error) throw new Error('No se pudo guardar la iniciativa de prueba.');
      form.reset(); await cargar(); setMensaje('Iniciativa de prueba guardada.');
    } catch (error) { setMensaje(error.message); }
    finally { setOcupado(false); }
  }
  async function salir() {
    const {error} = await backendPrueba().auth.signOut();
    if (error) { setMensaje('No fue posible cerrar la sesión.'); return; }
    setUsuario(null); setRegistros([]); setEditando(null); setIniciativaRfi(null); setIniciativaLicitacion(null); setMensaje('Sesión cerrada.');
  }
  async function actualizar(event) {
    event.preventDefault(); setOcupado(true); setMensaje('');
    const form = event.currentTarget, valores = new FormData(form);
    const nombre = String(valores.get('nombre')).trim();
    const servicio = String(valores.get('servicio')).trim();
    const responsable = String(valores.get('responsable')).trim();
    try {
      if (!nombre || !servicio) throw new Error('El nombre y el servicio son obligatorios.');
      const {data, error} = await backendPrueba().from('iniciativas_prueba')
        .update({nombre, servicio, responsable}).eq('id', editando.id).select('id');
      if (error || data?.length !== 1) throw new Error('No fue posible actualizar la iniciativa. Comprueba tu acceso y vuelve a intentarlo.');
      setEditando(null); await cargar(); setMensaje('Iniciativa de prueba actualizada.');
    } catch (error) { setMensaje(error.message); }
    finally { setOcupado(false); }
  }
  async function solicitarRecuperacion(event) {
    event.preventDefault(); setOcupado(true); setMensaje('');
    try {
      const correo = event.currentTarget.elements.email.value;
      const {error} = await backendPrueba().auth.requestPasswordReset({email:correo, redirectTo:window.location.origin + window.location.pathname});
      if (error) throw error;
      setMensaje('Si la cuenta existe, recibirás instrucciones en tu correo.');
    } catch { setMensaje('No fue posible solicitar la recuperación. Inténtalo nuevamente.'); }
    finally { setOcupado(false); }
  }
  async function cambiarClave(event) {
    event.preventDefault(); setOcupado(true); setMensaje('');
    const form = event.currentTarget;
    try {
      const {error} = await backendPrueba().auth.resetPassword({token:tokenReset,newPassword:form.elements.password.value});
      form.elements.password.value = '';
      if (error) throw error;
      setTokenReset(''); setRecuperar(false);
      const url = new URL(window.location.href); url.searchParams.delete('token'); window.history.replaceState(null, '', url.pathname + url.search + url.hash);
      setMensaje('Contraseña actualizada. Ya puedes iniciar sesión.');
    } catch { form.elements.password.value = ''; setMensaje('No fue posible actualizar la contraseña. Solicita un nuevo enlace.'); }
    finally { setOcupado(false); }
  }
  return <section><h2>Iniciativas en AWS · prueba</h2>
    <p>Este registro es independiente de la cartera anterior. Solo admite datos ficticios y cada cuenta ve sus propias iniciativas.</p>
    <p>El acceso a esta sección utiliza una cuenta de prueba del sistema, distinta del ingreso a AWS.</p>
    {mensaje && <p role="status">{mensaje}</p>}
    {comprobando ? <p>Comprobando sesión…</p> : !usuario && tokenReset ?
      <form onSubmit={cambiarClave}><label>Nueva contraseña <input type="password" name="password" autoComplete="new-password" minLength={12} maxLength={128} required /></label><button disabled={ocupado}>Actualizar contraseña</button></form> : !usuario && recuperar ?
      <><form onSubmit={solicitarRecuperacion}><label>Correo de la cuenta de prueba <input type="email" name="email" autoComplete="email" required /></label><button disabled={ocupado}>Enviar instrucciones</button></form><button type="button" onClick={()=>{setRecuperar(false);setMensaje('')}}>Volver a ingresar</button></> : !usuario ?
      <><form onSubmit={ingresar}><label>Correo de la cuenta de prueba <input type="email" name="email" autoComplete="username" required /></label><label>Contraseña <input type="password" name="password" autoComplete="current-password" required /></label><button disabled={ocupado}>Ingresar</button></form><button type="button" onClick={()=>{setRecuperar(true);setMensaje('')}}>Crear o recuperar mi contraseña</button></> :
      <><button type="button" onClick={salir}>Cerrar sesión de prueba</button>{iniciativaRfi?<RfiAWS key={iniciativaRfi.id} iniciativa={iniciativaRfi} volver={()=>setIniciativaRfi(null)}/>:iniciativaLicitacion?<LicitacionAWS key={iniciativaLicitacion.id} iniciativa={iniciativaLicitacion} volver={()=>setIniciativaLicitacion(null)}/>:<>{editando ?
        <form key={editando.id} onSubmit={actualizar}><h3>Editar iniciativa de prueba</h3><label>Nombre <input name="nombre" defaultValue={editando.nombre} maxLength={200} required /></label><label>Servicio <input name="servicio" defaultValue={editando.servicio} maxLength={200} required /></label><label>Responsable <input name="responsable" defaultValue={editando.responsable} maxLength={200} /></label><button disabled={ocupado}>Guardar cambios</button><button type="button" disabled={ocupado} onClick={()=>setEditando(null)}>Cancelar edición</button></form> :
        <form onSubmit={guardar}><label>Nombre de la iniciativa <input name="nombre" maxLength={200} required /></label><label>Servicio <input name="servicio" maxLength={200} required /></label><label>Responsable <input name="responsable" maxLength={200} /></label><button disabled={ocupado}>Guardar iniciativa</button></form>}<h3>Mis iniciativas de prueba</h3>{registros.length ? <ul>{registros.map(r=><li key={r.id}>{r.nombre} · {r.servicio}{r.responsable ? ` · ${r.responsable}` : ''} <button type="button" disabled={ocupado} onClick={()=>{setEditando(r);setMensaje('')}} aria-label={`Editar ${r.nombre}`}>Editar</button> <button type="button" disabled={ocupado} onClick={()=>{setEditando(null);setIniciativaRfi(r);setMensaje('')}} aria-label={`RFI de ${r.nombre}`}>RFI</button> <button type="button" disabled={ocupado} onClick={()=>{setEditando(null);setIniciativaLicitacion(r);setMensaje('')}} aria-label={`Licitaciones de ${r.nombre}`}>Licitaciones</button></li>)}</ul> : <p>Aún no hay iniciativas en esta cuenta.</p>}</>}</>}
  </section>;
}
