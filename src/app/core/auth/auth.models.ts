import { DocumentType, RoleCode } from '../models/api.models';

/** GET /auth/me y parte de AuthResponse (PRD-01 HU-01-05). */
export interface CurrentUser {
  id: string;
  fullName: string;
  email: string;
  role: RoleCode;
  permissions: string[];
  clientId: string | null;
  profileComplete: boolean | null;
}

export interface AuthResponse {
  accessToken: string;
  refreshToken: string;
  tokenType: 'Bearer';
  expiresIn: number;
  user: CurrentUser;
}

export interface LoginRequest {
  email: string;
  password: string;
}

export interface RegisterRequest {
  fullName: string;
  documentType: DocumentType;
  documentNumber: string;
  email: string;
  phone: string | null;
  password: string;
  passwordConfirmation: string;
}

export interface ChangePasswordRequest {
  currentPassword: string;
  newPassword: string;
}

export interface ResetPasswordRequest {
  token: string;
  newPassword: string;
}
