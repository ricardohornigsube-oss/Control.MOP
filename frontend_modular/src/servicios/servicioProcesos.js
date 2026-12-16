// Filtra por identificador del servicio, no por nombre ni por ID de licitación.
export function procesosDelServicio(procesos, proceso) {
  if (!Array.isArray(procesos) || proceso?.service_id == null) return [];
  return procesos.filter(p => String(p.service_id) === String(proceso.service_id))
    .slice().sort((a,b)=>String(a.id).localeCompare(String(b.id),'es'));
}
