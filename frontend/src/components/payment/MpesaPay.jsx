import { useEffect, useRef, useState } from 'react';
import Field, { FormMessage } from '../ui/Field';
import Spinner from '../ui/Spinner';
import RollText from '../layout/RollText';
import { useAuth } from '../../context/AuthContext';
import { parseError, viewingApi } from '../../services/api';
import { formatKES } from '../../utils/format';

/* 07XX / 01XX / +254 / 254 numbers, spaces allowed (mirrors the server's normalizePhone). */
const PHONE_RE = /^(?:\+?254|0)?[17]\d{8}$/;
const POLL_MS = 2000;
const TIMEOUT_MS = 90 * 1000;

/* Pay a viewing fee with M-Pesa STK push, then poll the viewing until the callback lands.
   States: form -> sending -> waiting -> paid | failed | timeout. */
export default function MpesaPay({ viewing, onPaid, onLater, laterLabel = 'Pay later' }) {
  const { user } = useAuth();
  const [phone, setPhone] = useState(viewing.fee?.mpesa?.phone ? `0${viewing.fee.mpesa.phone.slice(3)}` : user?.phone || '');
  const [error, setError] = useState('');
  const [formError, setFormError] = useState('');
  const [state, setState] = useState(viewing.fee?.paymentStatus === 'failed' ? 'failed' : 'form');
  const [result, setResult] = useState(viewing.fee?.paymentStatus === 'failed' ? viewing.fee : null);
  const [mock, setMock] = useState(false);
  const timer = useRef(null);
  const started = useRef(0);

  useEffect(() => () => clearTimeout(timer.current), []);

  const poll = () => {
    timer.current = setTimeout(async () => {
      try {
        const { data } = await viewingApi.get(viewing._id);
        const fee = data.data.fee;
        if (fee.paymentStatus === 'paid') { setResult(fee); setState('paid'); onPaid?.(data.data); return; }
        if (fee.paymentStatus === 'failed') { setResult(fee); setState('failed'); return; }
      } catch { /* network blip: keep polling */ }
      if (Date.now() - started.current > TIMEOUT_MS) { setState('timeout'); return; }
      poll();
    }, POLL_MS);
  };

  const pay = async (e) => {
    e?.preventDefault();
    const clean = phone.replace(/[\s-]/g, '');
    if (!clean) { setError('Enter the M-Pesa phone number to charge'); return; }
    if (!PHONE_RE.test(clean)) { setError('Enter a valid Safaricom number, e.g. 0712 345 678'); return; }
    setError(''); setFormError('');
    setState('sending');
    try {
      const { data } = await viewingApi.pay(viewing._id, clean);
      setMock(Boolean(data.data.mock));
      started.current = Date.now();
      setState('waiting');
      poll();
    } catch (err) {
      const { message, fieldErrors, status } = parseError(err);
      if (fieldErrors.phone) setError(fieldErrors.phone);
      else setFormError(message);
      if (status === 409) { started.current = Date.now(); setState('waiting'); poll(); return; }
      setState('form');
    }
  };

  const amount = formatKES(viewing.fee?.amount);

  if (state === 'paid') {
    return (
      <div role="status" data-testid="mpesa-paid">
        <div className="flex items-center gap-3 rounded-[16px] bg-[#dff3e2] px-5 py-4 text-[#1d6b2c]">
          <svg width="18" height="18" viewBox="0 0 18 18" aria-hidden><circle cx="9" cy="9" r="9" fill="currentColor" /><path d="M5 9.2l2.6 2.6L13 6.4" stroke="#fff" strokeWidth="1.8" fill="none" /></svg>
          <span className="text-[14px]"><strong className="font-semibold">{amount} paid.</strong> M-Pesa receipt <span className="font-mono">{result?.mpesa?.receiptNumber}</span></span>
        </div>
        <p className="mt-4 text-[14px] text-[#6b6a67]">Your request has been sent to the agent. We emailed you the receipt.</p>
      </div>
    );
  }

  if (state === 'waiting') {
    return (
      <div role="status" aria-live="polite" className="flex flex-col items-center rounded-[16px] bg-paper px-6 py-8 text-center" data-testid="mpesa-waiting">
        <Spinner size={22} />
        <p className="mt-5 text-[17px]">Check your phone</p>
        <p className="mt-2 max-w-[340px] text-[14px] text-[#6b6a67]">
          Enter your M-Pesa PIN on the prompt sent to <strong className="text-ink">{phone}</strong> to pay {amount}.
        </p>
        {mock && <p className="mt-4 rounded-pill bg-white px-3 py-[6px] text-[11px] uppercase text-[#6b6a67]">Demo mode: payment is simulated</p>}
        <FormMessage>{formError}</FormMessage>
      </div>
    );
  }

  return (
    <form noValidate onSubmit={pay} className="flex flex-col gap-5">
      {state === 'failed' && (
        <div role="alert" className="rounded-[16px] bg-[#fbe2e2] px-5 py-4 text-[14px] text-[#9b1c1c]">
          The payment was not completed{result?.mpesa?.resultDesc ? `: ${result.mpesa.resultDesc}` : ''}. You can try again.
        </div>
      )}
      {state === 'timeout' && (
        <div role="alert" className="rounded-[16px] bg-[#fff4d6] px-5 py-4 text-[14px] text-[#7a5a00]">
          We have not heard back from M-Pesa yet. If you paid, it will show on your dashboard shortly; otherwise try again.
        </div>
      )}
      <div className="flex items-center justify-between rounded-[16px] bg-paper px-5 py-4">
        <span className="text-[14px]">Viewing fee</span>
        <strong className="font-display text-[22px] font-[560]">{amount}</strong>
      </div>
      <Field
        label="M-Pesa phone number"
        type="tel"
        inputMode="tel"
        autoComplete="tel"
        placeholder="0712 345 678"
        value={phone}
        onChange={(e) => { setPhone(e.target.value); setError(''); setFormError(''); }}
        error={error}
        hint="You will get a prompt on this phone to enter your M-Pesa PIN."
      />
      <button type="submit" disabled={state === 'sending'} className="btn h-[52px] w-full bg-[#2f9e44] text-white">
        {state === 'sending' ? <><Spinner size={14} /> Sending request…</> : <RollText text={state === 'failed' || state === 'timeout' ? `Try again · ${amount}` : `Pay ${amount} with M-Pesa`} />}
      </button>
      {onLater && <button type="button" onClick={onLater} className="text-[13px] text-[#6b6a67] underline underline-offset-2">{laterLabel}</button>}
      <FormMessage>{formError}</FormMessage>
    </form>
  );
}
