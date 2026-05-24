// Captura de Capas del Lienzo
const bgCanvas = document.getElementById('bgCanvas');
const bgCtx = bgCanvas.getContext('2d');
const paintCanvas = document.getElementById('paintCanvas');
const ctx = paintCanvas.getContext('2d');

// Elementos de Control
const colorPicker = document.getElementById('colorPicker');
const lineWidth = document.getElementById('lineWidth');
const brushPreview = document.getElementById('brushPreview');
const clearBtn = document.getElementById('clearBtn');
const themeBtn = document.getElementById('themeBtn');
const downloadBtn = document.getElementById('downloadBtn');
const undoBtn = document.getElementById('undoBtn');
const redoBtn = document.getElementById('redoBtn');

const brushBtn = document.getElementById('brushBtn');
const airbrushBtn = document.getElementById('airbrushBtn');
const lineBtn = document.getElementById('lineBtn');
const eyedropperBtn = document.getElementById('eyedropperBtn');
const eraserBtn = document.getElementById('eraserBtn');

// Variables de Estado de Ingeniería Gráfica
let dibujoActivo = false;
let modoActual = 'pincel'; 
let modoOscuro = false;
let inicioX = 0, inicioY = 0;
let instantaneaLienzo;

// Historial no volátil para Deshacer/Rehacer
let historialDeshacer = [];
let historialRehacer = [];
const LIMITE_HISTORIAL = 20;

// Ajuste adaptativo inteligente de resolución de pantalla
function configurarTamañoPantalla() {
  // Guardamos dibujo actual para que si el usuario gira el teléfono de lado, no pierda su progreso
  let dibujoGuardado = null;
  if(paintCanvas.width > 0 && paintCanvas.height > 0) {
    dibujoGuardado = ctx.getImageData(0, 0, paintCanvas.width, paintCanvas.height);
  }

  bgCanvas.width = window.innerWidth;
  bgCanvas.height = window.innerHeight;
  paintCanvas.width = window.innerWidth;
  paintCanvas.height = window.innerHeight;
  
  if(dibujoGuardado) {
    ctx.putImageData(dibujoGuardado, 0, 0);
  } else {
    guardarEstadoHistorial();
  }
  actualizarPreviewPincel();
}

function actualizarPreviewPincel() {
  const t = lineWidth.value;
  brushPreview.style.width = `${t}px`;
  brushPreview.style.height = `${t}px`;
  
  if (modoActual === 'borrador') {
    brushPreview.style.backgroundColor = '#9ca3af';
  } else if (modoActual === 'pipeta') {
    brushPreview.style.backgroundColor = '#2563eb';
  } else {
    brushPreview.style.backgroundColor = colorPicker.value;
  }
}

// Orquestador de Herramientas (Barra activa)
const herramientas = [
  { btn: brushBtn, modo: 'pincel' },
  { btn: airbrushBtn, modo: 'aerografo' },
  { btn: lineBtn, modo: 'linea' },
  { btn: eyedropperBtn, modo: 'pipeta' },
  { btn: eraserBtn, modo: 'borrador' }
];

herramientas.forEach(h => {
  h.btn.addEventListener('click', () => {
    modoActual = h.modo;
    herramientas.forEach(x => x.btn.classList.remove('active'));
    h.btn.classList.add('active');
    actualizarPreviewPincel();
  });
});

colorPicker.addEventListener('input', actualizarPreviewPincel);
lineWidth.addEventListener('input', actualizarPreviewPincel);

// --- MOTOR DE DESHACER / REHACER ---
function guardarEstadoHistorial() {
  if (historialDeshacer.length >= LIMITE_HISTORIAL) {
    historialDeshacer.shift();
  }
  historialDeshacer.push(ctx.getImageData(0, 0, paintCanvas.width, paintCanvas.height));
  historialRehacer = []; 
}

undoBtn.addEventListener('click', () => {
  if (historialDeshacer.length > 1) {
    const estadoActual = historialDeshacer.pop();
    historialRehacer.push(estadoActual);
    const estadoAnterior = historialDeshacer[historialDeshacer.length - 1];
    ctx.putImageData(estadoAnterior, 0, 0);
  }
});

redoBtn.addEventListener('click', () => {
  if (historialRehacer.length > 0) {
    const proximoEstado = historialRehacer.pop();
    historialDeshacer.push(proximoEstado);
    ctx.putImageData(proximoEstado, 0, 0);
  }
});

// --- CAPTURA DE COORDENADAS HÍBRIDAS (MOUSE + PANTALLA TÁCTIL) ---
function obtenerCoordenadasInalámbricas(e) {
  let x, y;
  if (e.touches && e.touches.length > 0) {
    // Lectura del digitalizador táctil móvil
    x = e.touches[0].clientX;
    y = e.touches[0].clientY;
  } else {
    // Lectura de punteros físicos de escritorio (PC)
    x = e.clientX;
    y = e.clientY;
  }
  return { x, y };
}

function empezarDibujo(e) {
  const coords = obtenerCoordenadasInalámbricas(e);
  
  // MODO PIPETA (MÓVIL)
  if (modoActual === 'pipeta') {
    const datosPixel = ctx.getImageData(coords.x, coords.y, 1, 1).data;
    if(datosPixel[3] > 0) {
      const hex = "#" + ("000000" + ((datosPixel[0] << 16) | (datosPixel[1] << 8) | datosPixel[2]).toString(16)).slice(-6);
      colorPicker.value = hex;
    } else {
      colorPicker.value = modoOscuro ? "#1a1a1e" : "#ffffff";
    }
    brushBtn.click(); // Vuelve al pincel automáticamente
    return;
  }

  dibujoActivo = true;
  inicioX = coords.x;
  inicioY = coords.y;

  ctx.beginPath();
  ctx.moveTo(inicioX, inicioY);
  instantaneaLienzo = ctx.getImageData(0, 0, paintCanvas.width, paintCanvas.height);
}

function dibujar(e) {
  if (!dibujoActivo) return;
  
  // Línea fundamental: Evita que Android o iOS intenten arrastrar o refrescar la web al pasar el dedo
  if (e.cancelable) e.preventDefault();

  const coords = obtenerCoordenadasInalámbricas(e);

  ctx.lineWidth = lineWidth.value;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  if (modoActual === 'borrador') {
    ctx.globalCompositeOperation = 'destination-out';
  } else {
    ctx.globalCompositeOperation = 'source-over';
    ctx.strokeStyle = colorPicker.value;
    ctx.fillStyle = colorPicker.value;
  }

  if (modoActual === 'linea') {
    ctx.putImageData(instantaneaLienzo, 0, 0);
    ctx.beginPath();
    ctx.moveTo(inicioX, inicioY);
    ctx.lineTo(coords.x, coords.y);
    ctx.stroke();
  } 
  else if (modoActual === 'aerografo') {
    const radio = ctx.lineWidth * 1.5;
    const gotas = 25; // Rendimiento balanceado para que los procesadores móviles no se calienten
    for (let i = 0; i < gotas; i++) {
      const angulo = Math.random() * Math.PI * 2;
      const distancia = Math.random() * radio;
      ctx.fillRect(coords.x + Math.cos(angulo) * distancia, coords.y + Math.sin(angulo) * distancia, 1.2, 1.2);
    }
  } 
  else {
    ctx.lineTo(coords.x, coords.y);
    ctx.stroke();
  }
}

function terminarDibujo() {
  if (dibujoActivo) {
    dibujoActivo = false;
    guardarEstadoHistorial();
  }
}

// Vinculación de Eventos Táctiles (Prioridad en Smartphones)
paintCanvas.addEventListener('touchstart', empezarDibujo, { passive: false });
paintCanvas.addEventListener('touchmove', dibujar, { passive: false });
paintCanvas.addEventListener('touchend', terminarDibujo);

// Vinculación de Eventos Mecánicos (Soporte Extra por si se abre en PC)
paintCanvas.addEventListener('mousedown', empezarDibujo);
paintCanvas.addEventListener('mousemove', dibujar);
paintCanvas.addEventListener('mouseup', terminarDibujo);
paintCanvas.addEventListener('mouseleave', terminarDibujo);

// Modo Oscuro Inteligente
themeBtn.addEventListener('click', () => {
  modoOscuro = !modoOscuro;
  if (modoOscuro) {
    bgCanvas.classList.add('dark-mode');
    themeBtn.textContent = '☀️';
    if (colorPicker.value === '#000000') colorPicker.value = '#ffffff';
  } else {
    bgCanvas.classList.remove('dark-mode');
    themeBtn.textContent = '🌙';
    if (colorPicker.value === '#ffffff') colorPicker.value = '#000000';
  }
  actualizarPreviewPincel();
});

// Botón Limpiar
clearBtn.addEventListener('click', () => {
  ctx.clearRect(0, 0, paintCanvas.width, paintCanvas.height);
  guardarEstadoHistorial();
});

// Descargar dibujo mezclado con el fondo (Compatible con descargas móviles de Chrome y Safari)
downloadBtn.addEventListener('click', () => {
  const canvasFusionado = document.createElement('canvas');
  canvasFusionado.width = paintCanvas.width;
  canvasFusionado.height = paintCanvas.height;
  const ctxFusion = canvasFusionado.getContext('2d');
  
  ctxFusion.fillStyle = modoOscuro ? '#1a1a1e' : '#ffffff';
  ctxFusion.fillRect(0, 0, canvasFusionado.width, canvasFusionado.height);
  ctxFusion.drawImage(paintCanvas, 0, 0);
  
  const enlace = document.createElement('a');
  enlace.download = 'mi-obra-movil.png';
  enlace.href = canvasFusionado.toDataURL('image/png');
  enlace.click();
});

// Manejo del ciclo de vida de la pantalla
window.addEventListener('resize', configurarTamañoPantalla);
window.addEventListener('orientationchange', configurarTamañoPantalla); // Detecta cuando giran el celular
window.addEventListener('DOMContentLoaded', configurarTamañoPantalla);