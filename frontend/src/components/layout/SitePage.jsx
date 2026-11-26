import { useEffect } from 'react';
import SiteNav, { BackLink } from './SiteNav';
import Footer from './Footer';

/* Page shell (template components/site/SitePage.tsx): theme wrapper, nav, optional back row,
   content, footer. overlay: nav sits on top of the first section in white (hero photo). */
export default function SitePage({ theme = 'dark', back, overlay = false, title, children }) {
  useEffect(() => {
    document.title = title ? `${title} | EstateFlow` : 'EstateFlow | Homes across Kenya';
  }, [title]);

  const backRow = back ? <BackLink {...(typeof back === 'object' ? back : {})} /> : null;
  return (
    <div className={`site-${theme} flex min-h-screen flex-col font-sans antialiased`}>
      {overlay ? (
        <div className="site-dark absolute inset-x-0 top-0 z-40 !bg-transparent text-white">
          <SiteNav />
          {backRow}
        </div>
      ) : (
        <>
          <SiteNav />
          {backRow}
        </>
      )}
      <main className="flex-1">{children}</main>
      <Footer />
    </div>
  );
}
