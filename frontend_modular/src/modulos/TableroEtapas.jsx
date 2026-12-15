import {useEffect, useState} from 'react';
import {consultar} from '../servicios/api.js';
import {GRUPOS, grupoEtapa} from '../servicios/etapas.js';
import Estado from '../componentes/Estado.jsx';

export default function TableroEtapas({abrir}) {
  const [procesos, setProcesos] = useState(null);
  const [error, setError] = useState('');
  useEffect(() => { let activo = true; consultar('/api/processes').then(data => {if (activo) setProcesos(data.processes)}).catch(e => {if (activo) setError(e.message)}); return () => {activo = false}; }, []);
  return <section><h2>Procesos por etapa</h2><p>Consulta la cartera agrupada por etapa. Cada tarjeta abre el expediente de su propio proceso.</p>
    {error ? <Estado mensaje={error} error/> : procesos === null ? <Estado mensaje="Cargando procesos…"/> : <div className="etapas">{GRUPOS.map(grupo => {
      const items = procesos.filter(p => grupoEtapa(p.stage) === grupo);
      return <article key={grupo} className="etapa"><h3>{grupo} <span>({items.length})</span></h3>{items.length ? items.map(p => <div className="etapa-proceso" key={p.id}><strong>{p.name}</strong><p>{p.service} · {p.id}</p><p>{p.stage} · {p.responsible || 'Sin responsable'}</p><button type="button" onClick={() => abrir(p)}>Abrir expediente</button></div>) : <p>Sin procesos</p>}</article>;
    })}</div>}
  </section>;
}
