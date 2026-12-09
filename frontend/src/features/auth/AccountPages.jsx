import { useEffect, useRef, useState } from 'react';
import { Link, Navigate } from 'react-router-dom';
import { services } from '../../di/container.js';
import { Alert, Button, Card, PageState } from '../../shared/ui/index.js';
import { useAuth } from './AuthProvider.jsx';
import { homeForSession } from '../navigation/routes.js';
import '../completion/completion.css';

const common = [
  ['first_name','Nombre','text',150], ['last_name','Apellidos','text',150],
  ['email','Correo electrónico','email',254], ['telefono','Teléfono','tel',20],
];
const patientFields = [
  ['fecha_nacimiento','Fecha de nacimiento','date'], ['direccion','Dirección','text',255],
  ['contacto_emergencia','Nombre del contacto de emergencia','text',150],
  ['telefono_emergencia','Teléfono del contacto de emergencia','tel',20],
];
function Fields({ fields, values, set, disabled, optional=[] }) {
  return fields.map(([name,label,type,max]) => <label key={name}>{label}{optional.includes(name) ? ' (opcional)' : ' *'}
    <input name={name} type={type} maxLength={max} required={!optional.includes(name)} value={values[name] ?? ''}
      autoComplete={type === 'password' ? (name === 'current_password' ? 'current-password' : 'new-password') : undefined}
      disabled={disabled} onChange={e=>set(v=>({...v,[name]:e.target.value}))}/></label>);
}
function useSubmit() {
  const lock=useRef(false); const [busy,setBusy]=useState(false); const [error,setError]=useState(''); const [notice,setNotice]=useState('');
  const submit=async (event,work)=>{event.preventDefault(); if(lock.current)return; lock.current=true;setBusy(true);setError('');setNotice('');
    try {await work(setNotice);} catch(err){setError(err?.message || 'No se pudo completar la operación.');} finally{lock.current=false;setBusy(false);}};
  return {busy,error,notice,submit};
}
function Feedback({ state }) {return <>{state.error&&<Alert tone="error">{state.error}</Alert>}{state.notice&&<Alert tone="success">{state.notice}</Alert>}</>;}
export function RegisterPage() {
  const {session,loading}=useAuth(); const [values,set]=useState({}); const state=useSubmit(); const [created,setCreated]=useState(false);
  if(loading)return <PageState kind="loading" title="Consultando sesión" description="Conectando con Django."/>;
  if(session)return <Navigate to={homeForSession(session)} replace/>;
  return <main className="completion-page" style={{padding:'1rem',maxWidth:600}}><Card><h1>Crear cuenta de paciente</h1>
    {created?<><Alert tone="success">Cuenta creada correctamente. Ya puedes iniciar sesión.</Alert><Link to="/login">Ir al inicio de sesión</Link></>:<form className="completion-form" onSubmit={e=>state.submit(e,async()=>{
      await services.registerPatient({...values,fecha_nacimiento:values.fecha_nacimiento||''});set({});setCreated(true);
    })}><Fields fields={[...common,['username','Usuario','text',150],['fecha_nacimiento','Fecha de nacimiento','date'],['password','Contraseña','password',256],['password2','Confirmar contraseña','password',256]]} values={values} set={set} disabled={state.busy} optional={['fecha_nacimiento']}/>
    <Feedback state={state}/><Button type="submit" disabled={state.busy}>Crear cuenta</Button><Link to="/login">Volver al inicio de sesión</Link></form>}</Card></main>;
}
export function ProfilePage() {
  const [values,set]=useState(null);const [loadError,setLoadError]=useState('');const [passwords,setPasswords]=useState({});const profile=useSubmit();const password=useSubmit();
  const {session,refresh}=useAuth();
  useEffect(()=>{let active=true; services.getOwnProfile().then(data=>{if(active)set(data);}).catch(e=>{if(active)setLoadError(e.message);});return()=>{active=false;};},[session.user.id]);
  if(loadError)return <Alert tone="error">{loadError}</Alert>;
  if(!values)return <PageState kind="loading" title="Consultando perfil" description="Cargando tus datos de Django."/>;
  const editableFields = session.user.role === 'PACIENTE' && Object.hasOwn(values, 'fecha_nacimiento') ? [...common,...patientFields] : common;
  return <section className="completion-page"><h1>Mi perfil</h1><Card><h2>Datos personales</h2><p>Usuario: {values.username}</p><p>Rol: {session.user.role}</p>
    <form className="completion-form" onSubmit={e=>profile.submit(e,async notify=>{
      const data=Object.fromEntries(editableFields.map(([k])=>[k,values[k]]));
      if(values.current_password)data.current_password=values.current_password;
      const result=await services.updateOwnProfile(data);set(result);await refresh();notify('Perfil guardado correctamente.');
    })}><Fields fields={[...editableFields,['current_password','Contraseña actual (para cambiar correo)','password',256]]} values={values} set={set} disabled={profile.busy||password.busy} optional={['telefono','current_password',...patientFields.map(([k])=>k)]}/>
    <Feedback state={profile}/><Button type="submit" disabled={profile.busy||password.busy}>Guardar perfil</Button></form></Card>
    <Card><h2>Cambiar contraseña</h2><form className="completion-form" onSubmit={e=>password.submit(e,async notify=>{
      if(passwords.new_password!==passwords.confirm)throw new Error('Las contraseñas no coinciden.');
      await services.changeOwnPassword({current_password:passwords.current_password,new_password:passwords.new_password});setPasswords({});notify('Contraseña actualizada.');
    })}><Fields fields={ [['current_password','Contraseña actual','password',256],['new_password','Nueva contraseña','password',256],['confirm','Confirmar nueva contraseña','password',256]]} values={passwords} set={setPasswords} disabled={profile.busy||password.busy}/><Feedback state={password}/><Button type="submit" disabled={profile.busy||password.busy}>Cambiar contraseña</Button></form></Card></section>;
}
