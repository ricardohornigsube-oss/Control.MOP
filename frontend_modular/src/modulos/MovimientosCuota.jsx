const formato = n => new Intl.NumberFormat('es-CL', {style:'currency',currency:'CLP',maximumFractionDigits:0}).format(n);
const tipos = {factura:'Factura', nota_credito:'Nota de crédito', pago:'Pago', reverso:'Reverso'};

export default function MovimientosCuota({cuota}) {
  const movimientos = cuota.movements || [];
  const porId = new Map(movimientos.map(m => [m.id, m]));
  return <details>
    <summary>Ver movimientos de cuota {cuota.installment_number} ({movimientos.length})</summary>
    {movimientos.length === 0 ? <p>No hay movimientos registrados.</p> :
      <div className="tabla"><table><thead><tr><th scope="col">Tipo</th><th scope="col">Referencia</th><th scope="col">Documento de origen</th><th scope="col">Monto</th></tr></thead>
        <tbody>{movimientos.map(m => <tr key={m.id}>
          <td>{tipos[m.type] || m.type}</td><td>{m.reference}</td>
          <td>{m.source_id ? (porId.get(m.source_id)?.reference || `Movimiento ${m.source_id}`) : '—'}</td>
          <td>{formato(m.amount)}</td>
        </tr>)}</tbody></table></div>}
    <p>Son movimientos internos de prueba, no comprobantes de pago ni conciliaciones oficiales.</p>
  </details>;
}
