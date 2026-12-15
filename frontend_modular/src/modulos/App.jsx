import {useState} from 'react';
import Cartera from './Cartera.jsx';
import Dashboard from './Dashboard.jsx';
import Expediente from './Expediente.jsx';
import Finanzas from './Finanzas.jsx';
import Reportes from './Reportes.jsx';
import TableroEtapas from './TableroEtapas.jsx';

export default function App() {
  const [proceso,setProceso]=useState(null);
  const [vista,setVista]=useState('Inicio');
  const vistaPublica=import.meta.env.VITE_GITHUB_PREVIEW === 'true';
  const vistas=['Inicio','Cartera','Tablero por etapas','Finanzas','Reportes'];
  function navegar(destino){setVista(destino);if(destino==='Cartera')setProceso(null)}
  return <div className="estructura"><aside aria-label="Navegación"><strong>MOP / SDIT</strong><p>Control de cartera</p><nav className="navegacion">{vistas.map(nombre=><button key={nombre} type="button" aria-current={vista===nombre?'page':undefined} onClick={()=>navegar(nombre)}>{nombre}</button>)}</nav>{!vistaPublica&&<p><a href="/">Volver a la aplicación actual</a></p>}</aside>
    <main><header><h1>{proceso&&vista==='Cartera'?'Ficha 360°':vista}</h1><p>{vistaPublica?'Vista pública de diseño · sin conexión, sin datos y de solo lectura':'Entorno local de desarrollo · solo datos ficticios'}</p></header>{vista==='Inicio'&&<Dashboard />}{vista==='Cartera'&&<><div hidden={Boolean(proceso)}><Cartera abrir={setProceso} /></div>{proceso&&<Expediente proceso={proceso} volver={()=>setProceso(null)} />}</>}{vista==='Tablero por etapas'&&<TableroEtapas abrir={p=>{setProceso(p);setVista('Cartera')}}/>}{vista==='Finanzas'&&<Finanzas />}{vista==='Reportes'&&<Reportes />}</main></div>;
}
