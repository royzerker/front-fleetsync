import { Directive, TemplateRef, ViewContainerRef, effect, inject, input } from '@angular/core';

import { AuthService } from '../../core/auth/auth.service';

@Directive({ selector: '[fsHasPermission]' })
export class HasPermissionDirective {
  private readonly auth = inject(AuthService);
  private readonly template = inject(TemplateRef<unknown>);
  private readonly container = inject(ViewContainerRef);
  private rendered = false;

  readonly fsHasPermission = input.required<string | readonly string[]>();

  constructor() {
    effect(() => {
      const required = this.fsHasPermission();
      const permissions = typeof required === 'string' ? [required] : required;
      const allowed = this.auth.hasAnyPermission(permissions);
      if (allowed && !this.rendered) {
        this.container.createEmbeddedView(this.template);
        this.rendered = true;
      } else if (!allowed && this.rendered) {
        this.container.clear();
        this.rendered = false;
      }
    });
  }
}
