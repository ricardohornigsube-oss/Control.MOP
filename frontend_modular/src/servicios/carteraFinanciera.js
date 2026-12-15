import {resumenFinanciero} from './finanzasReferencia.js';

// La lectura se limita por bloques para no abrir una conexión por cada proceso simultáneamente.
export async function carteraFinanciera(procesos,leerRegistros,tamanoBloque=20){
  const filas=[];
  for(let inicio=0;inicio<procesos.length;inicio+=tamanoBloque){
    const bloque=procesos.slice(inicio,inicio+tamanoBloque);
    const resultados=await Promise.all(bloque.map(async proceso=>({proceso,resumen:resumenFinanciero(proceso,await leerRegistros(proceso.id))})));
    filas.push(...resultados);
  }
  return filas;
}

export function filtrarFinanzas(filas,servicio){return servicio?filas.filter(f=>f.proceso.service_id===servicio):filas}
