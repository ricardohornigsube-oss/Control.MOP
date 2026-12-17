/* Planificación PAC local: los pagos siguen siendo registros del expediente. */
(()=>{
  'use strict';
  const meses=['Enero','Febrero','Marzo','Abril','Mayo','Junio','Julio','Agosto','Septiembre','Octubre','Noviembre','Diciembre'];
  let ano=new Date().getFullYear(), subtitulo='';
  const seguro=x=>x!==null&&x!==undefined&&String(x).trim()!==''&&Number.isSafeInteger(Number(x))&&Number(x)>=0;
  const n=x=>seguro(x)?Number(x):0;
  const suma=xs=>xs.reduce((a,b)=>a+b,0);
  const clp=x=>new Intl.NumberFormat('es-CL',{style:'currency',currency:'CLP',maximumFractionDigits:0}).format(x);
  function calcular(p,registros,y){
    const plan=p.pacPlanes?.[y]; if(!plan)return null;
    const inicial=Array.from({length:12},(_,i)=>n(plan.inicial?.[i]));
    const vigente=Array.from({length:12},(_,i)=>n(plan.vigente?.[i]));
    const facturado=Array(12).fill(0),pagado=Array(12).fill(0);let excluidos=0;
    for(const r of registros.filter(x=>x.processId===p.id&&['Factura','Nota de crédito','Pago','Reverso'].includes(x.type))){
      if(!/^\d{4}-\d{2}-\d{2}$/.test(r.date||'')||!seguro(r.amount)){excluidos++;continue}
      if(Number(r.date.slice(0,4))!==Number(y))continue;
      const mes=Number(r.date.slice(5,7))-1;if(mes<0||mes>11){excluidos++;continue}
      const v=Number(r.amount);if(r.type==='Factura')facturado[mes]+=v;if(r.type==='Nota de crédito')facturado[mes]-=v;if(r.type==='Pago')pagado[mes]+=v;if(r.type==='Reverso')pagado[mes]-=v;
    }
    return {p,plan,inicial,vigente,facturado,pagado,excluidos};
  }
  function resumen(filas){return filas.reduce((a,f)=>({inicial:a.inicial+suma(f.inicial),vigente:a.vigente+suma(f.vigente),facturado:a.facturado+suma(f.facturado),pagado:a.pagado+suma(f.pagado),excluidos:a.excluidos+f.excluidos}),{inicial:0,vigente:0,facturado:0,pagado:0,excluidos:0})}
  window.mopPacVista=()=>{
    const opciones=[...new Set(processes.map(p=>p.pacPlanes?.[ano]?.subtitulo).filter(Boolean))].sort();
    const filas=filtered().map(p=>calcular(p,records,ano)).filter(Boolean).filter(x=>!subtitulo||x.plan.subtitulo===subtitulo),t=resumen(filas);
    if(!Object.values(t).every(Number.isSafeInteger))return '<section class="panel"><h2>Control PAC</h2><p>No es posible calcular los totales con precisión: revisa los montos registrados.</p></section>';
    const tarjetas=[['Programación inicial',t.inicial],['Programación vigente',t.vigente],['Facturado neto',t.facturado],['Pagado neto',t.pagado],['Saldo programación − pago',t.vigente-t.pagado]];
    return `<section class="panel"><h2>Control PAC y programación financiera</h2><p>Plan anual y seguimiento mensual por proceso. La programación no es presupuesto institucional aprobado; factura y pago se muestran por separado.</p><div class="row"><label class="field">Año PAC <input type="number" min="1900" max="2100" id="pac-ano" value="${esc(ano)}"></label><label class="field">Subtítulo <select id="pac-subtitulo"><option value="">Todos</option>${opciones.map(x=>`<option ${x===subtitulo?'selected':''} value="${esc(x)}">${esc(x)}</option>`).join('')}</select></label><button type="button" data-pac="filtros">Aplicar filtros</button><button type="button" data-pac="editar">Planificar proceso</button></div><p>Los filtros de cartera también se aplican. Registros sin fecha o con montos inválidos excluidos: ${t.excluidos}.</p></section><section class="cards">${tarjetas.map(([k,v])=>`<div class="card">${esc(k)}<strong>${esc(clp(v))}</strong></div>`).join('')}</section><section class="panel"><h3>Detalle por proceso</h3><div class="tablewrap"><table><thead><tr><th>Servicio / proceso</th><th>Subtítulo / ítem</th><th>RFI / licitación</th><th>Inicial</th><th>Vigente</th><th>Facturado neto</th><th>Pagado neto</th><th>Acción</th></tr></thead><tbody>${filas.map(f=>`<tr><td>${esc(f.p.serviceKey||'Sin servicio')} · ${esc(f.p.name)}<small>${esc(f.p.id)}</small></td><td>${esc(f.plan.subtitulo||'Sin subtítulo')} · ${esc(f.plan.item||'Sin ítem')}</td><td>${esc(f.p.rfiId||'Sin RFI')} / ${esc(f.p.mp||'Sin licitación')}</td><td>${esc(clp(suma(f.inicial)))}</td><td>${esc(clp(suma(f.vigente)))}</td><td>${esc(clp(suma(f.facturado)))}</td><td>${esc(clp(suma(f.pagado)))}</td><td><button data-pac="editar" data-id="${esc(f.p.id)}">Editar plan</button><button data-act="open" data-id="${esc(f.p.id)}">Expediente</button></td></tr>`).join('')||'<tr><td colspan="8">No hay planes para los filtros seleccionados.</td></tr>'}</tbody></table></div></section><section class="panel"><h3>Programación y ejecución mensual</h3><div class="tablewrap"><table><thead><tr><th>Mes</th><th>Inicial</th><th>Vigente</th><th>Facturado neto</th><th>Pagado neto</th></tr></thead><tbody>${meses.map((m,i)=>`<tr><td>${m}</td>${['inicial','vigente','facturado','pagado'].map(k=>`<td>${esc(clp(suma(filas.map(f=>f[k][i]))))}</td>`).join('')}</tr>`).join('')}</tbody></table></div><p>Facturado neto = facturas − notas de crédito; pagado neto = pagos − reversos. Saldo mostrado = programación vigente − pagado neto; no es saldo contractual ni devengo.</p><p>Las cifras son internas, no conciliadas, y permanecen en este navegador. No cargues información institucional real.</p></section>`;
  };
  function editar(id){
    if(!processes.length){alert('Primero crea un proceso en la cartera.');return}
    const p=processes.find(x=>x.id===id)||processes[0],plan=p.pacPlanes?.[ano]||{};
    showDialog(`<h2 id="dialogtitle">Planificación PAC ${esc(ano)}</h2><p>El plan pertenece a un proceso y se incluye en su respaldo JSON. Los pagos se registran en Finanzas, no aquí.</p><div id="pac-error" class="error" role="alert"></div><form id="pac-form"><label class="field">Proceso <select name="processId" required>${processes.map(x=>`<option value="${esc(x.id)}" ${x.id===p.id?'selected':''}>${esc(x.id)} · ${esc(x.name)}</option>`).join('')}</select></label><p>Si cambias el proceso, se cargarán sus datos guardados para este año.</p><div class="formgrid"><label>Subtítulo / partida <input name="subtitulo" maxlength="40" value="${esc(plan.subtitulo||'')}"></label><label>Ítem PAC <input name="item" maxlength="200" value="${esc(plan.item||'')}"></label></div><div class="tablewrap"><table><thead><tr><th>Mes</th><th>Programado inicial CLP</th><th>Programado vigente CLP</th></tr></thead><tbody>${meses.map((m,i)=>`<tr><td>${m}</td><td><input aria-label="${m} inicial" name="i${i}" type="number" min="0" max="9007199254740991" step="1" value="${esc(plan.inicial?.[i]??0)}" required></td><td><input aria-label="${m} vigente" name="v${i}" type="number" min="0" max="9007199254740991" step="1" value="${esc(plan.vigente?.[i]??0)}" required></td></tr>`).join('')}</tbody></table></div><p><button class="primary">Guardar planificación</button> <button type="button" data-act="close">Cancelar</button></p></form>`);
    const form=document.querySelector('#pac-form');form.elements.processId.addEventListener('change',e=>{const id=e.target.value;document.querySelector('#dialog').close();editar(id)});
    form.addEventListener('submit',async e=>{e.preventDefault();const f=new FormData(form),initial=meses.map((_,i)=>Number(f.get('i'+i))),current=meses.map((_,i)=>Number(f.get('v'+i)));
      if(![...initial,...current].every(seguro)||![suma(initial),suma(current)].every(Number.isSafeInteger)){document.querySelector('#pac-error').textContent='Revisa los montos: deben ser enteros no negativos dentro del rango permitido.';return}
      const proceso=processes.find(x=>x.id===f.get('processId'));if(!proceso){document.querySelector('#pac-error').textContent='El proceso ya no existe.';return}
      const actualizado={...proceso,pacPlanes:{...(proceso.pacPlanes||{}),[ano]:{subtitulo:String(f.get('subtitulo')).trim(),item:String(f.get('item')).trim(),inicial:initial,vigente:current}}};
      try{await tx('processes','readwrite',s=>s.put(actualizado));await refresh();document.querySelector('#dialog').close();render()}catch(err){document.querySelector('#pac-error').textContent='No se pudo guardar la planificación: '+err.message}
    });
  }
  document.addEventListener('click',e=>{const button=e.target.closest('[data-pac]');if(!button)return;if(button.dataset.pac==='editar')editar(button.dataset.id);if(button.dataset.pac==='filtros'){const valor=Number(document.querySelector('#pac-ano').value);if(!Number.isInteger(valor)||valor<1900||valor>2100){alert('Ingresa un año entre 1900 y 2100.');return}const anterior=ano;ano=valor;subtitulo=anterior===ano?document.querySelector('#pac-subtitulo').value:'';render()}});
  if(typeof module!=='undefined')module.exports={calcular,resumen};
})();
