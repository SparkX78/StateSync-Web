import React, { useState } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import { ChefHat, Eye, EyeOff, AlertCircle, MailCheck, CheckCircle2 } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { FoodImage } from '../components/FoodImage';

export const Login: React.FC = () => {
  const { login, verifyOtp, resendOtp } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [successMsg, setSuccessMsg] = useState('');
  const [submitting, setSubmitting] = useState(false);

  // Unverified email OTP fallback flow
  const [needsOtpVerification, setNeedsOtpVerification] = useState(false);
  const [otp, setOtp] = useState('');

  const from = (location.state as any)?.from?.pathname || '/';

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim() || !password.trim()) {
      setErrorMsg('Please enter both email and password');
      return;
    }

    try {
      setSubmitting(true);
      setErrorMsg('');
      setSuccessMsg('');
      await login(email.trim().toLowerCase(), password);
      navigate(from, { replace: true });
    } catch (err: any) {
      const apiData = err.response?.data;
      const fieldDetails = apiData?.data && typeof apiData.data === 'object'
        ? Object.values(apiData.data).join(', ')
        : '';
      const msg: string = fieldDetails
        ? `${apiData?.message || 'Validation failed'}: ${fieldDetails}`
        : apiData?.message || 'Invalid email or password';
      if (msg.includes('EMAIL_NOT_VERIFIED')) {
        setNeedsOtpVerification(true);
        setErrorMsg('Your email is not verified yet. Send and enter your OTP below to continue.');
      } else {
        setErrorMsg(msg);
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleSendVerificationOtp = async () => {
    try {
      setSubmitting(true);
      setErrorMsg('');
      setSuccessMsg('');
      await resendOtp(email.trim().toLowerCase());
      setSuccessMsg(`A 6-digit OTP has been sent to ${email.trim().toLowerCase()}.`);
    } catch (err: any) {
      setErrorMsg(err.response?.data?.message || 'Failed to send OTP email.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleVerifyOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!/^[0-9]{6}$/.test(otp.trim())) {
      setErrorMsg('Please enter the 6-digit OTP.');
      return;
    }

    try {
      setSubmitting(true);
      setErrorMsg('');
      await verifyOtp(email.trim().toLowerCase(), otp.trim());
      navigate(from, { replace: true });
    } catch (err: any) {
      setErrorMsg(err.response?.data?.message || 'Invalid or expired OTP.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-[calc(100vh-140px)] flex items-center justify-center p-4">
      <div className="max-w-4xl w-full bg-white rounded-3xl border border-[#EEEEEE] overflow-hidden shadow-card grid grid-cols-1 md:grid-cols-2">
        
        {/* Left Side: Food Photography & Brand Message */}
        <div className="relative bg-[#2D1B0E] text-white p-8 sm:p-12 flex flex-col justify-between overflow-hidden min-h-[300px] md:min-h-[500px]">
          {/* Background Image */}
          <FoodImage
            src="/images/food/hero-biryani.jpg"
            alt="Indian Delicacy"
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

          {/* Headline matching Screen 7 */}
          <div className="relative z-10 space-y-2">
            <h2 className="text-2xl sm:text-3xl font-extrabold leading-snug">
              Your favourite food <br />
              is just a login away!
            </h2>
            <p className="text-xs text-gray-300">
              Hot curries, crispy dosas, and fragrant biryanis waiting for you.
            </p>
          </div>
        </div>

        {/* Right Side: Login Form */}
        <div className="p-8 sm:p-12 flex flex-col justify-center space-y-6">
          <div className="space-y-1">
            <h2 className="text-2xl font-extrabold text-[#202020] flex items-center gap-2">
              <span>Welcome Back</span>
              <span>👋</span>
            </h2>
            <p className="text-xs text-[#777777]">
              Login to your account
            </p>
          </div>

          {successMsg && (
            <div className="p-3 bg-[#EBF8F0] border border-[#249B52]/20 rounded-xl flex items-center gap-2 text-[#249B52] text-xs">
              <CheckCircle2 className="w-4 h-4 flex-shrink-0" />
              <span>{successMsg}</span>
            </div>
          )}

          {errorMsg && (
            <div className="p-3 bg-red-50 border border-red-200 rounded-xl flex items-center gap-2 text-red-700 text-xs">
              <AlertCircle className="w-4 h-4 flex-shrink-0" />
              <span>{errorMsg}</span>
            </div>
          )}

          {needsOtpVerification ? (
            <form onSubmit={handleVerifyOtp} className="space-y-4 text-xs">
              <div className="p-3 bg-[#FFF4ED] border border-[#F46A0B]/20 rounded-xl flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-[#202020]">
                  <MailCheck className="w-4 h-4 text-[#F46A0B]" />
                  <span className="font-semibold">{email}</span>
                </div>
                <button
                  type="button"
                  disabled={submitting}
                  onClick={handleSendVerificationOtp}
                  className="font-bold text-[#F46A0B] hover:underline"
                >
                  Send OTP
                </button>
              </div>

              <div className="space-y-1.5">
                <label className="font-bold text-[#202020] block">6-Digit OTP</label>
                <input
                  type="text"
                  inputMode="numeric"
                  maxLength={6}
                  value={otp}
                  onChange={(e) => setOtp(e.target.value.replace(/[^0-9]/g, ''))}
                  placeholder="Enter 6-digit OTP"
                  className="w-full px-4 py-3 text-center tracking-[0.5em] font-extrabold text-base bg-white border border-[#EEEEEE] rounded-xl focus:outline-none focus:border-[#F46A0B] shadow-sm"
                  required
                />
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="w-full py-3.5 bg-[#F46A0B] hover:bg-[#D94D00] disabled:bg-gray-400 text-white font-bold text-sm rounded-xl shadow-lg transition-all flex items-center justify-center"
              >
                {submitting ? (
                  <div className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
                ) : (
                  <span>Verify & Login</span>
                )}
              </button>

              <button
                type="button"
                onClick={() => {
                  setNeedsOtpVerification(false);
                  setErrorMsg('');
                  setSuccessMsg('');
                }}
                className="w-full text-center text-xs font-bold text-[#777777] hover:text-[#F46A0B]"
              >
                Back to Login
              </button>
            </form>
          ) : (
          <form onSubmit={handleSubmit} className="space-y-4 text-xs">
            {/* Email */}
            <div className="space-y-1.5">
              <label className="font-bold text-[#202020] block">Email</label>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="Enter your email"
                className="w-full px-4 py-3 bg-white border border-[#EEEEEE] rounded-xl focus:outline-none focus:border-[#F46A0B] focus:ring-1 focus:ring-[#F46A0B] text-xs sm:text-sm shadow-sm"
                required
              />
            </div>

            {/* Password */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <label className="font-bold text-[#202020] block">Password</label>
              </div>
              <div className="relative">
                <input
                  type={showPassword ? 'text' : 'password'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter your password"
                  className="w-full px-4 py-3 pr-10 bg-white border border-[#EEEEEE] rounded-xl focus:outline-none focus:border-[#F46A0B] focus:ring-1 focus:ring-[#F46A0B] text-xs sm:text-sm shadow-sm"
                  required
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-3 top-3 text-gray-400 hover:text-gray-600"
                  aria-label="Toggle password visibility"
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            {/* Submit Button */}
            <div className="pt-2">
              <button
                type="submit"
                disabled={submitting}
                className="w-full py-3.5 bg-[#F46A0B] hover:bg-[#D94D00] disabled:bg-gray-400 text-white font-bold text-sm rounded-xl shadow-lg hover:shadow-orange-500/25 transition-all flex items-center justify-center active:scale-95"
              >
                {submitting ? (
                  <div className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
                ) : (
                  <span>Login</span>
                )}
              </button>
            </div>

            {/* Register Link */}
            <div className="text-center pt-2">
              <span className="text-xs text-[#777777]">Don't have an account? </span>
              <Link to="/register" className="text-xs font-bold text-[#F46A0B] hover:underline">
                Register
              </Link>
            </div>
          </form>
          )}
        </div>
      </div>
    </div>
  );
};
