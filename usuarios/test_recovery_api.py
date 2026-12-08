"""Recuperación y contacto: datos ficticios y correo en memoria."""
from urllib.parse import parse_qs, urlsplit

from django.contrib.auth import get_user_model
from django.contrib.auth.tokens import default_token_generator
from django.core import mail
from django.core.cache import cache
from django.test import Client, TestCase, override_settings
from django.utils.encoding import force_bytes
from django.utils.http import urlsafe_base64_encode

from .models import PerfilUsuario

User = get_user_model()
REQUEST = '/api/v1/auth/recovery/'
CONFIRM = '/api/v1/auth/recovery/confirm/'
CONTACT = '/api/v1/contacto-prioritario/'
OLD = 'Anterior!QA763a'
NEW = 'Nuevo!QA972B'


@override_settings(FISIO_RESET_ORIGIN='http://127.0.0.1:8088',
                   MAILERS={'default': {'BACKEND': 'django.core.mail.backends.locmem.EmailBackend'}})
class RecoveryApiTests(TestCase):
    def setUp(self):
        cache.clear()
        self.addCleanup(cache.clear)
        self.user = User.objects.create_user(username='qa_recuperacion', email='recuperacion@example.invalid', password=OLD)
        self.profile = PerfilUsuario.objects.create(usuario=self.user, rol=PerfilUsuario.Rol.PACIENTE)

    def post(self, path, data):
        return self.client.post(path, data, content_type='application/json')

    def payload(self, **changes):
        return dict(uid=urlsafe_base64_encode(force_bytes(self.user.pk)),
                    token=default_token_generator.make_token(self.user), new_password=NEW,
                    confirm=NEW) | changes

    def test_generic_response_and_mail_link_only_for_existing_account(self):
        known = self.post(REQUEST, {'email': self.user.email})
        unknown = self.post(REQUEST, {'email': 'unknown@example.invalid'})
        self.assertEqual(known.status_code, 200)
        self.assertEqual(known.json(), unknown.json())
        self.assertEqual(len(mail.outbox), 1)
        message = mail.outbox[0]
        self.assertEqual(message.to, [self.user.email])
        link = next(line for line in message.body.splitlines() if line.startswith('http'))
        parts = urlsplit(link)
        self.assertEqual((parts.netloc, parts.path, parts.query), ('127.0.0.1:8088', '/restablecer-contrasena', ''))
        values = {k: v[0] for k, v in parse_qs(parts.fragment).items()}
        self.assertEqual(self.post(CONFIRM, values | {'new_password': NEW, 'confirm': NEW}).status_code, 200)
        self.user.refresh_from_db()
        self.assertTrue(self.user.check_password(NEW))
        self.assertFalse(self.user.check_password(OLD))
        self.assertEqual(self.post(CONFIRM, values | {'new_password': NEW, 'confirm': NEW}).status_code, 400)

    def test_local_cooldown_and_inactive_profiles(self):
        self.post(REQUEST, {'email': self.user.email})
        self.post(REQUEST, {'email': self.user.email})
        self.assertEqual(len(mail.outbox), 1)
        cache.clear()
        self.profile.activo = False
        self.profile.save(update_fields=['activo'])
        self.assertEqual(self.post(REQUEST, {'email': self.user.email}).json(), {'ok': True})
        self.assertEqual(len(mail.outbox), 1)
        self.assertEqual(self.post(CONFIRM, self.payload()).status_code, 400)

    def test_invalid_token_uid_and_password(self):
        for changes in ({'token': 'invalid'}, {'uid': '!!!'}, {'confirm': 'different'},
                        {'new_password': '123', 'confirm': '123'}, {'role': 'ADMINISTRADOR'}):
            self.assertEqual(self.post(CONFIRM, self.payload(**changes)).status_code, 400)
        self.user.refresh_from_db()
        self.assertTrue(self.user.check_password(OLD))

    @override_settings(PASSWORD_RESET_TIMEOUT=-1)
    def test_expired_token(self):
        self.assertEqual(self.post(CONFIRM, self.payload()).status_code, 400)

    def test_csrf_and_authenticated_request(self):
        client = Client(enforce_csrf_checks=True)
        self.assertEqual(client.post(REQUEST, {'email': self.user.email}, content_type='application/json').status_code, 403)
        self.assertEqual(client.post(CONFIRM, self.payload(), content_type='application/json').status_code, 403)
        self.client.force_login(self.user)
        self.assertEqual(self.post(REQUEST, {'email': self.user.email}).status_code, 409)
        self.assertEqual(self.post(CONFIRM, self.payload()).status_code, 409)

    @override_settings(FISIO_RESET_ORIGIN='')
    def test_disabled_origin_returns_unavailable_for_every_email(self):
        for address in (self.user.email, 'unknown@example.invalid'):
            self.assertEqual(self.post(REQUEST, {'email': address}).status_code, 503)
        self.assertEqual(len(mail.outbox), 0)

    @override_settings(FISIO_CLINIC_PHONE='', FISIO_CLINIC_EMAIL='')
    def test_contact_unconfigured(self):
        self.assertEqual(self.client.get(CONTACT).json(), {'phone': '', 'email': ''})
        self.assertEqual(self.post(CONTACT, {}).status_code, 405)

    @override_settings(FISIO_CLINIC_PHONE='+525550001234', FISIO_CLINIC_EMAIL='clinic@example.invalid')
    def test_contact_configured(self):
        self.assertEqual(self.client.get(CONTACT).json(), {'phone': '+525550001234', 'email': 'clinic@example.invalid'})

    @override_settings(FISIO_CLINIC_PHONE='javascript:alert(1)', FISIO_CLINIC_EMAIL='bad\n@example.invalid')
    def test_invalid_contact_is_not_published(self):
        self.assertEqual(self.client.get(CONTACT).json(), {'phone': '', 'email': ''})
