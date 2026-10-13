import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  ElementRef,
  afterNextRender,
  effect,
  inject,
  input,
  viewChild,
} from '@angular/core';
import {
  BarController,
  BarElement,
  CategoryScale,
  Chart,
  ChartConfiguration,
  Filler,
  Legend,
  LineController,
  LineElement,
  LinearScale,
  PointElement,
  Tooltip,
} from 'chart.js';

Chart.register(LineController, BarController, LineElement, BarElement, PointElement, CategoryScale, LinearScale, Filler,
  Legend, Tooltip);

/** Serie de un gráfico; el color es un token `--fs-*` y `dashed` distingue sin depender del color. */
export interface ChartSeries {
  label: string;
  data: (number | null)[];
  color: string;
  dashed?: boolean;
  fill?: boolean;
}

/**
 * Gráfico de líneas o barras con Chart.js y los tokens del design system. El texto
 * equivalente (`summary`) queda para lectores de pantalla; cada vista muestra además
 * los datos en una tabla (alternativa accesible).
 */
@Component({
  selector: 'fs-chart',
  template: `<div class="frame" [style.height.px]="height()"><canvas #canvas role="img" [attr.aria-label]="summary()"></canvas></div>`,
  styles: `
    :host { display: block; }
    .frame { position: relative; width: 100%; }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class FsChart {
  readonly type = input<'line' | 'bar'>('line');
  readonly labels = input.required<string[]>();
  readonly series = input.required<ChartSeries[]>();
  /** Formato de los valores del eje y del tooltip (ej. "S/ 1,200" o "75 %"). */
  readonly format = input<(value: number) => string>((value) => String(value));
  readonly summary = input('');
  readonly height = input(260);
  readonly showLegend = input(true);
  readonly yMax = input<number | null>(null);

  private readonly canvas = viewChild.required<ElementRef<HTMLCanvasElement>>('canvas');
  private chart: Chart | null = null;

  constructor() {
    afterNextRender(() => this.render());
    effect(() => {
      // Lee las entradas para volver a dibujar cuando cambian.
      const config = this.config();
      if (this.chart) {
        this.chart.data = config.data;
        this.chart.options = config.options!;
        this.chart.update();
      }
    });
    inject(DestroyRef).onDestroy(() => this.chart?.destroy());
  }

  private render(): void {
    this.chart = new Chart(this.canvas().nativeElement, this.config());
  }

  private config(): ChartConfiguration {
    const css = getComputedStyle(document.documentElement);
    const token = (name: string) => css.getPropertyValue(name).trim() || '#2563eb';
    const muted = token('--fs-text-muted');
    const border = token('--fs-border');
    const font = { family: css.getPropertyValue('--fs-font-body').trim() || 'system-ui', size: 12 };
    const format = this.format();
    const bar = this.type() === 'bar';
    return {
      type: this.type(),
      data: {
        labels: this.labels(),
        datasets: this.series().map((s) => {
          const color = token(s.color);
          return {
            label: s.label,
            data: s.data,
            borderColor: color,
            backgroundColor: bar ? color : withAlpha(color, 0.14),
            borderWidth: bar ? 0 : 2,
            borderDash: s.dashed ? [6, 4] : [],
            borderRadius: bar ? 4 : 0,
            maxBarThickness: 36,
            fill: !!s.fill,
            tension: 0.3,
            pointRadius: this.labels().length > 40 ? 0 : 2,
            pointHoverRadius: 4,
          };
        }),
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        animation: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? false : { duration: 250 },
        interaction: { mode: 'index', intersect: false },
        plugins: {
          legend: {
            display: this.showLegend() && this.series().length > 1,
            position: 'bottom',
            labels: { color: muted, font, boxWidth: 14, boxHeight: 2, usePointStyle: false },
          },
          tooltip: {
            callbacks: { label: (ctx) => `${ctx.dataset.label}: ${format(Number(ctx.parsed.y))}` },
          },
        },
        scales: {
          x: { grid: { display: false }, ticks: { color: muted, font, maxRotation: 0, autoSkip: true, maxTicksLimit: 8 } },
          y: {
            beginAtZero: true,
            max: this.yMax() ?? undefined,
            grid: { color: border },
            border: { display: false },
            ticks: { color: muted, font, maxTicksLimit: 5, callback: (value) => format(Number(value)) },
          },
        },
      },
    };
  }
}

/** "#2563eb" → "rgba(37, 99, 235, 0.14)"; el canvas no resuelve variables CSS ni color-mix. */
export function withAlpha(hex: string, alpha: number): string {
  const match = /^#([0-9a-f]{6})$/i.exec(hex);
  if (!match) {
    return hex;
  }
  const value = parseInt(match[1], 16);
  return `rgba(${(value >> 16) & 255}, ${(value >> 8) & 255}, ${value & 255}, ${alpha})`;
}
