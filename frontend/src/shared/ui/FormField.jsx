import { useId } from 'react';

export function FormField({
  name, label, type = 'text', value, onChange, onBlur, required = false,
  maxLength, autoComplete, placeholder, helperText, error, disabled = false, inputRef,
  control = 'input', min, max, step, rows = 4, inputMode, readOnly = false, checked,
}) {
  const id = useId();
  const helpId = `${id}-help`;
  const errorId = `${id}-error`;
  const describedBy = [helperText && helpId, error && errorId].filter(Boolean).join(' ') || undefined;
  const isCheckbox = control === 'checkbox';
  const sharedProps = {
    ref: inputRef, id, name, onChange, onBlur, required, disabled, readOnly,
    'aria-describedby': describedBy, 'aria-invalid': Boolean(error),
  };
  const textProps = { value, maxLength, autoComplete, placeholder, inputMode };
  const fieldLabel = (
    <label className="ui-field__label" htmlFor={id}>
      {label}
      {required && <span className="ui-field__required"> (obligatorio)</span>}
    </label>
  );

  return (
    <div className={`ui-field${isCheckbox ? ' ui-field--checkbox' : ''}${error ? ' ui-field--error' : ''}`}>
      {isCheckbox ? (
        <div className="ui-field__check-row">
          <input {...sharedProps} className="ui-field__checkbox" type="checkbox" checked={checked} />
          {fieldLabel}
        </div>
      ) : (
        <>
          {fieldLabel}
          {control === 'textarea' ? (
            <textarea {...sharedProps} {...textProps} className="ui-field__input ui-field__textarea" rows={rows} />
          ) : (
            <input {...sharedProps} {...textProps} className="ui-field__input" type={type} min={min} max={max} step={step} />
          )}
        </>
      )}
      {helperText && <p className="ui-field__help" id={helpId}>{helperText}</p>}
      {error && <p className="ui-field__error" id={errorId}>{error}</p>}
    </div>
  );
}
