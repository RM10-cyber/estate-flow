import { useEffect, useState } from 'react';
import Modal from '../ui/Modal';
import Field, { FormMessage } from '../ui/Field';
import RollText from '../layout/RollText';
import Spinner from '../ui/Spinner';
import { useAuth } from '../../context/AuthContext';
import { inquiryApi, parseError } from '../../services/api';
import { formatKES, isRental } from '../../utils/format';
import { rules, validate } from '../../utils/validators';

const schema = {
  offerAmount: [rules.positiveNumberOptional('Offer')],
  phone: [rules.phoneOptional()],
  message: [(v) => (String(v || '').trim() ? '' : 'Please write a short message'), rules.minLength(5, 'Message'), rules.maxLength(2000, 'Message')],
};

const digits = (s) => String(s || '').replace(/[^\d]/g, '');
const withCommas = (s) => (digits(s) ? Number(digits(s)).toLocaleString('en-KE') : '');

/* "I'm interested in buying / make an offer" -> purchase inquiry to the listing agent. */
export default function PurchaseModal({ open, onClose, property, draft, onUnauthorized }) {
  const { user } = useAuth();
  const rental = isRental(property);
  const [values, setValues] = useState({ offerAmount: '', phone: '', message: '' });
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState('');
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(null);

  useEffect(() => {
    if (!open) return;
    setValues({
      offerAmount: draft?.offerAmount || '',
      phone: draft?.phone ?? user?.phone ?? '',
      message: draft?.message || (rental
        ? `Hello, I am interested in renting ${property.title}. Is it still available?`
        : `Hello, I am interested in buying ${property.title}. Please contact me to discuss.`),
    });
    setErrors({}); setFormError(''); setSent(null);
  }, [open, draft, user, property, rental]);

  const set = (k) => (e) => {
    const v = k === 'offerAmount' ? withCommas(e.target.value) : e.target.value;
    const next = { ...values, [k]: v };
    setValues(next);
    if (errors[k]) setErrors((er) => ({ ...er, [k]: validate(next, { [k]: schema[k] })[k] || '' }));
    setFormError('');
  };

  const submit = async (ev) => {
    ev.preventDefault();
    const clean = { ...values, offerAmount: digits(values.offerAmount) };
    const e = validate(clean, schema);
    setErrors(e);
    if (Object.keys(e).length) return;
    setBusy(true);
    try {
      const body = { type: 'purchase', property: property._id, message: clean.message.trim() };
      if (clean.offerAmount) body.offerAmount = Number(clean.offerAmount);
      if (clean.phone.trim()) body.phone = clean.phone.trim();
      const { data } = await inquiryApi.create(body);
      setSent(data.data);
    } catch (err) {
      const { status, message, fieldErrors } = parseError(err);
      if (status === 401) { onUnauthorized(values); return; }
      setErrors(fieldErrors);
      setFormError(message);
    } finally {
      setBusy(false);
    }
  };

  const offer = Number(digits(values.offerAmount));
  const pct = offer && property.price ? Math.round((offer / property.price) * 100) : null;

  if (sent) {
    return (
      <Modal open={open} onClose={onClose} title="Interest sent" subtitle="The agent has been notified and will contact you soon.">
        <dl className="grid grid-cols-[110px_1fr] gap-y-3 border-y border-mute-light py-5 text-[14px]">
          <dt className="text-[#8a8986]">Property</dt><dd>{property.title}</dd>
          <dt className="text-[#8a8986]">{rental ? 'Asking rent' : 'Asking price'}</dt><dd>{formatKES(property.price)}</dd>
          {sent.offerAmount ? (<><dt className="text-[#8a8986]">Your offer</dt><dd>{formatKES(sent.offerAmount)}</dd></>) : null}
          {property.agent && (<><dt className="text-[#8a8986]">Agent</dt><dd>{property.agent.name} · {property.agent.phone || property.agent.email}</dd></>)}
        </dl>
        <p className="mt-5 text-[14px] text-[#6b6a67]">A confirmation was sent to {sent.email}.</p>
        <button type="button" onClick={onClose} className="btn mt-8 w-full bg-ink text-white"><RollText text="Done" /></button>
      </Modal>
    );
  }

  return (
    <Modal open={open} onClose={onClose} title={rental ? "I'm interested in renting" : "I'm interested in buying"} subtitle={`${property.title} · ${formatKES(property.price)}`}>
      <form noValidate onSubmit={submit} className="flex flex-col gap-5">
        {!rental && (
          <Field
            label="Your offer in KES (optional)"
            inputMode="numeric"
            placeholder={`e.g. ${Number(Math.round(property.price * 0.95)).toLocaleString('en-KE')}`}
            value={values.offerAmount}
            onChange={set('offerAmount')}
            error={errors.offerAmount}
            hint={pct ? `${pct}% of the asking price` : 'Leave empty to just register your interest.'}
          />
        )}
        <Field label="Phone (optional)" type="tel" autoComplete="tel" placeholder="+254 7XX XXX XXX" value={values.phone} onChange={set('phone')} error={errors.phone} />
        <Field as="textarea" label="Message to the agent" value={values.message} onChange={set('message')} error={errors.message} maxLength={2000} />
        <p className="text-[12px] text-[#8a8986]">The agent will reply to {user?.email || 'your account email'}.</p>
        <button type="submit" disabled={busy} className="btn h-[52px] w-full bg-ink text-white">
          {busy ? <><Spinner size={14} /> Sending…</> : <RollText text={offer ? `Send offer of ${formatKES(offer)}` : 'Send to the agent'} />}
        </button>
        <FormMessage>{formError}</FormMessage>
      </form>
    </Modal>
  );
}
