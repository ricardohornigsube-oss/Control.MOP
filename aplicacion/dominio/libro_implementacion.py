"""Reglas del registro interno de implementación de un contrato."""
from datetime import date

TIPOS_ANOTACION = ('hito', 'acuerdo', 'incidencia', 'entregable', 'cambio', 'aprendizaje')


def validar_anotacion(data):
    """Valida y normaliza la entrada sin depender del servidor ni de la base."""
    cid = int(data['contract_id'])
    kind = str(data.get('entry_type', '')).strip()
    subject = str(data.get('subject', '')).strip()
    details = str(data.get('details', '')).strip()
    responsible = str(data.get('responsible', '')).strip()
    due = str(data.get('due_date', '')).strip()
    evidence = str(data.get('evidence_ref', '')).strip()
    if (kind not in TIPOS_ANOTACION or not subject or not details
            or len(subject) > 200 or len(details) > 4000
            or len(responsible) > 200 or len(evidence) > 500):
        raise ValueError('Anotación inválida')
    if due:
        date.fromisoformat(due)
    return cid, kind, subject, details, responsible, due, evidence
