import React, { useState } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { Loader2, AlertCircle, Eye, EyeOff } from 'lucide-react';
import { useAuthActions, useUser } from '../../../lib/auth';
import AuthShell, { homeFor, inputCls, labelCls } from '../components/AuthShell';

const Login = () => {
  const { signIn } = useAuthActions();
  const { isLoaded, user } = useUser();
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [show, setShow] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  if (isLoaded && user) {
    return <Navigate to={homeFor({ role: user.role, must_change_password: user.publicMetadata.force_password_change })} replace />;
  }

  const submit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const u = await signIn(email.trim(), password);
      navigate(homeFor(u), { replace: true });
    } catch (err) {
      setError(err.message || 'Sign in failed.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthShell
      title="Sign in to AlignCare"
      subtitle="Welcome back! Please sign in to continue"
      footerNote="Secure Clinical Authentication"
    >
      <form onSubmit={submit} className="space-y-4">
        {error && (
          <div className="p-3 bg-[#FCE4E4] border border-[#F5C2C2] text-[#B81818] rounded-[10px] text-[12px] flex items-start gap-2">
            <AlertCircle size={15} className="shrink-0 mt-0.5" />
            <span>{error}</span>
          </div>
        )}
        <div>
          <label className={labelCls} htmlFor="email">Email address</label>
          <input id="email" type="email" autoComplete="email" required autoFocus value={email}
            onChange={(e) => setEmail(e.target.value)} placeholder="you@example.com" className={inputCls} />
        </div>
        <div>
          <label className={labelCls} htmlFor="password">Password</label>
          <div className="relative">
            <input id="password" type={show ? 'text' : 'password'} autoComplete="current-password" required value={password}
              onChange={(e) => setPassword(e.target.value)} placeholder="Enter your password" className={`${inputCls} pr-10`} />
            <button type="button" onClick={() => setShow((s) => !s)}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-[#8A8A8A] hover:text-[#202223] cursor-pointer" aria-label="Show password">
              {show ? <EyeOff size={16} /> : <Eye size={16} />}
            </button>
          </div>
        </div>
        <button type="submit" disabled={loading}
          className="w-full h-[44px] rounded-[10px] bg-[#000000] hover:bg-[#202020] text-[#FFFFFF] text-[13px] font-semibold transition-colors cursor-pointer flex items-center justify-center gap-2 shadow-xs disabled:opacity-60 mt-2">
          {loading && <Loader2 size={16} className="animate-spin" />}
          <span>{loading ? 'Signing in…' : 'Continue'}</span>
        </button>
        <p className="text-center text-[12px] text-[#616161] pt-1">
          Don't have an account?{' '}
          <Link to="/register" className="text-[#000000] hover:underline font-semibold">Sign up</Link>
        </p>
      </form>
    </AuthShell>
  );
};

export default Login;
