import {useEffect, useState} from 'react';
import {consultar,guardar} from '../servicios/api.js';
import Estado from '../componentes/Estado.jsx';
import {filtrarCartera,filtrosIniciales,opcionesCartera} from '../servicios/filtrosCartera.js';

export default function Cartera({abrir,revision=0}) {
  const [procesos, setProcesos] = useState(null);
  const [error, setError] = useState('');
  const [filtros, setFiltros] = useState({...filtrosIniciales});
  const [servicios,setServicios]=useState([]),[rol,setRol]=useState('lector'),[mensaje,setMensaje]=useState('');
  async function recargar(){const [p,s]=await Promise.all([consultar('/api/processes'),consultar('/api/services')]);setProcesos(p.processes);setServicios(s.services)}
  useEffect(() => {
    let vigente = true;
    Promise.all([consultar('/api/processes'),consultar('/api/services'),consultar('/api/me')]).then(([p,s,u]) => {if (vigente){setProcesos(p.processes);setServicios(s.services);setRol(u.role)}}).catch(e => {if (vigente) setError(e.message)});
    return () => { vigente = false; };
  }, []);
  useEffect(()=>{if(revision>0)recargar().then(()=>setError('')).catch(e=>setError(e.message))},[revision]);
  async function crearServicio(event){event.preventDefault();let form=event.currentTarget;try{await guardar('/api/services',Object.fromEntries(new FormData(form)));form.reset();await recargar();setError('');setMensaje('Servicio creado.')}catch(e){setError(e.message)}}
  async function crearProceso(event){event.preventDefault();let form=event.currentTarget;try{await guardar('/api/processes',{...Object.fromEntries(new FormData(form)),stage:'Idea / necesidad'});form.reset();await recargar();setError('');setMensaje('Proceso creado como iniciativa.')}catch(e){setError(e.message)}}
  const visibles = filtrarCartera(procesos || [],filtros);
  function cambiar(e){setFiltros(actual=>({...actual,[e.target.name]:e.target.value}))}
  const opciones=(campo)=>opcionesCartera(procesos||[],campo).map(v=><option value={v} key={v}>{v}</option>);
  return <section><h2>Cartera de procesos</h2><p>Los servicios pueden agrupar procesos independientes. Esta vista modular aún no reemplaza la aplicación principal.</p>
    {mensaje && <Estado mensaje={mensaje}/>} {rol!=='lector' && <><details><summary>Agregar servicio</summary><form onSubmit={crearServicio}><label>Nombre del servicio <input name="name" required maxLength={200}/></label><button>Guardar servicio</button></form></details><details><summary>Crear proceso</summary><form onSubmit={crearProceso}><label>Identificador del proceso <input name="id" required maxLength={200}/></label><label>Nombre <input name="name" required maxLength={200}/></label><label>Servicio <select name="service_id" defaultValue="" required><option value="">Selecciona un servicio</option>{servicios.map(s=><option key={s.id} value={s.id}>{s.name}</option>)}</select></label><label>Responsable <input name="responsible" maxLength={200}/></label><label>Identificador del proceso anterior (opcional) <input name="predecessor_id" maxLength={200}/></label><button>Crear iniciativa</button></form></details></>}
    <div className="filtros-panel"><label>Buscar por servicio, proceso o identificador <input name="busqueda" type="search" value={filtros.busqueda} onChange={cambiar}/></label><label>Servicio<select name="servicio" value={filtros.servicio} onChange={cambiar}><option value="">Todos</option>{servicios.map(s=><option value={s.id} key={s.id}>{s.name}</option>)}</select></label><label>Etapa<select name="etapa" value={filtros.etapa} onChange={cambiar}><option value="">Todas</option>{opciones('stage')}</select></label><label>Responsable<select name="responsable" value={filtros.responsable} onChange={cambiar}><option value="">Todos</option>{opciones('responsible')}</select></label><label>Año RFI<select name="anoRfi" value={filtros.anoRfi} onChange={cambiar}><option value="">Todos</option>{opciones('rfi_year')}</select></label><label>Año licitación<select name="anoLicitacion" value={filtros.anoLicitacion} onChange={cambiar}><option value="">Todos</option>{opciones('tender_year')}</select></label><button type="button" onClick={()=>setFiltros({...filtrosIniciales})}>Limpiar filtros</button></div>
    {procesos!==null&&!error&&<p role="status">{visibles.length} de {procesos.length} procesos</p>}
    {error ? <Estado mensaje={error} error /> : procesos === null ? <Estado mensaje="Cargando procesos…" /> : visibles.length === 0 ? <Estado mensaje="No hay procesos para mostrar con esta búsqueda." /> :
      <div className="tabla"><table><thead><tr><th>Identificador</th><th>Proceso</th><th>Servicio</th><th>Etapa</th><th>Responsable</th><th>Expediente</th></tr></thead><tbody>{visibles.map(p => <tr key={p.id}><td>{p.id}</td><td>{p.name}</td><td>{p.service}</td><td>{p.stage}</td><td>{p.responsible || 'Sin asignar'}</td><td><button type="button" onClick={()=>abrir(p)}>Abrir</button></td></tr>)}</tbody></table></div>}
  </section>;
}
