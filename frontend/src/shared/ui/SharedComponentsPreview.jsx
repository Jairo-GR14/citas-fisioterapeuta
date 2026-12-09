import { useState } from 'react';
import { ROLE_CATALOG } from '../../domain/roles.js';
import { Alert, Badge, Button, Card, ConfirmationModal, InterfaceState } from './components.jsx';

const stateOptions = [
  ['loading', 'Carga'], ['empty', 'Vacío'], ['error', 'Error'],
  ['forbidden', 'Sin permiso'], ['success', 'Éxito'],
];

export function SharedComponentsPreview() {
  const [state, setState] = useState('empty');
  const [modalOpen, setModalOpen] = useState(false);
  const [feedback, setFeedback] = useState('Aún no has probado la confirmación.');

  function closeDemo(confirmed) {
    setModalOpen(false);
    setFeedback(confirmed
      ? 'Demostración confirmada. No se han guardado datos.'
      : 'Demostración cancelada. No se han realizado cambios.');
  }

  return (
    <>
      <a className="ui-skip-link" href="#contenido">Saltar al contenido</a>
      <header className="ui-header">
        <div className="ui-container ui-header__inner">
          <div className="ui-brand">
            <span className="ui-brand__mark material-icons" aria-hidden="true">spa</span>
            <div><span className="ui-brand__name">Fisio-Citas</span><span className="ui-brand__caption">Biblioteca de interfaz</span></div>
          </div>
          <Badge tone="warning">Prototipo sin conexión</Badge>
        </div>
      </header>

      <main id="contenido" tabIndex={-1} className="ui-container ui-main">
        <section className="ui-hero animate__animated animate__fadeIn" aria-labelledby="catalog-title">
          <div className="ui-hero__copy">
            <p className="ui-eyebrow">Fisio-Citas · Base compartida</p>
            <h1 id="catalog-title">Una interfaz clara,<br />desde lo esencial.</h1>
            <p className="ui-lead">Catálogo técnico de componentes y estados para la futura interfaz. Un espacio para revisar el diseño, no para gestionar la clínica.</p>
            <a className="ui-text-link" href="#componentes">Explorar componentes <span aria-hidden="true">↓</span></a>
          </div>
          <aside className="ui-scope" aria-labelledby="scope-title">
            <span className="material-icons ui-scope__icon" aria-hidden="true">layers</span>
            <h2 id="scope-title">Solo presentación</h2>
            <p>Sin API, sin sesión y sin datos clínicos. Los controles de esta página solo cambian ejemplos en memoria.</p>
            <Badge tone="info">Mocks primero · Etapa técnica</Badge>
          </aside>
        </section>

        <Alert tone="warning" title="Alcance de esta entrega">
          No sustituye la aplicación Django. Los roles son una referencia informativa; no conceden acceso. Dirección visual provisional basada en los templates activos.
        </Alert>

        <section className="ui-section" aria-labelledby="roles-title">
          <div className="ui-section__heading">
            <div><p className="ui-eyebrow">01 / Referencia</p><h2 id="roles-title">Perfiles del proyecto</h2></div>
            <p>Catálogo informativo, no selector de sesión.</p>
          </div>
          <ul className="ui-role-grid">
            {ROLE_CATALOG.map((role) => (
              <li key={role.value} className="ui-role">
                <span className="material-icons" aria-hidden="true">person_outline</span>
                <span>{role.label}</span>
              </li>
            ))}
          </ul>
        </section>

        <section id="componentes" className="ui-section" aria-labelledby="components-title">
          <div className="ui-section__heading">
            <div><p className="ui-eyebrow">02 / Elementos compartidos</p><h2 id="components-title">Acciones y mensajes</h2></div>
            <p>Patrones reutilizables, sin operaciones de negocio.</p>
          </div>
          <div className="ui-grid">
            <Card title="Botones y confirmación">
              <p>Abre una confirmación de prueba o restablece el mensaje de esta tarjeta.</p>
              <div className="ui-actions">
                <Button onClick={() => setModalOpen(true)}>Probar confirmación</Button>
                <Button variant="secondary" onClick={() => setFeedback('Mensaje restablecido. Puedes volver a probar la confirmación.')}>Restablecer mensaje</Button>
              </div>
              <div className="ui-disabled-example">
                <Button disabled aria-describedby="disabled-help">Conectar API</Button>
                <p id="disabled-help" className="ui-help">No disponible: integración real fuera de esta etapa.</p>
              </div>
              <p className="ui-feedback" role="status">{feedback}</p>
            </Card>
            <Card title="Etiquetas y avisos">
              <p>Los estados se expresan con palabras, además de color.</p>
              <div className="ui-actions ui-badge-examples">
                <Badge>Referencia</Badge><Badge tone="info">Información</Badge>
                <Badge tone="success">Éxito</Badge><Badge tone="warning">Atención</Badge><Badge tone="danger">Error</Badge>
              </div>
              <Alert tone="info" title="Mensaje de ejemplo">Este aviso no representa una notificación clínica ni una petición al servidor.</Alert>
            </Card>
          </div>
        </section>

        <section className="ui-section" aria-labelledby="states-title">
          <div className="ui-section__heading">
            <div><p className="ui-eyebrow">03 / Respuestas de interfaz</p><h2 id="states-title">Un patrón para cada estado</h2></div>
            <p>Selecciona un ejemplo visual.</p>
          </div>
          <Card>
            <div className="ui-state-controls" role="group" aria-label="Estado de ejemplo">
              {stateOptions.map(([value, label]) => (
                <Button key={value} variant={state === value ? 'primary' : 'secondary'} aria-pressed={state === value} aria-controls="state-preview" onClick={() => setState(value)}>{label}</Button>
              ))}
            </div>
            <div id="state-preview" aria-live="polite" aria-atomic="true">
              <InterfaceState kind={state} />
            </div>
          </Card>
        </section>
      </main>
      <footer className="ui-footer ui-container">
        <p>Fisio-Citas · Catálogo de componentes compartidos</p>
        <p>Propuesta visual provisional · Sin conexión a servicios de datos</p>
      </footer>
      <ConfirmationModal open={modalOpen} title="¿Confirmar esta demostración?" onCancel={() => closeDemo(false)} onConfirm={() => closeDemo(true)} confirmLabel="Confirmar ejemplo">
        Solo se actualizará el mensaje de la tarjeta. No se enviará información ni se guardará ningún dato.
      </ConfirmationModal>
    </>
  );
}
