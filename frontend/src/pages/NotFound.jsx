import { Link } from 'react-router-dom';
import SitePage from '../components/layout/SitePage';
import RollText from '../components/layout/RollText';

export default function NotFound() {
  return (
    <SitePage theme="dark" title="Page not found" back>
      <section className="flex min-h-[60vh] flex-col items-center justify-center px-5 pb-24 text-center">
        <p className="label text-muted">Error 404</p>
        <h1 className="mt-6 font-medium leading-none" style={{ fontSize: 'clamp(54px, 8.3vw, 120px)' }}>
          Nothing <span className="serif-accent" style={{ fontSize: '1.075em' }}>here</span>
        </h1>
        <p className="mt-6 max-w-[420px] text-[16px] text-muted">The page you are looking for has moved or never existed.</p>
        <div className="mt-10 flex flex-wrap justify-center gap-3">
          <Link to="/properties" className="btn btn-solid"><RollText text="Browse properties" /></Link>
          <Link to="/" className="btn btn-outline"><RollText text="Go home" /></Link>
        </div>
      </section>
    </SitePage>
  );
}
