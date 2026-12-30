import {useEffect, useState} from 'react';
import {backendPrueba} from '../servicios/awsPrueba.js';

export default function IniciativasAWS() {
  const [usuario, setUsuario] = useState(null);
  const [comprobando, setComprobando] = useState(true);
  const [registros, setRegistros] = useState([]);
  const [mensaje, setMensaje] = useState('');
  const [ocupado, setOcupado] = useState(false);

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
    setUsuario(null); setRegistros([]); setMensaje('Sesión cerrada.');
  }
  return <section><h2>Iniciativas en AWS · prueba</h2>
    <p>Este registro es independiente de la cartera anterior. Solo admite datos ficticios y cada cuenta ve sus propias iniciativas.</p>
    <p>El acceso a esta sección utiliza una cuenta de prueba del sistema, distinta del ingreso a AWS.</p>
    {mensaje && <p role="status">{mensaje}</p>}
    {comprobando ? <p>Comprobando sesión…</p> : !usuario ?
      <form onSubmit={ingresar}><label>Correo de la cuenta de prueba <input type="email" name="email" autoComplete="username" required /></label><label>Contraseña <input type="password" name="password" autoComplete="current-password" required /></label><button disabled={ocupado}>Ingresar</button></form> :
      <><button type="button" onClick={salir}>Cerrar sesión de prueba</button><form onSubmit={guardar}><label>Nombre de la iniciativa <input name="nombre" maxLength={200} required /></label><label>Servicio <input name="servicio" maxLength={200} required /></label><label>Responsable <input name="responsable" maxLength={200} /></label><button disabled={ocupado}>Guardar iniciativa</button></form><h3>Mis iniciativas de prueba</h3>{registros.length ? <ul>{registros.map(r=><li key={r.id}>{r.nombre} · {r.servicio}{r.responsable ? ` · ${r.responsable}` : ''}</li>)}</ul> : <p>Aún no hay iniciativas en esta cuenta.</p>}</>}
  </section>;
}
