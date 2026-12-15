import {useState} from 'react';
import Cartera from './Cartera.jsx';
import Dashboard from './Dashboard.jsx';
import Expediente from './Expediente.jsx';
import Finanzas from './Finanzas.jsx';
import Reportes from './Reportes.jsx';

export default function App() {
  const [proceso,setProceso]=useState(null);
  const vistaPublica=import.meta.env.VITE_GITHUB_PREVIEW === 'true';
  return <div className="estructura"><aside aria-label="Navegación"><strong>MOP / SDIT</strong><p>Control de cartera</p><nav><a href="#inicio">Inicio</a> · <a href="#cartera" onClick={()=>setProceso(null)}>Cartera</a> · <a href="#finanzas">Finanzas</a> · <a href="#reportes">Reportes</a></nav>{!vistaPublica&&<p><a href="/">Volver a la aplicación actual</a></p>}</aside>
    <main><header><h1>Gestión de procesos</h1><p>{vistaPublica?'Vista pública de diseño · sin conexión, sin datos y de solo lectura':'Entorno local de desarrollo · solo datos ficticios'}</p></header><div id="inicio"><Dashboard /></div><div id="cartera">{proceso ? <Expediente proceso={proceso} volver={()=>setProceso(null)} /> : <Cartera abrir={setProceso} />}</div><div id="finanzas"><Finanzas /></div><div id="reportes"><Reportes /></div></main></div>;
}
