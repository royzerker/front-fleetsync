import { PageQuery } from './api.models';

/** Contratos de alertas y notificaciones (PRD-09). Espejo de `AlertResponses`. */

export type AlertType =
  | 'CONTRATO_POR_VENCER'
  | 'CONTRATO_VENCIDO'
  | 'MANTENIMIENTO_PROGRAMADO'
  | 'SLA_INCUMPLIDO'
  | 'FACTURA_POR_VENCER'
  | 'FACTURA_VENCIDA'
  | 'DOCUMENTO_VEHICULO_POR_VENCER'
  | 'LICENCIA_CLIENTE_POR_VENCER'
  | 'SOLICITUD_NUEVA'
  | 'SOLICITUD_APROBADA'
  | 'SOLICITUD_RECHAZADA'
  | 'SOLICITUD_EXPIRADA';
export type AlertSeverity = 'BAJA' | 'MEDIA' | 'ALTA' | 'CRITICA';
export type AlertStatus = 'ABIERTA' | 'LEIDA' | 'RESUELTA' | 'DESCARTADA';
export type AlertLinkEntity = 'vehicle' | 'contract' | 'invoice' | 'maintenance' | 'sla';

export const ALERT_TYPE_LABELS: Record<AlertType, string> = {
  CONTRATO_POR_VENCER: 'Contrato por vencer',
  CONTRATO_VENCIDO: 'Contrato vencido',
  MANTENIMIENTO_PROGRAMADO: 'Mantenimiento programado',
  SLA_INCUMPLIDO: 'SLA incumplido',
  FACTURA_POR_VENCER: 'Factura por vencer',
  FACTURA_VENCIDA: 'Factura vencida',
  DOCUMENTO_VEHICULO_POR_VENCER: 'Documento de vehículo',
  LICENCIA_CLIENTE_POR_VENCER: 'Licencia de cliente',
  SOLICITUD_NUEVA: 'Solicitud nueva',
  SOLICITUD_APROBADA: 'Solicitud aprobada',
  SOLICITUD_RECHAZADA: 'Solicitud rechazada',
  SOLICITUD_EXPIRADA: 'Solicitud expirada',
};

export const ALERT_SEVERITY_LABELS: Record<AlertSeverity, string> = {
  BAJA: 'Baja',
  MEDIA: 'Media',
  ALTA: 'Alta',
  CRITICA: 'Crítica',
};

export const ALERT_STATUS_LABELS: Record<AlertStatus, string> = {
  ABIERTA: 'Abierta',
  LEIDA: 'Leída',
  RESUELTA: 'Resuelta',
  DESCARTADA: 'Descartada',
};

export interface AlertLink {
  entity: AlertLinkEntity;
  id: string;
}

export interface Alert {
  id: string;
  alertType: AlertType;
  severity: AlertSeverity;
  title: string;
  message: string;
  link: AlertLink | null;
  triggerDate: string;
  status: AlertStatus;
  resolvedByName: string | null;
  resolvedAt: string | null;
  createdAt: string;
}

export interface AppNotification {
  id: string;
  alertId: string;
  alertType: AlertType;
  severity: AlertSeverity;
  title: string;
  message: string;
  link: AlertLink | null;
  createdAt: string;
  readAt: string | null;
}

/** Payload de `/user/queue/notifications` (PRD-09 §10). */
export interface NotificationMessage {
  type: 'NOTIFICATION';
  notificationId: string;
  alertId: string;
  alertType: AlertType;
  severity: AlertSeverity;
  title: string;
  message: string;
  link: AlertLink | null;
  occurredAt: string;
}

export interface AlertQuery extends PageQuery {
  status?: AlertStatus | null;
  type?: AlertType | null;
  severity?: AlertSeverity | null;
  from?: string | null;
  to?: string | null;
}

/** Ruta de la vista que muestra la entidad referenciada, según el área del usuario. */
export function alertLinkRoute(link: AlertLink | null, area: 'staff' | 'portal'): string[] | null {
  if (!link) return null;
  if (area === 'portal') {
    switch (link.entity) {
      case 'contract':
        return ['/portal/mis-autos'];
      case 'invoice':
        return ['/portal/facturas'];
      default:
        return null;
    }
  }
  switch (link.entity) {
    case 'vehicle':
      return ['/flota/vehiculos', link.id];
    case 'contract':
    case 'sla':
      return ['/contratos'];
    case 'invoice':
      return ['/facturacion/facturas'];
    case 'maintenance':
      return ['/flota/mantenimientos'];
  }
}
