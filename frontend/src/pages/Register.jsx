import { useEffect, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import AuthShell from '../components/auth/AuthShell';
import PasswordStrength from '../components/auth/PasswordStrength';
import Field, { FormMessage, PasswordField } from '../components/ui/Field';
import RollText from '../components/layout/RollText';
import Spinner from '../components/ui/Spinner';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { parseError } from '../services/api';
import { ACTIONS, afterLoginPath } from '../utils/authRedirect';
import { rules, validate } from '../utils/validators';

const schema = {
  name: [rules.name()],
  email: [rules.email()],
  phone: [rules.phoneOptional()],
  password: [rules.password()],
  confirm: [(v) => (v ? '' : 'Please confirm your password'), rules.match('password')],
  terms: [(v) => (v ? '' : 'Please accept the terms to continue')],
};

export default function Register() {
  const [sp] = useSearchParams();
  const { register, user, loading } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();
  const [values, setValues] = useState({ name: '', email: '', phone: '', password: '', confirm: '', terms: false });
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState('');
  const [busy, setBusy] = useState(false);
  const [show, setShow] = useState(false);

  const notice = ACTIONS[sp.get('action')] || '';
  const query = sp.toString();

  useEffect(() => {
    if (!loading && user && !busy) navigate(afterLoginPath(sp), { replace: true });
  }, [loading, user, busy, navigate, sp]);

  // Errors appear on submit; a field that shows an error re-checks itself while typing
  // (no validation on blur: a message appearing on blur shifts the layout under the pointer).
  const set = (k) => (e) => {
    const v = e.target.type === 'checkbox' ? e.target.checked : e.target.value;
    const next = { ...values, [k]: v };
    setValues(next);
    if (errors[k]) setErrors((er) => ({ ...er, [k]: validate(next, { [k]: schema[k] })[k] || '' }));
    setFormError('');
  };

  const submit = async (e) => {
    e.preventDefault();
    const errs = validate(values, schema);
    setErrors(errs);
    if (Object.keys(errs).length) {
      document.querySelector('[aria-invalid="true"]')?.focus();
      return;
    }
    setBusy(true);
    try {
      const u = await register({
        name: values.name.trim(), email: values.email.trim(), password: values.password,
        ...(values.phone.trim() && { phone: values.phone.trim() }),
      });
      toast.success(`Welcome to EstateFlow, ${u.name.split(' ')[0]}! We sent you a welcome email.`);
      navigate(afterLoginPath(sp), { replace: true });
    } catch (err) {
      const { message, fieldErrors, status } = parseError(err);
      if (status === 409) setErrors({ email: 'An account with this email already exists' });
      else setErrors(fieldErrors);
      setFormError(status === 409 ? '' : message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <AuthShell title="Create" accent="account" notice={notice} photo="/images/properties/property-08.jpg"
      intro={!notice ? 'Browsing is free. An account lets you book viewings, tell agents you want to buy and save favourites.' : ''}>
      <form noValidate onSubmit={submit} className="flex flex-col gap-5">
        <Field label="Full name" autoComplete="name" placeholder="Jane Wanjiku" value={values.name} onChange={set('name')} error={errors.name} />
        <Field label="Email" type="email" autoComplete="email" placeholder="you@example.com" value={values.email} onChange={set('email')} error={errors.email} />
        <Field label="Phone (optional)" type="tel" autoComplete="tel" placeholder="+254 7XX XXX XXX" value={values.phone} onChange={set('phone')} error={errors.phone} />
        <div>
          <PasswordField label="Password" autoComplete="new-password" placeholder="Create a password" value={values.password} onChange={set('password')} error={errors.password} show={show} onToggle={() => setShow((s) => !s)} />
          {!errors.password && <PasswordStrength value={values.password} />}
        </div>
        <Field label="Confirm password" type={show ? 'text' : 'password'} autoComplete="new-password" placeholder="Repeat your password" value={values.confirm} onChange={set('confirm')} error={errors.confirm} />
        <div>
          <label className="flex items-start gap-3 px-[6px] text-[13px] leading-[1.4]">
            <input type="checkbox" checked={values.terms} onChange={set('terms')} className="mt-[2px] size-[15px] accent-ink" aria-invalid={errors.terms ? 'true' : undefined} />
            <span>I agree to the terms of use and privacy policy, and to receive emails about my viewings and offers.</span>
          </label>
          {errors.terms && <p role="alert" className="mt-[7px] px-[6px] text-[13px] text-danger">{errors.terms}</p>}
        </div>
        <button type="submit" disabled={busy} className="btn btn-solid h-[52px] w-full">
          {busy ? <><Spinner size={14} /> Creating account…</> : <RollText text="Create account" />}
        </button>
        <FormMessage>{formError}</FormMessage>
      </form>
      <p className="mt-8 text-[14px] text-[#6b6a67]">
        Already have an account?{' '}
        <Link to={`/login${query ? `?${query}` : ''}`} className="font-medium text-ink underline underline-offset-2">Log in</Link>
      </p>
    </AuthShell>
  );
}
