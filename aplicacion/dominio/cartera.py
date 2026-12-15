"""Filtros y clasificación de cartera independientes del transporte y la base."""

def filtrar_procesos(procesos, filtros):
    servicio = filtros.get('service', '')
    ano_rfi = filtros.get('rfi_year', '')
    ano_licitacion = filtros.get('tender_year', '')
    responsable = filtros.get('responsible', '')
    busqueda = filtros.get('search', '').casefold()
    if any(valor and not valor.isdigit() for valor in (servicio, ano_rfi, ano_licitacion)):
        raise ValueError('Filtro numérico inválido')
    campos = ('id', 'name', 'service', 'responsible', 'rfi_id', 'tender_id')
    return [p for p in procesos if (not servicio or str(p['service_id']) == servicio)
            and (not ano_rfi or str(p['rfi_year']) == ano_rfi)
            and (not ano_licitacion or str(p['tender_year']) == ano_licitacion)
            and (not responsable or p['responsible'] == responsable)
            and (not busqueda or any(busqueda in str(p[c] or '').casefold() for c in campos))]


def contar_etapas(procesos):
    """Agrupación existente del panel; los estados sin categoría van a otras."""
    etapas = {'rfi': 0, 'licitacion': 0, 'contrato': 0, 'otras': 0}
    for proceso in procesos:
        etapa = proceso['stage'].casefold()
        if 'rfi' in etapa:
            categoria = 'rfi'
        elif any(texto in etapa for texto in ('licitaci', 'bases', 'ofertas', 'comisión', 'adjudicaci')):
            categoria = 'licitacion'
        elif any(texto in etapa for texto in ('contrato', 'operaci', 'implementaci')):
            categoria = 'contrato'
        else:
            categoria = 'otras'
        etapas[categoria] += 1
    return etapas
