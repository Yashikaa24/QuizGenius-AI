import { useState } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { ArrowRight, Check, Eye, EyeOff, GraduationCap, Lock, Mail, Sparkles, User, Users } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../hooks/useToast';
import { extractApiErrorMessage } from '../api/client';
import { validateEmail, validateFullName, validatePasswordStrength } from '../utils/validators';
import { Alert } from '../components/common/Alert';
import { Button } from '../components/common/Button';

export function RegisterPage() {
  const { isAuthenticated, register } = useAuth();
  const navigate = useNavigate();
  const toast = useToast();

  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [role, setRole] = useState('student');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  if (isAuthenticated) {
    return <Navigate to="/dashboard" replace />;
  }

  const hasMinLen = password.length >= 8;
  const hasLetter = /[a-zA-Z]/.test(password);
  const hasNumber = /\d/.test(password);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    const nameErr = validateFullName(fullName);
    if (nameErr) return setError(nameErr);

    const emailErr = validateEmail(email);
    if (emailErr) return setError(emailErr);

    const pwErr = validatePasswordStrength(password);
    if (pwErr) return setError(pwErr);

    if (password !== confirmPassword) {
      return setError('Passwords do not match.');
    }

    setIsSubmitting(true);
    try {
      const res = await register({
        full_name: fullName.trim(),
        email: email.trim().toLowerCase(),
        password,
        role,
      });
      toast.success('Account created!', `Welcome to QuizGenius AI, ${res.user.full_name}.`);
      navigate('/dashboard', { replace: true });
    } catch (err) {
      setError(extractApiErrorMessage(err, 'Registration failed. Please check your details.'));
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen surface-wash flex flex-col justify-center py-10 px-4 sm:px-6 lg:px-8">
      <div className="sm:mx-auto sm:w-full sm:max-w-lg text-center mb-6">
        <Link to="/" className="inline-flex items-center gap-2.5">
          <div className="w-10 h-10 rounded-xl brand-gradient flex items-center justify-center text-white shadow-sm">
            <Sparkles className="w-5 h-5" />
          </div>
          <span className="text-xl font-extrabold tracking-tight text-slate-900">
            QuizGenius <span className="text-indigo-600">AI</span>
          </span>
        </Link>
        <h1 className="mt-5 text-2xl font-extrabold text-slate-900 tracking-tight">
          Create your QuizGenius account
        </h1>
        <p className="mt-1.5 text-sm text-slate-600">
          Start generating smart quizzes from your PDFs in under a minute
        </p>
      </div>

      <motion.div
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.25 }}
        className="sm:mx-auto sm:w-full sm:max-w-lg"
      >
        <div className="surface-card p-6 sm:p-8 space-y-5">
          {error && (
            <Alert variant="error" title="Could not create account">
              {error}
            </Alert>
          )}

          <form onSubmit={handleSubmit} className="space-y-4" noValidate>
            <div>
              <label htmlFor="reg-name" className="block text-sm font-medium text-slate-700 mb-1.5">
                Full name
              </label>
              <div className="relative">
                <User className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  id="reg-name"
                  type="text"
                  autoComplete="name"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="Alex Johnson"
                  className="w-full pl-10 pr-4 py-2.5 rounded-xl border-slate-200 bg-slate-50/70 focus:bg-white focus:border-indigo-500 focus:ring-indigo-500 text-sm"
                  required
                />
              </div>
            </div>

            <div>
              <label htmlFor="reg-email" className="block text-sm font-medium text-slate-700 mb-1.5">
                Email address
              </label>
              <div className="relative">
                <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  id="reg-email"
                  type="email"
                  autoComplete="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="alex@example.com"
                  className="w-full pl-10 pr-4 py-2.5 rounded-xl border-slate-200 bg-slate-50/70 focus:bg-white focus:border-indigo-500 focus:ring-indigo-500 text-sm"
                  required
                />
              </div>
            </div>

            <div>
              <span className="block text-sm font-medium text-slate-700 mb-1.5">Account role</span>
              <div className="grid grid-cols-2 gap-3">
                {[
                  { id: 'student', label: 'Student', desc: 'Practice & track mastery', Icon: GraduationCap },
                  { id: 'teacher', label: 'Teacher', desc: 'Build quizzes from notes', Icon: Users },
                ].map(({ id, label, desc, Icon }) => {
                  const selected = role === id;
                  return (
                    <button
                      key={id}
                      type="button"
                      onClick={() => setRole(id)}
                      className={`text-left p-3.5 rounded-xl border transition-all flex items-start gap-2.5 ${
                        selected
                          ? 'bg-indigo-50/90 border-indigo-500 ring-2 ring-indigo-500/15'
                          : 'bg-white border-slate-200 hover:border-indigo-300'
                      }`}
                    >
                      <div
                        className={`p-2 rounded-lg shrink-0 ${
                          selected ? 'bg-indigo-600 text-white' : 'bg-slate-100 text-slate-500'
                        }`}
                      >
                        <Icon className="w-4 h-4" />
                      </div>
                      <div>
                        <p className="text-sm font-bold text-slate-900">{label}</p>
                        <p className="text-xs text-slate-500">{desc}</p>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div>
                <label htmlFor="reg-password" className="block text-sm font-medium text-slate-700 mb-1.5">
                  Password
                </label>
                <div className="relative">
                  <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    id="reg-password"
                    type={showPassword ? 'text' : 'password'}
                    autoComplete="new-password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Min 8 characters"
                    className="w-full pl-10 pr-10 py-2.5 rounded-xl border-slate-200 bg-slate-50/70 focus:bg-white focus:border-indigo-500 focus:ring-indigo-500 text-sm"
                    required
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-slate-700"
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              <div>
                <label htmlFor="reg-confirm" className="block text-sm font-medium text-slate-700 mb-1.5">
                  Confirm password
                </label>
                <div className="relative">
                  <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    id="reg-confirm"
                    type={showPassword ? 'text' : 'password'}
                    autoComplete="new-password"
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder="Re-enter password"
                    className="w-full pl-10 pr-4 py-2.5 rounded-xl border-slate-200 bg-slate-50/70 focus:bg-white focus:border-indigo-500 focus:ring-indigo-500 text-sm"
                    required
                  />
                </div>
              </div>
            </div>

            <div className="flex flex-wrap gap-2 text-xs">
              {[
                { ok: hasMinLen, text: '8+ characters' },
                { ok: hasLetter, text: '1+ letter' },
                { ok: hasNumber, text: '1+ number' },
              ].map((rule) => (
                <span
                  key={rule.text}
                  className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full font-medium ${
                    rule.ok
                      ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                      : 'bg-slate-100 text-slate-500 border border-slate-200'
                  }`}
                >
                  <Check className={`w-3 h-3 ${rule.ok ? 'text-emerald-600' : 'text-slate-400'}`} />
                  {rule.text}
                </span>
              ))}
            </div>

            <Button type="submit" size="lg" className="w-full" isLoading={isSubmitting}>
              Create Account
              <ArrowRight className="w-4 h-4" />
            </Button>
          </form>

          <div className="pt-4 border-t border-slate-100 text-center text-sm text-slate-600">
            Already have an account?{' '}
            <Link to="/login" className="font-semibold text-indigo-600 hover:text-indigo-700">
              Sign in
            </Link>
          </div>
        </div>
      </motion.div>
    </div>
  );
}
