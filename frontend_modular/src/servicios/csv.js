export function celdaCsv(valor){
  let texto=String(valor??'');
  if(/^[\s\u0000-\u001f]*[=+\-@]/.test(texto))texto="'"+texto;
  return '"'+texto.replaceAll('"','""')+'"';
}
export function generarCsv(encabezados,filas){
  return '\ufeff'+[encabezados,...filas].map(fila=>fila.map(celdaCsv).join(';')).join('\r\n');
}
