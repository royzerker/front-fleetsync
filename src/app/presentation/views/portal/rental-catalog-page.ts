import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { rxResource, toObservable, toSignal } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatPaginatorModule, PageEvent } from '@angular/material/paginator';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { MatSelectModule } from '@angular/material/select';
import { RouterLink } from '@angular/router';
import { catchError, debounceTime, of } from 'rxjs';

import { ApiError } from '../../../core/models/api-error';
import {
  FUEL_LABELS,
  RentalCatalogQuery,
  TRANSMISSION_LABELS,
  Transmission,
} from '../../../core/models/fleet.models';
import { FleetCatalogService } from '../../../core/services/fleet-catalog.service';
import { RentalCatalogService } from '../../../core/services/rental-catalog.service';
import { PageHeader } from '../../../shared/components/page-header/page-header';
import { PenCurrencyPipe } from '../../../shared/pipes/pen-currency.pipe';

/** Catálogo de vehículos disponibles para el cliente (Fig. 10, PRD-03 HU-03-09). */
@Component({
  selector: 'fs-rental-catalog-page',
  imports: [
    FormsModule,
    RouterLink,
    MatFormFieldModule,
    MatInputModule,
    MatSelectModule,
    MatButtonModule,
    MatIconModule,
    MatPaginatorModule,
    MatProgressBarModule,
    PageHeader,
    PenCurrencyPipe,
  ],
  templateUrl: './rental-catalog-page.html',
  styleUrl: './rental-catalog-page.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class RentalCatalogPage {
  private readonly catalog = inject(RentalCatalogService);

  protected readonly transmissionLabels = TRANSMISSION_LABELS;
  protected readonly fuelLabels = FUEL_LABELS;
  protected readonly transmissions = Object.keys(TRANSMISSION_LABELS) as Transmission[];
  protected readonly categories = toSignal(
    inject(FleetCatalogService).categories().pipe(catchError(() => of([]))),
    { initialValue: [] },
  );

  protected readonly categoryId = signal('');
  protected readonly transmission = signal<Transmission | ''>('');
  protected readonly maxRate = signal<number | null>(null);
  protected readonly sort = signal<'asc' | 'desc'>('asc');
  protected readonly pageIndex = signal(0);
  protected readonly pageSize = signal(12);

  private readonly debouncedMaxRate = toSignal(toObservable(this.maxRate).pipe(debounceTime(400)), { initialValue: null });

  private readonly query = computed<RentalCatalogQuery>(() => ({
    categoryId: this.categoryId() || null,
    transmission: this.transmission() || null,
    maxRate: this.debouncedMaxRate() || null,
    page: this.pageIndex(),
    size: this.pageSize(),
    sort: `dailyRate,${this.sort()}`,
  }));

  protected readonly result = rxResource({
    params: () => this.query(),
    stream: ({ params }) => this.catalog.list(params),
  });

  protected readonly vehicles = computed(() => (this.result.hasValue() ? this.result.value().content : []));
  protected readonly total = computed(() => (this.result.hasValue() ? this.result.value().totalElements : 0));
  protected readonly loadError = computed(() => {
    const error = this.result.error();
    return error ? ApiError.from(error).detail : '';
  });
  protected readonly hasFilters = computed(() => !!(this.categoryId() || this.transmission() || this.maxRate()));

  protected resetPage(): void {
    this.pageIndex.set(0);
  }

  protected clearFilters(): void {
    this.categoryId.set('');
    this.transmission.set('');
    this.maxRate.set(null);
    this.pageIndex.set(0);
  }

  protected onPage(event: PageEvent): void {
    this.pageIndex.set(event.pageIndex);
    this.pageSize.set(event.pageSize);
  }
}
