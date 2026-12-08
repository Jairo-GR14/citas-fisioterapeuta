"""Consultas administrativas paginadas: no expedientes ni notas clínicas."""
from datetime import date
from django.db.models import Count, Max, Q, Sum
from django.db.models.functions import TruncMonth
from django.http import JsonResponse
from django.views.decorators.cache import never_cache

from calificaciones.models import Calificacion
from citas.api_views import error, identidad, metodo
from citas.models import Cita
from fisioterapeutas.models import Fisioterapeuta
from pacientes.models import Paciente

PAGE_SIZE = 25
KINDS = {'citas', 'pacientes', 'fisioterapeutas', 'ingresos', 'calificaciones'}


def name(profile):
    user = profile.usuario
    return user.get_full_name().strip() or user.username


def name_filter(prefix, query):
    result = Q()
    for word in query.split():
        result &= (Q(**{prefix + 'first_name__icontains': word}) |
                   Q(**{prefix + 'last_name__icontains': word}) |
                   Q(**{prefix + 'username__icontains': word}))
    return result


def cents(value):
    return None if value is None else int(value * 100)


@never_cache
def detalle(request, kind):
    denied = metodo(request, ('GET',))
    if denied is not None:
        return denied
    user, denied = identidad(request, admin=True)
    if denied is not None:
        return denied
    if kind not in KINDS:
        return error('NOT_FOUND', 'Reporte no encontrado.', 404)
    allowed = {'page', 'q'}
    if kind in {'citas', 'ingresos', 'calificaciones'}:
        allowed |= {'start', 'end'}
    if kind == 'citas':
        allowed.add('status')
    try:
        if set(request.GET) - allowed or any(len(v) != 1 for _, v in request.GET.lists()):
            raise ValueError
        page = int(request.GET.get('page', '1'))
        query = request.GET.get('q', '').strip()
        if not 1 <= page <= 100000 or len(query) > 100:
            raise ValueError
        bounds = {}
        for key in ('start', 'end'):
            raw = request.GET.get(key, '')
            if raw:
                parsed = date.fromisoformat(raw)
                if parsed.isoformat() != raw:
                    raise ValueError
                bounds[key] = parsed
        if len(bounds) == 2 and bounds['start'] > bounds['end']:
            raise ValueError
        status = request.GET.get('status', '')
        if status and status not in Cita.Estado.values:
            raise ValueError
    except (ValueError, OverflowError):
        return error('VALIDATION_ERROR', 'Filtros o página inválidos.', 400)

    summary = {}
    if kind in {'pacientes', 'fisioterapeutas'}:
        model = Paciente if kind == 'pacientes' else Fisioterapeuta
        qs = model.objects.select_related('usuario__usuario').annotate(
            appointments=Count('citas'), lastDate=Max('citas__fecha'),
            completed=Count('citas', filter=Q(citas__estado=Cita.Estado.FINALIZADA)),
        ).order_by('usuario__usuario__first_name', 'usuario__usuario__last_name', 'pk')
        if query:
            qs = qs.filter(name_filter('usuario__usuario__', query))
        def serialize(row):
            return dict(id=str(row.pk), name=name(row.usuario), active=row.activo and row.usuario.activo and row.usuario.usuario.is_active,
                        appointments=row.appointments, completed=row.completed,
                        lastDate=row.lastDate.isoformat() if row.lastDate else None)
    else:
        appointments = Cita.objects.select_related('paciente__usuario__usuario', 'fisioterapeuta__usuario__usuario', 'servicio')
        for key, op in [('start', 'gte'), ('end', 'lte')]:
            if key in bounds:
                appointments = appointments.filter(**{'fecha__' + op: bounds[key]})
        if query:
            if kind == 'ingresos':
                appointments = appointments.filter(servicio__nombre__icontains=query)
            else:
                appointments = appointments.filter(name_filter('paciente__usuario__usuario__', query) | name_filter('fisioterapeuta__usuario__usuario__', query) | Q(servicio__nombre__icontains=query))
        if kind == 'citas':
            qs = appointments.filter(estado=status) if status else appointments
            qs = qs.order_by('-fecha', '-hora', '-pk')
            summary = {state: qs.filter(estado=state).count() for state in Cita.Estado.values}
            def serialize(row):
                return dict(id=str(row.pk), date=row.fecha.isoformat(), time=row.hora.strftime('%H:%M'), patient=name(row.paciente.usuario), professional=name(row.fisioterapeuta.usuario), service=row.servicio.nombre, status=row.estado)
        elif kind == 'ingresos':
            finished = appointments.filter(estado=Cita.Estado.FINALIZADA)
            summary = dict(totalFinalCents=cents(finished.aggregate(total=Sum('costo_final'))['total']) or 0,
                           withoutCost=finished.filter(costo_final__isnull=True).count())
            qs = finished.filter(costo_final__isnull=False).order_by().annotate(month=TruncMonth('fecha')).values('month', 'servicio_id', 'servicio__nombre').annotate(quantity=Count('pk'), total=Sum('costo_final')).order_by('-month', 'servicio__nombre', 'servicio_id')
            def serialize(row):
                return dict(id=f"{row['month'].isoformat()}-{row['servicio_id']}", month=row['month'].isoformat(), service=row['servicio__nombre'], quantity=row['quantity'], totalCents=cents(row['total']))
        else:
            qs = Calificacion.objects.filter(cita__in=appointments).select_related('cita__servicio', 'cita__fisioterapeuta__usuario__usuario').order_by('-fecha_creacion', '-pk')
            def serialize(row):
                return dict(id=str(row.pk), appointmentId=str(row.cita_id), date=row.cita.fecha.isoformat(), service=row.cita.servicio.nombre, professional=name(row.cita.fisioterapeuta.usuario), score=row.puntuacion, comment=row.comentario)
    total = qs.count()
    start = (page - 1) * PAGE_SIZE
    return JsonResponse(dict(mode='api', userId=str(user.pk), role='ADMINISTRADOR', kind=kind, page=page,
                             pageSize=PAGE_SIZE, total=total, summary=summary,
                             items=[serialize(row) for row in qs[start:start + PAGE_SIZE]]))
