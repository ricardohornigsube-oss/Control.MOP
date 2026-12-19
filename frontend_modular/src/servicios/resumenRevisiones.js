// Seguimiento orientativo: no concede facultades ni acredita aprobación oficial.
const AREAS = {
  rfi: [['Tecnica', 'Contraparte técnica']],
  licitacion: [['Tecnica', 'Contraparte técnica'], ['Abastecimiento', 'Abastecimiento'], ['Juridica', 'Jurídica']],
};

export function resumenRevisiones(versiones, categoria) {
  const areas = AREAS[categoria];
  if (!areas) return null;
  const candidatas = (Array.isArray(versiones) ? versiones : []).filter(v => v.category === categoria);
  const ultima = candidatas.reduce((actual, v) =>
    !actual || Number(v.version) > Number(actual.version) ? v : actual, null);
  const revisiones = Array.isArray(ultima?.observations) ? ultima.observations : [];
  const controles = areas.map(([codigo, nombre]) => {
    const registros = revisiones.filter(o => String(o.area || '').toLowerCase() === codigo.toLowerCase());
    const reciente = registros.reduce((a, o) => !a || Number(o.id) > Number(a.id) ? o : a, null);
    return {codigo, nombre, decision: reciente?.decision || 'pendiente'};
  });
  return {version: ultima?.version ?? null, controles};
}
