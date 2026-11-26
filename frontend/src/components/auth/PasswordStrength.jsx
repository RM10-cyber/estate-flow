import { passwordScore } from '../../utils/validators';

const LABELS = ['Too weak', 'Weak', 'Fair', 'Good', 'Strong'];
const COLORS = ['#d6d5d2', 'rgb(220,50,50)', 'rgb(255,185,0)', 'rgb(70,180,80)', 'rgb(70,180,80)'];

export default function PasswordStrength({ value }) {
  if (!value) return <p className="mt-[7px] px-[22px] text-[12px] text-muted">At least 8 characters with upper and lower case letters and a number.</p>;
  const score = passwordScore(value);
  return (
    <div className="mt-[9px] px-[22px]" aria-live="polite">
      <div className="flex gap-1" aria-hidden>
        {[1, 2, 3, 4].map((i) => (
          <span key={i} className="h-[3px] flex-1 rounded-full transition-colors" style={{ background: i <= score ? COLORS[score] : '#e7e6e2' }} />
        ))}
      </div>
      <p className="mt-[6px] text-[12px] text-muted">Password strength: {LABELS[score]}</p>
    </div>
  );
}
