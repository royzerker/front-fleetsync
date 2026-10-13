import { DecimalPipe } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  ElementRef,
  afterNextRender,
  computed,
  effect,
  inject,
  signal,
  viewChild,
} from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { MatSelectModule } from '@angular/material/select';
import { Router } from '@angular/router';
import * as L from 'leaflet';
import { catchError, of } from 'rxjs';

import { VEHICLE_STATUS_LABELS, VehicleStatus } from '../../../core/models/fleet.models';
import { VehiclePosition, isSignalLost } from '../../../core/models/tracking.models';
import { FleetCatalogService } from '../../../core/services/fleet-catalog.service';
import { LiveIndicator } from '../../../shared/components/live-indicator/live-indicator';
import { PageHeader } from '../../../shared/components/page-header/page-header';
import { StatusBadge } from '../../../shared/components/status-badge/status-badge';
import { createBaseMap, el, vehicleIcon } from '../../../shared/map/leaflet-helpers';
import { FleetTracker } from './fleet-tracker';

const TIME = new Intl.DateTimeFormat('es-PE', { hour: '2-digit', minute: '2-digit', timeZone: 'America/Lima' });

/**
 * Mapa de flota en vivo (Fig. 4, PRD-04 HU-04-03): marcadores por estado y
 * rumbo, lista sincronizada, "Sin señal" a los 10 min y estado del canal.
 */
@Component({
  selector: 'fs-monitoring-page',
  imports: [
    FormsModule,
    DecimalPipe,
    MatButtonModule,
    MatFormFieldModule,
    MatIconModule,
    MatInputModule,
    MatProgressBarModule,
    MatSelectModule,
    PageHeader,
    StatusBadge,
    LiveIndicator,
  ],
  providers: [FleetTracker],
  templateUrl: './monitoring-page.html',
  styleUrl: './monitoring-page.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class MonitoringPage {
  protected readonly tracker = inject(FleetTracker);
  private readonly router = inject(Router);
  private readonly mapElement = viewChild.required<ElementRef<HTMLElement>>('map');

  protected readonly statusLabels = VEHICLE_STATUS_LABELS;
  protected readonly statuses = Object.keys(VEHICLE_STATUS_LABELS) as VehicleStatus[];
  protected readonly categories = toSignal(inject(FleetCatalogService).categories().pipe(catchError(() => of([]))), {
    initialValue: [],
  });

  protected readonly search = signal('');
  protected readonly status = signal<VehicleStatus | ''>('');
  protected readonly categoryId = signal('');
  protected readonly selectedId = signal<string | null>(null);
  /** Reloj para recalcular "Sin señal" sin depender de nuevos mensajes. */
  protected readonly now = signal(Date.now());

  private map: L.Map | null = null;
  private readonly mapReady = signal(false);
  private readonly markers = new Map<string, { marker: L.Marker; key: string }>();

  protected readonly vehicles = computed(() => {
    const term = this.search().trim().toUpperCase();
    return [...this.tracker.positions().values()]
      .filter((v) => !this.status() || v.status === this.status())
      .filter((v) => !this.categoryId() || v.categoryId === this.categoryId())
      .filter((v) => !term || v.plate.includes(term) || `${v.brandName} ${v.modelName}`.toUpperCase().includes(term))
      .sort((a, b) => statusOrder(a.status) - statusOrder(b.status) || a.plate.localeCompare(b.plate));
  });

  protected readonly summary = computed(() => {
    const all = [...this.tracker.positions().values()];
    return {
      rented: all.filter((v) => v.status === 'ALQUILADO').length,
      lost: all.filter((v) => v.latitude !== null && this.stale(v)).length,
      total: all.length,
    };
  });

  constructor() {
    afterNextRender(() => {
      this.map = createBaseMap(this.mapElement().nativeElement);
      this.mapReady.set(true);
    });
    const timer = setInterval(() => this.now.set(Date.now()), 30_000);
    inject(DestroyRef).onDestroy(() => {
      clearInterval(timer);
      this.map?.remove();
    });

    // Sincroniza los marcadores con la lista filtrada: mueve los existentes, no los recrea.
    effect(() => {
      if (!this.mapReady() || !this.map) return;
      const visible = new Set<string>();
      for (const vehicle of this.vehicles()) {
        if (vehicle.latitude === null || vehicle.longitude === null) continue;
        visible.add(vehicle.vehicleId);
        this.renderMarker(vehicle);
      }
      for (const [id, entry] of this.markers) {
        if (!visible.has(id)) {
          entry.marker.remove();
          this.markers.delete(id);
        }
      }
    });
  }

  /** Solo los alquilados deben reportar: un vehículo en cochera sin GPS no está "sin señal". */
  protected stale(vehicle: VehiclePosition): boolean {
    return vehicle.status === 'ALQUILADO' && isSignalLost(vehicle.recordedAt, this.now());
  }

  protected lastSeen(vehicle: VehiclePosition): string {
    return vehicle.recordedAt ? TIME.format(new Date(vehicle.recordedAt)) : '';
  }

  /** Clic en la lista: centra el mapa y abre el popup (HU-04-03). */
  protected focus(vehicle: VehiclePosition): void {
    this.selectedId.set(vehicle.vehicleId);
    const entry = this.markers.get(vehicle.vehicleId);
    if (entry && this.map) {
      this.map.flyTo(entry.marker.getLatLng(), Math.max(this.map.getZoom(), 14), { duration: 0.6 });
      entry.marker.openPopup();
    }
  }

  protected fitAll(): void {
    const points = [...this.markers.values()].map((entry) => entry.marker.getLatLng());
    if (this.map && points.length) {
      this.map.fitBounds(L.latLngBounds(points), { padding: [40, 40], maxZoom: 14 });
    }
  }

  private renderMarker(vehicle: VehiclePosition): void {
    const stale = this.stale(vehicle);
    const selected = this.selectedId() === vehicle.vehicleId;
    const key = `${vehicle.status}|${vehicle.headingDeg}|${stale}|${selected}|${vehicle.speedKmh}|${vehicle.recordedAt}`;
    const latLng: L.LatLngExpression = [vehicle.latitude!, vehicle.longitude!];
    const existing = this.markers.get(vehicle.vehicleId);
    if (existing) {
      existing.marker.setLatLng(latLng);
      if (existing.key !== key) {
        existing.marker.setIcon(vehicleIcon(vehicle.status, vehicle.headingDeg, stale, selected));
        existing.marker.setPopupContent(this.popup(vehicle, stale));
        existing.marker.setZIndexOffset(selected ? 1000 : 0);
        existing.key = key;
      }
      return;
    }
    const marker = L.marker(latLng, {
      icon: vehicleIcon(vehicle.status, vehicle.headingDeg, stale, selected),
      title: vehicle.plate,
      alt: `${vehicle.plate}, ${VEHICLE_STATUS_LABELS[vehicle.status]}`,
      keyboard: true,
    })
      .bindPopup(this.popup(vehicle, stale), { minWidth: 220 })
      .on('click', () => this.selectFromMap(vehicle.vehicleId))
      .addTo(this.map!);
    this.markers.set(vehicle.vehicleId, { marker, key });
  }

  /** Clic en el mapa: selecciona y desplaza la lista hasta el vehículo. */
  private selectFromMap(vehicleId: string): void {
    this.selectedId.set(vehicleId);
    document.getElementById(`vehicle-${vehicleId}`)?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  }

  /** Popup con texto plano (sin HTML del servidor). */
  private popup(vehicle: VehiclePosition, stale: boolean): HTMLElement {
    const root = el('div', 'fs-popup');
    root.append(el('strong', 'fs-popup__plate', vehicle.plate), el('span', 'fs-popup__model', `${vehicle.brandName} ${vehicle.modelName}`));
    const rows: [string, string][] = [
      ['Estado', VEHICLE_STATUS_LABELS[vehicle.status]],
      ['Velocidad', vehicle.speedKmh !== null ? `${Math.round(vehicle.speedKmh)} km/h` : '—'],
      ['Actualizado', vehicle.recordedAt ? `${TIME.format(new Date(vehicle.recordedAt))}${stale ? ' (sin señal)' : ''}` : '—'],
    ];
    if (vehicle.clientName) rows.push(['Cliente', vehicle.clientName]);
    if (vehicle.contractNumber) rows.push(['Contrato', vehicle.contractNumber]);
    const dl = el('dl');
    rows.forEach(([label, value]) => dl.append(el('dt', undefined, label), el('dd', undefined, value)));
    const link = el('a', 'fs-popup__link', 'Ver detalle del vehículo');
    link.href = `/flota/vehiculos/${vehicle.vehicleId}`;
    link.addEventListener('click', (event) => {
      event.preventDefault();
      void this.router.navigate(['/flota/vehiculos', vehicle.vehicleId]);
    });
    root.append(dl, link);
    return root;
  }
}

/** Alquilados primero: son los que se mueven y los que el operador vigila. */
function statusOrder(status: VehicleStatus): number {
  return ['ALQUILADO', 'DISPONIBLE', 'MANTENIMIENTO', 'FUERA_DE_SERVICIO'].indexOf(status);
}
