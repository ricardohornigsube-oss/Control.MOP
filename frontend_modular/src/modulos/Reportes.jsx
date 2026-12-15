import {useState} from 'react';
import {consultar} from '../servicios/api.js';
import {generarCsv} from '../servicios/csv.js';
import Estado from '../componentes/Estado.jsx';

export default function Reportes(){
  const [mensaje,setMensaje]=useState(''),[error,setError]=useState('');
  async function exportar(tipo){try{setError('');let headers,rows,nombre;
    if(tipo==='cartera'){const data=await consultar('/api/processes');headers=['Servicio','ID proceso','Proceso','Etapa','Responsable','ID RFI','Año RFI','ID licitación','Año licitación'];rows=data.processes.map(p=>[p.service,p.id,p.name,p.stage,p.responsible,p.rfi_id,p.rfi_year,p.tender_id,p.tender_year]);nombre='cartera-mop.csv'}
    else{const data=await consultar('/api/financial-dashboard');headers=['Servicio','Proceso','ID licitación','Contrato','Monto vigente CLP','Planificado CLP','Facturado neto CLP','Pagado neto CLP','Saldo facturado CLP'];rows=data.contracts.map(c=>[c.service_name,c.process_name,c.tender_id,c.reference,c.current,c.planned,c.invoiced,c.paid,c.balance]);nombre='contratos-mop.csv';if(data.excluded_missing_tender.length)setMensaje('Se excluyeron '+data.excluded_missing_tender.length+' contratos sin ID de licitación.');else setMensaje('Reporte preparado.')}
    const url=URL.createObjectURL(new Blob([generarCsv(headers,rows)],{type:'text/csv;charset=utf-8'}));const enlace=document.createElement('a');enlace.href=url;enlace.download=nombre;document.body.append(enlace);enlace.click();enlace.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);if(tipo==='cartera')setMensaje('Reporte preparado.');
  }catch(e){setError(e.message)}}
  return <section><h2>Reportes</h2><p>Descarga la cartera o los contratos incluidos por la API local. Los reportes no reemplazan información oficial ni aplican los filtros de otras pantallas.</p>{import.meta.env.VITE_GITHUB_PREVIEW === 'true'?<p>La vista pública no está conectada y no permite exportar datos.</p>:<><button type="button" onClick={()=>exportar('cartera')}>Descargar cartera CSV</button>{' '}<button type="button" onClick={()=>exportar('contratos')}>Descargar contratos CSV</button></>}{mensaje&&<Estado mensaje={mensaje}/>} {error&&<Estado mensaje={error} error/>}</section>;
}
