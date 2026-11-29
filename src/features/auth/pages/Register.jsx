import React, { useState } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { Loader2, AlertCircle } from 'lucide-react';
import { useAuthActions, useUser } from '../../../lib/auth';
import AuthShell, { homeFor, inputCls, labelCls } from '../components/AuthShell';

const Register = () => {
  const { signUp } = useAuthActions();
  const { isLoaded, user } = useUser();
  const navigate = useNavigate();
  const [form, setForm] = useState({ name: '', email: '', phone: '', password: '', confirm: '' });
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  if (isLoaded && user) return <Navigate to={homeFor({ role: user.role })} replace />;

  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));

  const submit = async (e) => {
    e.preventDefault();
    setError('');
    if (form.password.length < 8) return setError('Password must be at least 8 characters.');
    if (form.password !== form.confirm) return setError('Passwords do not match.');
    setLoading(true);
    try {
      const u = await signUp({ name: form.name.trim(), email: form.email.trim(), phone: form.phone.trim(), password: form.password });
      navigate(homeFor(u), { replace: true });
    } catch (err) {
      setError(err.message || 'Sign up failed.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthShell title="Create your account" subtitle="Register as a patient to book appointments" footerNote="Secure Patient Registration">
      <form onSubmit={submit} className="space-y-4">
        {error && (
          <div className="p-3 bg-[#FCE4E4] border border-[#F5C2C2] text-[#B81818] rounded-[10px] text-[12px] flex items-start gap-2">
            <AlertCircle size={15} className="shrink-0 mt-0.5" />
            <span>{error}</span>
          </div>
        )}
        <div>
          <label className={labelCls}>Full name</label>
          <input required value={form.name} onChange={set('name')} placeholder="e.g. Rahul Sharma" className={inputCls} />
        </div>
        <div>
          <label className={labelCls}>Email address</label>
          <input type="email" required value={form.email} onChange={set('email')} placeholder="you@example.com" className={inputCls} />
        </div>
        <div>
          <label className={labelCls}>Mobile number (optional)</label>
          <input value={form.phone} onChange={set('phone')} placeholder="+91 98XXX XXXXX" className={inputCls} />
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className={labelCls}>Password</label>
            <input type="password" required value={form.password} onChange={set('password')} placeholder="Min. 8 characters" className={inputCls} />
          </div>
          <div>
            <label className={labelCls}>Confirm</label>
            <input type="password" required value={form.confirm} onChange={set('confirm')} placeholder="Repeat password" className={inputCls} />
          </div>
        </div>
        <button type="submit" disabled={loading}
          className="w-full h-[44px] rounded-[10px] bg-[#000000] hover:bg-[#202020] text-[#FFFFFF] text-[13px] font-semibold transition-colors cursor-pointer flex items-center justify-center gap-2 shadow-xs disabled:opacity-60 mt-2">
          {loading && <Loader2 size={16} className="animate-spin" />}
          <span>{loading ? 'Creating account…' : 'Create account'}</span>
        </button>
        <p className="text-center text-[12px] text-[#616161] pt-1">
          Already have an account?{' '}
          <Link to="/login" className="text-[#000000] hover:underline font-semibold">Sign in</Link>
        </p>
      </form>
    </AuthShell>
  );
};

export default Register;
