import {useState} from 'react';
import Cartera from './Cartera.jsx';
import Dashboard from './Dashboard.jsx';
import Expediente from './Expediente.jsx';
import ExpedienteReferencia from './ExpedienteReferencia.jsx';
import Finanzas from './Finanzas.jsx';
import FinanzasReferencia from './FinanzasReferencia.jsx';
import Reportes from './Reportes.jsx';
import ReporteCarteraLocal from './ReporteCarteraLocal.jsx';
import RespaldoReferencia from './RespaldoReferencia.jsx';
import TableroEtapas from './TableroEtapas.jsx';
import IniciativasAWS from './IniciativasAWS.jsx';

export default function App() {
  const esAws=Boolean(import.meta.env.AMPLIFY_BACKEND_URL);
  const [proceso,setProceso]=useState(null);
  const [vista,setVista]=useState(()=>esAws?'Iniciativas AWS · prueba':'Inicio');
  const [revisionCartera,setRevisionCartera]=useState(0);
  function volverCartera(){setProceso(null);setRevisionCartera(r=>r+1)}
  const vistaPublica=import.meta.env.VITE_GITHUB_PREVIEW === 'true';
  const vistaLocal=vistaPublica||esAws;
  const avisoDatos=esAws&&vista==='Iniciativas AWS · prueba'?'Iniciativas guardadas en la base de prueba de AWS, separadas por cuenta. Solo datos ficticios.':vistaLocal?'Vista de transición: datos guardados en este navegador y sitio, sin información compartida':'Entorno de desarrollo · solo datos ficticios';
  const vistas=['Inicio','Cartera','Tablero por etapas','Finanzas','Reportes',...(vistaPublica||esAws?['Configuración y respaldo']:[]),...(esAws?['Iniciativas AWS · prueba']:[])];
  function navegar(destino){setVista(destino);if(destino==='Cartera')setProceso(null)}
  return <div className="estructura"><aside aria-label="Navegación"><strong>MOP / SDIT</strong><p>Control de cartera</p><nav className="navegacion">{vistas.map(nombre=><button key={nombre} type="button" aria-current={vista===nombre?'page':undefined} onClick={()=>navegar(nombre)}>{nombre}</button>)}</nav>{esAws&&<p><a href="/referencia/index.html">Abrir vista completa de referencia</a><br/><small>Datos de este navegador; no sincronizados.</small></p>}{!vistaPublica&&!esAws&&<p><a href="/">Volver a la aplicación actual</a></p>}</aside>
    <main><header><h1>{proceso&&vista==='Cartera'?'Ficha 360°':vista}</h1><p>{avisoDatos}</p>{vistaPublica&&<p><a href="/Control.MOP/">Volver al sistema de referencia</a></p>}{esAws&&vista!=='Iniciativas AWS · prueba'&&<p role="status">Esta sección consulta datos locales de este sitio y navegador; no está conectada a la base compartida. Para registrar o editar usa la vista completa de referencia.</p>}</header>{vista==='Inicio'&&<Dashboard />}{vista==='Cartera'&&<><div hidden={Boolean(proceso)}><Cartera abrir={setProceso} revision={revisionCartera} /></div>{proceso&&(vistaLocal?<ExpedienteReferencia key={proceso.id} proceso={proceso} volver={volverCartera} />:<Expediente key={proceso.id} proceso={proceso} abrir={setProceso} volver={volverCartera} />)}</>}{vista==='Tablero por etapas'&&<TableroEtapas abrir={p=>{setProceso(p);setVista('Cartera')}}/>}{vista==='Finanzas'&&(vistaLocal?<FinanzasReferencia abrir={p=>{setProceso(p);setVista('Cartera')}}/>:<Finanzas />)}{vista==='Reportes'&&(vistaLocal?<ReporteCarteraLocal/>:<Reportes />)}{vista==='Configuración y respaldo'&&<RespaldoReferencia/>}{vista==='Iniciativas AWS · prueba'&&<IniciativasAWS/>}</main></div>;
}
