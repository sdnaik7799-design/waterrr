import { FormEvent, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Activity,
  AlertCircle,
  Cpu,
  Droplets,
  Eye,
  EyeOff,
  Gauge,
  Lock,
  Mail,
  ShieldCheck,
} from 'lucide-react';
import { useAuth } from '../hooks/useAuth';

export function LoginPage() {
  const { login } = useAuth();
  const navigate = useNavigate();

  const [email, setEmail] = useState('admin@aquasentinel.local');
  const [password, setPassword] = useState('AquaSentinel@2026');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!email.trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      setError('Please enter a valid administrator email address.');
      return;
    }
    if (password.length < 6) {
      setError('Password must be at least 6 characters.');
      return;
    }

    setSubmitting(true);
    try {
      await login(email.trim(), password);
      navigate('/', { replace: true });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to sign in. Please check credentials.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen grid grid-cols-1 lg:grid-cols-12 bg-[#f3f6fb]">
      {/* Left Brand Showcase Panel */}
      <div className="hidden lg:flex lg:col-span-6 xl:col-span-7 bg-navy-950 text-white relative overflow-hidden flex-col justify-between p-12">
        <div
          className="absolute inset-0 opacity-20"
          style={{
            backgroundImage:
              'radial-gradient(circle at 20% 25%, #06b6d4 0%, transparent 45%), radial-gradient(circle at 80% 80%, #1d4ed8 0%, transparent 40%)',
          }}
        />
        <div className="relative z-10 flex items-center gap-3">
          <div className="w-11 h-11 rounded-2xl bg-aqua-500/20 border border-aqua-400/40 flex items-center justify-center">
            <Gauge className="w-6 h-6 text-aqua-300" />
          </div>
          <div>
            <h1 className="text-xl font-bold tracking-tight">AquaSentinel</h1>
            <p className="text-xs text-aqua-300 uppercase tracking-widest">
              Smart Water Telemetry Platform
            </p>
          </div>
        </div>

        <div className="relative z-10 max-w-xl my-auto">
          <span className="inline-flex items-center gap-2 px-3 py-1 rounded-full text-xs font-semibold bg-amber-400/15 text-amber-300 border border-amber-400/30 mb-6">
            <Activity className="w-3.5 h-3.5" />
            Science Exhibition Edition · DEMO MODE Ready
          </span>
          <h2 className="text-4xl font-bold leading-tight tracking-tight">
            Intelligent Water Flow, Tank Level &amp; Leakage Protection.
          </h2>
          <p className="text-slate-300 mt-4 text-base leading-relaxed">
            Monitor overhead tanks, real-time flow dynamics, three-zone leakage sensors, and
            centralized motor safety interlocks from a single commercial-grade control console.
          </p>

          <div className="grid grid-cols-3 gap-4 mt-10">
            <div className="rounded-2xl bg-white/5 border border-white/10 p-4 backdrop-blur-sm">
              <Droplets className="w-5 h-5 text-aqua-300 mb-2" />
              <p className="text-sm font-semibold">Live Tank Viz</p>
              <p className="text-xs text-slate-400 mt-0.5">Animated levels &amp; thresholds</p>
            </div>
            <div className="rounded-2xl bg-white/5 border border-white/10 p-4 backdrop-blur-sm">
              <ShieldCheck className="w-5 h-5 text-emerald-300 mb-2" />
              <p className="text-sm font-semibold">Auto Safety</p>
              <p className="text-xs text-slate-400 mt-0.5">Leak &amp; dry-run shutoff</p>
            </div>
            <div className="rounded-2xl bg-white/5 border border-white/10 p-4 backdrop-blur-sm">
              <Cpu className="w-5 h-5 text-sky-300 mb-2" />
              <p className="text-sm font-semibold">ESP32 Ready</p>
              <p className="text-xs text-slate-400 mt-0.5">Modular hardware bridge</p>
            </div>
          </div>
        </div>

        <p className="relative z-10 text-xs text-slate-400">
          AquaSentinel runs in verified DEMO simulation mode until physical Arduino Uno / ESP32
          sensors are connected.
        </p>
      </div>

      {/* Right Login Card */}
      <div className="lg:col-span-6 xl:col-span-5 flex items-center justify-center p-6 sm:p-10">
        <div className="w-full max-w-md">
          <div className="lg:hidden flex items-center gap-3 mb-8 justify-center">
            <div className="w-10 h-10 rounded-xl bg-navy-900 flex items-center justify-center">
              <Gauge className="w-5 h-5 text-aqua-300" />
            </div>
            <div>
              <h1 className="text-lg font-bold text-navy-900 leading-none">AquaSentinel</h1>
              <p className="text-xs text-slate-500 mt-0.5">Smart Water Monitoring</p>
            </div>
          </div>

          <div className="iot-card p-8 shadow-card-hover">
            <div className="mb-6">
              <h2 className="text-2xl font-bold text-navy-900 tracking-tight">
                Administrator Sign In
              </h2>
              <p className="text-sm text-slate-500 mt-1">
                Access the real-time water monitoring and control console.
              </p>
            </div>

            {error && (
              <div className="mb-5 flex items-start gap-2.5 rounded-xl bg-rose-50 border border-rose-200 px-3.5 py-3 text-sm text-rose-700">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{error}</span>
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-4" noValidate>
              <div>
                <label className="block text-xs font-semibold text-navy-800 mb-1.5" htmlFor="email">
                  Email Address
                </label>
                <div className="relative">
                  <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    id="email"
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="admin@aquasentinel.local"
                    className="iot-input pl-10"
                    autoComplete="email"
                    required
                  />
                </div>
              </div>

              <div>
                <label
                  className="block text-xs font-semibold text-navy-800 mb-1.5"
                  htmlFor="password"
                >
                  Password
                </label>
                <div className="relative">
                  <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    id="password"
                    type={showPassword ? 'text' : 'password'}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Enter administrator password"
                    className="iot-input pl-10 pr-10"
                    autoComplete="current-password"
                    required
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((v) => !v)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-navy-900"
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="iot-btn-primary w-full py-3 mt-2"
              >
                {submitting ? 'Authenticating...' : 'Sign In to Dashboard'}
              </button>
            </form>

            <div className="mt-6 rounded-xl bg-slate-50 border border-slate-200/80 p-3.5">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                Local Exhibition Demo Credentials
              </p>
              <p className="text-xs font-mono text-navy-800 mt-1">
                admin@aquasentinel.local / AquaSentinel@2026
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
