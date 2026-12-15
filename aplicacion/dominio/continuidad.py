"""Evaluación orientativa de continuidad; no acredita cobertura contractual."""
import calendar
from datetime import date

def continuity(contract, successor, today=None):
    today=today or date.today()
    if not contract['recurring']:
        return {'status':'no_recurrente','message':'Contrato no recurrente','days_remaining':None}
    if not contract['end_date']:
        return {'status':'sin_fecha','message':'Falta fecha de término','days_remaining':None}
    end=date.fromisoformat(contract['end_date']); days=(end-today).days
    if successor and days<0:
        return {'status':'vencido_con_sucesor','message':'Contrato vencido; sucesor registrado, verificar cobertura efectiva','days_remaining':days,'successor_id':successor}
    if successor:
        return {'status':'sucesor_registrado','message':'Existe proceso sucesor; revisar su avance','days_remaining':days,'successor_id':successor}
    month_index=end.year*12+end.month-1-contract['lead_months']
    y,m=divmod(month_index,12);m+=1
    threshold=date(y,m,min(end.day,calendar.monthrange(y,m)[1]))
    if days<0:
        return {'status':'vencido_sin_sucesor','message':'Contrato vencido sin proceso sucesor','days_remaining':days}
    if today>=threshold:
        return {'status':'iniciar_sucesor','message':'Recomendación: iniciar proceso sucesor','days_remaining':days}
    return {'status':'fuera_ventana','message':'Sin sucesor registrado; fuera de la ventana de anticipación','days_remaining':days}
