import { useEffect, useState } from 'react';
import Modal from '../ui/Modal';
import Field, { FormMessage } from '../ui/Field';
import RollText from '../layout/RollText';
import Spinner from '../ui/Spinner';
import MpesaPay from '../payment/MpesaPay';
import { useToast } from '../../context/ToastContext';
import { parseError, propertyApi, viewingApi } from '../../services/api';
import { formatKES, formatLongDate, nairobiDate } from '../../utils/format';

const REASON = { booked: 'Booked', past: 'Passed', closed: 'Closed', unavailable: 'Unavailable' };
const MAX_DAYS = 90;
const PAY_WINDOW = 30; // minutes an unpaid booking holds its slot (MPESA_PAY_WINDOW_MINUTES)

/* "Book a viewing": date -> live slot availability -> optional message -> request.
   onUnauthorized(draft) is called on 401 (session expired) so the page can send the user to
   login and restore these choices afterwards. */
export default function ViewingModal({ open, onClose, property, draft, onUnauthorized, onBooked }) {
  const [date, setDate] = useState('');
  const [slot, setSlot] = useState('');
  const [message, setMessage] = useState('');
  const [avail, setAvail] = useState(null);
  const [loadingSlots, setLoadingSlots] = useState(false);
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState('');
  const [busy, setBusy] = useState(false);
  const [booked, setBooked] = useState(null);
  const [paid, setPaid] = useState(null);
  const toast = useToast();
  const toastPaid = () => toast.success('Payment received. Your request was sent to the agent.');

  // Reset / restore when opened.
  useEffect(() => {
    if (!open) return;
    setDate(draft?.date || '');
    setSlot(draft?.timeSlot || '');
    setMessage(draft?.message || '');
    setErrors({}); setFormError(''); setBooked(null); setPaid(null); setAvail(null);
  }, [open, draft]);

  const loadSlots = (d) => {
    if (!d) { setAvail(null); return; }
    setLoadingSlots(true);
    propertyApi.availability(property._id, d)
      .then((r) => setAvail(r.data.data))
      .catch((err) => { setAvail(null); setErrors((e) => ({ ...e, date: parseError(err).message })); })
      .finally(() => setLoadingSlots(false));
  };
  useEffect(() => { if (open && date) loadSlots(date); }, [open, date]); // eslint-disable-line react-hooks/exhaustive-deps

  // Drop a selected slot that is no longer free on the chosen date.
  useEffect(() => {
    if (avail && slot && !avail.slots.find((s) => s.timeSlot === slot && s.available)) setSlot('');
  }, [avail, slot]);

  const min = nairobiDate(0);
  const max = nairobiDate(MAX_DAYS);

  const validateForm = () => {
    const e = {};
    if (!date) e.date = 'Choose a date';
    else if (date < min || date > max) e.date = `Choose a date between today and ${formatLongDate(max)}`;
    if (!slot) e.timeSlot = 'Choose a time slot';
    if (message.length > 1000) e.message = 'Message must be at most 1000 characters';
    return e;
  };

  const submit = async (ev) => {
    ev.preventDefault();
    const e = validateForm();
    setErrors(e);
    if (Object.keys(e).length) return;
    setBusy(true);
    setFormError('');
    try {
      const { data } = await viewingApi.create({ property: property._id, date, timeSlot: slot, message: message.trim() });
      setBooked(data.data);
      onBooked?.(data);
    } catch (err) {
      const { status, message: msg, fieldErrors } = parseError(err);
      if (status === 401) { onUnauthorized({ date, timeSlot: slot, message }); return; }
      if (status === 409) { setFormError(msg); setSlot(''); loadSlots(date); }
      else { setErrors(fieldErrors); setFormError(msg); }
    } finally {
      setBusy(false);
    }
  };

  if (booked) {
    const needsFee = booked.fee?.amount > 0;
    const summary = (
      <dl className="grid grid-cols-[110px_1fr] gap-y-3 border-y border-mute-light py-5 text-[14px]">
        <dt className="text-[#8a8986]">Property</dt><dd>{property.title}</dd>
        <dt className="text-[#8a8986]">Date</dt><dd>{formatLongDate(booked.date)}</dd>
        <dt className="text-[#8a8986]">Time</dt><dd>{booked.timeSlot}</dd>
        {booked.agent && (<><dt className="text-[#8a8986]">Agent</dt><dd>{booked.agent.name} · {booked.agent.phone || booked.agent.email}</dd></>)}
      </dl>
    );

    // Step 2 of 2 when there is a fee: pay with M-Pesa before the request reaches the agent.
    if (needsFee && !paid) {
      return (
        <Modal open={open} onClose={onClose} title="Pay viewing fee with M-Pesa" subtitle={`Step 2 of 2 · Your slot is held for ${PAY_WINDOW} minutes`}>
          {summary}
          <div className="mt-6">
            <MpesaPay
              viewing={booked}
              onPaid={(v) => { setPaid(v); toastPaid?.(v); }}
              onLater={onClose}
              laterLabel="Pay later from My viewings"
            />
          </div>
        </Modal>
      );
    }

    return (
      <Modal open={open} onClose={onClose} title={needsFee ? 'Viewing booked and paid' : 'Viewing requested'} subtitle="We emailed you the details. The agent will confirm soon.">
        {summary}
        {needsFee && (
          <p className="mt-5 flex items-center gap-2 text-[14px]" data-testid="paid-summary">
            <span className="rounded-pill bg-[#dff3e2] px-[10px] py-[5px] text-[10px] uppercase text-[#1d6b2c]">Paid</span>
            {formatKES(booked.fee.amount)} · M-Pesa receipt <span className="font-mono">{paid.fee.mpesa?.receiptNumber}</span>
          </p>
        )}
        <button type="button" onClick={onClose} className="btn mt-8 w-full bg-ink text-white"><RollText text="Done" /></button>
      </Modal>
    );
  }

  return (
    <Modal open={open} onClose={onClose} title="Book a viewing" subtitle={property.title}>
      <form noValidate onSubmit={submit} className="flex flex-col gap-6">
        <Field
          label="Date"
          type="date"
          min={min}
          max={max}
          value={date}
          onChange={(e) => { setDate(e.target.value); setSlot(''); setErrors((er) => ({ ...er, date: '', timeSlot: '' })); setFormError(''); }}
          error={errors.date}
          hint="Viewings run Monday to Saturday, 09:00 to 17:00 (Nairobi time)."
        />

        <fieldset>
          <legend className="label mb-[10px] text-[#8a8986]">Time slot</legend>
          {!date ? (
            <p className="rounded-[16px] bg-paper px-5 py-4 text-[14px] text-[#6b6a67]">Pick a date to see the free time slots.</p>
          ) : loadingSlots ? (
            <div className="flex items-center gap-2 px-1 py-4 text-[14px] text-[#6b6a67]"><Spinner size={14} /> Checking availability…</div>
          ) : avail?.closed ? (
            <p className="rounded-[16px] bg-paper px-5 py-4 text-[14px]">No viewings on Sundays. Please choose another day.</p>
          ) : avail && avail.availableCount === 0 ? (
            <p className="rounded-[16px] bg-paper px-5 py-4 text-[14px]">No free slots left on this day. Please choose another date.</p>
          ) : avail ? (
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4" role="radiogroup" aria-label="Time slots">
              {avail.slots.map((s) => {
                const selected = slot === s.timeSlot;
                return (
                  <button
                    key={s.timeSlot}
                    type="button"
                    role="radio"
                    aria-checked={selected}
                    disabled={!s.available}
                    onClick={() => { setSlot(s.timeSlot); setErrors((er) => ({ ...er, timeSlot: '' })); setFormError(''); }}
                    className={`flex h-[52px] flex-col items-center justify-center rounded-pill border text-[13px] leading-tight transition-colors ${selected ? 'border-ink bg-ink text-white' : 'border-mute-light hover:border-ink'} disabled:cursor-not-allowed disabled:border-transparent disabled:bg-paper disabled:text-[#b5b4b1]`}
                  >
                    <span>{s.timeSlot.replace('-', ' – ')}</span>
                    {!s.available && <span className="text-[10px] uppercase">{REASON[s.reason] || 'Unavailable'}</span>}
                  </button>
                );
              })}
            </div>
          ) : null}
          {errors.timeSlot && <p role="alert" className="mt-[7px] px-[22px] text-[13px] text-danger">{errors.timeSlot}</p>}
        </fieldset>

        <Field
          as="textarea"
          label="Message to the agent (optional)"
          placeholder="Anything the agent should know, e.g. who is coming with you"
          value={message}
          maxLength={1000}
          onChange={(e) => setMessage(e.target.value)}
          error={errors.message}
        />

        {avail?.viewingFee > 0 && (
          <p className="text-[13px] text-[#6b6a67]">Step 1 of 2. A viewing fee of <strong className="text-ink">{formatKES(avail.viewingFee)}</strong> is paid with M-Pesa in the next step, before your request goes to the agent.</p>
        )}

        <button type="submit" disabled={busy} className="btn h-[52px] w-full bg-ink text-white">
          {busy ? <><Spinner size={14} /> Sending request…</> : <RollText text={avail?.viewingFee > 0 ? 'Continue to payment' : slot ? `Request ${slot.split('-')[0]} viewing` : 'Request viewing'} />}
        </button>
        <FormMessage>{formError}</FormMessage>
      </form>
    </Modal>
  );
}
