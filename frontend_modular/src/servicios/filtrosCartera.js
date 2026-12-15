export const filtrosIniciales = {busqueda:'', servicio:'', etapa:'', responsable:'', anoRfi:'', anoLicitacion:''};

export function filtrarCartera(procesos, filtros) {
  const consulta = String(filtros.busqueda || '').trim().toLocaleLowerCase('es');
  return procesos.filter(p => {
    const coincide = !consulta || [p.id,p.name,p.service,p.responsible,p.rfi_id,p.tender_id].some(v => String(v ?? '').toLocaleLowerCase('es').includes(consulta));
    return coincide && (!filtros.servicio || String(p.service_id) === filtros.servicio)
      && (!filtros.etapa || p.stage === filtros.etapa)
      && (!filtros.responsable || p.responsible === filtros.responsable)
      && (!filtros.anoRfi || String(p.rfi_year ?? '') === filtros.anoRfi)
      && (!filtros.anoLicitacion || String(p.tender_year ?? '') === filtros.anoLicitacion);
  });
}

export function opcionesCartera(procesos, campo) {
  return [...new Set(procesos.map(p => p[campo]).filter(v => v !== null && v !== undefined && v !== ''))].sort((a,b)=>String(a).localeCompare(String(b),'es'));
}
