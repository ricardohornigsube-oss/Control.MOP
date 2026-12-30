/* Comparación temporal y local; no importa, certifica ni modifica movimientos. */
(()=>{
  'use strict';
  const clp=n=>new Intl.NumberFormat('es-CL',{style:'currency',currency:'CLP',maximumFractionDigits:0}).format(n);
  function mostrar(){
    if(view!=='PAC y presupuesto'||selected)return;
    const app=document.querySelector('#app');if(!app||app.querySelector('#pac-archivo'))return;
    const panel=document.createElement('section');panel.id='pac-archivo';panel.className='panel';
    panel.innerHTML='<h3>Comparar archivo de referencia</h3><p>Prueba local con archivo CSV UTF-8 separado por punto y coma. El archivo no se envía ni se guarda completo; las revisiones que decidas registrar se guardan en el proceso de este navegador. No constituye conciliación oficial.</p><p>Columnas, en este orden: <code>proceso_id;fecha_corte;monto_pagado_clp;referencia</code>. Una fila por proceso y fecha de corte; importe entero en CLP.</p><label>Archivo de referencia <input type="file" id="pac-archivo-fichero" accept=".csv,text/csv"></label> <button type="button" id="pac-archivo-validar">Validar y comparar</button><div id="pac-archivo-resultado" role="status"></div><details><summary>Revisiones registradas en este navegador</summary><div id="pac-archivo-historial"></div></details>';
    app.append(panel);
    function historial(){const lineas=processes.flatMap(p=>(Array.isArray(p.pacRevisiones)?p.pacRevisiones:[]).map(r=>({p,r}))).sort((a,b)=>String(b.r.registradaEn).localeCompare(String(a.r.registradaEn)));panel.querySelector('#pac-archivo-historial').innerHTML=lineas.length?`<div class="tablewrap"><table><thead><tr><th>Proceso / corte</th><th>Fuente declarada</th><th>Pago observado</th><th>Diferencia observada</th><th>Revisión declarada</th><th>Responsable / comentario</th><th>Registro</th></tr></thead><tbody>${lineas.map(({p,r})=>`<tr><td>${esc(p.id)} · ${esc(r.fechaCorte)}</td><td>${esc(clp(r.montoFuente))} · ${esc(r.referencia)}</td><td>${esc(clp(r.montoInterno))}</td><td>${esc(clp(r.diferencia))} · ${esc(r.estadoComparacion)}${r.excluidos?' · parcial':''}</td><td>${esc(r.decision)}</td><td>${esc(r.responsable)} · ${esc(r.comentario)}</td><td>${esc(r.registradaEn)}</td></tr>`).join('')}</tbody></table></div><p>Son instantáneas declaradas, no decisiones autenticadas. Los movimientos pueden haber cambiado desde la revisión.</p>`:'<p>No hay revisiones guardadas.</p>'}
    historial();
    panel.querySelector('#pac-archivo-validar').onclick=async()=>{
      const resultado=panel.querySelector('#pac-archivo-resultado'),fichero=panel.querySelector('#pac-archivo-fichero').files[0];resultado.textContent='';
      try{
        if(!fichero||fichero.size===0||fichero.size>2*1024*1024||!/\.csv$/i.test(fichero.name))throw Error('Selecciona un CSV de hasta 2 MB.');
        const filas=window.mopPacArchivo.parsear(await fichero.text());
        const cuerpo=filas.map((f,i)=>{
          const p=processes.find(x=>x.id===f.proceso);if(!p)return `<tr><td>${esc(f.proceso)}</td><td>${esc(f.fecha)}</td><td>${esc(clp(f.monto))}</td><td>—</td><td>—</td><td>Proceso no encontrado</td><td>${esc(f.referencia)}</td><td>—</td></tr>`;
          const interno=window.mopPacConciliacion.pagoHasta(records,p.id,Number(f.fecha.slice(0,4)),f.fecha),comparacion=window.mopPacConciliacion.estadoComparacion(interno,f.monto),estado={parcial:'Parcial: revisar datos',coincide:'Montos coinciden',diferencia:'Diferencia por revisar'}[comparacion.estado];
          return `<tr><td>${esc(p.id)}</td><td>${esc(f.fecha)}</td><td>${esc(clp(f.monto))}</td><td>${esc(clp(interno.total))}</td><td>${esc(clp(comparacion.diferencia))}</td><td>${esc(estado)}${interno.excluidos?` (${interno.excluidos} excluidos)`:''}</td><td>${esc(f.referencia)}</td><td><button type="button" data-revision-fila="${i}">Registrar revisión</button></td></tr>`;
        }).join('');
        resultado.innerHTML=`<p>${filas.length} filas validadas. Diferencia = pago interno − monto declarado. Una coincidencia no acredita un pago oficial.</p><div class="tablewrap"><table><thead><tr><th>Proceso</th><th>Corte</th><th>Fuente declarada</th><th>Pago interno</th><th>Diferencia</th><th>Estado</th><th>Referencia</th><th>Acción</th></tr></thead><tbody>${cuerpo}</tbody></table></div>`;
        resultado.querySelectorAll('[data-revision-fila]').forEach(b=>b.onclick=()=>abrirRevision(filas[Number(b.dataset.revisionFila)],historial));
      }catch(e){resultado.textContent='Archivo rechazado: '+e.message}
    };
  }
  function abrirRevision(f,actualizarHistorial){
    showDialog(`<h2 id="dialogtitle">Registrar revisión declarada</h2><p>Proceso ${esc(f.proceso)} · corte ${esc(f.fecha)} · fuente ${esc(clp(f.monto))}. Esta revisión no modifica pagos ni constituye conciliación oficial.</p><form id="pac-revision-form"><label>Resultado declarado <select name="decision" required><option value="pendiente">Pendiente de revisión</option><option value="observada">Observación registrada</option><option value="revisada">Revisión realizada</option></select></label><label>Responsable declarado <input name="responsable" maxlength="200" required></label><label>Comentario <textarea name="comentario" maxlength="2000" required></textarea></label><p id="pac-revision-error" role="alert" class="error"></p><button>Guardar revisión</button> <button type="button" data-act="close">Cancelar</button></form>`);
    document.querySelector('#pac-revision-form').onsubmit=async e=>{e.preventDefault();const valores=new FormData(e.currentTarget),responsable=String(valores.get('responsable')||'').trim(),comentario=String(valores.get('comentario')||'').trim(),decision=String(valores.get('decision')||'');
      try{if(!responsable||!comentario||!['pendiente','observada','revisada'].includes(decision))throw Error('Completa responsable, comentario y resultado.');await refresh();const interno=window.mopPacConciliacion.pagoHasta(records,f.proceso,Number(f.fecha.slice(0,4)),f.fecha),comparacion=window.mopPacConciliacion.estadoComparacion(interno,f.monto);
        await new Promise((resolve,reject)=>{const t=db.transaction('processes','readwrite'),s=t.objectStore('processes'),q=s.get(f.proceso);let motivo='';q.onsuccess=()=>{const p=q.result;if(!p){motivo='El proceso ya no existe.';t.abort();return}if(p.pacRevisiones!=null&&!Array.isArray(p.pacRevisiones)){motivo='El historial existente no es válido.';t.abort();return}const revision={id:crypto.randomUUID(),fechaCorte:f.fecha,montoFuente:f.monto,referencia:f.referencia,montoInterno:interno.total,diferencia:comparacion.diferencia,estadoComparacion:comparacion.estado,excluidos:interno.excluidos,decision,responsable,comentario,registradaEn:new Date().toISOString()};s.put({...p,pacRevisiones:[...(p.pacRevisiones||[]),revision]})};t.oncomplete=resolve;t.onabort=()=>reject(Error(motivo||'No se pudo guardar la revisión.'));t.onerror=()=>{}});
        await refresh();document.querySelector('#dialog').close();actualizarHistorial();
      }catch(err){document.querySelector('#pac-revision-error').textContent=err.message}
    };
  }
  new MutationObserver(mostrar).observe(document.body,{childList:true,subtree:true});mostrar();
})();
