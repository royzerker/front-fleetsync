import { AuthResponse, CurrentUser } from '../auth/auth.models';

/** Datos de prueba compartidos por las specs. */
export function currentUser(overrides: Partial<CurrentUser> = {}): CurrentUser {
  return {
    id: 'u-1',
    fullName: 'Luis Operador',
    email: 'operador@fleetsync.com',
    role: 'OPERADOR',
    permissions: ['dashboard.read', 'vehicle.read', 'contract.approve'],
    clientId: null,
    profileComplete: null,
    ...overrides,
  };
}

export function authResponse(overrides: Partial<AuthResponse> = {}, user: Partial<CurrentUser> = {}): AuthResponse {
  return {
    accessToken: 'access-1',
    refreshToken: 'refresh-1',
    tokenType: 'Bearer',
    expiresIn: 900,
    user: currentUser(user),
    ...overrides,
  };
}
