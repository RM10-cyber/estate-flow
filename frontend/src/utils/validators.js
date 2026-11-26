// Client-side rules mirroring the server's express-validator rules.
export const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
export const PHONE_RE = /^\+?[0-9 ()-]{7,20}$/;

export const rules = {
  required: (label = 'This field') => (v) => (String(v ?? '').trim() ? '' : `${label} is required`),
  email: () => (v) => (!String(v ?? '').trim() ? 'Email is required' : EMAIL_RE.test(String(v).trim()) ? '' : 'Enter a valid email address'),
  name: () => (v) => {
    const s = String(v ?? '').trim();
    if (!s) return 'Name is required';
    return s.length < 2 || s.length > 80 ? 'Name must be 2-80 characters' : '';
  },
  password: () => (v) => {
    const s = String(v ?? '');
    if (!s) return 'Password is required';
    if (s.length < 8) return 'Password must be at least 8 characters';
    if (!/[a-z]/.test(s)) return 'Password must contain a lowercase letter';
    if (!/[A-Z]/.test(s)) return 'Password must contain an uppercase letter';
    if (!/\d/.test(s)) return 'Password must contain a number';
    return '';
  },
  match: (other, label = 'Passwords') => (v, values) => (v === values[other] ? '' : `${label} do not match`),
  phoneOptional: () => (v) => (!String(v ?? '').trim() || PHONE_RE.test(String(v).trim()) ? '' : 'Enter a valid phone number'),
  minLength: (n, label = 'This field') => (v) => (String(v ?? '').trim().length >= n ? '' : `${label} must be at least ${n} characters`),
  maxLength: (n, label = 'This field') => (v) => (String(v ?? '').length <= n ? '' : `${label} must be at most ${n} characters`),
  positiveNumberOptional: (label = 'Amount') => (v) => {
    if (v === '' || v === undefined || v === null) return '';
    const n = Number(String(v).replace(/,/g, ''));
    return Number.isFinite(n) && n > 0 ? '' : `${label} must be a positive number`;
  },
  numberOptional: (label = 'Value', min = 0) => (v) => {
    if (v === '' || v === undefined || v === null) return '';
    const n = Number(v);
    return Number.isFinite(n) && n >= min ? '' : `${label} must be a number of at least ${min}`;
  },
};

/** Runs { field: [rule, ...] } against values; returns { field: firstError }. */
export function validate(values, schema) {
  const errors = {};
  for (const [field, fns] of Object.entries(schema)) {
    for (const fn of fns) {
      const msg = fn(values[field], values);
      if (msg) { errors[field] = msg; break; }
    }
  }
  return errors;
}

/** Password strength 0-4 for the meter on Register / Reset. */
export function passwordScore(p = '') {
  let s = 0;
  if (p.length >= 8) s += 1;
  if (/[a-z]/.test(p) && /[A-Z]/.test(p)) s += 1;
  if (/\d/.test(p)) s += 1;
  if (/[^A-Za-z0-9]/.test(p) || p.length >= 12) s += 1;
  return s;
}
