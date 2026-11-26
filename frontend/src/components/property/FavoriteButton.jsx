import { useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { parseError } from '../../services/api';
import { loginUrl } from '../../utils/authRedirect';

/* White round chip with a heart. Guests are sent to login and come back to the property,
   where the favourite is saved automatically (action=favorite). */
export default function FavoriteButton({ propertyId, size = 36, className = '', withLabel = false }) {
  const { user, isFavorite, toggleFavorite } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();
  const location = useLocation();
  const [busy, setBusy] = useState(false);
  const active = Boolean(user) && isFavorite(propertyId);

  const onClick = async (e) => {
    e.preventDefault();
    e.stopPropagation();
    if (!user) {
      navigate(loginUrl({ redirect: `/properties/${propertyId}`, action: 'favorite' }), { state: { from: location.pathname } });
      return;
    }
    setBusy(true);
    try {
      const added = await toggleFavorite(propertyId);
      toast.success(added ? 'Saved to your favourites' : 'Removed from your favourites');
    } catch (err) {
      toast.error(parseError(err).message);
    } finally {
      setBusy(false);
    }
  };

  const heart = (
    <svg width={size * 0.42} height={size * 0.38} viewBox="0 0 16 14" aria-hidden>
      <path
        d="M8 13.2S1 9 1 4.6A3.6 3.6 0 0 1 8 3.1a3.6 3.6 0 0 1 7 1.5C15 9 8 13.2 8 13.2z"
        fill={active ? 'currentColor' : 'none'}
        stroke="currentColor"
        strokeWidth="1.4"
        strokeLinejoin="round"
      />
    </svg>
  );

  if (withLabel) {
    return (
      <button type="button" onClick={onClick} disabled={busy} aria-pressed={active} className={`btn btn-outline ${className}`}>
        {heart}
        {active ? 'Saved' : 'Save'}
      </button>
    );
  }
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={busy}
      aria-pressed={active}
      aria-label={active ? 'Remove from favourites' : 'Save to favourites'}
      title={active ? 'Remove from favourites' : 'Save to favourites'}
      className={`chip bg-white text-ink shadow-sm transition-transform hover:scale-105 disabled:opacity-60 ${active ? '!text-danger' : ''} ${className}`}
      style={{ width: size, height: size }}
    >
      {heart}
    </button>
  );
}
