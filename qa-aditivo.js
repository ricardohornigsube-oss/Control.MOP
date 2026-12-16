/* Importación local y aditiva de datos ficticios. No habilita acceso multiusuario. */
(()=>{
  const normalizar=x=>String(x||'').trim().toLocaleLowerCase('es');
  function comprobarArchivo(copia){
    if(copia?.schema!=='mop-rc5-prototype'||copia.version!==1||!Array.isArray(copia.processes)||!Array.isArray(copia.records)||!copia.processes.length)throw Error('La copia no tiene un formato RC5 válido.');
    const procesos=new Map(),registros=new Map();
    for(const p of copia.processes){
      const id=normalizar(p.id);
      if(typeof p.id!=='string'||!/^qa-/i.test(p.id)||!id||typeof p.name!=='string'||!p.name.trim()||procesos.has(id))throw Error('Cada proceso debe tener nombre e ID QA- único.');
      procesos.set(id,p);
    }
    for(const r of copia.records){
      if(typeof r.id!=='string'||!r.id.trim()||registros.has(normalizar(r.id))||!procesos.has(normalizar(r.processId))||!CATALOGS.recordTypes.includes(r.type)||typeof r.detail!=='string'||!r.detail.trim())throw Error('Hay un registro inválido, duplicado o sin proceso de la copia.');
      if(r.amount!==undefined&&r.amount!==''&&(!Number.isSafeInteger(Number(r.amount))||Number(r.amount)<0))throw Error('Hay un monto inválido en la copia.');
      registros.set(normalizar(r.id),r);
    }
    for(const p of copia.processes){
      if(p.successor&&(!procesos.has(normalizar(p.successor))||normalizar(p.successor)===normalizar(p.id)))throw Error('La relación de sucesor no corresponde a la copia.');
      const mensaje=validarServicioSucesor(p,copia.processes);if(mensaje)throw Error(mensaje);
    }
    for(const r of copia.records){
      if(r.installmentId){const cuota=registros.get(normalizar(r.installmentId));if(!cuota||cuota.type!=='Cuota planificada'||normalizar(cuota.processId)!==normalizar(r.processId))throw Error('Una cuota vinculada no corresponde al proceso de la copia.');}
      if(r.sourceId){const origen=registros.get(normalizar(r.sourceId));if(!origen||normalizar(origen.processId)!==normalizar(r.processId)||normalizar(origen.installmentId)!==normalizar(r.installmentId)||!((r.type==='Reverso'&&origen.type==='Pago')||(['Pago','Nota de crédito'].includes(r.type)&&origen.type==='Factura')))throw Error('Un movimiento no coincide con su documento de origen.');}
      if(['Factura','Nota de crédito','Pago','Reverso'].includes(r.type)&&!r.installmentId)throw Error('Un movimiento financiero no tiene cuota asociada.');
      if(['Nota de crédito','Pago','Reverso'].includes(r.type)&&!r.sourceId)throw Error('Un movimiento financiero no tiene documento de origen.');
    }
    for(const cuota of copia.records.filter(r=>r.type==='Cuota planificada')){
      const movimientos=copia.records.filter(r=>normalizar(r.installmentId)===normalizar(cuota.id));
      const sumar=tipo=>movimientos.filter(r=>r.type===tipo).reduce((total,r)=>total+Number(r.amount||0),0);
      const factura=sumar('Factura'),credito=sumar('Nota de crédito'),pago=sumar('Pago'),reverso=sumar('Reverso');
      if(![factura,credito,pago,reverso].every(Number.isSafeInteger)||credito>factura||reverso>pago||pago-reverso>factura-credito)throw Error('Los totales financieros de una cuota son inconsistentes.');
      for(const origen of movimientos.filter(r=>['Factura','Pago'].includes(r.type))){
        for(const tipo of origen.type==='Factura'?['Pago','Nota de crédito']:['Reverso']){
          const acumulado=movimientos.filter(r=>r.type===tipo&&normalizar(r.sourceId)===normalizar(origen.id)).reduce((total,r)=>total+Number(r.amount||0),0);
          if(!Number.isSafeInteger(acumulado)||acumulado>Number(origen.amount||0))throw Error('Un movimiento supera su documento de origen.');
        }
      }
    }
    return copia;
  }
  async function agregar(){
    const archivo=document.querySelector('#importfile')?.files[0];
    if(!archivo){alert('Selecciona primero una copia QA en el campo de archivo.');return}
    try{
      const copia=comprobarArchivo(JSON.parse(await archivo.text()));
      if(!confirm(`Se agregarán ${copia.processes.length} procesos QA y ${copia.records.length} registros sin reemplazar los existentes. Si hay identificadores repetidos, se cancelará toda la operación. ¿Continuar?`))return;
      await new Promise((resolve,reject)=>{
        const transaccion=db.transaction(['processes','records'],'readwrite');
        const ps=transaccion.objectStore('processes'),rs=transaccion.objectStore('records');
        const actuales=ps.getAll(),actualesRegistros=rs.getAll();let conflicto='';
        actualesRegistros.onsuccess=()=>{
          const ids=new Set(actuales.result.map(p=>normalizar(p.id))),rids=new Set(actualesRegistros.result.map(r=>normalizar(r.id)));
          const externos=new Set(actuales.result.flatMap(p=>[normalizar(p.rfiId),normalizar(p.mp)]).filter(Boolean));
          const nuevosExternos=copia.processes.flatMap(p=>[normalizar(p.rfiId),normalizar(p.mp)]).filter(Boolean);
          if(copia.processes.some(p=>ids.has(normalizar(p.id)))||copia.records.some(r=>rids.has(normalizar(r.id)))||nuevosExternos.some(id=>externos.has(id))||new Set(nuevosExternos).size!==nuevosExternos.length){conflicto='Existen identificadores repetidos. No se agregó ningún dato.';transaccion.abort();return}
          copia.processes.forEach(p=>ps.add(p));copia.records.forEach(r=>rs.add(r));
        };
        transaccion.oncomplete=resolve;transaccion.onabort=()=>reject(Error(conflicto||'No se pudo completar la carga; no se agregaron datos.'));transaccion.onerror=()=>{};
      });
      await refresh();render();alert(`Carga terminada: ${copia.processes.length} procesos QA y ${copia.records.length} registros agregados en este navegador.`);
    }catch(e){alert('Carga QA rechazada: '+e.message)}
  }
  function instalar(){
    const selector=document.querySelector('#importfile');if(!selector||document.querySelector('#qa-aditivo'))return;
    const boton=document.createElement('button');boton.id='qa-aditivo';boton.type='button';boton.textContent='Agregar copia QA sin reemplazar';boton.addEventListener('click',agregar);selector.closest('label').after(boton);
  }
  new MutationObserver(instalar).observe(document.body,{childList:true,subtree:true});instalar();
})();
