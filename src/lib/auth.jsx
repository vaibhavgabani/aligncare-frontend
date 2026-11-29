// AlignCare authentication: simple email + password against the AlignCare API.
// The session token is kept in localStorage and sent as "Authorization: Bearer <token>".
import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { Navigate, useLocation, useNavigate } from 'react-router-dom';
import { LogOut, KeyRound, X, Loader2 } from 'lucide-react';

export const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:5000';
const TOKEN_KEY = 'aligncare_token';

const AuthContext = createContext(null);

const toUser = (u, extra) => {
  if (!u) return null;
  const parts = (u.name || '').trim().split(/\s+/);
  return {
    id: u.id,
    fullName: u.name,
    firstName: parts[0] || '',
    lastName: parts.slice(1).join(' '),
    username: u.email,
    phone: u.phone,
    role: u.role,
    imageUrl: null,
    primaryPhoneNumber: u.phone ? { phoneNumber: u.phone } : null,
    primaryEmailAddress: { emailAddress: u.email },
    emailAddresses: [{ emailAddress: u.email }],
    publicMetadata: { role: u.role, force_password_change: !!u.must_change_password },
    createdAt: u.created_at,
    ...extra,
  };
};

const initials = (name = '') =>
  name.trim().split(/\s+/).slice(0, 2).map((p) => p[0]?.toUpperCase() || '').join('') || 'U';

export const AuthProvider = ({ children }) => {
  const navigate = useNavigate();
  const [token, setToken] = useState(() => localStorage.getItem(TOKEN_KEY));
  const [rawUser, setRawUser] = useState(null);
  const [isLoaded, setIsLoaded] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);

  const saveToken = (t) => {
    if (t) localStorage.setItem(TOKEN_KEY, t);
    else localStorage.removeItem(TOKEN_KEY);
    setToken(t);
  };

  const refresh = useCallback(async (t = localStorage.getItem(TOKEN_KEY)) => {
    if (!t) { setRawUser(null); setIsLoaded(true); return null; }
    try {
      const res = await fetch(`${API_URL}/api/auth/me`, { headers: { Authorization: `Bearer ${t}` } });
      if (!res.ok) throw new Error('session expired');
      const data = await res.json();
      setRawUser(data.user);
      return data.user;
    } catch {
      saveToken(null);
      setRawUser(null);
      return null;
    } finally {
      setIsLoaded(true);
    }
  }, []);

  useEffect(() => { refresh(token); }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const call = async (path, body) => {
    const res = await fetch(`${API_URL}${path}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
      body: JSON.stringify(body),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.message || data.error || 'Request failed');
    return data;
  };

  const signIn = async (email, password) => {
    const data = await call('/api/auth/login', { email, password });
    saveToken(data.token);
    setRawUser(data.user);
    return data.user;
  };

  const signUp = async (fields) => {
    const data = await call('/api/auth/register', fields);
    saveToken(data.token);
    setRawUser(data.user);
    return data.user;
  };

  const signOut = useCallback(async (cb) => {
    saveToken(null);
    setRawUser(null);
    if (typeof cb === 'function') cb();
    else navigate('/', { replace: true });
  }, [navigate]);

  const tokenRef = useRef(token);
  tokenRef.current = token;
  const getToken = useCallback(async () => tokenRef.current, []);

  const updatePassword = async ({ newPassword, currentPassword }) => {
    await call('/api/auth/change-password', { newPassword, currentPassword });
    await refresh(token);
  };

  const user = useMemo(() => toUser(rawUser, { updatePassword, reload: () => refresh(token) }), [rawUser]); // eslint-disable-line react-hooks/exhaustive-deps

  const value = {
    isLoaded,
    isSignedIn: !!rawUser,
    userId: rawUser?.id || null,
    user,
    getToken,
    signIn,
    signUp,
    signOut,
    openUserProfile: () => setProfileOpen(true),
  };

  return (
    <AuthContext.Provider value={value}>
      {children}
      {profileOpen && user && <ProfileModal user={user} onClose={() => setProfileOpen(false)} />}
    </AuthContext.Provider>
  );
};

const useCtx = () => {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('Auth hooks must be used inside <AuthProvider>');
  return ctx;
};

export const useAuth = () => {
  const { isLoaded, isSignedIn, userId, getToken, signOut } = useCtx();
  return { isLoaded, isSignedIn, userId, getToken, signOut };
};

export const useUser = () => {
  const { isLoaded, isSignedIn, user } = useCtx();
  return { isLoaded, isSignedIn, user };
};

export const useAccount = () => {
  const { signOut, openUserProfile } = useCtx();
  return { signOut, openUserProfile };
};

export const useAuthActions = () => {
  const { signIn, signUp, signOut } = useCtx();
  return { signIn, signUp, signOut };
};

export const SignedIn = ({ children }) => {
  const { isLoaded, isSignedIn } = useCtx();
  return isLoaded && isSignedIn ? children : null;
};

export const SignedOut = ({ children }) => {
  const { isLoaded, isSignedIn } = useCtx();
  return isLoaded && !isSignedIn ? children : null;
};

export const RedirectToSignIn = () => {
  const location = useLocation();
  return <Navigate to="/login" replace state={{ from: location.pathname }} />;
};

// Avatar button with a small menu (name, email, change password, sign out)
export const UserButton = ({ appearance, afterSignOutUrl = '/' }) => {
  const { user, signOut, openUserProfile } = useCtx();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const [pos, setPos] = useState({});
  const ref = useRef(null);
  const btnRef = useRef(null);

  const toggle = () => {
    const r = btnRef.current?.getBoundingClientRect();
    if (r) {
      const left = Math.max(8, Math.min(r.left, window.innerWidth - 248));
      setPos(r.top > window.innerHeight / 2
        ? { left, bottom: window.innerHeight - r.top + 8 }
        : { left, top: r.bottom + 8 });
    }
    setOpen((o) => !o);
  };

  useEffect(() => {
    const close = (e) => { if (ref.current && !ref.current.contains(e.target)) setOpen(false); };
    document.addEventListener('mousedown', close);
    return () => document.removeEventListener('mousedown', close);
  }, []);

  if (!user) return null;
  const sizeCls = appearance?.elements?.userButtonAvatarBox || 'w-8 h-8 rounded-full';

  return (
    <div className="relative inline-flex" ref={ref}>
      <button
        type="button"
        ref={btnRef}
        onClick={toggle}
        title={user.fullName}
        className={`${sizeCls} shrink-0 inline-flex items-center justify-center bg-gradient-to-br from-[#008060] to-[#004C3F] text-white text-[11px] font-semibold cursor-pointer select-none`}
      >
        {initials(user.fullName)}
      </button>
      {open && (
        <div style={pos} className="fixed z-[90] w-[240px] bg-white border border-[#EAEAEA] rounded-[12px] shadow-lg py-2 text-left">
          <div className="px-3.5 py-2 border-b border-[#F0F0F0]">
            <div className="text-[13px] font-semibold text-[#202223] truncate">{user.fullName}</div>
            <div className="text-[11px] text-[#616161] truncate">{user.primaryEmailAddress.emailAddress}</div>
            <div className="text-[10px] mt-1 uppercase tracking-wider text-[#008060] font-semibold">{user.role}</div>
          </div>
          <button
            type="button"
            onClick={() => { setOpen(false); openUserProfile(); }}
            className="w-full px-3.5 py-2 text-[12px] text-[#202223] hover:bg-[#F6F6F7] flex items-center gap-2 cursor-pointer"
          >
            <KeyRound size={14} /> Change password
          </button>
          <button
            type="button"
            onClick={() => signOut(() => navigate(afterSignOutUrl, { replace: true }))}
            className="w-full px-3.5 py-2 text-[12px] text-[#B81818] hover:bg-[#FFF4F4] flex items-center gap-2 cursor-pointer"
          >
            <LogOut size={14} /> Sign out
          </button>
        </div>
      )}
    </div>
  );
};

const ProfileModal = ({ user, onClose }) => {
  const [current, setCurrent] = useState('');
  const [next, setNext] = useState('');
  const [msg, setMsg] = useState(null);
  const [busy, setBusy] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    if (next.length < 8) return setMsg({ err: true, text: 'New password must be at least 8 characters.' });
    setBusy(true);
    try {
      await user.updatePassword({ currentPassword: current, newPassword: next });
      setMsg({ err: false, text: 'Password updated.' });
      setCurrent(''); setNext('');
    } catch (err) {
      setMsg({ err: true, text: err.message });
    } finally {
      setBusy(false);
    }
  };

  const input = 'w-full px-3.5 py-2.5 bg-[#FBFBFB] border border-[#EAEAEA] rounded-[10px] focus:bg-white focus:border-[#202223] text-[13px] outline-none';

  return (
    <div className="fixed inset-0 z-[100] bg-black/40 flex items-center justify-center p-4" onMouseDown={onClose}>
      <div className="w-full max-w-[420px] bg-white rounded-[16px] border border-[#EAEAEA] shadow-xl p-6" onMouseDown={(e) => e.stopPropagation()}>
        <div className="flex items-start justify-between mb-4">
          <div>
            <h2 className="text-[17px] font-bold text-[#202223]">Account</h2>
            <p className="text-[12px] text-[#616161]">{user.fullName} · {user.primaryEmailAddress.emailAddress}</p>
          </div>
          <button onClick={onClose} className="p-1 rounded hover:bg-[#F4F4F4] cursor-pointer"><X size={16} /></button>
        </div>
        <form onSubmit={submit} className="space-y-3">
          <label className="block text-[11px] font-semibold text-[#616161] uppercase tracking-wider">Current password</label>
          <input type="password" className={input} value={current} onChange={(e) => setCurrent(e.target.value)} />
          <label className="block text-[11px] font-semibold text-[#616161] uppercase tracking-wider">New password</label>
          <input type="password" className={input} value={next} onChange={(e) => setNext(e.target.value)} placeholder="At least 8 characters" />
          {msg && <p className={`text-[12px] ${msg.err ? 'text-[#B81818]' : 'text-[#008060]'}`}>{msg.text}</p>}
          <button disabled={busy} className="w-full h-[42px] rounded-[10px] bg-black text-white text-[13px] font-semibold flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60">
            {busy && <Loader2 size={15} className="animate-spin" />} Update password
          </button>
        </form>
      </div>
    </div>
  );
};

export default AuthProvider;
