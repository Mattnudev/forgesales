/**
 * Proceso principal de ForgeSale escritorio.
 * Sirve la app desde dist/ con el protocolo app:// (con CSP estricta), sin Node en la ventana,
 * y guarda la bóveda cifrada en la carpeta de datos del usuario. Nada sale a internet.
 */
const { app, BrowserWindow, dialog, ipcMain, Menu, net, protocol, session } = require('electron');
const fs = require('node:fs/promises');
const path = require('node:path');
const { pathToFileURL } = require('node:url');

const ESQUEMA = 'app';
const ORIGEN = `${ESQUEMA}://forgesale`;
const DIST = path.join(__dirname, '..', 'dist');
/** Solo para desarrollo: URL del servidor de Vite (npm run escritorio:dev). */
const URL_DEV = app.isPackaged ? null : process.env.FORGESALE_DEV_URL || null;
const MAX_BYTES = 200 * 1024 * 1024;
const CSP = [
  "default-src 'self'",
  "script-src 'self'",
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob:",
  "font-src 'self' data:",
  "connect-src 'self'",
  "object-src 'none'",
  "base-uri 'none'",
  "form-action 'none'",
  "frame-ancestors 'none'",
].join('; ');

protocol.registerSchemesAsPrivileged([
  { scheme: ESQUEMA, privileges: { standard: true, secure: true, supportFetchAPI: true } },
]);

if (!app.requestSingleInstanceLock()) app.quit();

const archivoBoveda = () => path.join(app.getPath('userData'), 'forgesale.boveda');

/** Escribe sin dejar archivos a medias: primero a .tmp y luego renombra. Conserva la versión previa. */
async function escribirAtomico(destino, texto) {
  const tmp = `${destino}.tmp`;
  await fs.writeFile(tmp, texto, { encoding: 'utf8', mode: 0o600 });
  await fs.copyFile(destino, `${destino}.anterior`).catch(() => undefined);
  await fs.rename(tmp, destino);
}

function textoValido(texto) {
  return typeof texto === 'string' && texto.length > 0 && texto.length <= MAX_BYTES;
}

/** Solo responde a la propia app (no a contenido de otro origen). */
function remitenteValido(evento) {
  const url = evento.senderFrame?.url ?? '';
  return url.startsWith(`${ORIGEN}/`) || (URL_DEV !== null && url.startsWith(URL_DEV));
}

function manejar(canal, fn) {
  ipcMain.handle(canal, (evento, ...args) => {
    if (!remitenteValido(evento)) throw new Error('Origen no permitido.');
    return fn(evento, ...args);
  });
}

function nombreSeguro(nombre) {
  const limpio = String(nombre ?? '').replace(/[<>:"/\\|?*\x00-\x1f]/g, '').trim();
  return limpio.endsWith('.forgesale') ? limpio : 'ForgeSale respaldo.forgesale';
}

function registrarIpc() {
  manejar('boveda:leer', async () => {
    try {
      return await fs.readFile(archivoBoveda(), 'utf8');
    } catch (err) {
      if (err.code === 'ENOENT') return null;
      throw err;
    }
  });

  manejar('boveda:escribir', async (_e, texto) => {
    if (!textoValido(texto)) throw new Error('Datos inválidos.');
    await fs.mkdir(app.getPath('userData'), { recursive: true });
    await escribirAtomico(archivoBoveda(), texto);
  });

  manejar('respaldo:exportar', async (evento, texto, nombre) => {
    if (!textoValido(texto)) throw new Error('Respaldo inválido.');
    const ventana = BrowserWindow.fromWebContents(evento.sender);
    const { canceled, filePath } = await dialog.showSaveDialog(ventana, {
      title: 'Guardar respaldo cifrado',
      defaultPath: path.join(app.getPath('documents'), nombreSeguro(nombre)),
      filters: [{ name: 'Respaldo de ForgeSale', extensions: ['forgesale'] }],
    });
    if (canceled || !filePath) return false;
    await escribirAtomico(filePath, texto);
    return true;
  });

  manejar('respaldo:importar', async evento => {
    const ventana = BrowserWindow.fromWebContents(evento.sender);
    const { canceled, filePaths } = await dialog.showOpenDialog(ventana, {
      title: 'Abrir respaldo de ForgeSale',
      properties: ['openFile'],
      filters: [{ name: 'Respaldo de ForgeSale', extensions: ['forgesale'] }],
    });
    if (canceled || !filePaths[0]) return null;
    const { size } = await fs.stat(filePaths[0]);
    if (size > MAX_BYTES) throw new Error('El archivo es demasiado grande para ser un respaldo de ForgeSale.');
    return fs.readFile(filePaths[0], 'utf8');
  });
}

/** Sirve dist/ por app:// con CSP; rechaza rutas fuera de dist/. */
function registrarProtocolo() {
  protocol.handle(ESQUEMA, async req => {
    const { pathname } = new URL(req.url);
    const relativo = decodeURIComponent(pathname === '/' ? '/index.html' : pathname);
    const archivo = path.normalize(path.join(DIST, relativo));
    if (!archivo.startsWith(DIST + path.sep)) return new Response('No encontrado', { status: 404 });
    const resp = await net.fetch(pathToFileURL(archivo).toString());
    const headers = new Headers(resp.headers);
    headers.set('Content-Security-Policy', CSP);
    headers.set('X-Content-Type-Options', 'nosniff');
    return new Response(resp.body, { status: resp.status, headers });
  });
}

function crearVentana() {
  const ventana = new BrowserWindow({
    width: 1400,
    height: 900,
    minWidth: 1000,
    minHeight: 680,
    show: false,
    title: 'ForgeSale',
    backgroundColor: '#17110d',
    autoHideMenuBar: true,
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      contextIsolation: true,
      sandbox: true,
      nodeIntegration: false,
      webSecurity: true,
      spellcheck: false,
      devTools: !app.isPackaged,
    },
  });
  ventana.once('ready-to-show', () => ventana.show());
  ventana.loadURL(URL_DEV ?? `${ORIGEN}/index.html`);
  return ventana;
}

app.on('web-contents-created', (_e, contenidos) => {
  // Ningún enlace abre ventanas nuevas ni navega fuera de la app
  contenidos.setWindowOpenHandler(() => ({ action: 'deny' }));
  contenidos.on('will-navigate', (evento, url) => {
    const propio = url.startsWith(`${ORIGEN}/`) || (URL_DEV !== null && url.startsWith(URL_DEV));
    if (!propio) evento.preventDefault();
  });
});

app.on('second-instance', () => {
  const [ventana] = BrowserWindow.getAllWindows();
  if (ventana) {
    if (ventana.isMinimized()) ventana.restore();
    ventana.focus();
  }
});

app.whenReady().then(() => {
  // Sin cámara, micrófono, ubicación, notificaciones, etc.
  session.defaultSession.setPermissionRequestHandler((_wc, _permiso, responder) => responder(false));
  if (app.isPackaged) Menu.setApplicationMenu(null);
  registrarProtocolo();
  registrarIpc();
  crearVentana();
});

app.on('window-all-closed', () => app.quit());
