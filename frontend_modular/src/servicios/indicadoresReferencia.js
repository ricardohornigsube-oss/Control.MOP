import {filtrarCartera} from './filtrosCartera.js';
import {GRUPOS,grupoEtapa} from './etapas.js';

// Indicadores de etapa, no cifras financieras ni cantidad de contratos firmados.
export function indicadoresReferencia(procesos,filtros){
  const seleccion=filtrarCartera(procesos,{busqueda:filtros.search,servicio:filtros.service,etapa:'',responsable:filtros.responsible,anoRfi:filtros.rfi_year,anoLicitacion:filtros.tender_year});
  const etapas=Object.fromEntries(GRUPOS.map(grupo=>[grupo,0]));
  for(const proceso of seleccion)etapas[grupoEtapa(proceso.stage)]++;
  return {total:seleccion.length,etapas};
}
