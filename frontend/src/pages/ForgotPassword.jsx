import { useState } from 'react';
import { Link } from 'react-router-dom';
import AuthShell from '../components/auth/AuthShell';
import Field, { FormMessage } from '../components/ui/Field';
import RollText from '../components/layout/RollText';
import Spinner from '../components/ui/Spinner';
import { authApi, parseError } from '../services/api';
import { rules, validate } from '../utils/validators';

export default function ForgotPassword() {
  const [email, setEmail] = useState('');
  const [error, setError] = useState('');
  const [formError, setFormError] = useState('');
  const [sentTo, setSentTo] = useState('');
  const [busy, setBusy] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    const errs = validate({ email }, { email: [rules.email()] });
    setError(errs.email || '');
    if (errs.email) return;
    setBusy(true);
    setFormError('');
    try {
      await authApi.forgotPassword({ email: email.trim() });
      setSentTo(email.trim());
    } catch (err) {
      const { message, fieldErrors } = parseError(err);
      if (fieldErrors.email) setError(fieldErrors.email);
      else setFormError(message);
    } finally {
      setBusy(false);
    }
  };

  if (sentTo) {
    return (
      <AuthShell title="Check your" accent="inbox" photo="/images/office-02.jpg">
        <div role="status">
          <p className="text-[16px] leading-[1.5]">
            If an account exists for <strong className="font-semibold">{sentTo}</strong>, we have sent a link to reset your password.
          </p>
          <p className="mt-4 font-serif text-[16px] font-bold italic leading-[1.4]">The link works once and expires after 10 minutes.</p>
          <p className="mt-4 text-[14px] text-[#6b6a67]">Nothing arrived? Check your spam folder or send it again.</p>
          <div className="mt-8 flex flex-wrap gap-3">
            <button type="button" onClick={() => setSentTo('')} className="btn border border-mute-light text-ink hover:border-ink"><RollText text="Send again" /></button>
            <Link to="/login" className="btn bg-ink text-white"><RollText text="Back to log in" /></Link>
          </div>
        </div>
      </AuthShell>
    );
  }

  return (
    <AuthShell title="Forgot" accent="password?" photo="/images/office-02.jpg"
      intro="Enter the email you registered with and we will send you a link to choose a new password.">
      <form noValidate onSubmit={submit} className="flex flex-col gap-5">
        <Field label="Email" type="email" autoComplete="email" placeholder="you@example.com" value={email}
          onChange={(e) => { setEmail(e.target.value); setError(''); setFormError(''); }} error={error} />
        <button type="submit" disabled={busy} className="btn btn-solid h-[52px] w-full">
          {busy ? <><Spinner size={14} /> Sending…</> : <RollText text="Send reset link" />}
        </button>
        <FormMessage>{formError}</FormMessage>
      </form>
      <p className="mt-8 text-[14px] text-[#6b6a67]">
        Remembered it? <Link to="/login" className="font-medium text-ink underline underline-offset-2">Log in</Link>
      </p>
    </AuthShell>
  );
}
