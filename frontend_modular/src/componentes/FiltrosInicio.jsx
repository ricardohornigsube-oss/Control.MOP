const unicos=(procesos,campo)=>[...new Set(procesos.map(p=>p[campo]).filter(Boolean))].sort((a,b)=>String(a).localeCompare(String(b),'es'));

export default function FiltrosInicio({catalogos,filtros,cambiar,limpiar}){
  const select=(name,label,items)=><label>{label}<select name={name} value={filtros[name]} onChange={cambiar}><option value="">Todos</option>{items.map(item=><option value={item.value} key={item.value}>{item.label}</option>)}</select></label>;
  return <div className="filtros-panel">{select('service','Servicio',catalogos.servicios.map(s=>({value:s.id,label:s.name})))}{select('rfi_year','Año RFI',unicos(catalogos.procesos,'rfi_year').map(v=>({value:v,label:v})))}{select('tender_year','Año licitación',unicos(catalogos.procesos,'tender_year').map(v=>({value:v,label:v})))}{select('responsible','Responsable',unicos(catalogos.procesos,'responsible').map(v=>({value:v,label:v})))}<label>Buscar<input name="search" type="search" value={filtros.search} onChange={cambiar}/></label><button type="button" onClick={limpiar}>Limpiar filtros</button></div>;
}
