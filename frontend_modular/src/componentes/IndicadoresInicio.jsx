export default function IndicadoresInicio({data}){
  const indicadores=[['Procesos',data.processes],['En RFI',data.stages.rfi],['En licitación',data.stages.licitacion],['Contratos',data.contracts],['Iniciar sucesor',data.continuity.iniciar_sucesor]];
  return <><p>Alcance: {data.scope || 'cartera filtrada'}</p><div className="indicadores">{indicadores.map(([label,value])=><article key={label}><span>{label}</span><strong>{value}</strong></article>)}</div></>;
}
