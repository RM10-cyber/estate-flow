import { Link } from 'react-router-dom';
import SitePage from '../components/layout/SitePage';
import RollText from '../components/layout/RollText';

const STATS = [
  ['15+', 'Homes listed across Kenya'],
  ['6', 'Cities, from Nairobi to Eldoret'],
  ['24h', 'Typical time for an agent to confirm a viewing'],
  ['0', 'Fees to browse, search or save'],
];

const VALUES = [
  ['Browse freely', 'Every listing, photo and price is public. You only create an account when you are ready to act: book a viewing, make an offer or save a favourite.'],
  ['Real availability', 'Viewing slots come straight from the agent\'s calendar. A slot can only be booked once, so what you see is what you get.'],
  ['Straight to the agent', 'Your viewing requests and offers go directly to the listing agent, with an email confirmation to you at every step.'],
];

const TEAM = [
  { name: 'Grace Achieng', role: 'Managing Director', photo: '/images/team-01.jpg' },
  { name: 'Brian Kamau', role: 'Senior Agent, Nairobi', photo: '/images/team-03.jpg' },
  { name: 'Amina Hassan', role: 'Agent, Mombasa', photo: '/images/team-06.jpg' },
];

export default function About() {
  return (
    <SitePage theme="dark" title="About" back={{ to: '/', label: 'Back to home' }}>
      <section className="px-5 pt-[7px] lg:pt-0">
        <h1 className="max-w-[1100px] font-display text-title-sm font-[560] lg:text-title" style={{ textWrap: 'balance' }}>
          Finding a home should feel <span className="serif-accent" style={{ fontSize: '1.075em' }}>simple</span>
        </h1>
        <p className="mt-6 max-w-[620px] font-serif text-[18px] italic leading-[1.45] text-muted lg:text-[21px]">
          EstateFlow connects people looking for a home with the agents who know Kenya's neighbourhoods best.
        </p>
      </section>

      <section className="grid gap-[10px] px-5 pt-[50px] md:grid-cols-[3fr_2fr] lg:pt-[70px]">
        <img src="/images/studio-01.jpg" alt="EstateFlow office" className="h-[300px] w-full object-cover md:h-[560px]" />
        <img src="/images/office-01.jpg" alt="Nairobi office" className="hidden h-[560px] w-full object-cover md:block" />
      </section>

      <section className="grid gap-10 px-5 py-[90px] lg:grid-cols-[1fr_2fr] lg:py-[130px]">
        <h2 className="label text-muted">Our story</h2>
        <div className="max-w-[760px] space-y-6 text-[19px] leading-[1.55] lg:text-[24px] lg:leading-[1.45]">
          <p>We started EstateFlow because buying or renting a home in Kenya meant endless phone calls, unanswered messages and viewings that were never confirmed.</p>
          <p className="text-muted">Today every listing shows real photos, clear prices and live viewing times. Agents manage their homes in one place, and buyers always know where their request stands.</p>
        </div>
      </section>

      <section className="border-site border-t px-5">
        <dl className="grid grid-cols-2 lg:grid-cols-4">
          {STATS.map(([n, l]) => (
            <div key={l} className="border-site border-b py-8 pr-4 lg:border-b-0 lg:py-12">
              <dt className="font-display text-[48px] font-[560] leading-none lg:text-[80px]">{n}</dt>
              <dd className="mt-4 max-w-[220px] text-[14px] text-muted">{l}</dd>
            </div>
          ))}
        </dl>
      </section>

      <section className="border-site border-t px-5 py-[90px] lg:py-[130px]">
        <h2 className="font-display text-title-sm font-[560] lg:text-[56px] lg:leading-none">
          How we <span className="serif-accent" style={{ fontSize: '1.075em' }}>work</span>
        </h2>
        <div className="mt-12 grid gap-10 md:grid-cols-3 md:gap-[30px]">
          {VALUES.map(([t, d], i) => (
            <div key={t} className="border-site border-t pt-6">
              <p className="label text-muted">0{i + 1}</p>
              <h3 className="mt-5 text-[22px] leading-tight">{t}</h3>
              <p className="mt-4 text-[15px] leading-[1.55] text-muted">{d}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="px-5 pb-[90px] lg:pb-[130px]">
        <h2 className="font-display text-title-sm font-[560] lg:text-[56px] lg:leading-none">
          The <span className="serif-accent" style={{ fontSize: '1.075em' }}>team</span>
        </h2>
        <div className="mt-12 grid gap-[30px] sm:grid-cols-2 lg:grid-cols-3">
          {TEAM.map((m) => (
            <figure key={m.name}>
              <img src={m.photo} alt={m.name} loading="lazy" className="aspect-[4/5] w-full object-cover" />
              <figcaption className="mt-4">
                <p className="text-[18px]">{m.name}</p>
                <p className="mt-1 font-serif text-[15px] italic text-muted">{m.role}</p>
              </figcaption>
            </figure>
          ))}
        </div>
      </section>

      <section className="border-site border-t px-5 py-[90px] text-center lg:py-[130px]">
        <h2 className="mx-auto max-w-[900px] font-display text-title-sm font-[560] lg:text-title" style={{ textWrap: 'balance' }}>
          Ready to find your <span className="serif-accent" style={{ fontSize: '1.075em' }}>place?</span>
        </h2>
        <div className="mt-10 flex flex-wrap justify-center gap-3">
          <Link to="/properties" className="btn btn-solid"><RollText text="Browse properties" /></Link>
          <Link to="/contact" className="btn btn-outline"><RollText text="Contact us" /></Link>
        </div>
      </section>
    </SitePage>
  );
}
