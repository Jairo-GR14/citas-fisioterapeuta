"""Panel de la identidad autenticada: agregados y agenda, sin expediente clínico."""
from django.db.models import Q, Sum
from django.http import JsonResponse
from django.utils import timezone
from django.views.decorators.cache import never_cache

from citas.api_views import identidad, metodo, error, rol_de_usuario
from citas.models import Cita
from citas.views import obtener_citas_permitidas
from fisioterapeutas.models import Fisioterapeuta
from pacientes.models import Paciente
from usuarios.models import PerfilUsuario


def _nombre(perfil):
    user = perfil.usuario
    return user.get_full_name().strip() or user.username


def _cita(cita):
    # Allowlist: no motivo, observaciones, diagnóstico ni notas clínicas.
    return {
        'id': str(cita.pk), 'patientId': str(cita.paciente_id),
        'patientName': _nombre(cita.paciente.usuario),
        'physiotherapistId': str(cita.fisioterapeuta_id),
        'physiotherapistName': _nombre(cita.fisioterapeuta.usuario),
        'serviceName': cita.servicio.nombre, 'date': cita.fecha.isoformat(),
        'time': cita.hora.strftime('%H:%M'), 'status': cita.estado,
        'estimatedCostCents': int(cita.costo_estimado * 100),
    }


@never_cache
def dashboard(request):
    invalid = metodo(request, ('GET',))
    if invalid is not None:
        return invalid
    user, denied = identidad(request)
    if denied is not None:
        return denied
    rol = rol_de_usuario(user)
    if rol not in PerfilUsuario.Rol.values:
        return error('FORBIDDEN', 'Rol no autorizado.', 403)
    if request.GET:
        return error('VALIDATION_ERROR', 'El panel no admite filtros ni identidades externas.', 400)
    if rol in ('PACIENTE', 'FISIOTERAPEUTA'):
        perfil = getattr(user, 'perfil', None)
        related = getattr(perfil, 'paciente' if rol == 'PACIENTE' else 'fisioterapeuta', None)
        if related is None or not related.activo:
            return error('FORBIDDEN', 'Perfil asistencial no disponible.', 403)

    now = timezone.localtime()
    day = now.date()
    minute = now.time().replace(second=0, microsecond=0)
    own = obtener_citas_permitidas(user)
    today = own.filter(fecha=day).exclude(estado=Cita.Estado.CANCELADA).order_by('hora', 'pk')
    future = own.filter(estado__in=[Cita.Estado.PROGRAMADA, Cita.Estado.CONFIRMADA]).filter(
        Q(fecha__gt=day) | Q(fecha=day, hora__gte=minute)
    ).order_by('fecha', 'hora', 'pk')
    completed = own.filter(estado=Cita.Estado.FINALIZADA)
    metrics = []

    def metric(key, label, value, help_text, fmt='number'):
        metrics.append(dict(id=key, label=label, value=value, format=fmt, helperText=help_text))

    def today_metric():
        metric('citas_hoy', 'Citas de hoy', today.count(), 'Excluye citas canceladas.')

    def patients_metric():
        metric('total_pacientes', 'Pacientes', Paciente.objects.count(), 'Total de registros del catálogo, incluidos inactivos.')

    def pending_metric():
        metric('citas_pendientes', 'Citas pendientes', future.count(), 'Programadas o confirmadas desde la hora local indicada.')

    appointments = today
    next_appointment = None
    if rol == 'ADMINISTRADOR':
        patients_metric()
        metric('total_fisioterapeutas', 'Fisioterapeutas', Fisioterapeuta.objects.count(), 'Total de registros del catálogo, incluidos inactivos.')
        today_metric()
        total = future.aggregate(total=Sum('costo_estimado'))['total'] or 0
        metric('ingreso_estimado', 'Proyección estimada', int(total * 100), 'Costos estimados de citas futuras; no son pagos cobrados.', 'currency')
        appointments = own.order_by('-fecha_creacion', '-pk')[:10]
    elif rol == 'RECEPCIONISTA':
        today_metric()
        patients_metric()
        pending_metric()
    elif rol == 'FISIOTERAPEUTA':
        today_metric()
        metric('pacientes_atendidos', 'Pacientes atendidos', completed.order_by().values('paciente_id').distinct().count(), 'Pacientes distintos con citas propias finalizadas.')
        pending_metric()
        next_appointment = future.first()
    else:
        pending_metric()
        metric('citas_completadas', 'Citas completadas', completed.count(), 'Citas propias finalizadas.')
        appointments = future
        next_appointment = future.first()
    return JsonResponse(dict(role=rol, userId=str(user.pk), mode='api', referenceDate=day.isoformat(),
                             referenceTime=minute.strftime('%H:%M'), metrics=metrics,
                             appointments=[_cita(c) for c in appointments],
                             nextAppointment=_cita(next_appointment) if next_appointment else None))
