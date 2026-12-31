/* Archivos ficticios locales: guardados dentro del registro, incluidos en JSON. */
(()=>{
 const MAX=500*1024;
 const etapas=['Iniciativa','RFI','Licitación','Contrato','Implementación','Cierre'];
 const areasPorEtapa={'Iniciativa':'Documentos','RFI':'RFI','Licitación':'Licitación','Contrato':'Contrato y operación','Implementación':'Implementación','Cierre':'Documentos'};
 function texto(tag,value){const e=document.createElement(tag);e.textContent=value;return e}
 function campo(form,label,control){const e=document.createElement('label');e.className='field';e.append(document.createTextNode(label),control);form.append(e);return control}
 function input(type,name){const e=document.createElement('input');e.type=type;e.name=name;e.required=true;return e}
 function datosArchivo(archivo){return new Promise((ok,fail)=>{const reader=new FileReader();reader.onload=()=>ok(reader.result);reader.onerror=()=>fail(Error('No se pudo leer el archivo.'));reader.readAsDataURL(archivo)})}
 async function registrarRevision(e,proceso,documento,panel){
  e.preventDefault();const form=e.currentTarget,estado=panel.querySelector('[role=status]'),button=form.querySelector('button');
  const persona=form.elements.persona.value.trim(),area=form.elements.area.value.trim(),decision=form.elements.decision.value,comentario=form.elements.observacion.value.trim();
  if(!persona||!area||!comentario||!['Pendiente','Observado','Aprobado','Rechazado'].includes(decision)){estado.textContent='Completa persona, área, decisión y comentario.';return}
  button.disabled=true;
  try{await new Promise((resolve,reject)=>{
   const t=db.transaction(['records'],'readwrite'),store=t.objectStore('records'),consulta=store.get(documento.id);let error='';
   consulta.onsuccess=()=>{const actual=consulta.result;if(!actual||actual.processId!==proceso||actual.type!=='Versión documental'){error='La versión ya no está disponible.';t.abort();return}
    store.add({id:crypto.randomUUID(),processId:proceso,type:'Validación interna',detail:comentario,date:new Date().toISOString().slice(0,10),responsible:persona,reviewArea:area,recordStatus:decision,documentRecordId:documento.id,documentType:actual.documentType,documentVersion:actual.documentVersion,recordArea:actual.recordArea||areasPorEtapa[actual.documentStage]||'Documentos',amount:0,reference:'Revisión local declarada; no autentica ni autoriza'});
   };t.oncomplete=resolve;t.onabort=()=>reject(Error(error||'No se pudo guardar la revisión.'));t.onerror=()=>{};
  });await refresh();render()}catch(error){estado.textContent=error.message;button.disabled=false}
 }
 async function guardar(e,proceso,panel){
  e.preventDefault();const form=e.currentTarget,estado=panel.querySelector('[role=status]'),button=form.querySelector('button');
  const archivo=form.elements.archivo.files[0],nombre=form.elements.nombre.value.trim(),version=form.elements.version.value.trim(),etapa=form.elements.etapa.value,comentario=form.elements.comentario.value.trim();
  if(!archivo||!archivo.size||archivo.size>MAX||!nombre||!version||!etapas.includes(etapa)){estado.textContent='Completa los campos; el archivo debe pesar entre 1 byte y 500 KB.';return}
  if(!/\.(pdf|doc|docx|xlsx|txt|png|jpg|jpeg)$/i.test(archivo.name)){estado.textContent='Formato no admitido. Selecciona PDF, Word, Excel, texto o imagen PNG/JPG.';return}
  button.disabled=true;estado.textContent='Guardando…';
  try{
   const contenido=await datosArchivo(archivo),id=crypto.randomUUID();
   await new Promise((resolve,reject)=>{
    const t=db.transaction(['processes','records'],'readwrite'),ps=t.objectStore('processes'),rs=t.objectStore('records');
    const procesoActual=ps.get(proceso),existentes=rs.index('processId').getAll(proceso);let mensaje='';
    existentes.onsuccess=()=>{
     if(!procesoActual.result){mensaje='El proceso ya no existe.';t.abort();return}
     if(existentes.result.some(r=>r.type==='Versión documental'&&String(r.documentType||'').toLocaleLowerCase('es')===nombre.toLocaleLowerCase('es')&&String(r.documentVersion||'').toLocaleLowerCase('es')===version.toLocaleLowerCase('es'))){mensaje='Ya existe esa versión para este documento.';t.abort();return}
     rs.add({id,processId:proceso,type:'Versión documental',detail:comentario||'Archivo de prueba cargado',date:new Date().toISOString().slice(0,10),amount:0,documentType:nombre,documentVersion:version,documentStage:etapa,recordArea:areasPorEtapa[etapa],fileName:archivo.name,fileContent:contenido,reference:'Archivo local incluido en respaldo JSON'});
    };
    t.oncomplete=resolve;t.onabort=()=>reject(Error(mensaje||'No se pudo guardar; verifica el espacio del navegador.'));t.onerror=()=>{};
   });
   await refresh();render();
  }catch(error){estado.textContent=error.message;button.disabled=false}
 }
 function mostrar(){
  if(typeof selected==='undefined'||!selected||typeof tab==='undefined'||tab!=='Documentos'||document.querySelector('#documentos-locales'))return;
  const app=document.querySelector('#app');if(!app)return;
  const proceso=selected,panel=document.createElement('section');panel.id='documentos-locales';panel.className='panel';
  panel.append(texto('h3','Documentos y versiones del expediente'),texto('p','Entorno de prueba: carga únicamente documentos no confidenciales. Los archivos se guardan en este navegador y se incluyen en el respaldo JSON; no se sincronizan con otros equipos. Límite: 500 KB por versión.'),texto('p','Las revisiones registradas aquí son informativas: el sistema no verifica la identidad ni las facultades del revisor. Cada versión inicia sin revisiones y no constituye una aprobación oficial.'));
  const lista=records.filter(r=>r.processId===proceso&&r.type==='Versión documental'&&r.fileContent);
  const form=document.createElement('form');form.className='formgrid';
  const nombre=campo(form,'Nombre del documento',input('text','nombre'));nombre.maxLength=120;
  const version=campo(form,'Versión',input('text','version'));version.maxLength=30;
  const select=document.createElement('select');select.name='etapa';select.required=true;
  const sinEtapa=document.createElement('option');sinEtapa.value='';sinEtapa.textContent='Seleccionar etapa';select.append(sinEtapa);
  for(const etapa of etapas){const o=document.createElement('option');o.value=etapa;o.textContent=etapa;select.append(o)}campo(form,'Etapa del documento',select);
  const file=campo(form,'Archivo (PDF, Word, Excel, TXT o PNG/JPG; hasta 500 KB)',input('file','archivo'));file.accept='.pdf,.doc,.docx,.xlsx,.txt,.png,.jpg,.jpeg';
  const comentario=document.createElement('textarea');comentario.name='comentario';comentario.maxLength=1000;campo(form,'Comentario de cambios',comentario);
  const button=texto('button','Guardar versión');button.type='submit';button.className='primary';form.append(button);form.addEventListener('submit',e=>guardar(e,proceso,panel));
  const carga=document.createElement('details');carga.className='ux-carga-documental';carga.open=lista.length===0;carga.append(texto('summary','Cargar una nueva versión'),form);panel.append(carga);
  const status=texto('p','');status.setAttribute('role','status');panel.append(status);
  panel.append(texto('h4',`Versiones locales (${lista.length})`));
  const iniciativa=processes.find(p=>p.id===proceso)?.initiativeAttachment;
  if(iniciativa){try{const adjunto=JSON.parse(iniciativa),contenido=String(adjunto.content||'').match(/^data:[^,]*;base64,([a-z0-9+/=]+)$/i);if(contenido){const fila=document.createElement('p'),a=texto('a',`Descargar archivo de iniciativa · ${adjunto.name||'Archivo'}`);a.href='data:application/octet-stream;base64,'+contenido[1];a.download=adjunto.name||'archivo';fila.append(a);panel.append(fila)}}catch{panel.append(texto('p','No fue posible leer el adjunto de iniciativa.'))}}
  for(const registro of records.filter(r=>r.processId===proceso&&r.recordAttachment)){
   try{const adjunto=JSON.parse(registro.recordAttachment),contenido=String(adjunto.content||'').match(/^data:[^,]*;base64,([a-z0-9+/=]+)$/i);if(contenido){const fila=document.createElement('p'),a=texto('a',`Descargar ${registro.type} · ${adjunto.name||'Archivo'}`);a.href='data:application/octet-stream;base64,'+contenido[1];a.download=adjunto.name||'archivo';fila.append(a);panel.append(fila)}}catch{panel.append(texto('p','No fue posible leer un adjunto del registro.'))}
  }
  if(!lista.length)panel.append(texto('p','Aún no hay versiones documentales cargadas desde esta sección. Los adjuntos de iniciativa y de registros se muestran por separado.'));
  const resultados=document.createElement('div');resultados.id='versiones-locales-lista';
  if(lista.length){
   const filtros=document.createElement('div');filtros.className='ux-filtros-documentos';
   const buscar=document.createElement('input');buscar.type='search';buscar.placeholder='Nombre o versión';buscar.setAttribute('aria-controls',resultados.id);campo(filtros,'Buscar versión',buscar);
   const filtroEtapa=document.createElement('select');filtroEtapa.setAttribute('aria-controls',resultados.id);
   const todos=document.createElement('option');todos.value='';todos.textContent='Todas las etapas';filtroEtapa.append(todos);
   for(const valor of [...new Set(lista.map(x=>x.documentStage||'Sin etapa'))].sort((a,b)=>a.localeCompare(b,'es'))){const o=document.createElement('option');o.value=valor;o.textContent=valor;filtroEtapa.append(o)}
   campo(filtros,'Filtrar por etapa',filtroEtapa);
   const estadoFiltro=texto('p','');estadoFiltro.setAttribute('role','status');filtros.append(estadoFiltro);
   const limpiar=texto('button','Limpiar búsqueda');limpiar.type='button';filtros.append(limpiar);panel.append(filtros);
   const actualizar=()=>{const q=buscar.value.trim().toLocaleLowerCase('es');let visibles=0;for(const fila of resultados.children){const coincideEtapa=!filtroEtapa.value||fila.dataset.etapa===filtroEtapa.value;const coincideTexto=!q||fila.dataset.busqueda.includes(q);fila.hidden=!(coincideEtapa&&coincideTexto);if(!fila.hidden)visibles++}estadoFiltro.textContent=`Mostrando ${visibles} de ${lista.length} versiones.`};
   buscar.addEventListener('input',actualizar);filtroEtapa.addEventListener('change',actualizar);limpiar.addEventListener('click',()=>{buscar.value='';filtroEtapa.value='';actualizar();buscar.focus()});
   requestAnimationFrame(actualizar);
  }
  for(const item of lista){const fila=document.createElement('div');fila.className='panel';fila.dataset.versionId=item.id;fila.dataset.etapa=item.documentStage||'Sin etapa';fila.dataset.busqueda=[item.documentType,item.documentVersion,item.fileName,item.detail].join(' ').toLocaleLowerCase('es');fila.append(texto('strong',`${item.documentType} · versión ${item.documentVersion}`),texto('p',`${item.documentStage||'Sin etapa'} · ${item.date||'Sin fecha'} · ${item.fileName||'Archivo'}`),texto('p',item.detail||'Sin comentario'));const contenido=String(item.fileContent).match(/^data:[^,]*;base64,([a-z0-9+/=]+)$/i);if(contenido){const enlace=texto('a','Descargar archivo');enlace.href='data:application/octet-stream;base64,'+contenido[1];enlace.download=item.fileName||'archivo';fila.append(enlace)}else fila.append(texto('p','El archivo guardado no tiene un formato válido.'));
   const revisiones=records.filter(r=>r.processId===proceso&&r.documentRecordId===item.id);fila.append(texto('h5',`Revisiones declaradas (${revisiones.length})`));
   if(!revisiones.length)fila.append(texto('p','Sin revisiones registradas para esta versión.'));
   for(const rev of revisiones)fila.append(texto('p',`${rev.date||'Sin fecha'} · ${rev.responsible||'Sin persona'} · ${rev.reviewArea||'Sin área'} · ${rev.recordStatus||'Sin decisión'}: ${rev.detail||''}`));
   const detalle=document.createElement('details'),titulo=texto('summary','Registrar comentario o revisión de esta versión');detalle.append(titulo);
   const revision=document.createElement('form');revision.className='formgrid';const persona=campo(revision,'Nombre del revisor (declarado)',input('text','persona'));persona.maxLength=120;const area=campo(revision,'Área del revisor (declarada)',input('text','area'));area.maxLength=120;
   const decision=document.createElement('select');decision.name='decision';for(const estado of ['Pendiente','Observado','Aprobado','Rechazado']){const o=document.createElement('option');o.value=estado;o.textContent=estado;decision.append(o)}campo(revision,'Decisión declarada',decision);
   const obs=document.createElement('textarea');obs.name='observacion';obs.required=true;obs.maxLength=1000;campo(revision,'Comentario',obs);const enviar=texto('button','Guardar revisión local');enviar.type='submit';revision.append(enviar);revision.addEventListener('submit',e=>registrarRevision(e,proceso,item,panel));detalle.append(revision);fila.append(detalle);resultados.append(fila)
  }
  panel.append(resultados);
  app.append(panel);
 }
 new MutationObserver(mostrar).observe(document.body,{childList:true,subtree:true});mostrar();
})();
