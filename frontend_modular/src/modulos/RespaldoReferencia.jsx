import {useState} from 'react';
import {leerRespaldoLocal} from '../servicios/respaldoLocal.js';

export default function RespaldoReferencia(){
  const [estado,setEstado]=useState(''),[error,setError]=useState(''),[ocupado,setOcupado]=useState(false);
  async function descargar(){setOcupado(true);setError('');setEstado('');try{
    const copia=await leerRespaldoLocal();const blob=new Blob([JSON.stringify(copia,null,2)],{type:'application/json'});
    const url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download='respaldo-mop-'+copia.exportedAt.slice(0,10)+'.json';document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);
    setEstado(`Se preparó una copia con ${copia.processes.length} procesos, ${copia.records.length} registros y ${copia.pacGlobal.length} partidas de presupuesto PAC. Comprueba el archivo descargado.`);
  }catch(e){setError(e.message)}finally{setOcupado(false)}}
  return <section><h2>Configuración y respaldo</h2><p>Descarga una copia de procesos, registros y presupuesto PAC global de este navegador y este sitio. Puede incluir el contenido de documentos y adjuntos guardados en esos registros, además de datos sensibles. No incluye archivos almacenados externamente ni otras configuraciones. Guárdalo en un lugar seguro y no lo publiques.</p><button type="button" disabled={ocupado} onClick={descargar}>{ocupado?'Preparando…':'Descargar respaldo JSON'}</button>{estado&&<p role="status">{estado}</p>}{error&&<p role="alert">{error}</p>}<p>La restauración aún no está disponible en React. Para restaurar una copia compatible, usa el sistema de referencia y revisa cuidadosamente su advertencia antes de reemplazar datos. GitHub y AWS mantienen datos locales separados incluso en el mismo navegador.</p></section>;
}
