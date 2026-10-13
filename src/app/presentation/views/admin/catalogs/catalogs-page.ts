import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { MatButtonModule } from '@angular/material/button';
import { MatDialog } from '@angular/material/dialog';
import { MatIconModule } from '@angular/material/icon';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { MatTabsModule } from '@angular/material/tabs';
import { MatTooltipModule } from '@angular/material/tooltip';
import { filter, forkJoin } from 'rxjs';

import { AuthService } from '../../../../core/auth/auth.service';
import { Brand, ModelSummary, VehicleCategory } from '../../../../core/models/fleet.models';
import { FleetCatalogService } from '../../../../core/services/fleet-catalog.service';
import { NotificationService } from '../../../../core/services/notification.service';
import { PageHeader } from '../../../../shared/components/page-header/page-header';
import {
  SimpleFormDialog,
  SimpleFormDialogData,
} from '../../../../shared/components/simple-form-dialog/simple-form-dialog';

/** Catálogos de flota: marcas, modelos y categorías (PRD-03 HU-03-01). Solo alta y edición. */
@Component({
  selector: 'fs-catalogs-page',
  imports: [MatTabsModule, MatButtonModule, MatIconModule, MatProgressBarModule, MatTooltipModule, PageHeader],
  templateUrl: './catalogs-page.html',
  styleUrl: './catalogs-page.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CatalogsPage {
  private readonly catalogs = inject(FleetCatalogService);
  private readonly dialog = inject(MatDialog);
  private readonly notifications = inject(NotificationService);
  private readonly auth = inject(AuthService);
  private readonly tick = signal(0);

  protected readonly data = rxResource({
    params: () => this.tick(),
    stream: () => forkJoin({ brands: this.catalogs.brands(), categories: this.catalogs.categories() }),
  });

  protected readonly brands = computed(() => (this.data.hasValue() ? this.data.value().brands : []));
  protected readonly categories = computed(() => (this.data.hasValue() ? this.data.value().categories : []));
  protected readonly canManage = computed(() => {
    this.auth.user();
    return this.auth.hasPermission('vehicle_catalog.manage');
  });

  protected addBrand(): void {
    this.open({
      title: 'Nueva marca',
      fields: [{ key: 'name', label: 'Nombre', required: true, maxLength: 60 }],
      save: ({ name }) => this.catalogs.createBrand(name),
    }, 'Marca creada');
  }

  protected editBrand(brand: Brand): void {
    this.open({
      title: 'Editar marca',
      fields: [{ key: 'name', label: 'Nombre', value: brand.name, required: true, maxLength: 60 }],
      save: ({ name }) => this.catalogs.updateBrand(brand.id, name),
    }, 'Marca actualizada');
  }

  protected addModel(brand: Brand): void {
    this.open({
      title: `Nuevo modelo de ${brand.name}`,
      fields: [{ key: 'name', label: 'Nombre del modelo', required: true, maxLength: 60 }],
      save: ({ name }) => this.catalogs.createModel(brand.id, name),
    }, 'Modelo creado');
  }

  protected editModel(brand: Brand, model: ModelSummary): void {
    this.open({
      title: `Editar modelo de ${brand.name}`,
      fields: [{ key: 'name', label: 'Nombre del modelo', value: model.name, required: true, maxLength: 60 }],
      save: ({ name }) => this.catalogs.updateModel(model.id, brand.id, name),
    }, 'Modelo actualizado');
  }

  protected editCategory(category?: VehicleCategory): void {
    this.open({
      title: category ? 'Editar categoría' : 'Nueva categoría',
      fields: [
        {
          key: 'code', label: 'Código', value: category?.code, required: true, maxLength: 30, uppercase: true,
          pattern: /^[A-Za-z0-9_]+$/, patternMessage: 'Solo letras, números y guion bajo', hint: 'Ej. SEDAN, SUV, PICKUP',
        },
        { key: 'name', label: 'Nombre', value: category?.name, required: true, maxLength: 60 },
        { key: 'description', label: 'Descripción (opcional)', value: category?.description, maxLength: 255 },
      ],
      save: ({ code, name, description }) =>
        this.catalogs.saveCategory({ code, name, description: description || null }, category?.id),
    }, category ? 'Categoría actualizada' : 'Categoría creada');
  }

  private open(data: SimpleFormDialogData, successMessage: string): void {
    this.dialog
      .open(SimpleFormDialog, { data, width: '440px' })
      .afterClosed()
      .pipe(filter(Boolean))
      .subscribe(() => {
        this.notifications.success(successMessage);
        this.tick.update((value) => value + 1);
      });
  }
}
