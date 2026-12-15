import {useEffect,useState} from 'react';
import {consultar} from '../servicios/api.js';
import Estado from '../componentes/Estado.jsx';

export default function Dashboard(){
  const [data,setData]=useState(null),[error,setError]=useState('');
  useEffect(()=>{let vigente=true;consultar('/api/dashboard').then(x=>{if(vigente)setData(x)}).catch(e=>{if(vigente)setError(e.message)});return()=>{vigente=false}},[]);
  return <section><h2>Centro de control</h2><p>Resumen de toda la cartera local. Montos referenciales de prueba en pesos chilenos.</p>{import.meta.env.VITE_GITHUB_PREVIEW === 'true'?<Estado mensaje="Indicadores no disponibles: vista sin conexión ni datos."/>:error?<Estado mensaje={error} error/>:!data?<Estado mensaje="Cargando indicadores…"/>:<div className="indicadores">{[['Procesos',data.processes],['En RFI',data.stages.rfi],['En licitación',data.stages.licitacion],['Contratos',data.contracts],['Iniciar sucesor',data.continuity.iniciar_sucesor]].map(([label,value])=><article key={label}><span>{label}</span><strong>{value}</strong></article>)}</div>}</section>;
}
