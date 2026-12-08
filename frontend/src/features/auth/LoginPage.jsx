import { useEffect, useRef, useState } from 'react';
import { Link, Navigate } from 'react-router-dom';
import { LOGIN_SCHEMA, validateLogin } from '../../domain/schemas/login.js';
import { DEMO_ACCOUNTS } from '../../infrastructure/mock/fixtures.js';
import { DATA_MODE } from '../../infrastructure/data-mode.js';
import { Alert, Button, Card, FormField, PageState } from '../../shared/ui/index.js';
import { useAuth } from './AuthProvider.jsx';
import './auth.css';

const API_MODE = DATA_MODE === 'api';
const panels = {
  ADMINISTRADOR: '/panel/administrador',
  RECEPCIONISTA: '/panel/recepcionista',
  FISIOTERAPEUTA: '/panel/fisioterapeuta',
  PACIENTE: '/panel/paciente',
};
const roleLabels = {
  ADMINISTRADOR: 'Administrador', RECEPCIONISTA: 'Recepcionista',
  FISIOTERAPEUTA: 'Fisioterapeuta', PACIENTE: 'Paciente',
};

export function LoginPage() {
  const { session, loading, login } = useAuth();
  const [values, setValues] = useState({ username: '', password: '' });
  const [errors, setErrors] = useState({});
  const [message, setMessage] = useState('');
  const [status, setStatus] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [focusTarget, setFocusTarget] = useState(null);
  const refs = useRef({});
  const summaryRef = useRef(null);
  const inFlight = useRef(false);
  const mounted = useRef(true);
  useEffect(() => {
    mounted.current = true;
    return () => { mounted.current = false; };
  }, []);
  useEffect(() => {
    if (!focusTarget || loading || submitting) return;
    (refs.current[focusTarget] ?? summaryRef.current)?.focus();
    setFocusTarget(null);
  }, [focusTarget, loading, submitting]);

  function onChange(event) {
    const { name, value } = event.target;
    setValues((previous) => ({ ...previous, [name]: value }));
    setErrors((previous) => ({ ...previous, [name]: undefined }));
    setMessage('');
    setStatus('');
  }
  function onBlur(event) {
    const { name } = event.target;
    const result = validateLogin(values);
    setErrors((previous) => ({ ...previous, [name]: result.errors[name] }));
  }
  function selectDemo(account) {
    setValues({ username: account.username, password: account.password });
    setErrors({});
    setMessage('');
    setShowPassword(false);
    setStatus(`Cuenta ${account.username} preparada. Pulsa Entrar a la demostración.`);
    refs.current.username?.focus();
  }
  async function onSubmit(event) {
    event.preventDefault();
    if (inFlight.current || loading) return;
    const result = validateLogin(values);
    setErrors(result.errors);
    setStatus('');
    if (!result.valid) {
      setMessage('Revisa los campos indicados antes de continuar.');
      setFocusTarget(LOGIN_SCHEMA.find((field) => result.errors[field.name])?.name ?? 'summary');
      return;
    }
    inFlight.current = true;
    setSubmitting(true);
    setMessage('');
    try {
      await login(result.values);
      if (mounted.current) setValues({ username: '', password: '' });
    } catch (error) {
      if (!mounted.current) return;
      const fieldErrors = error.code === 'VALIDATION_ERROR' ? error.fieldErrors ?? {} : {};
      setErrors(fieldErrors);
      setMessage(error.code === 'INVALID_CREDENTIALS'
        ? 'Usuario o contraseña incorrectos, o cuenta no disponible.'
        : error.code === 'VALIDATION_ERROR'
          ? 'Revisa los campos indicados antes de continuar.'
          : error.code === 'UNAUTHENTICATED'
            ? 'La sesión cambió. Puedes volver a iniciar sesión.'
            : error.code === 'NETWORK_ERROR'
              ? 'No hay conexión con Django. Comprueba que esté ejecutándose en el puerto 8000.'
              : error.code === 'BAD_RESPONSE'
                ? 'La API devolvió una respuesta inesperada. Revisa la configuración de Vite.'
                : 'No se pudo iniciar sesión. Inténtalo de nuevo.');
      setFocusTarget(LOGIN_SCHEMA.find((field) => fieldErrors[field.name])?.name ?? 'summary');
    } finally {
      inFlight.current = false;
      if (mounted.current) setSubmitting(false);
    }
  }

  if (session) return <Navigate to={panels[session.user.role] ?? '/acceso-denegado'} replace />;
  if (loading && !submitting) return <PageState kind="loading" title="Preparando el acceso" description={API_MODE ? 'Consultando la sesión real de Django.' : 'Comprobando la sesión de demostración en memoria.'} />;
  const disabled = loading || submitting;
  return (
    <main className="auth-page">
      <header className="auth-heading">
        <span className="auth-brand"><span className="material-icons" aria-hidden="true">spa</span> Fisio-Citas</span>
        <p className="auth-eyebrow">{API_MODE ? 'Acceso real mediante Django · Prueba local' : 'Demostración local · Sin conexión a Django'}</p>
        <h1>Bienvenido de nuevo</h1>
        <p>{API_MODE ? 'Inicia sesión con tu cuenta de Django para ver los módulos disponibles según tu rol.' : 'Explora el panel de cada rol con una cuenta ficticia.'}</p>
      </header>
      <div className={`auth-grid${API_MODE ? ' auth-grid--api' : ''}`}>
        <Card className="auth-login-card">
          <h2>Iniciar sesión</h2>
          <p className="auth-intro">Todos los campos son obligatorios.</p>
          <form noValidate onSubmit={onSubmit} aria-busy={disabled}>
            {message && <div ref={summaryRef} tabIndex={-1} role="alert" className="auth-error-summary">{message}</div>}
            <div className="auth-fields">
              {LOGIN_SCHEMA.map((field) => (
                <div key={field.name}>
                  <FormField
                    name={field.name} label={field.label}
                    type={field.name === 'password' ? (showPassword ? 'text' : 'password') : 'text'}
                    value={values[field.name]} onChange={onChange} onBlur={onBlur}
                    required={field.required} maxLength={field.max ?? undefined}
                    autoComplete={field.autocomplete} placeholder={field.placeholder}
                    helperText={API_MODE ? (field.name === 'password' ? 'Contraseña de tu cuenta Django; no uses las credenciales demo.' : 'Usuario registrado en Django.') : field.helperText} error={errors[field.name]} disabled={disabled}
                    inputRef={(element) => { refs.current[field.name] = element; }}
                  />
                  {field.name === 'password' && (
                    <button className="auth-toggle" type="button" disabled={disabled} aria-pressed={showPassword}
                      onClick={() => setShowPassword((previous) => !previous)}>
                      {showPassword ? 'Ocultar contraseña' : 'Mostrar contraseña'}
                    </button>
                  )}
                </div>
              ))}
            </div>
            <Button type="submit" disabled={disabled} className="auth-submit">
              {disabled ? 'Iniciando sesión…' : API_MODE ? 'Iniciar sesión' : 'Entrar a la demostración'}
            </Button>
            <p className="auth-status" role="status" aria-live="polite">{disabled ? (API_MODE ? 'Consultando Django…' : 'Validando el acceso simulado…') : status}</p>
          </form>
          {API_MODE && <><p><Link to="/registro">Crear cuenta de paciente</Link></p>
            <p><Link to="/recuperar-contrasena">¿Olvidaste tu contraseña?</Link></p>
            <p><Link to="/contacto-prioritario">Contacto prioritario</Link></p></>}
        </Card>
        {!API_MODE && <aside className="auth-demo" aria-labelledby="demo-heading">
          <h2 id="demo-heading">Elige una cuenta de prueba</h2>
          <p>La selección solo rellena los campos; tú decides cuándo entrar.</p>
          <div className="auth-accounts">
            {DEMO_ACCOUNTS.map((account) => (
              <button type="button" key={account.username} className="auth-account" disabled={disabled}
                onClick={() => selectDemo(account)}>
                <strong>{roleLabels[account.role ?? account.user?.role] ?? account.username}</strong>
                <span>{account.username}</span>
              </button>
            ))}
          </div>
          <p className="auth-public-password">Contraseña pública para las cuatro cuentas: <code>Demo123!</code></p>
          <Alert tone="info" title="Solo datos ficticios">
            No uses credenciales reales. La sesión solo vive en memoria: recargar la página cierra sesión.
            No hay conexión a Django ni a una base de datos. Los permisos son una simulación de interfaz, no seguridad real.
          </Alert>
        </aside>}
      </div>
    </main>
  );
}
