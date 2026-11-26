import { Link } from 'react-router-dom';

/* Plain black footer, one viewport tall on desktop (template components/Footer.tsx):
   small columns on top (serif labels), giant stretched wordmark below, credits row at the bottom.
   Phones: stacked two-column grid. */
const WORDMARK = 'EFLOW';
const COLS = [
  { x: 0.212, lx: 0.277, title: 'Navigation', a: ['Home', 'Properties', 'About', 'Contact'], b: ['Log in', 'Register'] },
  { x: 0.473, lx: 0.538, title: 'Media', a: ['Instagram', 'Facebook', 'LinkedIn', 'WhatsApp'], b: ['Phone', 'Email'] },
  { x: 0.669, lx: 0.734, title: 'Address', a: ['Westlands Square', '4th Floor', 'Nairobi'], b: ['Nyali Centre', 'Links Road', 'Mombasa'] },
  { x: 0.865, lx: 0.93, title: 'Hours', a: ['Mon to Fri', '9:00 AM', '5:00 PM'], b: ['Saturday', '10:00 AM', '2:00 PM'] },
];
const BOTTOM = [
  { x: 0.016, t: 'All rights reserved' },
  { x: 0.212, t: 'Licence Number' },
  { x: 0.283, t: 'EARB-0000-2026' },
  { x: 0.473, t: 'Viewings' },
  { x: 0.538, t: 'By appointment' },
  { x: 0.669, t: 'Payments' },
  { x: 0.734, t: 'M-Pesa' },
  { x: 0.865, t: 'Privacy & terms' },
];
const HREFS = { Home: '/', Properties: '/properties', About: '/about', Contact: '/contact', 'Log in': '/login', Register: '/register' };

const List = ({ items, dimFrom = 99, links = false }) => (
  <>
    {items.map((t, k) => (links && HREFS[t] ? (
      <Link key={t + k} to={HREFS[t]} className={`block transition-opacity hover:opacity-60 ${k >= dimFrom ? 'text-zinc-500' : ''}`}>{t}</Link>
    ) : (
      <div key={t + k} className={k >= dimFrom ? 'text-zinc-500' : ''}>{t}</div>
    )))}
  </>
);

export default function Footer() {
  return (
    <footer className="relative z-10 w-full overflow-hidden bg-black font-sans font-normal text-white">
      {/* phones / tablets: stacked */}
      <div className="grid grid-cols-2 gap-8 px-4 pb-10 pt-6 text-[13px] leading-[1.15] md:hidden">
        <div>Estate<br />Flow<br />Real Estate</div>
        {COLS.map((c) => (
          <div key={c.title}>
            <div className="mb-2 font-serif text-zinc-400">{c.title}</div>
            <List items={c.a} dimFrom={c.title === 'Hours' ? 1 : 99} links={c.title === 'Navigation'} />
            <div className="h-[1.1em]" />
            <List items={c.b} dimFrom={c.title === 'Hours' ? 1 : 99} links={c.title === 'Navigation'} />
          </div>
        ))}
        <svg className="col-span-2 mt-6 w-full" viewBox="0 0 1000 288" aria-label={WORDMARK}>
          <text x="0" y="283" textLength="1000" lengthAdjust="spacingAndGlyphs" fill="white" fontSize="389" fontWeight="400" style={{ fontFamily: 'inherit' }}>{WORDMARK}</text>
        </svg>
        <div className="col-span-2 font-serif text-zinc-400">© 2026 EstateFlow. All rights reserved.</div>
      </div>

      {/* desktop: one viewport, absolute layout as measured on the template */}
      <div className="relative hidden h-screen text-[0.9vw] leading-[1.12] md:block">
        <div className="absolute top-[1.7vh]" style={{ left: '1.6vw' }}>Estate<br />Flow<br />Real Estate</div>
        {COLS.map((c) => (
          <div key={c.title}>
            <div className="absolute top-[1.7vh] font-serif" style={{ left: `${c.x * 100}vw` }}>{c.title}</div>
            <div className="absolute top-[1.7vh]" style={{ left: `${c.lx * 100}vw` }}>
              <List items={c.a} dimFrom={c.title === 'Hours' ? 1 : 99} links={c.title === 'Navigation'} />
              <div className="h-[1.12em]" />
              <List items={c.b} dimFrom={c.title === 'Hours' ? 1 : 99} links={c.title === 'Navigation'} />
            </div>
          </div>
        ))}
        <svg className="absolute" style={{ left: '-1.4vw', top: '45vh', width: '101.6vw' }} viewBox="0 0 1000 288" aria-label={WORDMARK}>
          <text x="0" y="283" textLength="1000" lengthAdjust="spacingAndGlyphs" fill="white" fontSize="389" fontWeight="400" style={{ fontFamily: 'inherit' }}>{WORDMARK}</text>
        </svg>
        <div className="absolute bottom-[1.2vh] w-full font-serif text-zinc-400">
          {BOTTOM.map((b) => (
            <span key={b.t + b.x} className="absolute bottom-0" style={{ left: `${b.x * 100}vw` }}>{b.t}</span>
          ))}
          <span className="absolute bottom-0 right-[1.6vw]">© 2026</span>
        </div>
      </div>
    </footer>
  );
}
