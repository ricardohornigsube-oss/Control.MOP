export const SECCIONES=['Resumen','RFI','Licitación','Validaciones','Contrato','Implementación','Finanzas','Continuidad','Todos los registros'];
const tipos={
  RFI:['RFI','Pregunta RFI','Respuesta RFI','Reunión con proveedor','Requerimiento','Observación RFI'],
  Licitación:['Bases','Licitación','Pregunta licitación','Aclaración licitación','Oferta','Evaluación','Adjudicación'],
  Validaciones:['Validación interna','Validación RFI','Validación licitación','Contraparte técnica','Observación RFI','Observación licitación'],
  Contrato:['Contrato','Orden de compra','Garantía','Modificación contractual','Recepción final','Cierre contractual'],
  Implementación:['Hito de implementación','Observación de implementación','Acuerdo de proyecto','Entregable de proyecto','Incidencia','Riesgo','Libro de Control Interno'],
  Finanzas:['Cuota planificada','Factura','Nota de crédito','Pago','Reverso','Costo único','Costo recurrente','Recepción'],
  Continuidad:['Hito de operación','Aprendizaje para renovación','SLA / KPI','Evaluación de proveedor']
};
export function registrosSeccion(registros,seccion){
  if(seccion==='Todos los registros'||seccion==='Resumen')return registros;
  return registros.filter(r=>(tipos[seccion]||[]).includes(r.type));
}
