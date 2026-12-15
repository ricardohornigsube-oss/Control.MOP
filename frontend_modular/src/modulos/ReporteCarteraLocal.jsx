import {useEffect,useState} from 'react';
import {consultar} from '../servicios/api.js';
import {prepararReporteCartera} from '../servicios/reporteCartera.js';
import FiltrosInicio from '../componentes/FiltrosInicio.jsx';
import Estado from '../componentes/Estado.jsx';

const vacios={service:'',rfi_year:'',tender_year:'',responsible:'',search:''};
export default function ReporteCarteraLocal(){
  const [catalogos,setCatalogos]=useState(null),[filtros,setFiltros]=useState(vacios),[error,setError]=useState(''),[mensaje,setMensaje]=useState('');
  useEffect(()=>{let activo=true;Promise.all([consultar('/api/processes'),consultar('/api/services')]).then(([p,s])=>{if(activo)setCatalogos({procesos:p.processes,servicios:s.services})}).catch(e=>{if(activo)setError(e.message)});return()=>{activo=false}},[]);
  function descargar(){try{setError('');const resultado=prepararReporteCartera(catalogos.procesos,filtros);if(!resultado.cantidad){setMensaje('No hay procesos con estos filtros para descargar.');return}const url=URL.createObjectURL(new Blob([resultado.contenido],{type:'text/csv;charset=utf-8'}));const a=document.createElement('a');a.href=url;a.download='cartera-mop.csv';document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);setMensaje(`Se preparó un reporte de ${resultado.cantidad} procesos.`)}catch(e){setError('No fue posible preparar el reporte: '+e.message)}}
  return <section><h2>Reportes de cartera</h2><p>Descarga un CSV con los procesos guardados en este navegador. El reporte no incluye documentos ni movimientos financieros y no reemplaza registros oficiales.</p>{error&&<Estado mensaje={error} error/>}{!catalogos&&!error&&<Estado mensaje="Cargando cartera…"/>}{catalogos&&<><FiltrosInicio catalogos={catalogos} filtros={filtros} cambiar={e=>setFiltros(actual=>({...actual,[e.target.name]:e.target.value}))} limpiar={()=>setFiltros({...vacios})}/><p>{prepararReporteCartera(catalogos.procesos,filtros).cantidad} procesos seleccionados</p><button type="button" onClick={descargar}>Descargar cartera CSV</button></>}{mensaje&&<Estado mensaje={mensaje}/>}</section>;
}
