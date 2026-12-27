import React, { useState } from 'react';
import { Eye, EyeOff, Lock, ShieldCheck } from 'lucide-react';
import { apiRequest, setSessionToken } from '../lib/api';
import { passwordStrength } from '../lib/format';
import type { CryptoStatus, UserProfile } from '../types';

interface AuthScreenProps {
  onAuthenticated: (user: UserProfile, security: CryptoStatus) => void;
}

const AUTH_HERO_URL = '/src/assets/images/scamshield_auth_hero_1798352188104.jpg';
const BACKDROP_URL = '/src/assets/images/scamshield_cyber_backdrop_1798352971560.jpg';

export function AuthScreen({ onAuthenticated }: AuthScreenProps) {
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [imgFailed, setImgFailed] = useState(false);
  const [bgFailed, setBgFailed] = useState(false);

  const strength = passwordStrength(password);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    setLoading(true);

    try {
      const endpoint = mode === 'login' ? '/api/auth/login' : '/api/auth/register';
      const payload =
        mode === 'login'
          ? { email: email.trim(), password }
          : { name: name.trim(), email: email.trim(), password, phone: phone.trim() };

      const data = await apiRequest<{
        token: string;
        user: UserProfile;
        security: CryptoStatus;
      }>(endpoint, {
        method: 'POST',
        body: JSON.stringify(payload),
      });

      setSessionToken(data.token);
      onAuthenticated(data.user, data.security);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to authenticate right now.');
    } finally {
      setLoading(false);
    }
  }

  function switchMode(next: 'login' | 'register') {
    setMode(next);
    setError('');
  }

  return (
    <div className="relative min-h-screen scamshield-bg text-slate-900 lg:grid lg:grid-cols-2 lg:items-stretch">
      {/* Left visual column (desktop) */}
      <div className="relative hidden lg:flex lg:flex-col lg:justify-between overflow-hidden bg-slate-950 text-white">
        {!imgFailed ? (
          <img
            src={AUTH_HERO_URL}
            alt="Frosted glass geometric shield representing ScamShield digital protection"
            referrerPolicy="no-referrer"
            onError={() => setImgFailed(true)}
            className="absolute inset-0 h-full w-full object-cover object-center opacity-85"
          />
        ) : (
          <div className="absolute inset-0 bg-gradient-to-br from-[#0B3D91] via-slate-900 to-slate-950" />
        )}
        <div className="absolute inset-0 bg-gradient-to-t from-slate-950/90 via-slate-950/35 to-slate-950/50" />

        <div className="relative z-10 p-10 flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-white/15 backdrop-blur-sm border border-white/20">
            <ShieldCheck className="h-5 w-5 text-white" />
          </div>
          <span className="font-display text-xl font-bold tracking-tight whitespace-nowrap">
            ScamShield
          </span>
        </div>

        <div className="relative z-10 p-10 max-w-xl">
          <h1 className="font-display text-4xl font-bold leading-tight tracking-tight text-balance">
            Stay calm against digital arrest scams.
          </h1>
          <p className="mt-4 text-base text-slate-200 leading-relaxed">
            Analyze suspicious calls and messages in seconds, keep family contacts encrypted at rest, and reach trusted help, cyber crime authorities, or local police in one tap.
          </p>

          <div className="mt-8 pt-6 border-t border-white/20 grid grid-cols-3 gap-6 text-sm">
            <div>
              <p className="font-mono text-lg font-semibold text-white">AES-256</p>
              <p className="mt-1 text-slate-300 text-xs">Encrypted vault storage</p>
            </div>
            <div>
              <p className="font-mono text-lg font-semibold text-white">scrypt</p>
              <p className="mt-1 text-slate-300 text-xs">Salted password hashes</p>
            </div>
            <div>
              <p className="font-mono text-lg font-semibold text-white">HS256 JWT</p>
              <p className="mt-1 text-slate-300 text-xs">Revocable sessions</p>
            </div>
          </div>
        </div>
      </div>

      {/* Right auth form column */}
      <div className="relative flex min-h-screen lg:min-h-0 flex-col justify-center px-5 py-10 sm:px-8 lg:px-16 overflow-hidden">
        {!bgFailed && (
          <img
            src={BACKDROP_URL}
            alt=""
            referrerPolicy="no-referrer"
            onError={() => setBgFailed(true)}
            className="absolute inset-0 h-full w-full object-cover object-center opacity-75 pointer-events-none"
          />
        )}
        <div className="absolute inset-0 bg-[#061224]/45 pointer-events-none" aria-hidden="true" />
        <div className="relative z-10 mx-auto w-full max-w-md">
          {/* Mobile brand header */}
          <div className="mb-8 flex items-center gap-3 lg:hidden">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#1D4ED8] text-white shadow-sm shadow-blue-950/50">
              <ShieldCheck className="h-5 w-5" />
            </div>
            <div>
              <span className="font-display text-xl font-bold tracking-tight text-white">
                ScamShield
              </span>
              <p className="text-xs text-slate-300">Digital arrest prevention & family safety</p>
            </div>
          </div>

          <div className="bg-white rounded-xl border border-white/15 p-6 sm:p-8 shadow-2xl shadow-black/45">
            <div className="mb-6">
              <h2 className="font-display text-[22px] font-bold tracking-tight text-slate-900">
                {mode === 'login' ? 'Sign in to ScamShield' : 'Create your account'}
              </h2>
              <p className="mt-1.5 text-[13px] text-slate-600 leading-relaxed">
                {mode === 'login'
                  ? 'Access your encrypted dashboard, threat scanner, and family SOS contacts.'
                  : 'Set up your personal vault. First account receives workspace admin permissions.'}
              </p>
            </div>

            {/* Segmented switch */}
            <div className="mb-5 grid grid-cols-2 gap-1 rounded-lg bg-[#F1F5F9] p-1" role="tablist">
              <button
                type="button"
                role="tab"
                aria-selected={mode === 'login'}
                onClick={() => switchMode('login')}
                className={`min-h-[38px] rounded-md text-[13px] font-semibold transition-colors whitespace-nowrap ${
                  mode === 'login'
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Sign In
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={mode === 'register'}
                onClick={() => switchMode('register')}
                className={`min-h-[38px] rounded-md text-[13px] font-semibold transition-colors whitespace-nowrap ${
                  mode === 'register'
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Create Account
              </button>
            </div>

            {error && (
              <div
                role="alert"
                className="mb-5 rounded-xl border border-[#FECACA] bg-[#FEF2F2] px-4 py-3 text-sm text-[#B91C1C]"
              >
                {error}
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-4">
              {mode === 'register' && (
                <div>
                  <label htmlFor="auth-name" className="block text-sm font-medium text-slate-700 mb-1.5">
                    Full Name
                  </label>
                  <input
                    id="auth-name"
                    type="text"
                    required
                    autoComplete="name"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Ananya Rao"
                    className="w-full min-h-[46px] rounded-xl border border-slate-300 bg-white px-3.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#0B3D91] focus:outline-none focus:ring-2 focus:ring-[#0B3D91]/15"
                  />
                </div>
              )}

              <div>
                <label htmlFor="auth-email" className="block text-sm font-medium text-slate-700 mb-1.5">
                  Email Address
                </label>
                <input
                  id="auth-email"
                  type="email"
                  required
                  autoComplete="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@example.com"
                  className="w-full min-h-[46px] rounded-xl border border-slate-300 bg-white px-3.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#0B3D91] focus:outline-none focus:ring-2 focus:ring-[#0B3D91]/15"
                />
              </div>

              {mode === 'register' && (
                <div>
                  <label htmlFor="auth-phone" className="block text-sm font-medium text-slate-700 mb-1.5">
                    Mobile Number <span className="text-slate-400 font-normal">(optional, encrypted)</span>
                  </label>
                  <input
                    id="auth-phone"
                    type="tel"
                    autoComplete="tel"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="+91 98765 43210"
                    className="w-full min-h-[46px] rounded-xl border border-slate-300 bg-white px-3.5 font-mono text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#0B3D91] focus:outline-none focus:ring-2 focus:ring-[#0B3D91]/15"
                  />
                </div>
              )}

              <div>
                <label htmlFor="auth-password" className="block text-sm font-medium text-slate-700 mb-1.5">
                  Password
                </label>
                <div className="relative">
                  <input
                    id="auth-password"
                    type={showPassword ? 'text' : 'password'}
                    required
                    minLength={mode === 'register' ? 8 : 1}
                    autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder={mode === 'register' ? 'Min 8 characters with letters & numbers' : 'Enter your password'}
                    className="w-full min-h-[46px] rounded-xl border border-slate-300 bg-white pl-3.5 pr-12 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#0B3D91] focus:outline-none focus:ring-2 focus:ring-[#0B3D91]/15"
                  />
                  <button
                    type="button"
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    onClick={() => setShowPassword((prev) => !prev)}
                    className="absolute right-1 top-1 flex h-[38px] w-[38px] items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 hover:text-slate-800"
                  >
                    {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>

                {mode === 'register' && password.length > 0 && (
                  <div className="mt-2">
                    <div className="flex gap-1">
                      {[1, 2, 3, 4].map((step) => (
                        <div
                          key={step}
                          className={`h-1.5 flex-1 rounded-full transition-colors ${
                            strength.score >= step
                              ? strength.score >= 3
                                ? 'bg-[#047857]'
                                : strength.score === 2
                                  ? 'bg-[#B45309]'
                                  : 'bg-[#B91C1C]'
                              : 'bg-slate-200'
                          }`}
                        />
                      ))}
                    </div>
                    <p className="mt-1 text-xs text-slate-500">
                      Password strength: <span className="font-medium text-slate-700">{strength.label}</span>
                    </p>
                  </div>
                )}
              </div>

              <button
                type="submit"
                disabled={loading}
                className="w-full min-h-[48px] rounded-xl bg-[#0B3D91] px-5 text-sm font-semibold text-white transition-colors hover:bg-[#082F70] disabled:opacity-60 disabled:cursor-not-allowed flex items-center justify-center gap-2"
              >
                <Lock className="h-4 w-4" />
                {loading
                  ? mode === 'login'
                    ? 'Verifying credentials...'
                    : 'Encrypting & creating vault...'
                  : mode === 'login'
                    ? 'Sign In Securely'
                    : 'Create Protected Account'}
              </button>
            </form>

            <div className="mt-6 pt-5 border-t border-slate-100 text-xs text-slate-500 leading-relaxed">
              Sessions are stored in memory only and signed with HS256 JWT. Real police and courts never arrest citizens over video calls or ask for money transfers.
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
