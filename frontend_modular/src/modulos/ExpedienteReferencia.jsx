export default function ExpedienteReferencia({proceso,volver}){
  return <section><button type="button" onClick={volver}>Volver a la cartera</button>
    <h2>{proceso.name}</h2><p>{proceso.service} · {proceso.id} · {proceso.stage||'Sin etapa'}</p>
    <p>Responsable: {proceso.responsible||'Sin asignar'}</p>
    <p>RFI: {proceso.rfi_id||'Sin ID'} · Año: {proceso.rfi_year||'Sin año'}<br/>Licitación: {proceso.tender_id||'Sin ID'} · Año: {proceso.tender_year||'Sin año'}</p>
    <p>Vista de transición de solo lectura. Las actividades, contratos, archivos y pagos aún no están migrados a esta vista; consulta la página principal para revisarlos.</p>
  </section>;
}
