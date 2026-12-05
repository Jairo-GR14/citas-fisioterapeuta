import { useEffect, useId, useRef } from 'react';

export function Button({ variant = 'primary', className = '', type = 'button', ...props }) {
  return <button type={type} className={`ui-button ui-button--${variant} ${className}`} {...props} />;
}

export function Card({ title, children, className = '' }) {
  return (
    <div className={`ui-card ${className}`}>
      {title && <h3 className="ui-card__title">{title}</h3>}
      {children}
    </div>
  );
}

export function Badge({ tone = 'neutral', children }) {
  return <span className={`ui-badge ui-tone--${tone}`}>{children}</span>;
}

export function Alert({ tone = 'info', title, children }) {
  return (
    <div className={`ui-alert ui-tone--${tone}`}>
      {title && <p className="ui-alert__title">{title}</p>}
      <div>{children}</div>
    </div>
  );
}

const states = {
  loading: { icon: 'hourglass_empty', title: 'Carga de ejemplo', text: 'Representación visual de una espera. No hay ninguna solicitud en curso.' },
  empty: { icon: 'inbox', title: 'Sin contenido de ejemplo', text: 'Este espacio muestra cómo presentar un estado vacío, sin datos de pacientes.' },
  error: { icon: 'error_outline', title: 'Error de ejemplo', text: 'Una operación no pudo completarse. Este mensaje es solo una demostración visual.' },
  forbidden: { icon: 'lock_outline', title: 'Acceso restringido de ejemplo', text: 'Patrón informativo de permisos insuficientes. No se está evaluando una sesión.' },
  success: { icon: 'check_circle_outline', title: 'Éxito de ejemplo', text: 'Patrón de confirmación visual. No se ha creado ni actualizado ningún registro.' },
};

export function InterfaceState({ kind = 'empty', action }) {
  const state = states[kind] ?? states.empty;
  return (
    <div className={`ui-state ui-state--${kind}`}>
      <span className="material-icons ui-state__icon" aria-hidden="true">{state.icon}</span>
      <h3>{state.title}</h3>
      <p>{state.text}</p>
      {action && <div className="ui-state__action">{action}</div>}
    </div>
  );
}

export function ConfirmationModal({
  open, title, children, onCancel, onConfirm, confirmLabel = 'Confirmar',
}) {
  const dialogRef = useRef(null);
  const cancelRef = useRef(null);
  const titleId = useId();
  const descriptionId = useId();

  useEffect(() => {
    if (!open) return;
    const dialog = dialogRef.current;
    const trigger = document.activeElement;
    if (!dialog.open) dialog.showModal();
    cancelRef.current?.focus();
    return () => {
      if (dialog.open) dialog.close();
      if (trigger instanceof HTMLElement && trigger.isConnected) trigger.focus();
    };
  }, [open]);

  return (
    <dialog
      ref={dialogRef}
      className="ui-modal"
      aria-labelledby={titleId}
      aria-describedby={descriptionId}
      onCancel={(event) => { event.preventDefault(); onCancel(); }}
    >
      <p className="ui-eyebrow">Confirmación técnica</p>
      <h2 id={titleId}>{title}</h2>
      <div id={descriptionId} className="ui-modal__description">{children}</div>
      <div className="ui-actions ui-modal__actions">
        <Button ref={cancelRef} variant="secondary" onClick={onCancel}>Cancelar</Button>
        <Button onClick={onConfirm}>{confirmLabel}</Button>
      </div>
    </dialog>
  );
}
