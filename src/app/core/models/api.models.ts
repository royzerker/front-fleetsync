/** Contratos genéricos de la API (CLAUDE.md §4.1). */

export interface PageResponse<T> {
  content: T[];
  page: number;
  size: number;
  totalElements: number;
  totalPages: number;
  first: boolean;
  last: boolean;
}

export interface FieldViolation {
  field: string;
  message: string;
}

/** Error RFC 7807 que devuelve el backend. */
export interface ProblemDetail {
  type?: string;
  title?: string;
  status: number;
  detail?: string;
  instance?: string;
  code?: string;
  errors?: FieldViolation[];
}

export interface PageQuery {
  page?: number;
  size?: number;
  sort?: string;
}

export type RoleCode = 'ADMINISTRADOR' | 'OPERADOR' | 'FINANZAS' | 'CLIENTE';

export type DocumentType = 'DNI' | 'RUC' | 'CE' | 'PASAPORTE';
