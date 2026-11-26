import { useState } from 'react';
import Field, { FormMessage, PasswordField } from '../ui/Field';
import Spinner from '../ui/Spinner';
import PasswordStrength from '../auth/PasswordStrength';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { parseError, userApi } from '../../services/api';
import { rules, validate } from '../../utils/validators';
import { Panel, fmtDate } from './ui';

const profileSchema = { name: [rules.name()], phone: [rules.phoneOptional()] };
const pwSchema = {
  currentPassword: [(v) => (v ? '' : 'Current password is required')],
  newPassword: [rules.password(), (v, all) => (v && v === all.currentPassword ? 'Choose a password different from the current one' : '')],
  confirm: [(v) => (v ? '' : 'Please confirm your password'), rules.match('newPassword')],
};

/* Profile details + change password (used by every role). */
export default function ProfileForms() {
  const { user, setSession } = useAuth();
  const toast = useToast();

  const [p, setP] = useState({ name: user.name || '', phone: user.phone || '' });
  const [pErr, setPErr] = useState({});
  const [pMsg, setPMsg] = useState('');
  const [pBusy, setPBusy] = useState(false);

  const [w, setW] = useState({ currentPassword: '', newPassword: '', confirm: '' });
  const [wErr, setWErr] = useState({});
  const [wMsg, setWMsg] = useState('');
  const [wBusy, setWBusy] = useState(false);
  const [show, setShow] = useState(false);

  const saveProfile = async (e) => {
    e.preventDefault();
    const errs = validate(p, profileSchema);
    setPErr(errs);
    if (Object.keys(errs).length) return;
    setPBusy(true); setPMsg('');
    try {
      const { data } = await userApi.updateProfile({ name: p.name.trim(), phone: p.phone.trim() });
      setSession({ ...user, ...data.data });
      toast.success('Profile updated');
    } catch (err) {
      const { message, fieldErrors } = parseError(err);
      setPErr(fieldErrors); setPMsg(message);
    } finally { setPBusy(false); }
  };

  const savePassword = async (e) => {
    e.preventDefault();
    const errs = validate(w, pwSchema);
    setWErr(errs);
    if (Object.keys(errs).length) return;
    setWBusy(true); setWMsg('');
    try {
      await userApi.changePassword({ currentPassword: w.currentPassword, newPassword: w.newPassword });
      setW({ currentPassword: '', newPassword: '', confirm: '' });
      toast.success('Password changed');
    } catch (err) {
      const { message, fieldErrors } = parseError(err);
      setWErr(fieldErrors); setWMsg(fieldErrors.currentPassword ? '' : message);
    } finally { setWBusy(false); }
  };

  const setter = (set, errs, setErrs, schema) => (k) => (e) => {
    set((s) => {
      const next = { ...s, [k]: e.target.value };
      if (errs[k]) setErrs((er) => ({ ...er, [k]: validate(next, { [k]: schema[k] })[k] || '' }));
      return next;
    });
  };
  const sp = setter(setP, pErr, setPErr, profileSchema);
  const sw = setter(setW, wErr, setWErr, pwSchema);

  return (
    <div className="grid gap-[10px] lg:grid-cols-2">
      <Panel title="Your details">
        <form noValidate onSubmit={saveProfile} className="flex flex-col gap-5">
          <Field label="Full name" autoComplete="name" value={p.name} onChange={sp('name')} error={pErr.name} />
          <Field label="Email" value={user.email} readOnly disabled hint="Contact us to change the email on your account." />
          <Field label="Phone (optional)" type="tel" autoComplete="tel" placeholder="+254 7XX XXX XXX" value={p.phone} onChange={sp('phone')} error={pErr.phone} />
          <p className="text-[13px] text-[#8a8986]">Role: <span className="uppercase">{user.role}</span> · Member since {fmtDate(user.createdAt)}</p>
          <button type="submit" disabled={pBusy} className="btn btn-solid h-[48px] self-start px-[32px]">{pBusy && <Spinner size={13} />} Save changes</button>
          <FormMessage>{pMsg}</FormMessage>
        </form>
      </Panel>
      <Panel title="Change password">
        <form noValidate onSubmit={savePassword} className="flex flex-col gap-5">
          <PasswordField label="Current password" autoComplete="current-password" value={w.currentPassword} onChange={sw('currentPassword')} error={wErr.currentPassword} show={show} onToggle={() => setShow((s) => !s)} />
          <div>
            <Field label="New password" type={show ? 'text' : 'password'} autoComplete="new-password" value={w.newPassword} onChange={sw('newPassword')} error={wErr.newPassword} />
            {!wErr.newPassword && <PasswordStrength value={w.newPassword} />}
          </div>
          <Field label="Confirm new password" type={show ? 'text' : 'password'} autoComplete="new-password" value={w.confirm} onChange={sw('confirm')} error={wErr.confirm} />
          <button type="submit" disabled={wBusy} className="btn btn-solid h-[48px] self-start px-[32px]">{wBusy && <Spinner size={13} />} Update password</button>
          <FormMessage>{wMsg}</FormMessage>
        </form>
      </Panel>
    </div>
  );
}
