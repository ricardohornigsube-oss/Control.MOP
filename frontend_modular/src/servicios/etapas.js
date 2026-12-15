export const GRUPOS = ['Iniciativa', 'RFI', 'Licitación', 'Contrato', 'Implementación', 'Operación y continuidad', 'Cierre', 'Sin clasificar'];

export function grupoEtapa(etapa) {
  const valor = String(etapa || '').toLocaleLowerCase('es');
  if (valor.includes('cierre')) return 'Cierre';
  if (valor.includes('implementación')) return 'Implementación';
  if (valor.includes('operación') || valor.includes('continuidad')) return 'Operación y continuidad';
  if (valor.includes('contrato') || valor.includes('formalización')) return 'Contrato';
  if (valor.includes('rfi')) return 'RFI';
  if (['licitación','bases','ofertas','comisión','adjudicación'].some(palabra => valor.includes(palabra))) return 'Licitación';
  if (valor.includes('idea') || valor.includes('necesidad')) return 'Iniciativa';
  return 'Sin clasificar';
}
