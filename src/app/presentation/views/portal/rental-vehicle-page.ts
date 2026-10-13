import { ChangeDetectionStrategy, Component, computed, inject, input, signal } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { RouterLink } from '@angular/router';

import { AuthService } from '../../../core/auth/auth.service';
import { ApiError } from '../../../core/models/api-error';
import { FUEL_LABELS, TRANSMISSION_LABELS } from '../../../core/models/fleet.models';
import { RentalCatalogService } from '../../../core/services/rental-catalog.service';
import { PenCurrencyPipe } from '../../../shared/pipes/pen-currency.pipe';

/**
 * Detalle de un vehículo del catálogo (PRD-03 HU-03-09). La solicitud de alquiler
 * (PRD-06 HU-06-01) se habilita en la etapa 8.
 */
@Component({
  selector: 'fs-rental-vehicle-page',
  imports: [RouterLink, MatButtonModule, MatIconModule, MatProgressBarModule, PenCurrencyPipe],
  templateUrl: './rental-vehicle-page.html',
  styleUrl: './rental-vehicle-page.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class RentalVehiclePage {
  private readonly catalog = inject(RentalCatalogService);
  private readonly auth = inject(AuthService);

  readonly id = input.required<string>();

  protected readonly fuelLabels = FUEL_LABELS;
  protected readonly transmissionLabels = TRANSMISSION_LABELS;
  protected readonly selectedImage = signal(0);

  protected readonly vehicle = rxResource({
    params: () => this.id(),
    stream: ({ params }) => this.catalog.get(params),
  });

  protected readonly notFound = computed(() => {
    const error = this.vehicle.error();
    return error ? ApiError.from(error).status === 404 : false;
  });
  protected readonly loadError = computed(() => {
    const error = this.vehicle.error();
    return error && !this.notFound() ? ApiError.from(error).detail : '';
  });
  protected readonly profileIncomplete = computed(() => this.auth.user()?.profileComplete === false);
}
