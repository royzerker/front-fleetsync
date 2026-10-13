import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';

import { AuthService } from '../../core/auth/auth.service';
import { authResponse } from '../../core/testing/auth-fixtures';
import { HasPermissionDirective } from './has-permission.directive';

@Component({
  imports: [HasPermissionDirective],
  template: `
    <button id="create" *fsHasPermission="'user.create'">Crear</button>
    <button id="any" *fsHasPermission="['audit.read', 'vehicle.read']">Ver</button>
  `,
})
class Host {}

describe('HasPermissionDirective', () => {
  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])],
    });
  });

  it('muestra solo el contenido permitido y reacciona a cambios de sesión', async () => {
    const fixture = TestBed.createComponent(Host);
    await fixture.whenStable();
    expect(fixture.nativeElement.querySelector('#create')).toBeNull();

    TestBed.inject(AuthService).login({ email: 'x@x.com', password: 'x' }).subscribe();
    TestBed.inject(HttpTestingController)
      .expectOne('/api/v1/auth/login')
      .flush(authResponse({}, { permissions: ['vehicle.read'] }));
    await fixture.whenStable();

    expect(fixture.nativeElement.querySelector('#create')).toBeNull();
    expect(fixture.nativeElement.querySelector('#any')).not.toBeNull();
  });
});
