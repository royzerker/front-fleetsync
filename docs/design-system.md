# Sistema de diseño — FleetSync

Fuente única de las decisiones visuales del frontend. Los tokens viven en `frontend/src/styles.scss`; los componentes **siempre** usan los tokens (`var(--fs-*)`), nunca colores hex sueltos.

Origen: mockups del informe (sección 7) + consulta a `ui-ux-pro-max` (paleta "Ride Hailing / Transportation", tipografía "Corporate Trust", densidad alta para dashboard) + revisión con `impeccable` (2026-10-08).

## 1. Dirección
- **Modo:** aplicación operativa (*Operate*): prima la lectura rápida de tablas, estados y acciones sobre la expresión.
- **Identidad:** sidebar navy oscuro, contenido gris claro, superficies blancas con borde fino, azul de acción. Sobrio y empresarial; la marca vive en los detalles (badges, foco, densidad), no en decoración.
- **Tema:** claro (los usuarios trabajan en oficina con luz de día). Modo oscuro fuera de alcance por ahora.

## 2. Color
| Token | Valor | Uso |
|---|---|---|
| `--fs-navy-900` | `#0f172a` | Sidebar, texto principal |
| `--fs-navy-800` | `#1e293b` | Hover del sidebar |
| `--fs-primary` | `#2563eb` | Acción principal, ítem activo, foco |
| `--fs-primary-hover` | `#1d4ed8` | Hover de acción |
| `--fs-primary-soft` | `#dbeafe` | Fondos de iconos, selección de texto |
| `--fs-bg` | `#f1f5f9` | Fondo de la app |
| `--fs-surface` | `#ffffff` | Tarjetas, tablas, topbar |
| `--fs-border` | `#e2e8f0` | Bordes y divisores |
| `--fs-text-muted` | `#475569` | Texto secundario (7.5:1 sobre blanco) |
| `--fs-text-subtle` | `#64748b` | Metadatos (4.8:1 sobre blanco) |

### Estados de negocio
Siempre con texto, nunca solo color. Definidos en `shared/components/status-badge` (agregar ahí cada estado nuevo).

| Tono | Texto / fondo | Estados |
|---|---|---|
| success | `#15803d` / `#dcfce7` | DISPONIBLE, AL_DIA, ACTIVO, PAGADA, RESUELTA, REGISTRADO |
| warning | `#b45309` / `#fef3c7` | ALQUILADO, PARCIAL, PENDIENTE, ABIERTA, EN_PROCESO, EN_REVISION, severidad MEDIA |
| info | `#1d4ed8` / `#dbeafe` | MANTENIMIENTO, LEIDA, PROGRAMADO, POR_RECOGER, severidad BAJA |
| danger | `#b91c1c` / `#fee2e2` | FUERA_DE_SERVICIO, MOROSO, BLOQUEADO, VENCIDA, VENCIDO, severidad ALTA y CRÍTICA |
| neutral | `#475569` / `#f1f5f9` | INACTIVO, ANULADA, CANCELADO, COMPLETADO, DESCARTADA, ANULADO |

## 3. Tipografía
- **Títulos:** Lexend 600 (`--fs-font-heading`).
- **Texto e interfaz:** Source Sans 3 (`--fs-font-body`), cuerpo 16 px, línea 1.5.
- **Escala:** 12 / 14 / 16 / 18 / 24 / 32 px (`--fs-text-xs` … `--fs-text-2xl`).
- **Cifras:** clase `.fs-numeric` (`tabular-nums`) en montos, fechas y columnas numéricas.
- **Iconos:** Material Symbols Outlined (fuente por defecto de `mat-icon`). Nunca emojis.

## 4. Espaciado, forma y elevación
- Escala densa: 4 / 8 / 12 / 16 / 24 / 32 px (`--fs-space-1` … `--fs-space-6`).
- Radios: 6 px controles y botones (`--fs-radius-sm`), 10 px tarjetas y tablas (`--fs-radius-md`).
- Sombras suaves con desplazamiento (`--fs-shadow-sm`, `--fs-shadow-md`). Sin halos de color ni sombras duras.
- Material: densidad `-2`, campos `outline`, botones con `--fs-radius-sm` (no píldoras).

## 5. Patrones
| Patrón | Implementación |
|---|---|
| Encabezado de vista | `fs-page-header` (título, subtítulo, acciones a la derecha) |
| Filtros sobre tablas | contenedor `.fs-toolbar`; búsqueda con debounce de 300 ms |
| Tabla de datos | `.fs-table-wrapper` + `mat-table` a todo el ancho, encabezado en mayúsculas pequeñas, paginación en el servidor, fila vacía con mensaje, barra de progreso al cargar |
| Acciones de fila | menú `more_vert` con `aria-label` que nombra la fila; acciones filtradas con `*fsHasPermission` |
| Formularios | Reactive Forms, `.fs-form-grid` (filas alineadas arriba: un error de dos líneas no estira los campos vecinos), error junto al campo (`controlError`), errores del backend con `applyServerErrors` |
| Confirmación | `ConfirmDialog` (rojo si la acción es destructiva) |
| Feedback | `NotificationService` (snackbar): éxito, error global (0, 403, 429, 5xx) |
| Avisos en página | fondo suave del tono + icono + texto; **sin** borde lateral de color |
| Alta/edición pequeña (marca, modelo, categoría) | `SimpleFormDialog` con lista de campos y función `save` |
| Formulario largo | página propia con secciones `.section.fs-card` (título h2) y acciones al pie; errores del backend por `code` al campo correspondiente |
| Detalle de entidad | enlace "← Volver", `fs-page-header` con acciones, franja de resumen (`.summary`), paneles en rejilla, historial como línea de tiempo |
| Vencimientos | badge `danger` "Vencido dd/mm/aaaa", `warning` "Vence dd/mm/aaaa", texto atenuado si está al día |
| Tarjetas de catálogo | foto 16:10 con categoría superpuesta, nombre en Lexend, specs en una línea, precio en `--fs-success` |
| Texto en mayúsculas (placas, VIN, documentos, licencias) | se transforma mientras se escribe; nunca se rechaza por minúsculas |
| Tabla en móvil | `.fs-table-wrapper.fs-table-responsive`: sin ancho mínimo en ≤ 600 px; la vista oculta columnas secundarias (`.mat-column-x`) y las muestra como líneas bajo la principal (ej. `clients-page`) |
| Ficha con pestañas | `mat-tab-group` sin animación bajo la franja de resumen; cada pestaña visible solo con su permiso y con el conteo en la etiqueta ("Facturas (3)") |
| Aviso de bloqueo | aviso `warning` "No puede alquilar por ahora" con la lista de motivos (estado, deuda, licencia) |
| Campana de notificaciones | `fs-notification-bell` en el header: badge con el número de no leídas (99+), panel de 380 px con las últimas 20 (no leídas con fondo `info-soft` y punto azul), "Marcar todas como leídas" y enlace a la bandeja (solo personal) |
| Notificación en vivo | snackbar con el título; rojo y 8 s si la severidad es ALTA o CRÍTICA |
| Mapa de flota | Leaflet + OSM; marcador circular del color del estado con flecha blanca rotada según rumbo, atenuado y en gris si está "Sin señal" (> 10 min, solo alquilados), contorno azul si está seleccionado; leyenda abajo a la izquierda; lista lateral de 360 px sincronizada (borde izquierdo azul al seleccionar) |
| Indicador "En vivo" | `fs-live-indicator` en el encabezado de toda vista con datos en tiempo real |
| Pendiente según aprobación | `EN_REVISION` (warning, "En revisión") y `POR_RECOGER` (info, "Por recoger") en lugar de PENDIENTE (RN-06-12) |
| Asistente | `mat-stepper` lineal en tarjeta; opciones como botones-tarjeta seleccionables (borde y franja izquierda azul) |
| Acta con cargos | diálogo con vista previa de cargos calculados por el backend (lista + total) antes de confirmar |
| Totales de listado | fila de KPIs (`.kpis`) sobre la tabla con los totales del filtro actual |
| Pagos anulados | fila atenuada y monto tachado |
| Calendario mensual | grilla lunes–domingo con días de relleno atenuados, hoy en círculo azul, eventos como etiquetas con borde izquierdo del color del estado (`shared/forms/calendar.monthGrid`) |
| Advertencia confirmable | aviso `warning` en el diálogo y el botón cambia a "… de todas formas" (ej. mantenimiento sobre un contrato) |
| Cumplimiento (SLA) | badges `CUMPLE` (success), `INCUMPLE` (danger), `SIN_MEDICION` (neutral); umbral con símbolo legible ("≥ 95 %", "≤ 24 horas"); KPI de cumplimiento con barra de progreso fina `success` |
| Vista previa de evaluación | en diálogos que registran una medición, aviso suave verde/rojo que anticipa el resultado antes de guardar (el backend decide) |
| Navegación por mes | chevrons + "Setiembre de 2026" en la `.fs-toolbar`; el mes siguiente al actual queda deshabilitado |
| Tarjetas KPI (dashboard) | tarjeta-enlace con icono + etiqueta, valor en Lexend 2xl, nota en xs; 3 columnas desde 1200 px, 2 en móvil; barra apilada de flota por estado con los colores de los badges; tendencia ↑ verde / ↓ rojo con el % |
| Gráficos | `fs-chart` (Chart.js): una serie principal `--fs-primary`, comparación con `--fs-neutral` punteada (no solo color), relleno 14 %, rejilla horizontal `--fs-border`, sin animación con `prefers-reduced-motion`; debajo, "Ver datos" con la tabla equivalente |
| Barras de ranking | lista con etiqueta, monto y barra fina `--fs-primary` proporcional al total (método de pago, categoría) |
| Antigüedad de deuda | tramos 1–30 `--fs-warning`, 31–60 `--fs-orange`, 61–90 `--fs-danger`, > 90 `--fs-danger-strong`; barra apilada por cliente |
| Rango de reporte | atajos (Últimos 30 días, Este mes, Últimos 3 meses, Este año) como toggles en escritorio y lista en móvil + rango de fechas + agrupación; "Exportar CSV" a la derecha solo con `report.export` |
| Fechas escritas | el datepicker acepta `dd/mm/aaaa` y `dd-mm-aa` (`FsDateAdapter`); fechas imposibles quedan inválidas |

## 6. Accesibilidad (mínimos)
- Contraste ≥ 4.5:1 en texto; foco visible (`outline` azul de 2 px).
- Botones de solo icono con `aria-label`; ítem activo del menú con `aria-current="page"`.
- Objetivos táctiles ≥ 40 px en el menú; tablas con scroll horizontal propio en móvil (la página nunca hace scroll lateral).
- `prefers-reduced-motion` respetado globalmente.

## 7. Responsive
- ≥ 1024 px: sidebar fijo de 248 px.
- < 1024 px: sidebar como drawer (botón de menú en la topbar), se cierra al navegar.
- < 600 px: márgenes de 16 px y el menú de usuario muestra solo el avatar.
