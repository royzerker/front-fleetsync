import * as L from 'leaflet';

import { VehicleStatus } from '../../core/models/fleet.models';

/** Centro inicial del mapa: Lima (PRD-04 §10). */
export const LIMA_CENTER: L.LatLngExpression = [-12.0464, -77.0428];
export const DEFAULT_ZOOM = 12;

/** Mapa base OpenStreetMap con atribución obligatoria. */
export function createBaseMap(element: HTMLElement): L.Map {
  const map = L.map(element, { zoomControl: true, attributionControl: true }).setView(LIMA_CENTER, DEFAULT_ZOOM);
  L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
    maxZoom: 19,
    attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
  }).addTo(map);
  return map;
}

/**
 * Marcador del vehículo: círculo con el color del estado y una flecha rotada
 * según el rumbo (si no hay rumbo, solo el círculo). Estilos en `styles.scss`
 * (`.fs-marker`), porque Leaflet dibuja fuera del componente.
 */
export function vehicleIcon(status: VehicleStatus, heading: number | null, stale: boolean, selected: boolean): L.DivIcon {
  const classes = ['fs-marker', `fs-marker--${status}`];
  if (stale) classes.push('is-stale');
  if (selected) classes.push('is-selected');
  const arrow =
    heading === null
      ? ''
      : `<svg class="fs-marker__arrow" viewBox="0 0 24 24" style="transform: rotate(${Math.round(heading)}deg)" aria-hidden="true">` +
        '<path d="M12 3 L18.5 19 L12 15.5 L5.5 19 Z" /></svg>';
  return L.divIcon({
    className: 'fs-marker-host',
    html: `<div class="${classes.join(' ')}">${arrow}</div>`,
    iconSize: [30, 30],
    iconAnchor: [15, 15],
    popupAnchor: [0, -16],
  });
}

/** Crea un elemento con texto (nunca HTML del servidor en los popups). */
export function el<K extends keyof HTMLElementTagNameMap>(tag: K, className?: string, text?: string): HTMLElementTagNameMap[K] {
  const element = document.createElement(tag);
  if (className) element.className = className;
  if (text !== undefined) element.textContent = text;
  return element;
}
