import {useState} from 'react';
import {leerRespaldoLocal} from '../servicios/respaldoLocal.js';

export default function RespaldoReferencia(){
  const [estado,setEstado]=useState(''),[error,setError]=useState(''),[ocupado,setOcupado]=useState(false);
  async function descargar(){setOcupado(true);setError('');setEstado('');try{
    const copia=await leerRespaldoLocal();const blob=new Blob([JSON.stringify(copia,null,2)],{type:'application/json'});
    const url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download='respaldo-mop-'+copia.exportedAt.slice(0,10)+'.json';document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);
    setEstado(`Se preparó una copia con ${copia.processes.length} procesos y ${copia.records.length} registros. Comprueba el archivo descargado.`);
  }catch(e){setError(e.message)}finally{setOcupado(false)}}
  return <section><h2>Configuración y respaldo</h2><p>Descarga una copia de procesos y registros de este navegador. Incluye referencias documentales, no archivos externos ni configuraciones. El archivo puede contener información sensible: guárdalo en un lugar seguro.</p><button type="button" disabled={ocupado} onClick={descargar}>{ocupado?'Preparando…':'Descargar respaldo JSON'}</button>{estado&&<p role="status">{estado}</p>}{error&&<p role="alert">{error}</p>}<p>La restauración aún no está disponible en React. Para restaurar una copia compatible, usa el sistema de referencia y revisa cuidadosamente su advertencia antes de reemplazar datos.</p></section>;
}
