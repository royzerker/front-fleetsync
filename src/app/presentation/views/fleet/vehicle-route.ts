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
  input,
  signal,
  viewChild,
} from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { MatButtonToggleModule } from '@angular/material/button-toggle';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import * as L from 'leaflet';

import { ApiError } from '../../../core/models/api-error';
import { TrackingService } from '../../../core/services/tracking.service';
import { createBaseMap } from '../../../shared/map/leaflet-helpers';
import { LimaDatePipe } from '../../../shared/pipes/lima-date.pipe';

type RangeKey = '24h' | '3d' | '7d';

const RANGES: { key: RangeKey; label: string; hours: number }[] = [
  { key: '24h', label: 'Últimas 24 h', hours: 24 },
  { key: '3d', label: '3 días', hours: 72 },
  { key: '7d', label: '7 días', hours: 168 },
];

/** Recorrido histórico del vehículo (PRD-04 HU-04-04): polilínea con inicio y fin. */
@Component({
  selector: 'fs-vehicle-route',
  imports: [DecimalPipe, MatButtonToggleModule, MatProgressBarModule, LimaDatePipe],
  template: `
    <div class="head">
      <h2>Recorrido</h2>
      <mat-button-toggle-group
        [value]="range()"
        (change)="range.set($event.value)"
        aria-label="Periodo del recorrido"
        hideSingleSelectionIndicator
      >
        @for (option of ranges; track option.key) {
          <mat-button-toggle [value]="option.key">{{ option.label }}</mat-button-toggle>
        }
      </mat-button-toggle-group>
    </div>

    @if (route.isLoading()) {
      <mat-progress-bar mode="indeterminate" aria-label="Cargando recorrido" />
    }
    <div class="map-wrap">
      <div #map class="map" role="img" [attr.aria-label]="summary()"></div>
      @if (!route.isLoading() && points() === 0) {
        <p class="overlay">{{ error() || 'Sin lecturas GPS en este periodo.' }}</p>
      }
    </div>
    @if (route.hasValue() && points() > 0) {
      @let r = route.value();
      <p class="meta fs-numeric">
        {{ r.totalPoints | number }} lecturas
        @if (r.sampled) {
          (se muestran {{ r.points.length | number }})
        }
        · desde {{ r.points[0].recordedAt | limaDate: 'datetime' }}
        hasta {{ r.points[r.points.length - 1].recordedAt | limaDate: 'datetime' }}
      </p>
    }
  `,
  styles: `
    .head { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: var(--fs-space-3); margin-bottom: var(--fs-space-3); }
    h2 { margin: 0; font-size: var(--fs-text-lg); }
    .map-wrap { position: relative; }
    .map { height: 360px; border-radius: var(--fs-radius-sm); border: 1px solid var(--fs-border); z-index: 0; }
    .overlay {
      position: absolute; inset: auto var(--fs-space-4) var(--fs-space-4) var(--fs-space-4); z-index: 500; margin: 0;
      padding: var(--fs-space-2) var(--fs-space-3); border-radius: var(--fs-radius-sm);
      background: rgb(255 255 255 / 0.94); color: var(--fs-text-muted); font-size: var(--fs-text-sm); text-align: center;
    }
    .meta { margin: var(--fs-space-2) 0 0; color: var(--fs-text-muted); font-size: var(--fs-text-sm); }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class VehicleRoute {
  private readonly tracking = inject(TrackingService);
  private readonly mapElement = viewChild.required<ElementRef<HTMLElement>>('map');

  readonly vehicleId = input.required<string>();

  protected readonly ranges = RANGES;
  protected readonly range = signal<RangeKey>('24h');

  protected readonly route = rxResource({
    params: () => ({ id: this.vehicleId(), range: this.range() }),
    stream: ({ params }) => {
      const hours = RANGES.find((r) => r.key === params.range)!.hours;
      const to = new Date();
      return this.tracking.route(params.id, new Date(to.getTime() - hours * 3_600_000), to);
    },
  });

  protected readonly points = computed(() => (this.route.hasValue() ? this.route.value().points.length : 0));
  protected readonly error = computed(() => {
    const error = this.route.error();
    return error ? ApiError.from(error).detail : '';
  });
  protected readonly summary = computed(() =>
    this.points() > 0 ? `Mapa del recorrido con ${this.points()} puntos` : 'Mapa sin recorrido',
  );

  private map: L.Map | null = null;
  private layer: L.LayerGroup | null = null;
  private readonly mapReady = signal(false);

  constructor() {
    afterNextRender(() => {
      this.map = createBaseMap(this.mapElement().nativeElement);
      this.layer = L.layerGroup().addTo(this.map);
      this.mapReady.set(true);
    });
    inject(DestroyRef).onDestroy(() => this.map?.remove());

    effect(() => {
      if (!this.mapReady() || !this.map || !this.layer) return;
      this.layer.clearLayers();
      const points = this.route.hasValue() ? this.route.value().points : [];
      if (points.length === 0) return;
      const latLngs = points.map((p) => L.latLng(p.latitude, p.longitude));
      L.polyline(latLngs, { color: '#2563eb', weight: 4, opacity: 0.85 }).addTo(this.layer);
      L.circleMarker(latLngs[0], { radius: 7, color: '#fff', weight: 2, fillColor: '#15803d', fillOpacity: 1 })
        .bindTooltip('Inicio')
        .addTo(this.layer);
      L.circleMarker(latLngs[latLngs.length - 1], { radius: 7, color: '#fff', weight: 2, fillColor: '#b91c1c', fillOpacity: 1 })
        .bindTooltip('Última posición')
        .addTo(this.layer);
      this.map.fitBounds(L.latLngBounds(latLngs), { padding: [24, 24], maxZoom: 16 });
    });
  }
}
