"""Regresión de cuenta propia y registro público (datos ficticios)."""
from django.contrib.auth import get_user_model
from django.test import Client, TestCase

from pacientes.models import Paciente
from .models import PerfilUsuario

User = get_user_model()
REGISTER = '/api/v1/auth/register/'
PROFILE = '/api/v1/auth/profile/'
PASSWORD = 'PruebaCuenta!759Ab'


class AccountApiTests(TestCase):
    def payload(self, **changes):
        return dict(username='qa_nueva_cuenta', first_name='Nombre QA', last_name='Apellido QA',
                    email='nueva@example.invalid', telefono='5550001234', password=PASSWORD,
                    password2=PASSWORD, fecha_nacimiento='2000-01-01') | changes

    def create_account(self):
        response = self.client.post(REGISTER, self.payload(), content_type='application/json')
        self.assertEqual(response.status_code, 201)
        return User.objects.get(username='qa_nueva_cuenta')

    def test_register_patient_creates_complete_patient_and_does_not_log_in(self):
        user = self.create_account()
        self.assertTrue(user.check_password(PASSWORD))
        self.assertFalse(user.is_staff or user.is_superuser)
        self.assertEqual(user.perfil.rol, 'PACIENTE')
        self.assertEqual(str(user.perfil.paciente.fecha_nacimiento), '2000-01-01')
        self.assertEqual(self.client.get(PROFILE).status_code, 401)

    def test_register_rejects_extra_role_and_bad_date_and_mismatch(self):
        for values in (dict(rol='ADMINISTRADOR'), dict(is_superuser=True), dict(fecha_nacimiento='3000-01-01'),
                       dict(fecha_nacimiento='no fecha'), dict(password2='different'), dict(telefono=''),
                       dict(first_name='bad\x00name'), dict(username='bad username')):
            with self.subTest(values=list(values)):
                self.assertEqual(self.client.post(REGISTER, self.payload(**values), content_type='application/json').status_code, 400)
        self.assertFalse(User.objects.filter(username='qa_nueva_cuenta').exists())
        self.assertEqual(Paciente.objects.count(), 0)

    def test_register_duplicate_email_username_and_authenticated(self):
        user = self.create_account()
        for changes in (dict(email='other@example.invalid', username=user.username.upper()),
                        dict(username='other', email=user.email.upper())):
            self.assertEqual(self.client.post(REGISTER, self.payload(**changes), content_type='application/json').status_code, 400)
        self.client.force_login(user)
        self.assertEqual(self.client.post(REGISTER, self.payload(username='other', email='other@example.invalid'), content_type='application/json').status_code, 409)

    def test_profile_own_update_and_no_privilege_or_foreign_target(self):
        user = self.create_account()
        other = User.objects.create_user(username='qa_other', email='other@example.invalid')
        self.client.force_login(user)
        self.assertEqual(self.client.get(PROFILE).json()['user']['id'], user.pk)
        for data in (dict(id=other.pk, first_name='Intruso'), dict(rol='ADMINISTRADOR'), dict(is_staff=True), dict(password='bad')):
            self.assertEqual(self.client.patch(PROFILE, data, content_type='application/json').status_code, 400)
        response = self.client.patch(PROFILE, {'first_name':'Actualizado','telefono':'5551234567'}, content_type='application/json')
        self.assertEqual(response.status_code, 200)
        self.assertIn('no-store', response.headers['Cache-Control'])
        user.refresh_from_db(); other.refresh_from_db()
        self.assertEqual(user.first_name, 'Actualizado')
        self.assertEqual(user.perfil.telefono, '5551234567')
        self.assertEqual(other.first_name, '')
        self.assertNotIn('password', response.json()['user'])

    def test_profile_requires_current_password_for_email(self):
        user = self.create_account(); self.client.force_login(user)
        for data in ({'email':'updated@example.invalid'}, {'email':'updated@example.invalid','current_password':'wrong'}):
            self.assertEqual(self.client.patch(PROFILE, data, content_type='application/json').status_code, 400)
        self.assertEqual(self.client.patch(PROFILE, {'email':'updated@example.invalid','current_password':PASSWORD}, content_type='application/json').status_code, 200)
        user.refresh_from_db(); self.assertEqual(user.email,'updated@example.invalid')

    def test_profile_inactive_and_anonymous_rejected(self):
        self.assertEqual(self.client.get(PROFILE).status_code,401)
        user = self.create_account(); self.client.force_login(user)
        user.perfil.activo=False; user.perfil.save(update_fields=['activo'])
        self.assertEqual(self.client.get(PROFILE).status_code,403)
        self.assertEqual(self.client.patch(PROFILE, {'first_name':'No permitido'}, content_type='application/json').status_code,403)

    def test_csrf_registration_and_profile(self):
        client = Client(enforce_csrf_checks=True)
        self.assertEqual(client.post(REGISTER,self.payload(),content_type='application/json').status_code,403)
        token=client.get('/api/v1/auth/csrf/').json()['csrfToken']
        self.assertEqual(client.post(REGISTER,self.payload(),content_type='application/json',HTTP_X_CSRFTOKEN=token).status_code,201)
        client.force_login(User.objects.get(username='qa_nueva_cuenta'))
        self.assertEqual(client.patch(PROFILE,{'first_name':'QA'},content_type='application/json').status_code,403)
        token=client.get('/api/v1/auth/csrf/').json()['csrfToken']
        self.assertEqual(client.patch(PROFILE,{'first_name':'QA'},content_type='application/json',HTTP_X_CSRFTOKEN=token).status_code,200)

    def test_patient_profile_fields_shared_with_html_and_no_clinical_changes(self):
        user = self.create_account()
        patient = user.perfil.paciente
        patient.antecedentes_medicos = 'Privado QA'
        patient.save()
        self.client.force_login(user)
        data = dict(fecha_nacimiento='2001-03-04', direccion='Calle QA', contacto_emergencia='Contacto QA', telefono_emergencia='5550000000')
        response = self.client.patch(PROFILE, data, content_type='application/json')
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.json()['user']['patientDetails'], data)
        self.assertContains(self.client.get('/usuarios/perfil/'), 'Calle QA')
        response = self.client.post('/usuarios/perfil/editar/', dict(nombre=user.first_name, apellidos=user.last_name, email=user.email, telefono='5550000011', direccion='Otra calle QA'))
        self.assertEqual(response.status_code, 302)
        self.assertEqual(self.client.get(PROFILE).json()['user']['patientDetails']['direccion'], 'Otra calle QA')
        patient.refresh_from_db()
        self.assertEqual(patient.antecedentes_medicos, 'Privado QA')
        self.assertEqual(patient.telefono_emergencia, '5550000000')
        self.assertEqual(self.client.patch(PROFILE, {'fecha_nacimiento':'','telefono_emergencia':''}, content_type='application/json').status_code, 200)
        patient.refresh_from_db()
        self.assertIsNone(patient.fecha_nacimiento)
        self.assertEqual(patient.telefono_emergencia, '')

    def test_patient_profile_rejects_invalid_and_foreign_fields_atomically(self):
        user = self.create_account(); self.client.force_login(user)
        for data in ({'fecha_nacimiento':'3000-01-01'}, {'fecha_nacimiento':'2026-02-30'}, {'direccion':'x'*256}, {'telefono_emergencia':123}, {'contacto_emergencia':'a\x00b'}, {'antecedentes_medicos':'No'}, {'patientId':'2'}):
            self.assertEqual(self.client.patch(PROFILE, {'first_name':'No cambiar', **data}, content_type='application/json').status_code, 400)
        user.refresh_from_db()
        self.assertEqual(user.first_name, 'Nombre QA')
        self.assertEqual(user.perfil.paciente.direccion, '')
        user.perfil.paciente.activo = False
        user.perfil.paciente.save(update_fields=['activo'])
        self.assertEqual(self.client.patch(PROFILE, {'direccion':'No'}, content_type='application/json').status_code, 403)

    def test_nonpatient_cannot_modify_patient_details(self):
        user = User.objects.create_user(username='qa_recep', password=PASSWORD)
        PerfilUsuario.objects.create(usuario=user, rol='RECEPCIONISTA')
        self.client.force_login(user)
        self.assertIsNone(self.client.get(PROFILE).json()['user']['patientDetails'])
        self.assertEqual(self.client.patch(PROFILE, {'direccion':'No'}, content_type='application/json').status_code, 403)
        self.assertEqual(self.client.post('/usuarios/perfil/editar/', {'direccion':'No'}).status_code, 403)
