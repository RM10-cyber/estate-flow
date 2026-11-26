/*
 * Guest action flow (guest browsing vs login):
 * a guest clicks "Book a viewing" / "I'm interested in buying" / favourite on a property ->
 * the form draft is saved here -> /login?redirect=/properties/<id>&action=<action> ->
 * after login/register we go back to /properties/<id>?action=<action> and the page reopens
 * the matching modal with the saved draft.
 */
export const ACTIONS = {
  viewing: 'Log in or create an account to book a viewing',
  purchase: 'Log in or create an account to tell the agent you are interested',
  favorite: 'Log in or create an account to save this property to your favourites',
};

const DRAFT_KEY = 'ef:pending-action';

// Only same-site paths are allowed as redirect targets (no //evil.com or https://...).
export function safeRedirect(path, fallback = '/') {
  if (typeof path !== 'string' || !path.startsWith('/') || path.startsWith('//') || path.startsWith('/\\')) return fallback;
  return path;
}

export function loginUrl({ redirect, action }, page = '/login') {
  const params = new URLSearchParams();
  if (redirect) params.set('redirect', redirect);
  if (action && ACTIONS[action]) params.set('action', action);
  const qs = params.toString();
  return qs ? `${page}?${qs}` : page;
}

// Where to go after a successful login/register.
export function afterLoginPath(searchParams) {
  const redirect = safeRedirect(searchParams.get('redirect') || '/', '/');
  const action = searchParams.get('action');
  if (!action || !ACTIONS[action]) return redirect;
  const [path, query = ''] = redirect.split('?');
  const params = new URLSearchParams(query);
  params.set('action', action);
  return `${path}?${params.toString()}`;
}

export function saveDraft(propertyId, action, draft) {
  try { sessionStorage.setItem(DRAFT_KEY, JSON.stringify({ propertyId, action, draft, at: Date.now() })); } catch { /* private mode */ }
}

// Returns the draft for this property/action (max 1 hour old) and clears it.
export function takeDraft(propertyId, action) {
  try {
    const raw = sessionStorage.getItem(DRAFT_KEY);
    if (!raw) return null;
    const saved = JSON.parse(raw);
    if (saved.propertyId !== propertyId || saved.action !== action || Date.now() - saved.at > 3600 * 1000) return null;
    sessionStorage.removeItem(DRAFT_KEY);
    return saved.draft || {};
  } catch {
    return null;
  }
}
