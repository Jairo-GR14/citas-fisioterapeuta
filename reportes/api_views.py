"""Reporte agregado administrativo, sin notas privadas ni pagos inventados."""
from django.db.models import Avg, Count, Q, Sum
from django.http import JsonResponse
from django.utils import timezone
from django.views.decorators.cache import never_cache

from calificaciones.models import Calificacion
from citas.api_views import error, identidad, metodo
from citas.models import Cita
from fisioterapeutas.models import Fisioterapeuta
from pacientes.models import Paciente
from precios.models import Servicio


@never_cache
def resumen(request):
    denied = metodo(request, ('GET',))
    if denied is not None:
        return denied
    user, denied = identidad(request, admin=True)
    if denied is not None:
        return denied
    if request.GET:
        return error('VALIDATION_ERROR', 'El resumen no admite filtros externos.', 400)
    completed = Q(estado=Cita.Estado.FINALIZADA)
    aggregates = Cita.objects.aggregate(
        **{state: Count('pk', filter=Q(estado=state)) for state in Cita.Estado.values},
        final_total=Sum('costo_final', filter=completed),
        missing=Count('pk', filter=completed & Q(costo_final__isnull=True)),
    )
    counts = {state: aggregates[state] for state in Cita.Estado.values}
    ratings = Calificacion.objects.aggregate(total=Count('pk'), average=Avg('puntuacion'))
    active = dict(activo=True, usuario__activo=True, usuario__usuario__is_active=True)
    item = dict(patients=Paciente.objects.filter(**active).count(), physiotherapists=Fisioterapeuta.objects.filter(**active).count(),
                services=Servicio.objects.filter(activo=True).count(), appointments=sum(counts.values()), statusCounts=counts,
                totalFinalCompletedCents=int((aggregates['final_total'] or 0)*100), completedWithoutFinalCost=aggregates['missing'],
                ratingsCount=ratings['total'], averageRating=ratings['average'])
    return JsonResponse(dict(mode='api', userId=str(user.pk), role='ADMINISTRADOR', referenceDate=timezone.localdate().isoformat(), item=item))
