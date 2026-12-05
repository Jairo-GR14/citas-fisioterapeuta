const states = {
  loading: { icon: 'hourglass_empty', title: 'Cargando', description: 'Espera un momento mientras se prepara la información.' },
  empty: { icon: 'inbox', title: 'Sin información', description: 'No hay información para mostrar en esta vista.' },
  error: { icon: 'error_outline', title: 'No se pudo cargar la información', description: 'Inténtalo de nuevo.' },
  forbidden: { icon: 'lock_outline', title: 'Acceso restringido', description: 'Tu cuenta no tiene permiso para consultar esta página.' },
};

export function PageState({ kind = 'empty', title, description, action }) {
  const safeKind = Object.hasOwn(states, kind) ? kind : 'empty';
  const state = states[safeKind];

  return (
    <div className={`ui-page-state ui-page-state--${safeKind}`}>
      <div role="status" aria-live="polite" aria-atomic="true">
        <span className="material-icons ui-page-state__icon" aria-hidden="true">{state.icon}</span>
        <h2 className="ui-page-state__title">{title ?? state.title}</h2>
        <p className="ui-page-state__description">{description ?? state.description}</p>
        {safeKind === 'loading' && <span className="ui-page-state__loader" aria-hidden="true" />}
      </div>
      {action && <div className="ui-page-state__action">{action}</div>}
    </div>
  );
}
