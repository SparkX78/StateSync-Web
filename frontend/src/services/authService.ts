import api from './api';
import { ApiResponse, AuthResponse, OtpResponse, User } from '../types';

export const authService = {
  async register(data: { fullName: string; email: string; password: string }): Promise<OtpResponse> {
    const res = await api.post<ApiResponse<OtpResponse>>('/auth/register', data);
    return res.data.data;
  },

  async verifyOtp(data: { email: string; otp: string }): Promise<AuthResponse> {
    const res = await api.post<ApiResponse<AuthResponse>>('/auth/verify-otp', data);
    return res.data.data;
  },

  async resendOtp(data: { email: string }): Promise<OtpResponse> {
    const res = await api.post<ApiResponse<OtpResponse>>('/auth/resend-otp', data);
    return res.data.data;
  },

  async login(data: { email: string; password: string }): Promise<AuthResponse> {
    const res = await api.post<ApiResponse<AuthResponse>>('/auth/login', data);
    return res.data.data;
  },

  async getCurrentUser(): Promise<User> {
    const res = await api.get<ApiResponse<User>>('/users/me');
    return res.data.data;
  },

  async updateProfile(data: { fullName: string; phone: string }): Promise<User> {
    const res = await api.put<ApiResponse<User>>('/users/me', data);
    return res.data.data;
  },
};
