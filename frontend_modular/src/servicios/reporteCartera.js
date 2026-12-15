import {filtrarCartera} from './filtrosCartera.js';
import {generarCsv} from './csv.js';

export function prepararReporteCartera(procesos,filtros){
  const seleccion=filtrarCartera(procesos,{busqueda:filtros.search,servicio:filtros.service,etapa:'',responsable:filtros.responsible,anoRfi:filtros.rfi_year,anoLicitacion:filtros.tender_year});
  const encabezados=['Servicio','ID proceso','Proceso','Etapa','Responsable','ID RFI','Año RFI','ID licitación','Año licitación'];
  const filas=seleccion.map(p=>[p.service,p.id,p.name,p.stage,p.responsible,p.rfi_id,p.rfi_year,p.tender_id,p.tender_year]);
  return {cantidad:filas.length,contenido:generarCsv(encabezados,filas)};
}
