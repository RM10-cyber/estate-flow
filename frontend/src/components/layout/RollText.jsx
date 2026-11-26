/* Letter roll on hover (template components/site/RollText.tsx): each char moves up one line,
   15ms stagger, 150ms power2.out. Trigger = nearest ancestor with class "roll-host" or ".btn". */
export const ROLL_STAGGER_MS = 15;

export default function RollText({ text, className = '' }) {
  return (
    <span className={`roll ${className}`} aria-label={text}>
      {[...text].map((c, i) => (
        <span key={i} className="roll-c" aria-hidden style={{ '--d': `${i * ROLL_STAGGER_MS}ms` }}>
          <span className="roll-i" data-c={c === ' ' ? ' ' : c}>
            {c === ' ' ? ' ' : c}
          </span>
        </span>
      ))}
    </span>
  );
}
