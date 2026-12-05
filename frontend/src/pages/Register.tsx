import React, { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ChefHat, Eye, EyeOff, AlertCircle, MailCheck, ArrowLeft, CheckCircle2 } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { FoodImage } from '../components/FoodImage';

export const Register: React.FC = () => {
  const { register, verifyOtp, resendOtp } = useAuth();
  const navigate = useNavigate();

  const [step, setStep] = useState<'form' | 'otp'>('form');
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  const [pendingEmail, setPendingEmail] = useState('');
  const [otp, setOtp] = useState('');
  const [cooldown, setCooldown] = useState(0);
  const [successMsg, setSuccessMsg] = useState('');

  const [errors, setErrors] = useState<Record<string, string>>({});
  const [generalError, setGeneralError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (cooldown <= 0) return;
    const timer = setTimeout(() => setCooldown((c) => c - 1), 1000);
    return () => clearTimeout(timer);
  }, [cooldown]);

  const validate = () => {
    const errs: Record<string, string> = {};
    if (!fullName.trim() || fullName.trim().length < 2) {
      errs.fullName = 'Full name must be at least 2 characters';
    }
    if (!email.trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      errs.email = 'Please enter a valid email address';
    }
    if (!password || password.length < 6) {
      errs.password = 'Password must be at least 6 characters';
    }
    if (password !== confirmPassword) {
      errs.confirmPassword = 'Passwords do not match';
    }
    setErrors(errs);
    return Object.keys(errs).length === 0;
  };

  const handleRegisterSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!validate()) return;

    try {
      setSubmitting(true);
      setGeneralError('');
      setSuccessMsg('');
      const res = await register(fullName.trim(), email.trim().toLowerCase(), password);
      setPendingEmail(res.email);
      setStep('otp');
      setCooldown(30);
      setSuccessMsg(`A 6-digit OTP has been sent to ${res.email}.`);
    } catch (err: any) {
      const apiData = err.response?.data;
      const fieldDetails = apiData?.data && typeof apiData.data === 'object'
        ? Object.values(apiData.data).join(', ')
        : '';
      setGeneralError(
        fieldDetails
          ? `${apiData?.message || 'Validation failed'}: ${fieldDetails}`
          : apiData?.message || 'Registration failed. Please try again.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleVerifyOtpSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanedOtp = otp.trim();
    if (!/^[0-9]{6}$/.test(cleanedOtp)) {
      setGeneralError('Please enter the 6-digit numeric OTP sent to your email.');
      return;
    }

    try {
      setSubmitting(true);
      setGeneralError('');
      await verifyOtp(pendingEmail, cleanedOtp);
      navigate('/', { replace: true });
    } catch (err: any) {
      setGeneralError(err.response?.data?.message || 'Invalid or expired OTP. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleResendOtp = async () => {
    if (cooldown > 0 || !pendingEmail) return;
    try {
      setSubmitting(true);
      setGeneralError('');
      setSuccessMsg('');
      await resendOtp(pendingEmail);
      setCooldown(30);
      setSuccessMsg(`A fresh OTP has been sent to ${pendingEmail}.`);
    } catch (err: any) {
      setGeneralError(err.response?.data?.message || 'Failed to resend OTP.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-[calc(100vh-140px)] flex items-center justify-center p-4">
      <div className="max-w-4xl w-full bg-white rounded-3xl border border-[#EEEEEE] overflow-hidden shadow-card grid grid-cols-1 md:grid-cols-2">
        
        {/* Left Side: Brand Image & Message */}
        <div className="relative bg-[#2D1B0E] text-white p-8 sm:p-12 flex flex-col justify-between overflow-hidden min-h-[300px] md:min-h-[560px]">
          <FoodImage
            src="/images/food/cat-north-indian.jpg"
            alt="Indian Feast"
            className="absolute inset-0 w-full h-full object-cover object-center opacity-60"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/50 to-transparent"></div>

          {/* Logo */}
          <div className="relative z-10 flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-[#F46A0B] to-[#D94D00] flex items-center justify-center text-white shadow-md">
              <ChefHat className="w-6 h-6" />
            </div>
            <div className="flex flex-col">
              <span className="font-extrabold text-lg leading-tight text-white">
                ChatakeDar
              </span>
              <span className="font-extrabold text-base leading-tight text-[#F46A0B] -mt-1">
                Khazana
              </span>
            </div>
          </div>

          {/* Headline matching Screen 8 */}
          <div className="relative z-10 space-y-2">
            <h2 className="text-2xl sm:text-3xl font-extrabold leading-snug">
              Join ChatakeDar Khazana <br />
              and explore a world of delicious food!
            </h2>
            <p className="text-xs text-gray-300">
              Register with your email, verify your OTP, and start ordering your favorite Indian dishes.
            </p>
          </div>
        </div>

        {/* Right Side: Registration Form OR Email OTP Verification */}
        <div className="p-8 sm:p-12 flex flex-col justify-center space-y-5">
          {step === 'form' ? (
            <>
              <div className="space-y-1">
                <h2 className="text-2xl font-extrabold text-[#202020]">
                  Create an Account
                </h2>
                <p className="text-xs text-[#777777]">
                  Register with your email to receive an OTP for verification.
                </p>
              </div>

              {generalError && (
                <div className="p-3 bg-red-50 border border-red-200 rounded-xl flex items-center gap-2 text-red-700 text-xs">
                  <AlertCircle className="w-4 h-4 flex-shrink-0" />
                  <span>{generalError}</span>
                </div>
              )}

              <form onSubmit={handleRegisterSubmit} className="space-y-3.5 text-xs">
                {/* Full Name */}
                <div>
                  <label className="font-bold text-[#202020] block mb-1">Full Name</label>
                  <input
                    type="text"
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="Enter your full name"
                    className="w-full px-3.5 py-2.5 bg-white border border-[#EEEEEE] rounded-xl focus:outline-none focus:border-[#F46A0B] text-xs shadow-sm"
                    required
                  />
                  {errors.fullName && <p className="text-red-500 text-[10px] mt-0.5">{errors.fullName}</p>}
                </div>

                {/* Email */}
                <div>
                  <label className="font-bold text-[#202020] block mb-1">Email</label>
                  <input
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="Enter your email"
                    className="w-full px-3.5 py-2.5 bg-white border border-[#EEEEEE] rounded-xl focus:outline-none focus:border-[#F46A0B] text-xs shadow-sm"
                    required
                  />
                  {errors.email && <p className="text-red-500 text-[10px] mt-0.5">{errors.email}</p>}
                </div>

                {/* Password */}
                <div>
                  <label className="font-bold text-[#202020] block mb-1">Password</label>
                  <div className="relative">
                    <input
                      type={showPassword ? 'text' : 'password'}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="Create a password (min 6 chars)"
                      className="w-full px-3.5 py-2.5 pr-10 bg-white border border-[#EEEEEE] rounded-xl focus:outline-none focus:border-[#F46A0B] text-xs shadow-sm"
                      required
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword(!showPassword)}
                      className="absolute right-3 top-2.5 text-gray-400 hover:text-gray-600"
                    >
                      {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                  {errors.password && <p className="text-red-500 text-[10px] mt-0.5">{errors.password}</p>}
                </div>

                {/* Confirm Password */}
                <div>
                  <label className="font-bold text-[#202020] block mb-1">Confirm Password</label>
                  <input
                    type="password"
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder="Confirm your password"
                    className="w-full px-3.5 py-2.5 bg-white border border-[#EEEEEE] rounded-xl focus:outline-none focus:border-[#F46A0B] text-xs shadow-sm"
                    required
                  />
                  {errors.confirmPassword && <p className="text-red-500 text-[10px] mt-0.5">{errors.confirmPassword}</p>}
                </div>

                {/* Submit */}
                <div className="pt-2">
                  <button
                    type="submit"
                    disabled={submitting}
                    className="w-full py-3.5 bg-[#F46A0B] hover:bg-[#D94D00] disabled:bg-gray-400 text-white font-bold text-sm rounded-xl shadow-lg hover:shadow-orange-500/25 transition-all flex items-center justify-center active:scale-95"
                  >
                    {submitting ? (
                      <div className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
                    ) : (
                      <span>Register & Send OTP</span>
                    )}
                  </button>
                </div>

                {/* Login Link */}
                <div className="text-center pt-1">
                  <span className="text-xs text-[#777777]">Already have an account? </span>
                  <Link to="/login" className="text-xs font-bold text-[#F46A0B] hover:underline">
                    Login
                  </Link>
                </div>
              </form>
            </>
          ) : (
            <div className="space-y-5">
              <button
                type="button"
                onClick={() => {
                  setStep('form');
                  setOtp('');
                  setGeneralError('');
                  setSuccessMsg('');
                }}
                className="inline-flex items-center gap-1.5 text-xs font-bold text-[#777777] hover:text-[#F46A0B]"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>Change email</span>
              </button>

              <div className="space-y-2">
                <div className="w-12 h-12 rounded-2xl bg-[#FFF4ED] text-[#F46A0B] flex items-center justify-center">
                  <MailCheck className="w-6 h-6" />
                </div>
                <h2 className="text-2xl font-extrabold text-[#202020]">
                  Verify Your Email
                </h2>
                <p className="text-xs text-[#777777] leading-relaxed">
                  Enter the 6-digit OTP sent to <strong className="text-[#202020]">{pendingEmail}</strong> to complete verification and enter.
                </p>
              </div>

              {successMsg && (
                <div className="p-3 bg-[#EBF8F0] border border-[#249B52]/20 rounded-xl flex items-center gap-2 text-[#249B52] text-xs">
                  <CheckCircle2 className="w-4 h-4 flex-shrink-0" />
                  <span>{successMsg}</span>
                </div>
              )}

              {generalError && (
                <div className="p-3 bg-red-50 border border-red-200 rounded-xl flex items-center gap-2 text-red-700 text-xs">
                  <AlertCircle className="w-4 h-4 flex-shrink-0" />
                  <span>{generalError}</span>
                </div>
              )}

              <form onSubmit={handleVerifyOtpSubmit} className="space-y-4 text-xs">
                <div>
                  <label className="font-bold text-[#202020] block mb-1.5">6-Digit OTP</label>
                  <input
                    type="text"
                    inputMode="numeric"
                    maxLength={6}
                    value={otp}
                    onChange={(e) => setOtp(e.target.value.replace(/[^0-9]/g, ''))}
                    placeholder="Enter 6-digit OTP"
                    className="w-full px-4 py-3 text-center tracking-[0.5em] font-extrabold text-lg bg-white border border-[#EEEEEE] rounded-xl focus:outline-none focus:border-[#F46A0B] focus:ring-1 focus:ring-[#F46A0B] shadow-sm"
                    required
                  />
                </div>

                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full py-3.5 bg-[#F46A0B] hover:bg-[#D94D00] disabled:bg-gray-400 text-white font-bold text-sm rounded-xl shadow-lg hover:shadow-orange-500/25 transition-all flex items-center justify-center active:scale-95"
                >
                  {submitting ? (
                    <div className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
                  ) : (
                    <span>Verify & Enter</span>
                  )}
                </button>
              </form>

              <div className="flex items-center justify-between text-xs pt-1">
                <span className="text-[#777777]">Didn't receive the code?</span>
                <button
                  type="button"
                  disabled={cooldown > 0 || submitting}
                  onClick={handleResendOtp}
                  className="font-bold text-[#F46A0B] disabled:text-gray-400 hover:underline"
                >
                  {cooldown > 0 ? `Resend in ${cooldown}s` : 'Resend OTP'}
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
