import { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { Activity, ArrowRight, Lock, Mail, Shield, Sparkles } from 'lucide-react';
import { useAuth } from '../hooks/useAuth';
import { useToast } from '../context/ToastContext';
import { authService } from '../services/authService';
import Badge from '../components/Badge';
import Button from '../components/Button';
import { getErrorMessage } from '../utils/format';

const FALLBACK_DEMO_ACCOUNTS = [
  { role: 'student', email: 'aarav.sharma@campuspulse.edu', full_name: 'Aarav Sharma', department_code: 'CSE' },
  { role: 'club_lead', email: 'priya.patel@campuspulse.edu', full_name: 'Priya Patel', department_code: 'ECE' },
  { role: 'faculty', email: 'meera.nair@campuspulse.edu', full_name: 'Dr. Meera Nair', department_code: 'CSE' },
  { role: 'placement_officer', email: 'placement@campuspulse.edu', full_name: 'Kavita Deshmukh', department_code: 'ISE' },
  { role: 'super_admin', email: 'admin@campuspulse.edu', full_name: 'Dr. Arjun Verma', department_code: 'CSE' },
];

export default function LoginPage() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [demoAccounts, setDemoAccounts] = useState(FALLBACK_DEMO_ACCOUNTS);
  const [demoLoadingRole, setDemoLoadingRole] = useState(null);

  const { login } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();
  const location = useLocation();
  const redirectTo = location.state?.from?.pathname || '/';

  useEffect(() => {
    if (!import.meta.env.DEV) return;
    authService
      .getDemoAccounts()
      .then((res) => {
        if (res?.accounts?.length) {
          setDemoAccounts(res.accounts);
        }
      })
      .catch(() => {});
  }, []);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const user = await login(email, password);
      toast.success(`Signed in as ${user.full_name}`);
      navigate(redirectTo, { replace: true });
    } catch (err) {
      toast.error(getErrorMessage(err, 'Invalid credentials'));
    } finally {
      setSubmitting(false);
    }
  };

  const handleDemoLogin = async (demoEmail, role) => {
    setEmail(demoEmail);
    setPassword('CampusPulse@2026');
    setDemoLoadingRole(role);
    try {
      const user = await login(demoEmail, 'CampusPulse@2026');
      toast.success(`Signed in as ${user.full_name} (${user.role.replace(/_/g, ' ')})`);
      navigate(redirectTo, { replace: true });
    } catch (err) {
      toast.error(getErrorMessage(err, 'Demo login failed'));
    } finally {
      setDemoLoadingRole(null);
    }
  };

  return (
    <div className="flex min-h-screen bg-slate-50">
      {/* Left Brand Panel */}
      <div className="hidden w-1/2 flex-col justify-between border-r border-slate-200 bg-white p-12 lg:flex">
        <Link to="/" className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-600 text-white shadow-sm">
            <Activity className="h-6 w-6" />
          </div>
          <div>
            <span className="font-display text-xl font-bold text-slate-900">CampusPulse</span>
            <p className="text-xs text-slate-500">Smart Campus Notification & Portal</p>
          </div>
        </Link>

        <div className="max-w-lg space-y-6">
          <div className="inline-flex items-center gap-2 rounded-full border border-blue-200 bg-blue-50 px-3.5 py-1 text-xs font-semibold text-blue-700">
            <Sparkles className="h-3.5 w-3.5" />
            Role-Based Campus Platform
          </div>
          <h1 className="font-display text-4xl font-bold leading-tight text-slate-900">
            One unified hub for campus notices, events, placements & schedules.
          </h1>
          <p className="text-base leading-relaxed text-slate-600">
            Authenticated via Cloudflare Workers Web Crypto PBKDF2 & HS256 JWT tokens with strict
            5-role access control across Student, Club Lead, Faculty, Placement Officer, and Super Admin.
          </p>
          <div className="grid grid-cols-2 gap-4 pt-2">
            <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4">
              <p className="text-sm font-bold text-slate-900">5 Campus Roles</p>
              <p className="mt-1 text-xs text-slate-600">
                Fine-grained route guards & API RBAC middleware
              </p>
            </div>
            <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4">
              <p className="text-sm font-bold text-slate-900">Academic Profiles</p>
              <p className="mt-1 text-xs text-slate-600">
                Department, semester, section, CGPA & backlog tracking
              </p>
            </div>
          </div>
        </div>

        <p className="text-xs text-slate-400">
          CampusPulse &bull; Cloudflare Workers + D1 + R2 &bull; Vercel React Frontend
        </p>
      </div>

      {/* Right Sign-In Panel */}
      <div className="flex flex-1 items-center justify-center p-6 sm:p-10">
        <div className="w-full max-w-md space-y-6">
          <div className="flex items-center justify-between lg:hidden">
            <Link to="/" className="flex items-center gap-2.5">
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-blue-600 text-white">
                <Activity className="h-5 w-5" />
              </div>
              <span className="font-display text-xl font-bold text-slate-900">CampusPulse</span>
            </Link>
            <Link to="/" className="text-xs font-semibold text-blue-600 hover:underline">
              Back to Dashboard
            </Link>
          </div>

          <div>
            <h2 className="font-display text-2xl font-bold text-slate-900">Sign in to CampusPulse</h2>
            <p className="mt-1 text-sm text-slate-600">
              New student on campus?{' '}
              <Link to="/register" className="font-semibold text-blue-600 hover:text-blue-700">
                Create a student account
              </Link>
            </p>
          </div>

          <form
            onSubmit={handleSubmit}
            className="space-y-4 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm"
          >
            <div>
              <label htmlFor="email" className="mb-1.5 block text-sm font-medium text-slate-700">
                Institutional Email
              </label>
              <div className="relative">
                <Mail className="pointer-events-none absolute left-3.5 top-3 h-[18px] w-[18px] text-slate-400" />
                <input
                  id="email"
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@campuspulse.edu"
                  className="w-full rounded-xl border border-slate-300 py-2.5 pl-10 pr-4 text-sm focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
                />
              </div>
            </div>

            <div>
              <label htmlFor="password" className="mb-1.5 block text-sm font-medium text-slate-700">
                Password
              </label>
              <div className="relative">
                <Lock className="pointer-events-none absolute left-3.5 top-3 h-[18px] w-[18px] text-slate-400" />
                <input
                  id="password"
                  type="password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter your password"
                  className="w-full rounded-xl border border-slate-300 py-2.5 pl-10 pr-4 text-sm focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
                />
              </div>
            </div>

            <Button type="submit" variant="primary" className="w-full" disabled={submitting}>
              {submitting ? 'Signing in...' : 'Sign In'}
              <ArrowRight className="h-4 w-4" />
            </Button>
          </form>

          {/* One-Click Demo Role Login (Development Mode Only) */}
          {import.meta.env.DEV && (
            <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
              <div className="mb-3 flex items-center justify-between">
                <span className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide text-slate-700">
                  <Shield className="h-3.5 w-3.5 text-blue-600" />
                  Demo Role Login (Dev Only)
                </span>
                <span className="text-[11px] font-medium text-slate-400">1-click sign in</span>
              </div>
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                {demoAccounts.map((acc) => (
                  <button
                    key={acc.email}
                    type="button"
                    disabled={demoLoadingRole !== null}
                    onClick={() => handleDemoLogin(acc.email, acc.role)}
                    className="flex items-center justify-between rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-left transition hover:border-blue-300 hover:bg-blue-50/50 disabled:opacity-60"
                  >
                    <div className="min-w-0 pr-2">
                      <p className="truncate text-xs font-bold text-slate-900">{acc.full_name}</p>
                      <p className="truncate text-[11px] text-slate-500">{acc.email}</p>
                    </div>
                    <Badge variant={acc.role}>
                      {demoLoadingRole === acc.role ? '...' : acc.role}
                    </Badge>
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
