import { RoleCode } from './api.models';

/** Contratos de PRD-01 (usuarios, roles, permisos y auditoría). Espejo de los DTOs del backend. */

export interface UserSummary {
  id: string;
  email: string;
  fullName: string;
  phone: string | null;
  role: RoleCode;
  active: boolean;
  lastLoginAt: string | null;
  createdAt: string;
}

export interface UserQuery {
  role?: RoleCode | null;
  active?: boolean | null;
  q?: string | null;
  page: number;
  size: number;
  sort: string;
}

export interface UserCreateRequest {
  fullName: string;
  email: string;
  phone: string | null;
  role: RoleCode;
  password: string;
}

export interface UserUpdateRequest {
  fullName: string;
  phone: string | null;
  role: RoleCode;
}

export interface PasswordResetLink {
  resetUrl: string;
  expiresAt: string;
}

export interface Role {
  id: string;
  code: RoleCode;
  name: string;
  description: string | null;
  editable: boolean;
  permissions: string[];
}

export interface Permission {
  code: string;
  name: string;
  module: string;
  description: string | null;
}

export interface PermissionGroup {
  module: string;
  permissions: Permission[];
}

export type AuditAction = 'CREATE' | 'UPDATE' | 'DELETE' | 'STATUS_CHANGE' | 'LOGIN' | 'LOGOUT';

export interface AuditLog {
  id: string;
  action: AuditAction;
  entityName: string;
  entityId: string | null;
  userId: string | null;
  userEmail: string | null;
  oldValues: Record<string, unknown> | null;
  newValues: Record<string, unknown> | null;
  ipAddress: string | null;
  createdAt: string;
}

export interface AuditQuery {
  action?: AuditAction | null;
  entityName?: string | null;
  from?: string | null;
  to?: string | null;
  page: number;
  size: number;
}

export const INTERNAL_ROLES: RoleCode[] = ['ADMINISTRADOR', 'OPERADOR', 'FINANZAS'];

export const AUDIT_ACTION_LABELS: Record<AuditAction, string> = {
  CREATE: 'Creación',
  UPDATE: 'Modificación',
  DELETE: 'Eliminación',
  STATUS_CHANGE: 'Cambio de estado',
  LOGIN: 'Inicio de sesión',
  LOGOUT: 'Cierre de sesión',
};

/** Nombres legibles de las entidades auditadas (`audit_log.entity_name`). */
export const AUDIT_ENTITY_LABELS: Record<string, string> = {
  user_account: 'Usuario',
  role: 'Rol',
  client: 'Cliente',
  vehicle: 'Vehículo',
  contract: 'Contrato',
  invoice: 'Factura',
  payment: 'Pago',
};

export const MODULE_LABELS: Record<string, string> = {
  SEGURIDAD: 'Seguridad',
  CLIENTES: 'Clientes',
  FLOTA: 'Flota',
  MONITOREO: 'Monitoreo',
  MANTENIMIENTO: 'Mantenimiento',
  CONTRATOS: 'Contratos',
  SLA: 'SLA',
  FACTURACION: 'Facturación',
  ALERTAS: 'Alertas',
  REPORTES: 'Reportes',
};
