import {useEffect,useState} from 'react';
import {consultar,guardar} from '../servicios/api.js';
import Estado from '../componentes/Estado.jsx';
import {resumenRevisiones} from '../servicios/resumenRevisiones.js';

function Revision({version,actualizar}){
  const [error,setError]=useState('');
  async function enviar(e){e.preventDefault();const form=e.currentTarget;try{await guardar('/api/review-observation',{...Object.fromEntries(new FormData(form)),version_id:version.id});form.reset();setError('');await actualizar()}catch(err){setError(err.message)}}
  return <form onSubmit={enviar}><label>Área <select name="area" required><option value="Tecnica">Contraparte técnica</option><option value="Abastecimiento">Abastecimiento</option><option value="Juridica">Jurídica</option><option value="Otra">Otra área</option></select></label><label>Persona revisora declarada <input name="reviewer" required maxLength={200}/></label><label>Resultado <select name="decision"><option value="observacion">Observación</option><option value="conforme">Conforme</option><option value="rechazo">Rechazo</option></select></label><label>Comentario <input name="comment" required maxLength={4000}/></label><button>Registrar revisión</button>{error&&<Estado mensaje={error} error/>}</form>;
}

function Adjuntar({version,actualizar}){
  const [error,setError]=useState(''),[guardando,setGuardando]=useState(false);
  async function enviar(e){e.preventDefault();const form=e.currentTarget,file=form.elements.archivo.files[0];try{if(!file||file.size===0||file.size>5*1024*1024)throw Error('Selecciona un archivo de hasta 5 MB.');if(!/\.(pdf|docx|xlsx|txt)$/i.test(file.name))throw Error('Selecciona un archivo PDF, DOCX, XLSX o TXT.');setGuardando(true);let contenido=await new Promise((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>resolve(String(reader.result).split(',')[1]);reader.onerror=()=>reject(Error('No se pudo leer el archivo.'));reader.readAsDataURL(file)});await guardar('/api/review-attachment',{version_id:version.id,filename:file.name,content:contenido});form.reset();setError('');await actualizar()}catch(err){setError(err.message)}finally{setGuardando(false)}}
  return <form onSubmit={enviar}><label>Archivo PDF, DOCX, XLSX o TXT (máximo 5 MB) <input name="archivo" type="file" accept=".pdf,.docx,.xlsx,.txt" required/></label><button disabled={guardando}>{guardando?'Guardando…':'Adjuntar archivo'}</button>{error&&<Estado mensaje={error} error/>}</form>;
}

export default function Revisiones({proceso,rol,categoriaFija}){
  const [categoria,setCategoria]=useState(categoriaFija||'rfi'),[versiones,setVersiones]=useState(null),[error,setError]=useState(''),[mensaje,setMensaje]=useState('');
  async function cargar(){const data=await consultar('/api/reviews?process='+encodeURIComponent(proceso.id));setVersiones(data.versions)}
  useEffect(()=>{let activo=true;setVersiones(null);consultar('/api/reviews?process='+encodeURIComponent(proceso.id)).then(data=>{if(activo)setVersiones(data.versions)}).catch(err=>{if(activo)setError(err.message)});return()=>{activo=false}},[proceso.id]);
  async function crear(e){e.preventDefault();const form=e.currentTarget;try{await guardar('/api/review-version',{...Object.fromEntries(new FormData(form)),process_id:proceso.id,category:categoria});form.reset();setError('');setMensaje('Versión registrada.');await cargar()}catch(err){setError(err.message)}}
  const visibles=(versiones||[]).filter(v=>v.category===categoria);
  const resumen=versiones?resumenRevisiones(versiones,categoria):null;
  const etiquetas={pendiente:'Pendiente',conforme:'Conformidad declarada',observacion:'Observación',rechazo:'Rechazo'};
  return <section><h3>Documentos y revisiones · {categoria==='rfi'?'RFI':'Licitación'}</h3><p>Control local de prueba. Una conformidad declarada no constituye aprobación ni firma institucional.</p>{!categoriaFija&&<label>Etapa <select value={categoria} onChange={e=>{setCategoria(e.target.value);setMensaje('')}}><option value="rfi">RFI</option><option value="licitacion">Licitación</option></select></label>}{mensaje&&<Estado mensaje={mensaje}/>} {error&&<Estado mensaje={error} error/>}
    {resumen&&<div className="panel" aria-label="Estado orientativo de la última versión">
      <h4>{resumen.version===null?'Sin versión registrada':'Última versión: '+resumen.version}</h4>
      <p>Seguimiento de prueba: solo considera la última decisión registrada por área para esta versión. No acredita facultades ni aprobación oficial.</p>
      <ul>{resumen.controles.map(a=><li key={a.codigo}>{a.nombre}: {etiquetas[a.decision]||'Estado no reconocido'}</li>)}</ul>
    </div>}
    {!versiones&&!error?<Estado mensaje="Cargando versiones…"/>:visibles.length?visibles.map(v=><article key={v.id}><h4>Versión {v.version} · {v.description}</h4><p>Referencia: {v.reference||'Sin referencia'} · Registrada por {v.author}</p><h5>Archivos</h5>{v.attachments.length?<ul>{v.attachments.map(a=><li key={a.id}><a href={'/api/review-attachment/'+a.id} download={a.filename}>{a.filename}</a></li>)}</ul>:<p>Sin archivos adjuntos.</p>}{rol!=='lector'&&<details><summary>Adjuntar documento</summary><Adjuntar version={v} actualizar={cargar}/></details>}<h5>Revisiones</h5>{v.observations.length?<ul>{v.observations.map(o=><li key={o.id}><span>{o.area} · {o.reviewer} · {o.decision} · {o.comment}</span><br/><small>Persona revisora declarada; cuenta que registró: {o.author || 'No disponible'} · Fecha del servidor: {o.created_at || 'No disponible'}</small></li>)}</ul>:<p>Sin revisiones registradas.</p>}{rol!=='lector'&&<details><summary>Agregar revisión</summary><Revision version={v} actualizar={cargar}/></details>}</article>):<p>Sin versiones registradas en esta etapa.</p>}
    {rol!=='lector'&&<details><summary>Registrar versión</summary><form onSubmit={crear}><label>Descripción <input name="description" required maxLength={1000}/></label><label>Referencia documental (opcional) <input name="reference" maxLength={500}/></label><button>Guardar versión</button></form></details>}
    <p>Los archivos se almacenan localmente en la base de desarrollo; este repositorio no está homologado para información institucional.</p>
  </section>;
}
