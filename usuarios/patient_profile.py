"""Campos personales del paciente, compartidos por HTML y API."""
from datetime import date
import re

from django.core.exceptions import ValidationError
from django.utils import timezone

from pacientes.models import Paciente
from .models import PerfilUsuario

PATIENT_FIELDS = {'fecha_nacimiento', 'direccion', 'contacto_emergencia', 'telefono_emergencia'}
TEXT_LIMITS = {'direccion': 255, 'contacto_emergencia': 150, 'telefono_emergencia': 20}
INVALID = re.compile(r'[\x00-\x1f\x7f\ud800-\udfff]')


def own_patient(user, profile, *, lock=False):
    if user.is_superuser or not user.is_active or profile is None or not profile.activo or profile.rol != PerfilUsuario.Rol.PACIENTE:
        return None
    rows = Paciente.objects.filter(usuario=profile, activo=True)
    return (rows.select_for_update() if lock else rows).first()


def patient_data(patient):
    if patient is None:
        return None
    return {**{key: getattr(patient, key) for key in TEXT_LIMITS},
            'fecha_nacimiento': patient.fecha_nacimiento.isoformat() if patient.fecha_nacimiento else ''}


def validate_patient_data(data):
    result = {}
    for key, maximum in TEXT_LIMITS.items():
        if key not in data:
            continue
        value = data[key]
        if not isinstance(value, str) or INVALID.search(value) or len(value.strip()) > maximum:
            raise ValidationError(f'{key}: ingresa texto válido de hasta {maximum} caracteres.')
        result[key] = value.strip()
    if 'fecha_nacimiento' in data:
        raw = data['fecha_nacimiento']
        if raw == '':
            result['fecha_nacimiento'] = None
        else:
            try:
                if not isinstance(raw, str) or not re.fullmatch(r'\d{4}-\d{2}-\d{2}', raw):
                    raise ValueError
                birth = date.fromisoformat(raw)
                if birth > timezone.localdate():
                    raise ValueError
            except ValueError:
                raise ValidationError('La fecha de nacimiento debe ser válida y no futura.')
            result['fecha_nacimiento'] = birth
    return result


def save_patient_data(patient, values):
    if values:
        for key, value in values.items():
            setattr(patient, key, value)
        patient.save(update_fields=[*values, 'fecha_actualizacion'])
