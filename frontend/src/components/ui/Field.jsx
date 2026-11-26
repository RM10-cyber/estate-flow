import { useId } from 'react';

/* Labelled pill input with an inline error (template form: red 14px tip under the input). */
export default function Field({ label, error, hint, as = 'input', className = '', children, id: idProp, ...props }) {
  const autoId = useId();
  const id = idProp || autoId;
  const Tag = as;
  const describedBy = error ? `${id}-err` : hint ? `${id}-hint` : undefined;
  return (
    <div className={className}>
      {label && <label htmlFor={id} className="label mb-[10px] block text-muted">{label}</label>}
      <Tag id={id} className="field" aria-invalid={error ? 'true' : undefined} aria-describedby={describedBy} {...props}>
        {children}
      </Tag>
      {error ? (
        <p id={`${id}-err`} role="alert" className="mt-[7px] px-[22px] text-[13px] leading-[1.3] text-danger">{error}</p>
      ) : hint ? (
        <p id={`${id}-hint`} className="mt-[7px] px-[22px] text-[12px] leading-[1.3] text-muted">{hint}</p>
      ) : null}
    </div>
  );
}

/* Password input with a show/hide toggle. */
export function PasswordField({ show, onToggle, ...props }) {
  return (
    <div className="relative">
      <Field type={show ? 'text' : 'password'} {...props} />
      <button
        type="button"
        onClick={onToggle}
        className="absolute right-[18px] top-[37px] text-[10px] font-medium uppercase text-muted hover:opacity-70"
        aria-label={show ? 'Hide password' : 'Show password'}
      >
        {show ? 'Hide' : 'Show'}
      </button>
    </div>
  );
}

/* Error box (template form: 2px coloured box under the button). */
export function FormMessage({ type = 'error', children }) {
  if (!children) return null;
  return (
    <p role={type === 'error' ? 'alert' : 'status'} className="mt-5 border-2 px-[1em] py-[0.45em] text-center text-[14px] leading-[1.35]"
      style={{ borderColor: type === 'error' ? 'rgb(255,185,0)' : 'rgb(70,180,80)' }}>
      {children}
    </p>
  );
}
