/* Orientación preliminar, no decisión jurídica ni actuación oficial. */
(function (raiz, fabrica) {
  const api = fabrica();
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else raiz.mopOrientacionCompra = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';
  const rutas = {
    '':'Por definir', compra_agil:'Compra Ágil', convenio_marco:'Convenio Marco',
    licitacion_publica:'Licitación pública', licitacion_privada:'Licitación privada',
    trato_directo:'Trato directo', compra_cotizacion:'Compra por cotización',
    innovacion:'Innovación o diálogo competitivo', otra:'Otra / régimen especial',
  };
  function leerUtm(valor) {
    const texto = String(valor ?? '').trim();
    if (!texto) return {valor:null, error:''};
    if (!/^\d{1,9}([.,]\d{1,4})?$/.test(texto))
      return {valor:null, error:'Ingresa un monto UTM positivo con hasta cuatro decimales, sin separador de miles.'};
    const partes = texto.replace(',', '.').split('.');
    const valorEscalado = Number(partes[0]) * 10000 + Number((partes[1] || '').padEnd(4, '0'));
    if (valorEscalado <= 0) return {valor:null, error:'El monto UTM debe ser mayor que cero.'};
    return {valor:valorEscalado, error:''};
  }
  function orientar(datos) {
    const ruta = Object.hasOwn(rutas, datos.purchaseRoute) ? datos.purchaseRoute : '';
    const monto = leerUtm(datos.amountUtm);
    const mensajes = [];
    if (monto.error) return {error:monto.error, mensajes};
    if (!ruta) mensajes.push('Selecciona una modalidad propuesta para revisar sus pasos.');
    if (monto.valor === null) mensajes.push('Registra el monto estimado en UTM para orientar los controles por tramo.');
    const u = monto.valor;
    const licitacion = ruta === 'licitacion_publica' || ruta === 'licitacion_privada';
    if (ruta === 'compra_agil') {
      mensajes.push('Compra Ágil: documenta el requerimiento, las cotizaciones, la orden de compra y su aceptación.');
      if (u !== null && u > 100 * 10000) mensajes.push('El monto supera 100 UTM: revisa la procedencia de Compra Ágil con Abastecimiento.');
    } else if (ruta === 'convenio_marco') {
      mensajes.push('Revisa el convenio aplicable, catálogo, condiciones y evidencia de la selección.');
      if (u !== null && u > 1000 * 10000) mensajes.push('Sobre 1.000 UTM: revisa el procedimiento de Gran Compra y sus excepciones aplicables.');
      if (u === 1000 * 10000) mensajes.push('Monto exacto de 1.000 UTM: confirmar tratamiento y bases con Abastecimiento y Jurídica.');
    } else if (licitacion) {
      mensajes.push('Prepara bases y criterios; registra revisiones, publicación, consultas, ofertas, evaluación y decisión oficial.');
      if (ruta === 'licitacion_publica' && u !== null) {
        const tramo = u < 100*10000 ? 'L1' : u < 1000*10000 ? 'LE' : u < 5000*10000 ? 'LP' : 'LR';
        mensajes.push('Tramo referencial de licitación pública: '+tramo+'. Verifica monto y condiciones vigentes en Mercado Público.');
      }
      if (u !== null && u > 5000 * 10000)
        mensajes.push('Sobre 5.000 UTM: revisa la espera legal para la firma y la eventual garantía de seriedad excepcional.');
      if (u === 5000 * 10000)
        mensajes.push('Monto exacto de 5.000 UTM: no aplicar automáticamente reglas redactadas para montos superiores.');
    } else if (ruta === 'trato_directo') {
      mensajes.push('Trato directo: identifica y fundamenta la causal; revisa publicidad, informe técnico y acto aplicable según el caso.');
    } else if (ruta === 'compra_cotizacion') {
      mensajes.push('Compra por cotización: verifica que concurra una causal y documenta las cotizaciones y decisiones aplicables.');
    } else if (ruta === 'innovacion' || ruta === 'otra') {
      mensajes.push('Revisa el régimen y sus etapas específicas con Abastecimiento y Jurídica.');
    }
    if (u !== null && u > 5000 * 10000)
      mensajes.push('Revisar el análisis técnico y económico previo; una consulta externa pública procede cuando sea indispensable según las reglas aplicables.');
    else if (licitacion && datos.tenderComplexity === 'alta')
      mensajes.push('Por la complejidad declarada, revisa el análisis técnico y económico previo y si corresponde consulta al mercado.');
    if (datos.rfiDecision === 'no-prevista' &&
        ((u !== null && u > 5000 * 10000) || (licitacion && datos.tenderComplexity === 'alta')))
      mensajes.push('Se indicó que no se prevé consulta: revisa el fundamento y documenta el análisis; confirma si se necesita consultar a terceros.');
    if (u !== null && u > 1000 * 10000)
      mensajes.push('Revisa garantía de fiel cumplimiento, excepciones y condiciones aplicables al caso.');
    else if (u !== null && u <= 1000 * 10000)
      mensajes.push('La garantía de fiel cumplimiento puede requerir análisis por riesgo; no asumir que está prohibida.');
    if (datos.serviceNature === 'recurrente' || datos.serviceNature === 'mixta')
      mensajes.push('Planifica la implementación, las cuotas y un proceso sucesor antes del vencimiento; verifica cobertura efectiva.');
    mensajes.push('Antes de continuar: confirma presupuesto, responsables, aprobaciones internas y régimen aplicable. Los estados y documentos oficiales se verifican en sus fuentes.');
    return {error:'', mensajes};
  }
  return {rutas, leerUtm, orientar};
});
