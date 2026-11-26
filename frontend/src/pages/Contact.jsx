import { useEffect, useState } from 'react';
import SitePage from '../components/layout/SitePage';
import RollText from '../components/layout/RollText';
import { OFFICES } from '../components/layout/MenuPanel';
import Field, { FormMessage } from '../components/ui/Field';
import Spinner from '../components/ui/Spinner';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { inquiryApi, parseError } from '../services/api';
import { rules, validate } from '../utils/validators';

const TOPICS = ['General question', 'Selling my property', 'Becoming an agent', 'Feedback'];

const schema = {
  name: [rules.name()],
  email: [rules.email()],
  phone: [rules.phoneOptional()],
  message: [(v) => (String(v || '').trim() ? '' : 'Please write a message'), rules.minLength(5, 'Message'), rules.maxLength(2000, 'Message')],
};

const empty = { name: '', email: '', phone: '', subject: TOPICS[0], message: '' };

/* Public contact form: saved as a general Inquiry (no login needed). */
export default function Contact() {
  const { user } = useAuth();
  const toast = useToast();
  const [values, setValues] = useState(empty);
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState('');
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);

  // Prefill for signed-in users (only fields still empty).
  useEffect(() => {
    if (!user) return;
    setValues((v) => ({ ...v, name: v.name || user.name || '', email: v.email || user.email || '', phone: v.phone || user.phone || '' }));
  }, [user]);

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
    if (Object.keys(errs).length) {
      document.querySelector('[aria-invalid="true"]')?.focus();
      return;
    }
    setBusy(true);
    try {
      const body = { type: 'general', name: values.name.trim(), email: values.email.trim(), subject: values.subject, message: values.message.trim() };
      if (values.phone.trim()) body.phone = values.phone.trim();
      await inquiryApi.create(body);
      setSent(true);
      toast.success('Message sent. We will reply within one working day.');
    } catch (err) {
      const { message, fieldErrors } = parseError(err);
      setErrors(fieldErrors);
      setFormError(message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <SitePage theme="light" title="Contact" back={{ to: '/', label: 'Back to home' }}>
      <section className="px-5 pt-[7px] lg:pt-0">
        <h1 className="font-display text-title-sm font-[560] lg:text-title">
          Let&apos;s <span className="serif-accent" style={{ fontSize: '1.075em' }}>connect</span>
        </h1>
        <p className="mt-6 max-w-[560px] font-serif text-[18px] italic leading-[1.45] lg:text-[21px]">
          A question about a listing, selling your home or joining as an agent? Write to us, no account needed.
        </p>
      </section>

      <section className="grid gap-[10px] px-5 pb-[120px] pt-[50px] lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] lg:pb-[140px] lg:pt-[70px]">
        <div className="bg-white p-[24px] sm:p-[40px] lg:p-[60px]">
          {sent ? (
            <div role="status" className="flex min-h-[420px] flex-col justify-center">
              <h2 className="font-display text-[34px] font-[560] leading-none lg:text-[44px]">
                Thank <span className="serif-accent" style={{ fontSize: '1.075em' }}>you</span>
              </h2>
              <p className="mt-5 max-w-[420px] text-[16px] leading-[1.5]">Your message is with our team. We will reply to <strong className="font-semibold">{values.email}</strong> within one working day.</p>
              <button type="button" onClick={() => { setSent(false); setValues((v) => ({ ...empty, name: v.name, email: v.email, phone: v.phone })); }} className="btn btn-outline mt-8 self-start">
                <RollText text="Send another message" />
              </button>
            </div>
          ) : (
            <form noValidate onSubmit={submit} className="flex flex-col gap-5">
              <div className="grid gap-5 sm:grid-cols-2">
                <Field label="Full name" autoComplete="name" placeholder="Jane Wanjiku" value={values.name} onChange={set('name')} error={errors.name} />
                <Field label="Email" type="email" autoComplete="email" placeholder="you@example.com" value={values.email} onChange={set('email')} error={errors.email} />
              </div>
              <div className="grid gap-5 sm:grid-cols-2">
                <Field label="Phone (optional)" type="tel" autoComplete="tel" placeholder="+254 7XX XXX XXX" value={values.phone} onChange={set('phone')} error={errors.phone} />
                <Field as="select" label="Topic" value={values.subject} onChange={set('subject')}>
                  {TOPICS.map((t) => <option key={t}>{t}</option>)}
                </Field>
              </div>
              <Field as="textarea" label="Message" placeholder="How can we help?" value={values.message} onChange={set('message')} error={errors.message} maxLength={2000} />
              <button type="submit" disabled={busy} className="btn btn-solid h-[52px] w-full sm:w-auto sm:self-start sm:px-[40px]">
                {busy ? <><Spinner size={14} /> Sending…</> : <RollText text="Send message" />}
              </button>
              <FormMessage>{formError}</FormMessage>
            </form>
          )}
        </div>

        <div className="grid gap-[10px] sm:grid-cols-2 lg:grid-cols-1 xl:grid-cols-2">
          {OFFICES.map((o) => (
            <div key={o.city} className="flex flex-col bg-white">
              <img src={o.photo} alt={`${o.city} office`} loading="lazy" className="aspect-[3/2] w-full object-cover xl:aspect-[4/5]" />
              <div className="p-[24px]">
                <p className="label text-[#8a8986]">Office</p>
                <p className="mt-3 font-display text-[28px] font-[560] leading-none">{o.city}</p>
                {o.lines.map((l) => <p key={l} className="mt-2 text-[14px]">{l}</p>)}
                <p className="mt-2 font-serif text-[14px] italic text-[#8a8986]">Mon–Sat, 09:00–17:00</p>
              </div>
            </div>
          ))}
        </div>
      </section>
    </SitePage>
  );
}
