import { useEffect, useRef, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { services } from '../../di/container.js';
import { Alert, Button, Card, PageState } from '../../shared/ui/index.js';
import { useAuth } from './AuthProvider.jsx';
import { homeForSession } from '../navigation/routes.js';
import '../completion/completion.css';

function useOperation() {
  const lock=useRef(false);
  const [busy,setBusy]=useState(false),[error,setError]=useState(''),[done,setDone]=useState(false);
  async function submit(e, action) {
    e.preventDefault(); if(lock.current)return;
    lock.current=true;setBusy(true);setError('');
    try {await action();setDone(true);} catch(err){setError(err?.message||'No se pudo completar la solicitud.');}
    finally{lock.current=false;setBusy(false);}
  }
  return {busy,error,done,submit};
}
function PublicCard({title,children}) {
  return <main id="public-content" className="completion-page" style={{padding:'1rem',maxWidth:600}}><Card><h1>{title}</h1>{children}</Card></main>;
}
function RecoveryGuard({children}) {
  const {session,loading}=useAuth();
  if(loading)return <PageState kind="loading" title="Consultando sesión" description="Conectando con Django."/>;
  if(session)return <PublicCard title="Recuperación de cuenta"><p>Cierra sesión antes de recuperar una cuenta.</p><Link to={homeForSession(session)}>Volver a mi panel</Link></PublicCard>;
  return children;
}
export function RecoveryPage() {
  const [email,setEmail]=useState('');const op=useOperation();
  return <RecoveryGuard><PublicCard title="Recuperar contraseña">
    {op.done?<Alert tone="success">Si el correo corresponde a una cuenta disponible, recibirás instrucciones. En el entorno local se guardan en la bandeja de prueba.</Alert>:<form className="completion-form" onSubmit={e=>op.submit(e,()=>services.requestRecovery({email}))}>
      <label>Correo electrónico<input type="email" autoComplete="email" maxLength={254} required value={email} onChange={e=>setEmail(e.target.value)} disabled={op.busy}/></label>
      {op.error&&<Alert tone="error">{op.error}</Alert>}<Button type="submit" disabled={op.busy}>Solicitar enlace</Button>
    </form>}<Link to="/login">Volver al inicio de sesión</Link>
  </PublicCard></RecoveryGuard>;
}
export function ResetPage() {
  const location=useLocation();const params=new URLSearchParams(location.hash.slice(1));
  const uid=params.get('uid')||'',token=params.get('token')||'';
  const [password,setPassword]=useState(''),[confirm,setConfirm]=useState('');const op=useOperation();
  return <RecoveryGuard><PublicCard title="Restablecer contraseña">
    {op.done?<Alert tone="success">Contraseña actualizada. Ya puedes iniciar sesión.</Alert>:!uid||!token?<Alert tone="error">Enlace incompleto. Solicita uno nuevo.</Alert>:<form className="completion-form" onSubmit={e=>op.submit(e,async()=>{
      if(password!==confirm)throw new Error('Las contraseñas no coinciden.');
      await services.confirmRecovery({uid,token,new_password:password,confirm});setPassword('');setConfirm('');
      // El fragmento contiene la credencial temporal; retirarla tras el uso.
      window.history.replaceState(window.history.state,'',window.location.pathname);
    })}>
      <label>Nueva contraseña<input type="password" autoComplete="new-password" maxLength={256} required value={password} onChange={e=>setPassword(e.target.value)} disabled={op.busy}/></label>
      <label>Confirmar nueva contraseña<input type="password" autoComplete="new-password" maxLength={256} required value={confirm} onChange={e=>setConfirm(e.target.value)} disabled={op.busy}/></label>
      {op.error&&<Alert tone="error">{op.error}</Alert>}<Button type="submit" disabled={op.busy}>Restablecer contraseña</Button>
    </form>}<p><Link to="/recuperar-contrasena">Solicitar otro enlace</Link></p><Link to="/login">Volver al inicio de sesión</Link>
  </PublicCard></RecoveryGuard>;
}
export function PriorityContactPage() {
  const {session}=useAuth();const [contact,setContact]=useState(null),[error,setError]=useState('');
  useEffect(()=>{let active=true;services.getClinicContact().then(v=>{if(active)setContact(v);}).catch(e=>{if(active)setError(e.message);});return()=>{active=false;};},[]);
  return <PublicCard title="Contacto prioritario">
    <p>Utiliza los canales de la clínica para solicitar orientación o una cita prioritaria. Este sistema no presta atención médica de emergencia ni garantiza disponibilidad inmediata.</p>
    <Alert tone="info">En una emergencia médica, contacta a los servicios de emergencia de tu localidad.</Alert>
    {error?<Alert tone="error">{error}</Alert>:!contact?<p role="status">Consultando canales de contacto…</p>:<>
      {!contact.phone&&!contact.email&&<p>La clínica todavía no ha configurado sus canales de contacto.</p>}
      {contact.phone&&<p>Teléfono: <a href={`tel:${contact.phone}`}>{contact.phone}</a></p>}
      {contact.email&&<p>Correo: <a href={`mailto:${encodeURIComponent(contact.email)}`}>{contact.email}</a></p>}
    </>}<Link to={homeForSession(session)}>Volver {session?'a mi panel':'al inicio de sesión'}</Link>
  </PublicCard>;
}
