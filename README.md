<p align="center">
  <img src="public/favicon.svg" alt="Logo de ForgeSale" width="96" height="96">
</p>

<h1 align="center">ForgeSale</h1>

<p align="center">
  Tablero de ventas para empresas proveedoras de la minería: carga un Excel de oportunidades y analiza ventas,
  hit rate, ciclos de cierre y pipeline por vendedor, región y faena.<br>
  <strong>Los datos se guardan cifrados solo en el equipo del usuario.</strong>
</p>

<p align="center">
  <a href="https://mattnudev.github.io/forgesales/"><strong>Probar la demo »</strong></a>
</p>

---

![Resumen del tablero con datos de ejemplo](docs/capturas/resumen.jpg)

> La demo usa **datos inventados** (empresas, faenas y vendedores ficticios). Al entrar, define cualquier
> contraseña y pulsa **Cargar datos de ejemplo**. Lo que hagas queda cifrado solo en tu navegador.

## Qué hace

- **Carga de Excel o CSV** (`.xlsx`, `.xls`, `.csv` con `,` o `;`). Reconoce las columnas por nombre, en español o
  inglés. Si falta alguna obligatoria, pide indicar cuál es y recuerda ese mapeo.
- **Comprobación al cargar:** resumen de lo leído (ganadas, perdidas, abiertas), estados no reconocidos y montos
  atípicos, sin bloquear el flujo.
- **Indicadores:** ventas, hit rate por cantidad y por monto, ciclo promedio, eficiencia (USD por día de ciclo) y
  pipeline abierto.
- **Vistas:** resumen, vendedores, regiones, años, clientes/faenas, cruces (mapa de calor), análisis, evolución entre
  cargas y detalle.
- **Historial de cargas:** cada Excel es un "corte" con su fecha; se pueden comparar dos cortes (nuevas, cerradas,
  cambios de monto y de fecha estimada) y marcar una como vigente.
- **Edición con auditoría:** corregir monto, estado, fechas, vendedor, etc. Cada cambio queda registrado con su
  valor anterior y se puede deshacer.
- **Exportar** a Excel e imprimir o guardar como PDF.
- **Tema claro y oscuro.**

## Privacidad y seguridad

ForgeSale nació para un cliente que necesitaba que su información comercial fuera **confidencial**. Por eso no usa
servidores: todo ocurre en el equipo del usuario.

| Aspecto | Cómo se resuelve |
|---|---|
| Almacenamiento | Un único archivo cifrado (en escritorio: `%APPDATA%\forgesale\forgesale.boveda`; en la demo web: el `localStorage` del navegador). |
| Cifrado | **AES-256-GCM** con una clave derivada de la contraseña mediante **PBKDF2-SHA256 (600.000 iteraciones)** y sal aleatoria. IV nuevo en cada guardado. La contraseña nunca se guarda. |
| Integridad | AES-GCM detecta cualquier alteración del archivo. La escritura es atómica (archivo temporal + renombrado) y se conserva la versión anterior. |
| Acceso | Contraseña al abrir, bloqueo manual y automático tras 15 minutos sin uso, y espera progresiva tras 5 intentos fallidos. |
| Respaldos | Exporta e importa archivos `.forgesale` cifrados, que se abren con la misma contraseña. |
| Red | La app no hace ninguna llamada a internet. |
| Electron | `sandbox`, `contextIsolation`, sin Node en la ventana, protocolo propio `app://` con CSP estricta, sin navegación externa ni permisos del sistema, e IPC con validación de origen. |

Si se olvida la contraseña, **los datos no se pueden recuperar**: es la consecuencia directa de no tener servidor.
Por eso la app insiste en guardar respaldos.

## Capturas

| Inicio de sesión | Evolución entre cortes |
|---|---|
| ![Pantalla de contraseña](docs/capturas/acceso.jpg) | ![Evolución del pipeline y las ventas](docs/capturas/evolucion.jpg) |

| Clientes (tema claro) |
|---|
| ![Indicadores por cliente en tema claro](docs/capturas/clientes-claro.jpg) |

## Tecnología

- **React 19 + TypeScript**, empaquetado con **Vite**.
- **Electron** para la app de escritorio de Windows (instalador NSIS con `electron-builder`).
- **SheetJS (xlsx)** para leer Excel y CSV.
- **Web Crypto API** para el cifrado; sin librerías criptográficas externas.
- Gráficos en **SVG propio**, sin librerías de gráficos.
- **Vitest + Testing Library** para los tests.

## Arquitectura

```
┌──────────────────────── Ventana (React, sin Node) ────────────────────────┐
│  Pantallas: acceso · carga de Excel · tablero · edición · respaldo        │
│        │                                                                  │
│  cargasService  ──►  bóveda (datos en memoria mientras está abierta)      │
│                        │  cada cambio → cifrar (AES-256-GCM) → guardar    │
└────────────────────────┼──────────────────────────────────────────────────┘
                         │ window.forgesale (preload, solo 4 funciones)
┌────────────────────────▼──────── Proceso principal (Electron) ────────────┐
│  leer/escribir forgesale.boveda · exportar/importar respaldo (diálogos)   │
└───────────────────────────────────────────────────────────────────────────┘
```

En el navegador (la demo), la misma bóveda usa `localStorage` en lugar del archivo.

```
src/
├── features/
│   ├── auth/        Crear contraseña, desbloquear, restaurar respaldo, bloqueo por inactividad
│   ├── cargas/      Subir Excel, historial de cargas, edición y auditoría
│   ├── dashboard/   Estado global y páginas del tablero
│   ├── filters/     Filtros por año, vendedor, región y cliente
│   └── tabs/        Navegación entre vistas
├── shared/
│   ├── lib/         Lector de Excel, cálculos, gráficos SVG, cifrado, bóveda, datos de ejemplo
│   ├── components/  Header y logo
│   └── types/       Tipos de datos
└── styles/          Tema claro/oscuro (variables CSS)
electron/            Proceso principal y preload de la app de escritorio
docs/                Capturas y el prototipo HTML original
```

## Formato del Excel

La primera fila debe tener los encabezados. Se reconocen variantes en español e inglés (por ejemplo `Monto`,
`Monto USD` o `Amount`).

| Campo | Obligatorio | Ejemplo |
|---|---|---|
| Monto (USD) | Sí | `125000` · `125.000` · `125,000.50` |
| Estado | Sí | `Ganada`, `Perdida`, `Abierta` (y equivalentes como *Won*, *Lost*, *Open*) |
| Vendedor | Sí | `Camila Rojas` |
| Fecha de creación | Sí | `2026-03-15` · `15-03-2026` · fecha de Excel |
| Oportunidad, Empresa, Cliente/faena, Región, Tipo de venta, Etapa | No | |
| Fecha de cierre, Fecha de cierre estimada, Días de ciclo, Calidad del dato | No | |

## Ejecutar el proyecto

Requisitos: **Node.js 22** o superior.

```bash
npm install
npm run dev          # versión web en http://localhost:5173
npm test             # tests
npm run build        # compilación de la versión web
```

App de escritorio (Windows):

```bash
npm run escritorio   # compila y abre la app con Electron
npm run dist:win     # genera el instalador en release/
```

Demo con datos de ejemplo (como en GitHub Pages):

```bash
VITE_DEMO=1 npm run dev
```

## Historia del proyecto

1. **Prototipo** en un único HTML con datos de prueba: [`docs/prototipo.html`](docs/prototipo.html).
2. **Versión web** con React, autenticación y base de datos en la nube.
3. **Versión de escritorio** actual: el cliente pidió confidencialidad total, así que se eliminó el servidor y los
   datos pasaron a guardarse cifrados en el propio equipo. La versión web se mantiene para la demo.

Este repositorio no contiene datos reales de ningún cliente.

## Autoría

Desarrollado por **[Mattnudev](https://github.com/Mattnudev)**. El nombre **ForgeSale** y su logo (una picota de
minería fusionada con un rombo tallado como gema) son de autoría propia.
