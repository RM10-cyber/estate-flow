import { useEffect, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import AuthShell from '../components/auth/AuthShell';
import Field, { FormMessage, PasswordField } from '../components/ui/Field';
import RollText from '../components/layout/RollText';
import Spinner from '../components/ui/Spinner';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { parseError } from '../services/api';
import { ACTIONS, afterLoginPath } from '../utils/authRedirect';
import { rules, validate } from '../utils/validators';

const schema = {
  email: [rules.email()],
  password: [rules.required('Password')],
};

export default function Login() {
  const [sp] = useSearchParams();
  const { login, user, loading } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();
  const [values, setValues] = useState({ email: '', password: '' });
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState('');
  const [busy, setBusy] = useState(false);
  const [show, setShow] = useState(false);

  const action = sp.get('action');
  const notice = ACTIONS[action] || (sp.get('redirect') ? 'Log in to continue where you left off.' : '');
  const query = sp.toString();

  // Already logged in (e.g. opened /login in a new tab): continue straight away.
  useEffect(() => {
    if (!loading && user) navigate(afterLoginPath(sp), { replace: true });
  }, [loading, user, navigate, sp]);

  const set = (k) => (e) => {
    setValues((v) => ({ ...v, [k]: e.target.value }));
    if (errors[k]) setErrors((er) => ({ ...er, [k]: '' }));
    setFormError('');
  };

  const submit = async (e) => {
    e.preventDefault();
    const errs = validate(values, schema);
    setErrors(errs);
    if (Object.keys(errs).length) return;
    setBusy(true);
    try {
      const u = await login({ email: values.email.trim(), password: values.password });
      toast.success(`Welcome back, ${u.name.split(' ')[0]}`);
      navigate(afterLoginPath(sp), { replace: true });
    } catch (err) {
      const { message, fieldErrors, status } = parseError(err);
      setErrors(fieldErrors);
      setFormError(status === 429 ? message : status === 401 ? 'Invalid email or password.' : message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <AuthShell title="Log" accent="in" notice={notice} intro={!notice ? 'Welcome back. Log in to book viewings, make offers and keep your favourite homes in one place.' : ''}>
      <form noValidate onSubmit={submit} className="flex flex-col gap-5">
        <Field label="Email" type="email" autoComplete="email" placeholder="you@example.com" value={values.email} onChange={set('email')} error={errors.email} />
        <PasswordField label="Password" autoComplete="current-password" placeholder="Your password" value={values.password} onChange={set('password')} error={errors.password} show={show} onToggle={() => setShow((s) => !s)} />
        <div className="-mt-1 flex justify-end px-[6px]">
          <Link to="/forgot-password" className="text-[12px] underline underline-offset-2">Forgot password?</Link>
        </div>
        <button type="submit" disabled={busy} className="btn btn-solid h-[52px] w-full">
          {busy ? <><Spinner size={14} /> Logging in…</> : <RollText text="Log in" />}
        </button>
        <FormMessage>{formError}</FormMessage>
      </form>
      <p className="mt-8 text-[14px] text-[#6b6a67]">
        New to EstateFlow?{' '}
        <Link to={`/register${query ? `?${query}` : ''}`} className="font-medium text-ink underline underline-offset-2">Create an account</Link>
      </p>
      <div className="mt-10 rounded-[16px] border border-mute-light px-5 py-4 text-[12px] leading-[1.5] text-[#6b6a67]">
        <span className="label text-ink">Demo accounts</span>
        <p className="mt-2 break-words">Client: rayshfordz@gmail.com · Agent: xtremenoob2pro@gmail.com · Admin: roy.mvuemba.m@gmail.com</p>
        <p>Password: Password123!</p>
      </div>
    </AuthShell>
  );
}
