import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import AuthShell from '../components/auth/AuthShell';
import PasswordStrength from '../components/auth/PasswordStrength';
import Field, { FormMessage, PasswordField } from '../components/ui/Field';
import RollText from '../components/layout/RollText';
import Spinner from '../components/ui/Spinner';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { authApi, parseError } from '../services/api';
import { rules, validate } from '../utils/validators';

const schema = {
  password: [rules.password()],
  confirm: [(v) => (v ? '' : 'Please confirm your password'), rules.match('password')],
};

export default function ResetPassword() {
  const { token } = useParams();
  const { setSession } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();
  const [values, setValues] = useState({ password: '', confirm: '' });
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState('');
  const [invalidLink, setInvalidLink] = useState(!/^[a-f0-9]{64}$/i.test(token || ''));
  const [busy, setBusy] = useState(false);
  const [show, setShow] = useState(false);

  const set = (k) => (e) => {
    const next = { ...values, [k]: e.target.value };
    setValues(next);
    if (errors[k]) setErrors((er) => ({ ...er, [k]: validate(next, { [k]: schema[k] })[k] || '' }));
    setFormError('');
  };

  const submit = async (e) => {
    e.preventDefault();
    const errs = validate(values, schema);
    setErrors(errs);
    if (Object.keys(errs).length) return;
    setBusy(true);
    try {
      const { data } = await authApi.resetPassword(token, { password: values.password });
      setSession(data.data);
      toast.success('Your password was updated. You are now logged in.');
      navigate('/properties', { replace: true });
    } catch (err) {
      const { message, fieldErrors, status } = parseError(err);
      if (status === 400 && !fieldErrors.password) setInvalidLink(true);
      else { setErrors(fieldErrors); setFormError(message); }
    } finally {
      setBusy(false);
    }
  };

  if (invalidLink) {
    return (
      <AuthShell title="Link" accent="expired" photo="/images/office-01.jpg">
        <div role="alert">
          <p className="text-[16px] leading-[1.5]">This reset link is invalid, has already been used, or is more than 10 minutes old.</p>
          <p className="mt-4 font-serif text-[16px] font-bold italic">Request a new one and use it straight away.</p>
          <Link to="/forgot-password" className="btn bg-ink text-white mt-8"><RollText text="Request a new link" /></Link>
        </div>
      </AuthShell>
    );
  }

  return (
    <AuthShell title="New" accent="password" photo="/images/office-01.jpg" intro="Choose a new password for your account. You will be logged in straight after.">
      <form noValidate onSubmit={submit} className="flex flex-col gap-5">
        <div>
          <PasswordField label="New password" autoComplete="new-password" placeholder="Create a password" value={values.password} onChange={set('password')} error={errors.password} show={show} onToggle={() => setShow((s) => !s)} />
          {!errors.password && <PasswordStrength value={values.password} />}
        </div>
        <Field label="Confirm new password" type={show ? 'text' : 'password'} autoComplete="new-password" placeholder="Repeat your password" value={values.confirm} onChange={set('confirm')} error={errors.confirm} />
        <button type="submit" disabled={busy} className="btn btn-solid h-[52px] w-full">
          {busy ? <><Spinner size={14} /> Saving…</> : <RollText text="Save new password" />}
        </button>
        <FormMessage>{formError}</FormMessage>
      </form>
    </AuthShell>
  );
}
