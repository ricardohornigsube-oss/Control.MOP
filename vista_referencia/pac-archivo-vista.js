/* Comparación temporal y local; no importa, certifica ni modifica movimientos. */
(()=>{
  'use strict';
  const clp=n=>new Intl.NumberFormat('es-CL',{style:'currency',currency:'CLP',maximumFractionDigits:0}).format(n);
  function mostrar(){
    if(view!=='PAC y presupuesto'||selected)return;
    const app=document.querySelector('#app');if(!app||app.querySelector('#pac-archivo'))return;
    const panel=document.createElement('section');panel.id='pac-archivo';panel.className='panel';
    panel.innerHTML='<h3>Comparar archivo de referencia</h3><p>Prueba local con archivo CSV UTF-8 separado por punto y coma. No se envía ni se guardan sus filas; no constituye conciliación oficial.</p><p>Columnas, en este orden: <code>proceso_id;fecha_corte;monto_pagado_clp;referencia</code>. Una fila por proceso y fecha de corte; importe entero en CLP.</p><label>Archivo de referencia <input type="file" id="pac-archivo-fichero" accept=".csv,text/csv"></label> <button type="button" id="pac-archivo-validar">Validar y comparar</button><div id="pac-archivo-resultado" role="status"></div>';
    app.append(panel);
    panel.querySelector('#pac-archivo-validar').onclick=async()=>{
      const resultado=panel.querySelector('#pac-archivo-resultado'),fichero=panel.querySelector('#pac-archivo-fichero').files[0];resultado.textContent='';
      try{
        if(!fichero||fichero.size===0||fichero.size>2*1024*1024||!/\.csv$/i.test(fichero.name))throw Error('Selecciona un CSV de hasta 2 MB.');
        const filas=window.mopPacArchivo.parsear(await fichero.text());
        const cuerpo=filas.map(f=>{
          const p=processes.find(x=>x.id===f.proceso);if(!p)return `<tr><td>${esc(f.proceso)}</td><td>${esc(f.fecha)}</td><td>${esc(clp(f.monto))}</td><td>—</td><td>—</td><td>Proceso no encontrado</td><td>${esc(f.referencia)}</td></tr>`;
          const interno=window.mopPacConciliacion.pagoHasta(records,p.id,Number(f.fecha.slice(0,4)),f.fecha),comparacion=window.mopPacConciliacion.estadoComparacion(interno,f.monto),estado={parcial:'Parcial: revisar datos',coincide:'Montos coinciden',diferencia:'Diferencia por revisar'}[comparacion.estado];
          return `<tr><td>${esc(p.id)}</td><td>${esc(f.fecha)}</td><td>${esc(clp(f.monto))}</td><td>${esc(clp(interno.total))}</td><td>${esc(clp(comparacion.diferencia))}</td><td>${esc(estado)}${interno.excluidos?` (${interno.excluidos} excluidos)`:''}</td><td>${esc(f.referencia)}</td></tr>`;
        }).join('');
        resultado.innerHTML=`<p>${filas.length} filas validadas. Diferencia = pago interno − monto declarado. Una coincidencia no acredita un pago oficial.</p><div class="tablewrap"><table><thead><tr><th>Proceso</th><th>Corte</th><th>Fuente declarada</th><th>Pago interno</th><th>Diferencia</th><th>Estado</th><th>Referencia</th></tr></thead><tbody>${cuerpo}</tbody></table></div>`;
      }catch(e){resultado.textContent='Archivo rechazado: '+e.message}
    };
  }
  new MutationObserver(mostrar).observe(document.body,{childList:true,subtree:true});mostrar();
})();
