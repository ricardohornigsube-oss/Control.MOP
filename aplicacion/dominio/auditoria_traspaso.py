"""Inspección sin escritura de exportaciones del prototipo MOP RC5."""
from collections import Counter

def auditar(datos):
    if not isinstance(datos,dict) or datos.get('schema')!='mop-rc5-prototype' or datos.get('version')!=1:
        raise ValueError('Formato de respaldo no compatible')
    processes=datos.get('processes'); records=datos.get('records')
    if not isinstance(processes,list) or not isinstance(records,list):
        raise ValueError('El respaldo debe contener procesos y registros')
    if any(not isinstance(p,dict) for p in processes) or any(not isinstance(r,dict) for r in records):
        raise ValueError('Procesos y registros deben ser objetos')
    errors=[]
    def ids(items,label):
        valid=[]
        for item in items:
            value=item.get('id')
            if not isinstance(value,str) or not value.strip(): errors.append(label+' sin ID válido')
            else: valid.append(value.strip())
        seen=Counter(x.casefold() for x in valid)
        errors.extend(label+' duplicado: '+key for key,n in seen.items() if n>1)
        return {x.casefold() for x in valid}
    process_ids=ids(processes,'Proceso'); record_ids=ids(records,'Registro')
    by_record={r.get('id',''):r for r in records if isinstance(r.get('id'),str)}
    for p in processes:
        successor=p.get('successor')
        if successor and str(successor).casefold() not in process_ids:
            errors.append('Sucesor inexistente: '+str(successor))
    for r in records:
        process=str(r.get('processId',''))
        if process.casefold() not in process_ids:
            errors.append('Registro sin proceso válido: '+str(r.get('id','')))
        for field in ('installmentId','sourceId'):
            target=r.get(field)
            if target:
                original=by_record.get(target)
                if str(target).casefold() not in record_ids or not original or original.get('processId')!=r.get('processId'):
                    errors.append('Referencia '+field+' inválida en '+str(r.get('id','')))
    return {'procesos':len(processes),'registros':len(records),'tipos':dict(Counter(str(r.get('type','Sin tipo')) for r in records)),
            'errores':errors,'apto_para_importar':False,
            'observacion':'La auditoría no migra datos: se requiere mapeo y conciliación por tipo documental y financiero.'}
