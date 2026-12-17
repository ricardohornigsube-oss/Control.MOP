/* Validación local de CSV de referencia. No consulta sistemas oficiales. */
(function(root){
  'use strict';
  function parsear(texto){
    if(typeof texto!=='string'||texto.length>2*1024*1024)throw Error('Archivo vacío o superior a 2 MB');
    texto=texto.replace(/^\uFEFF/,'');let filas=[],fila=[],campo='',comillas=false,cerrada=false;
    for(let i=0;i<texto.length;i++){
      const c=texto[i];
      if(comillas){if(c==='"'){if(texto[i+1]==='"'){campo+='"';i++}else{comillas=false;cerrada=true}}else campo+=c;continue}
      if(c==='"'){if(campo||cerrada)throw Error('Comillas CSV inválidas');comillas=true;continue}
      if(c===';'||c==='\n'||c==='\r'){
        fila.push(campo);campo='';cerrada=false;
        if(c!==';'){if(c==='\r'&&texto[i+1]==='\n')i++;if(fila.some(x=>x.trim()))filas.push(fila);fila=[]}
        continue;
      }
      if(cerrada)throw Error('Carácter después de comilla de cierre');campo+=c;
    }
    if(comillas)throw Error('Comillas CSV sin cerrar');fila.push(campo);if(fila.some(x=>x.trim()))filas.push(fila);
    const columnas=['proceso_id','fecha_corte','monto_pagado_clp','referencia'];
    if(!filas.length||filas[0].length!==columnas.length||filas[0].some((x,i)=>x.trim().toLowerCase()!==columnas[i]))throw Error('Encabezados incorrectos. Usa: '+columnas.join(';'));
    if(filas.length<2)throw Error('El archivo no contiene filas de datos');
    const vistos=new Set();
    return filas.slice(1).map((r,i)=>{
      if(r.length!==4)throw Error('Fila '+(i+2)+': se requieren cuatro columnas');
      const [proceso,fecha,monto,referencia]=r.map(x=>x.trim());
      if(!proceso||proceso.length>200||!/^\d{4}-\d{2}-\d{2}$/.test(fecha)||!/^\d+$/.test(monto)||!Number.isSafeInteger(Number(monto))||!referencia||referencia.length>300)throw Error('Fila '+(i+2)+': datos inválidos');
      const fechaReal=new Date(fecha+'T00:00:00Z');if(Number.isNaN(fechaReal.valueOf())||fechaReal.toISOString().slice(0,10)!==fecha)throw Error('Fila '+(i+2)+': fecha inválida');
      const clave=proceso.toLocaleLowerCase('es')+'|'+fecha;if(vistos.has(clave))throw Error('Fila '+(i+2)+': proceso y corte duplicados');vistos.add(clave);
      return {proceso,fecha,monto:Number(monto),referencia};
    });
  }
  if(typeof module!=='undefined'&&module.exports)module.exports={parsear};else root.mopPacArchivo={parsear};
})(typeof window!=='undefined'?window:globalThis);
