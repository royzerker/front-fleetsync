/**
 * Menús de la aplicación. Cada ítem declara el permiso que lo hace visible
 * (CLAUDE.md §12.1). La ruta repite el mismo permiso en su guard.
 */
export interface NavItem {
  label: string;
  icon: string;
  route: string;
  /** Visible si el usuario tiene alguno de estos permisos; vacío = cualquier usuario del layout. */
  permissions: string[];
}

export interface NavSection {
  title?: string;
  items: NavItem[];
}

export type ShellKind = 'staff' | 'portal';

export const STAFF_NAVIGATION: NavSection[] = [
  {
    items: [
      { label: 'Inicio', icon: 'space_dashboard', route: '/dashboard', permissions: ['dashboard.read'] },
      { label: 'Monitoreo', icon: 'map', route: '/monitoreo', permissions: ['tracking.read'] },
    ],
  },
  {
    title: 'Operación',
    items: [
      { label: 'Vehículos', icon: 'directions_car', route: '/flota/vehiculos', permissions: ['vehicle.read'] },
      { label: 'Mantenimiento', icon: 'build', route: '/flota/mantenimientos', permissions: ['maintenance.read'] },
      { label: 'Alquileres', icon: 'contract', route: '/contratos', permissions: ['contract.read'] },
      { label: 'Clientes', icon: 'group', route: '/clientes', permissions: ['client.read'] },
      { label: 'Cumplimiento SLA', icon: 'verified', route: '/sla', permissions: ['sla.read'] },
    ],
  },
  {
    title: 'Finanzas',
    items: [
      { label: 'Facturación', icon: 'receipt_long', route: '/facturacion/facturas', permissions: ['invoice.read'] },
      { label: 'Pagos', icon: 'payments', route: '/facturacion/pagos', permissions: ['payment.read'] },
      { label: 'Reportes', icon: 'bar_chart', route: '/reportes', permissions: ['report.read'] },
    ],
  },
  {
    title: 'Sistema',
    items: [
      { label: 'Alertas', icon: 'notifications', route: '/alertas', permissions: ['alert.read'] },
      { label: 'Usuarios', icon: 'manage_accounts', route: '/admin/usuarios', permissions: ['user.read'] },
      { label: 'Catálogos de flota', icon: 'category', route: '/admin/catalogos', permissions: ['vehicle_catalog.manage'] },
      { label: 'Roles y permisos', icon: 'admin_panel_settings', route: '/admin/roles', permissions: ['role.read'] },
      { label: 'Auditoría', icon: 'history', route: '/admin/auditoria', permissions: ['audit.read'] },
    ],
  },
];

export const PORTAL_NAVIGATION: NavSection[] = [
  {
    items: [
      { label: 'Inicio', icon: 'home', route: '/portal', permissions: [] },
      { label: 'Alquilar vehículo', icon: 'car_rental', route: '/portal/catalogo', permissions: ['rental.browse'] },
      { label: 'Mis autos', icon: 'directions_car', route: '/portal/mis-autos', permissions: ['contract.read'] },
      { label: 'Mis facturas', icon: 'receipt_long', route: '/portal/facturas', permissions: ['invoice.read'] },
      { label: 'Mi perfil', icon: 'person', route: '/portal/perfil', permissions: [] },
    ],
  },
];

export const ROLE_LABELS: Record<string, string> = {
  ADMINISTRADOR: 'Administrador',
  OPERADOR: 'Operador',
  FINANZAS: 'Finanzas',
  CLIENTE: 'Cliente',
};
