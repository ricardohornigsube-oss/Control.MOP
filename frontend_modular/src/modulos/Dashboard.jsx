import {useEffect,useState} from 'react';
import {consultar} from '../servicios/api.js';
import Estado from '../componentes/Estado.jsx';
import FiltrosInicio from '../componentes/FiltrosInicio.jsx';
import IndicadoresInicio from '../componentes/IndicadoresInicio.jsx';
import {indicadoresReferencia} from '../servicios/indicadoresReferencia.js';

const vacios={service:'',rfi_year:'',tender_year:'',responsible:'',search:''};

export default function Dashboard(){
  const [data,setData]=useState(null),[error,setError]=useState('');
  const [catalogos,setCatalogos]=useState({procesos:[],servicios:[]}),[filtros,setFiltros]=useState(vacios),[errorCatalogos,setErrorCatalogos]=useState(''),[catalogosCargados,setCatalogosCargados]=useState(false);
  const publica=import.meta.env.VITE_GITHUB_PREVIEW === 'true' || Boolean(import.meta.env.AMPLIFY_BACKEND_URL);
  useEffect(()=>{let vigente=true;Promise.all([consultar('/api/processes'),consultar('/api/services')]).then(([p,s])=>{if(vigente){setCatalogos({procesos:p.processes,servicios:s.services});setCatalogosCargados(true)}}).catch(e=>{if(vigente)setErrorCatalogos(e.message)});return()=>{vigente=false}},[publica]);
  useEffect(()=>{if(publica)return;let vigente=true;setData(null);setError('');const parametros=new URLSearchParams(Object.entries(filtros).filter(([,v])=>v));consultar('/api/dashboard'+(parametros.size?'?'+parametros:'')).then(x=>{if(vigente)setData(x)}).catch(e=>{if(vigente)setError(e.message)});return()=>{vigente=false}},[filtros,publica]);
  function cambiar(e){setFiltros(actual=>({...actual,[e.target.name]:e.target.value}))}
  const resumen=publica?indicadoresReferencia(catalogos.procesos,filtros):null;
  return <section><h2>Centro de control</h2><p>Resumen de la cartera local. Los indicadores se calculan sobre los filtros seleccionados.</p>
    <FiltrosInicio catalogos={catalogos} filtros={filtros} cambiar={cambiar} limpiar={()=>setFiltros({...vacios})}/>
    {errorCatalogos&&<Estado mensaje={'No se pudieron cargar las opciones de filtro: '+errorCatalogos} error/>}
    {publica?(!errorCatalogos&&(catalogosCargados?<><p>Procesos seleccionados: {resumen.total}. Las cifras representan la etapa actual registrada, no contratos firmados ni pagos.</p><div className="indicadores">{Object.entries(resumen.etapas).map(([etapa,cantidad])=><article key={etapa}><span>{etapa}</span><strong>{cantidad}</strong></article>)}</div></>:<Estado mensaje="Cargando indicadores…"/>)):error?<Estado mensaje={error} error/>:!data?<Estado mensaje="Cargando indicadores…"/>:<IndicadoresInicio data={data}/>}
  </section>;
}
