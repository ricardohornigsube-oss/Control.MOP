import {useState} from 'react';
import {guardar} from '../servicios/api.js';
import Estado from '../componentes/Estado.jsx';

const tipos = {hito:'Hito', acuerdo:'Acuerdo', incidencia:'Incidencia', entregable:'Entregable', cambio:'Cambio', aprendizaje:'Aprendizaje'};

export default function LibroImplementacion({contrato, rol, actualizar}) {
  const [error, setError] = useState('');
  const [mensaje, setMensaje] = useState('');
  const [guardando, setGuardando] = useState(false);

  async function registrar(evento) {
    evento.preventDefault();
    const formulario = evento.currentTarget;
    setGuardando(true); setError(''); setMensaje('');
    try {
      await guardar('/api/contract-journal', {...Object.fromEntries(new FormData(formulario)), contract_id: contrato.id});
      formulario.reset();
      setMensaje('Anotación guardada en este contrato.');
      await actualizar();
    } catch (err) { setError(err.message); }
    finally { setGuardando(false); }
  }

  return <section aria-label={'Libro de implementación de ' + contrato.reference}>
    <h5>Libro interno de implementación</h5>
    <p>Hitos, incidencias y acuerdos asociados únicamente a este contrato. Este registro no reemplaza el libro de obra oficial.</p>
    {mensaje && <Estado mensaje={mensaje}/>}{error && <Estado mensaje={error} error/>}
    {contrato.journal?.length ? <div className="tabla"><table>
      <thead><tr><th>Tipo</th><th>Asunto y detalle</th><th>Responsable</th><th>Fecha comprometida</th><th>Registro y referencia</th></tr></thead>
      <tbody>{contrato.journal.map(item => <tr key={item.id}>
        <td>{tipos[item.entry_type] || item.entry_type}</td><td><strong>{item.subject}</strong><br/>{item.details}</td>
        <td>{item.responsible || 'Sin asignar'}</td><td>{item.due_date || 'Sin fecha'}</td>
        <td>{item.created_at || '—'} · {item.author || 'Usuario'}{item.evidence_ref && <><br/>Referencia: {item.evidence_ref}</>}</td>
      </tr>)}</tbody></table></div> : <p>Aún no hay anotaciones para este contrato.</p>}
    {rol !== 'lector' && <details><summary>Agregar anotación</summary><form onSubmit={registrar}>
      <label>Tipo <select name="entry_type" required>{Object.entries(tipos).map(([valor, texto]) => <option key={valor} value={valor}>{texto}</option>)}</select></label>
      <label>Asunto <input name="subject" maxLength={200} required/></label>
      <label>Detalle <textarea name="details" maxLength={4000} required/></label>
      <label>Responsable <input name="responsible" maxLength={200}/></label>
      <label>Fecha comprometida <input name="due_date" type="date"/></label>
      <label>Referencia de evidencia <input name="evidence_ref" maxLength={500}/></label>
      <button disabled={guardando}>{guardando ? 'Guardando…' : 'Guardar anotación'}</button>
    </form></details>}
  </section>;
}
