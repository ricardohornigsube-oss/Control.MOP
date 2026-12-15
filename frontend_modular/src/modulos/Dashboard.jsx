import {useEffect,useState} from 'react';
import {consultar} from '../servicios/api.js';
import Estado from '../componentes/Estado.jsx';
import FiltrosInicio from '../componentes/FiltrosInicio.jsx';
import IndicadoresInicio from '../componentes/IndicadoresInicio.jsx';

const vacios={service:'',rfi_year:'',tender_year:'',responsible:'',search:''};

export default function Dashboard(){
  const [data,setData]=useState(null),[error,setError]=useState('');
  const [catalogos,setCatalogos]=useState({procesos:[],servicios:[]}),[filtros,setFiltros]=useState(vacios),[errorCatalogos,setErrorCatalogos]=useState('');
  const publica=import.meta.env.VITE_GITHUB_PREVIEW === 'true';
  useEffect(()=>{if(publica)return;let vigente=true;Promise.all([consultar('/api/processes'),consultar('/api/services')]).then(([p,s])=>{if(vigente)setCatalogos({procesos:p.processes,servicios:s.services})}).catch(e=>{if(vigente)setErrorCatalogos(e.message)});return()=>{vigente=false}},[publica]);
  useEffect(()=>{if(publica)return;let vigente=true;setData(null);setError('');const parametros=new URLSearchParams(Object.entries(filtros).filter(([,v])=>v));consultar('/api/dashboard'+(parametros.size?'?'+parametros:'')).then(x=>{if(vigente)setData(x)}).catch(e=>{if(vigente)setError(e.message)});return()=>{vigente=false}},[filtros,publica]);
  function cambiar(e){setFiltros(actual=>({...actual,[e.target.name]:e.target.value}))}
  return <section><h2>Centro de control</h2><p>Resumen de la cartera local. Los indicadores se calculan sobre los filtros seleccionados.</p>{publica?<Estado mensaje="Indicadores no disponibles: vista sin conexión ni datos."/>:<>
    <FiltrosInicio catalogos={catalogos} filtros={filtros} cambiar={cambiar} limpiar={()=>setFiltros({...vacios})}/>
    {errorCatalogos&&<Estado mensaje={'No se pudieron cargar las opciones de filtro: '+errorCatalogos} error/>}
    {error?<Estado mensaje={error} error/>:!data?<Estado mensaje="Cargando indicadores…"/>:<IndicadoresInicio data={data}/>}
  </>}</section>;
}
