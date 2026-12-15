import {useEffect,useState} from 'react';
import {consultar} from '../servicios/api.js';
import Estado from '../componentes/Estado.jsx';

const vacios={service:'',rfi_year:'',tender_year:'',responsible:'',search:''};
const unicos=(procesos,campo)=>[...new Set(procesos.map(p=>p[campo]).filter(Boolean))].sort((a,b)=>String(a).localeCompare(String(b),'es'));

export default function Dashboard(){
  const [data,setData]=useState(null),[error,setError]=useState('');
  const [catalogos,setCatalogos]=useState({procesos:[],servicios:[]}),[filtros,setFiltros]=useState(vacios),[errorCatalogos,setErrorCatalogos]=useState('');
  const publica=import.meta.env.VITE_GITHUB_PREVIEW === 'true';
  useEffect(()=>{if(publica)return;let vigente=true;Promise.all([consultar('/api/processes'),consultar('/api/services')]).then(([p,s])=>{if(vigente)setCatalogos({procesos:p.processes,servicios:s.services})}).catch(e=>{if(vigente)setErrorCatalogos(e.message)});return()=>{vigente=false}},[publica]);
  useEffect(()=>{if(publica)return;let vigente=true;setData(null);setError('');const parametros=new URLSearchParams(Object.entries(filtros).filter(([,v])=>v));consultar('/api/dashboard'+(parametros.size?'?'+parametros:'')).then(x=>{if(vigente)setData(x)}).catch(e=>{if(vigente)setError(e.message)});return()=>{vigente=false}},[filtros,publica]);
  function cambiar(e){setFiltros(actual=>({...actual,[e.target.name]:e.target.value}))}
  const select=(name,label,items)=><label>{label}<select name={name} value={filtros[name]} onChange={cambiar}><option value="">Todos</option>{items.map(item=><option value={item.value} key={item.value}>{item.label}</option>)}</select></label>;
  return <section><h2>Centro de control</h2><p>Resumen de la cartera local. Los indicadores se calculan sobre los filtros seleccionados.</p>{publica?<Estado mensaje="Indicadores no disponibles: vista sin conexión ni datos."/>:<>
    <div className="filtros-panel">{select('service','Servicio',catalogos.servicios.map(s=>({value:s.id,label:s.name})))}{select('rfi_year','Año RFI',unicos(catalogos.procesos,'rfi_year').map(v=>({value:v,label:v})))}{select('tender_year','Año licitación',unicos(catalogos.procesos,'tender_year').map(v=>({value:v,label:v})))}{select('responsible','Responsable',unicos(catalogos.procesos,'responsible').map(v=>({value:v,label:v})))}<label>Buscar<input name="search" type="search" value={filtros.search} onChange={cambiar}/></label><button type="button" onClick={()=>setFiltros({...vacios})}>Limpiar filtros</button></div>
    {errorCatalogos&&<Estado mensaje={'No se pudieron cargar las opciones de filtro: '+errorCatalogos} error/>}
    {error?<Estado mensaje={error} error/>:!data?<Estado mensaje="Cargando indicadores…"/>:<><p>Alcance: {data.scope || 'cartera filtrada'}</p><div className="indicadores">{[['Procesos',data.processes],['En RFI',data.stages.rfi],['En licitación',data.stages.licitacion],['Contratos',data.contracts],['Iniciar sucesor',data.continuity.iniciar_sucesor]].map(([label,value])=><article key={label}><span>{label}</span><strong>{value}</strong></article>)}</div></>}
  </>}</section>;
}
