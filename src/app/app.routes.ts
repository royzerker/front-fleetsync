import { inject } from '@angular/core';
import { Router, Routes } from '@angular/router';

import { AuthService } from './core/auth/auth.service';
import { authGuard, clientGuard, guestGuard, permissionGuard, staffGuard } from './core/guards/auth.guards';

export const routes: Routes = [
  {
    path: '',
    pathMatch: 'full',
    children: [],
    canActivate: [
      () => {
        const auth = inject(AuthService);
        return inject(Router).parseUrl(auth.isAuthenticated() ? auth.homeRoute() : '/login');
      },
    ],
  },

  // ------------------------------------------------------------------ público
  {
    path: 'login',
    canActivate: [guestGuard],
    title: 'Iniciar sesión · FleetSync',
    loadComponent: () => import('./presentation/views/auth/login/login').then((m) => m.Login),
  },
  {
    path: 'registro',
    canActivate: [guestGuard],
    title: 'Crear cuenta · FleetSync',
    loadComponent: () => import('./presentation/views/auth/register/register').then((m) => m.Register),
  },
  {
    path: 'reset-password',
    title: 'Restablecer contraseña · FleetSync',
    loadComponent: () =>
      import('./presentation/views/auth/reset-password/reset-password').then((m) => m.ResetPassword),
  },
  {
    path: 'sin-permiso',
    title: 'Sin permiso · FleetSync',
    loadComponent: () => import('./presentation/views/errors/forbidden').then((m) => m.Forbidden),
  },

  // ------------------------------------------------------------------ personal interno
  {
    path: '',
    canActivate: [authGuard, staffGuard],
    loadComponent: () => import('./presentation/layouts/shell/shell').then((m) => m.Shell),
    data: { shell: 'staff' },
    children: [
      {
        path: 'dashboard',
        title: 'Inicio · FleetSync',
        canActivate: [permissionGuard('dashboard.read')],
        loadComponent: () => import('./presentation/views/dashboard/dashboard-page').then((m) => m.DashboardPage),
      },
      {
        path: 'monitoreo',
        title: 'Monitoreo de flota · FleetSync',
        canActivate: [permissionGuard('tracking.read')],
        loadComponent: () => import('./presentation/views/monitoring/monitoring-page').then((m) => m.MonitoringPage),
      },
      {
        path: 'flota/vehiculos',
        title: 'Vehículos · FleetSync',
        canActivate: [permissionGuard('vehicle.read')],
        loadComponent: () => import('./presentation/views/fleet/vehicles-page').then((m) => m.VehiclesPage),
      },
      {
        path: 'flota/vehiculos/nuevo',
        title: 'Registrar vehículo · FleetSync',
        canActivate: [permissionGuard('vehicle.create')],
        loadComponent: () => import('./presentation/views/fleet/vehicle-form-page').then((m) => m.VehicleFormPage),
      },
      {
        path: 'flota/vehiculos/:id',
        title: 'Vehículo · FleetSync',
        canActivate: [permissionGuard('vehicle.read')],
        loadComponent: () => import('./presentation/views/fleet/vehicle-detail-page').then((m) => m.VehicleDetailPage),
      },
      {
        path: 'flota/vehiculos/:id/editar',
        title: 'Editar vehículo · FleetSync',
        canActivate: [permissionGuard('vehicle.update')],
        loadComponent: () => import('./presentation/views/fleet/vehicle-form-page').then((m) => m.VehicleFormPage),
      },
      {
        path: 'flota/mantenimientos',
        title: 'Mantenimiento · FleetSync',
        canActivate: [permissionGuard('maintenance.read')],
        loadComponent: () => import('./presentation/views/maintenance/maintenance-page').then((m) => m.MaintenancePage),
      },
      {
        path: 'contratos',
        title: 'Alquileres · FleetSync',
        canActivate: [permissionGuard('contract.read')],
        loadComponent: () => import('./presentation/views/contracts/contracts-page').then((m) => m.ContractsPage),
      },
      {
        path: 'contratos/nuevo',
        title: 'Nuevo contrato · FleetSync',
        canActivate: [permissionGuard('contract.create')],
        loadComponent: () => import('./presentation/views/contracts/contract-wizard-page').then((m) => m.ContractWizardPage),
      },
      {
        path: 'contratos/:id',
        title: 'Contrato · FleetSync',
        canActivate: [permissionGuard('contract.read')],
        loadComponent: () => import('./presentation/views/contracts/contract-detail-page').then((m) => m.ContractDetailPage),
      },
      {
        path: 'clientes',
        title: 'Clientes · FleetSync',
        canActivate: [permissionGuard('client.read')],
        loadComponent: () => import('./presentation/views/clients/clients-page').then((m) => m.ClientsPage),
      },
      {
        path: 'clientes/:id',
        title: 'Cliente · FleetSync',
        canActivate: [permissionGuard('client.read')],
        loadComponent: () => import('./presentation/views/clients/client-detail-page').then((m) => m.ClientDetailPage),
      },
      {
        path: 'facturacion/facturas',
        title: 'Facturación · FleetSync',
        canActivate: [permissionGuard('invoice.read')],
        loadComponent: () => import('./presentation/views/billing/invoices-page').then((m) => m.InvoicesPage),
      },
      {
        path: 'facturacion/facturas/:id',
        title: 'Factura · FleetSync',
        canActivate: [permissionGuard('invoice.read')],
        loadComponent: () => import('./presentation/views/billing/invoice-detail-page').then((m) => m.InvoiceDetailPage),
      },
      {
        path: 'facturacion/pagos',
        title: 'Pagos · FleetSync',
        canActivate: [permissionGuard('payment.read')],
        loadComponent: () => import('./presentation/views/billing/payments-page').then((m) => m.PaymentsPage),
      },
      {
        path: 'facturacion/pagos/nuevo',
        title: 'Registrar pago · FleetSync',
        canActivate: [permissionGuard('payment.create')],
        loadComponent: () => import('./presentation/views/billing/payment-form-page').then((m) => m.PaymentFormPage),
      },
      {
        path: 'sla',
        title: 'Cumplimiento de SLA · FleetSync',
        canActivate: [permissionGuard('sla.read')],
        loadComponent: () => import('./presentation/views/sla/sla-page').then((m) => m.SlaPage),
      },
      { path: 'reportes', pathMatch: 'full', redirectTo: 'reportes/ocupacion' },
      {
        path: 'reportes/ocupacion',
        title: 'Ocupación de flota · FleetSync',
        canActivate: [permissionGuard('report.read')],
        loadComponent: () => import('./presentation/views/reports/occupancy-report-page').then((m) => m.OccupancyReportPage),
      },
      {
        path: 'reportes/ingresos',
        title: 'Ingresos · FleetSync',
        canActivate: [permissionGuard('report.read')],
        loadComponent: () => import('./presentation/views/reports/revenue-report-page').then((m) => m.RevenueReportPage),
      },
      {
        path: 'reportes/morosos',
        title: 'Clientes morosos · FleetSync',
        canActivate: [permissionGuard('report.read')],
        loadComponent: () => import('./presentation/views/reports/delinquent-report-page').then((m) => m.DelinquentReportPage),
      },
      {
        path: 'alertas',
        title: 'Alertas · FleetSync',
        canActivate: [permissionGuard('alert.read')],
        loadComponent: () => import('./presentation/views/alerts/alerts-page').then((m) => m.AlertsPage),
      },
      {
        path: 'admin/usuarios',
        title: 'Usuarios · FleetSync',
        canActivate: [permissionGuard('user.read')],
        loadComponent: () => import('./presentation/views/admin/users/users-page').then((m) => m.UsersPage),
      },
      {
        path: 'admin/roles',
        title: 'Roles y permisos · FleetSync',
        canActivate: [permissionGuard('role.read')],
        loadComponent: () => import('./presentation/views/admin/roles/roles-page').then((m) => m.RolesPage),
      },
      {
        path: 'admin/catalogos',
        title: 'Catálogos de flota · FleetSync',
        canActivate: [permissionGuard('vehicle_catalog.manage')],
        loadComponent: () => import('./presentation/views/admin/catalogs/catalogs-page').then((m) => m.CatalogsPage),
      },
      {
        path: 'admin/auditoria',
        title: 'Auditoría · FleetSync',
        canActivate: [permissionGuard('audit.read')],
        loadComponent: () => import('./presentation/views/admin/audit/audit-page').then((m) => m.AuditPage),
      },
    ],
  },

  // ------------------------------------------------------------------ portal del cliente
  {
    path: 'portal',
    canActivate: [authGuard, clientGuard],
    loadComponent: () => import('./presentation/layouts/shell/shell').then((m) => m.Shell),
    data: { shell: 'portal' },
    children: [
      {
        path: '',
        title: 'Inicio · FleetSync',
        loadComponent: () => import('./presentation/views/portal/portal-home').then((m) => m.PortalHome),
      },
      {
        path: 'catalogo',
        title: 'Alquilar vehículo · FleetSync',
        canActivate: [permissionGuard('rental.browse')],
        loadComponent: () => import('./presentation/views/portal/rental-catalog-page').then((m) => m.RentalCatalogPage),
      },
      {
        path: 'catalogo/:id',
        title: 'Vehículo · FleetSync',
        canActivate: [permissionGuard('rental.browse')],
        loadComponent: () => import('./presentation/views/portal/rental-vehicle-page').then((m) => m.RentalVehiclePage),
      },
      {
        path: 'catalogo/:id/solicitar',
        title: 'Solicitar alquiler · FleetSync',
        canActivate: [permissionGuard('contract.request')],
        loadComponent: () => import('./presentation/views/portal/rental-request-page').then((m) => m.RentalRequestPage),
      },
      {
        path: 'mis-autos',
        title: 'Mis autos · FleetSync',
        canActivate: [permissionGuard('contract.read')],
        loadComponent: () => import('./presentation/views/portal/my-rentals-page').then((m) => m.MyRentalsPage),
      },
      {
        path: 'facturas',
        title: 'Mis facturas · FleetSync',
        canActivate: [permissionGuard('invoice.read')],
        loadComponent: () => import('./presentation/views/portal/my-invoices-page').then((m) => m.MyInvoicesPage),
      },
      {
        path: 'facturas/:id',
        title: 'Factura · FleetSync',
        canActivate: [permissionGuard('invoice.read')],
        data: { portal: true },
        loadComponent: () => import('./presentation/views/billing/invoice-detail-page').then((m) => m.InvoiceDetailPage),
      },
      {
        path: 'perfil',
        title: 'Mi perfil · FleetSync',
        loadComponent: () => import('./presentation/views/portal/profile-page').then((m) => m.ProfilePage),
      },
    ],
  },

  {
    path: '**',
    title: 'Página no encontrada · FleetSync',
    loadComponent: () => import('./presentation/views/errors/not-found').then((m) => m.NotFound),
  },
];
