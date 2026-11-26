import SitePage from '../layout/SitePage';

/* Auth layout: light page, title row like the template Contact page (70px / 32px),
   then a split band: photo (desktop) + white form panel. */
export default function AuthShell({ title, accent, intro, notice, photo = '/images/studio-01.jpg', children }) {
  return (
    <SitePage theme="light" title={title} back>
      <section className="px-5 pt-[7px] lg:pt-0">
        <h1 className="font-display text-title-sm font-[560] lg:text-title">
          {title} {accent && <span className="font-serif font-bold italic" style={{ fontSize: '1.075em' }}>{accent}</span>}
        </h1>
      </section>
      <section className="grid gap-5 px-5 pb-[100px] pt-[36px] lg:grid-cols-2 lg:gap-[30px] lg:pb-[140px] lg:pt-[56px]">
        <div className="relative hidden overflow-hidden lg:block">
          <img src={photo} alt="" className="absolute inset-0 h-full w-full object-cover" />
        </div>
        <div className="bg-white px-5 py-[40px] sm:px-[40px] lg:px-[60px] lg:py-[70px]">
          {notice && (
            <div className="mb-8 flex items-start gap-3 rounded-[16px] bg-paper px-5 py-4" role="status">
              <span className="mt-[6px] size-[8px] shrink-0 rounded-full bg-ink" aria-hidden />
              <p className="font-serif text-[16px] font-bold italic leading-[1.35]">{notice}</p>
            </div>
          )}
          {intro && <p className="mb-8 max-w-[440px] text-[15px] leading-[1.5] text-[#6b6a67]">{intro}</p>}
          <div className="max-w-[460px]">{children}</div>
        </div>
      </section>
    </SitePage>
  );
}
