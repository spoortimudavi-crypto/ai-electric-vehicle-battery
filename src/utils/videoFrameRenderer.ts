import {
  getSceneAtTime,
  getTelemetryAtTime,
  HARDWARE_NODES,
  TOTAL_DURATION_SEC,
  VIDEO_ASSETS,
} from '../data/videoTimeline';

export interface LoadedVideoAssets {
  evRoad: HTMLImageElement | null;
  batteryPack: HTMLImageElement | null;
  ecePrototype: HTMLImageElement | null;
  cellOverheating: HTMLImageElement | null;
  iotMobileAlert: HTMLImageElement | null;
}

function loadImage(src: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

export async function preloadVideoAssets(): Promise<LoadedVideoAssets> {
  const [evRoad, batteryPack, ecePrototype, cellOverheating, iotMobileAlert] = await Promise.all([
    loadImage(VIDEO_ASSETS.evRoad),
    loadImage(VIDEO_ASSETS.batteryPack),
    loadImage(VIDEO_ASSETS.ecePrototype),
    loadImage(VIDEO_ASSETS.cellOverheating),
    loadImage(VIDEO_ASSETS.iotMobileAlert),
  ]);
  return { evRoad, batteryPack, ecePrototype, cellOverheating, iotMobileAlert };
}

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

function easeOutCubic(t: number): number {
  const c = clamp(t, 0, 1);
  return 1 - Math.pow(1 - c, 3);
}

function easeInOutCubic(t: number): number {
  const c = clamp(t, 0, 1);
  return c < 0.5 ? 4 * c * c * c : 1 - Math.pow(-2 * c + 2, 3) / 2;
}

function roundRectPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.lineTo(x + w - radius, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + radius);
  ctx.lineTo(x + w, y + h - radius);
  ctx.quadraticCurveTo(x + w, y + h, x + w - radius, y + h);
  ctx.lineTo(x + radius, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - radius);
  ctx.lineTo(x, y + radius);
  ctx.quadraticCurveTo(x, y, x + radius, y);
  ctx.closePath();
}

/**
 * Draws an image covering the target rectangle with smooth Ken Burns zoom/pan.
 */
function drawCoverImage(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement | null,
  x: number,
  y: number,
  w: number,
  h: number,
  scale = 1,
  panX = 0,
  panY = 0,
  alpha = 1
) {
  if (alpha <= 0.005) return;
  ctx.save();
  ctx.globalAlpha = clamp(alpha, 0, 1);
  ctx.beginPath();
  ctx.rect(x, y, w, h);
  ctx.clip();

  if (!img) {
    const grad = ctx.createLinearGradient(x, y, x + w, y + h);
    grad.addColorStop(0, '#070D19');
    grad.addColorStop(1, '#0D1B33');
    ctx.fillStyle = grad;
    ctx.fillRect(x, y, w, h);
    ctx.restore();
    return;
  }

  const imgRatio = img.width / img.height;
  const boxRatio = w / h;
  let drawW = w;
  let drawH = h;
  if (imgRatio > boxRatio) {
    drawH = h * scale;
    drawW = drawH * imgRatio;
  } else {
    drawW = w * scale;
    drawH = drawW / imgRatio;
  }

  const dx = x + (w - drawW) / 2 + panX * w;
  const dy = y + (h - drawH) / 2 + panY * h;
  ctx.drawImage(img, dx, dy, drawW, drawH);
  ctx.restore();
}

function drawTechGrid(ctx: CanvasRenderingContext2D, w: number, h: number, alpha = 0.08) {
  ctx.save();
  ctx.strokeStyle = `rgba(56, 189, 248, ${alpha})`;
  ctx.lineWidth = 1;
  const step = 80;
  for (let gx = step; gx < w; gx += step) {
    ctx.beginPath();
    ctx.moveTo(gx, 0);
    ctx.lineTo(gx, h);
    ctx.stroke();
  }
  for (let gy = step; gy < h; gy += step) {
    ctx.beginPath();
    ctx.moveTo(0, gy);
    ctx.lineTo(w, gy);
    ctx.stroke();
  }
  ctx.restore();
}

function drawTopSceneChrome(
  ctx: CanvasRenderingContext2D,
  w: number,
  timeSec: number,
  sceneTitle: string,
  stateLabel: string,
  stateColor: string
) {
  ctx.save();
  // Subtle top bar scrim
  const topGrad = ctx.createLinearGradient(0, 0, 0, 110);
  topGrad.addColorStop(0, 'rgba(4, 7, 13, 0.88)');
  topGrad.addColorStop(1, 'rgba(4, 7, 13, 0)');
  ctx.fillStyle = topGrad;
  ctx.fillRect(0, 0, w, 110);

  // Left: Scene Identifier
  ctx.fillStyle = '#38BDF8';
  ctx.font = '600 18px "JetBrains Mono", monospace';
  ctx.textBaseline = 'middle';
  ctx.fillText(sceneTitle.toUpperCase(), 56, 44);

  // Center subtle divider line
  ctx.strokeStyle = 'rgba(148, 163, 184, 0.25)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(56, 68);
  ctx.lineTo(w - 56, 68);
  ctx.stroke();

  // Right: System state + live timecode
  ctx.textAlign = 'right';
  ctx.fillStyle = stateColor;
  ctx.font = '600 18px "JetBrains Mono", monospace';
  const tc = `${timeSec.toFixed(1).padStart(4, '0')}s / ${TOTAL_DURATION_SEC.toFixed(0)}s`;
  ctx.fillText(`${stateLabel}   ·   ${tc}`, w - 56, 44);
  ctx.restore();
}

function drawScene1(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  t: number,
  assets: LoadedVideoAssets
) {
  // 0 - 10s: EV road (0-5s) -> zoom crossfade into EV battery pack (4.2-10s)
  const crossfade = clamp((t - 4.0) / 1.5, 0, 1);
  const roadScale = 1.0 + (t / 6) * 0.14;
  const roadPanX = -0.02 * easeInOutCubic(t / 5.5);

  if (crossfade < 1) {
    drawCoverImage(ctx, assets.evRoad, 0, 0, w, h, roadScale, roadPanX, 0, 1 - crossfade);
  }

  if (crossfade > 0) {
    const packScale = 1.12 - easeOutCubic((t - 4.0) / 6.0) * 0.08;
    const packPanY = -0.02 + ((t - 4.0) / 6.0) * 0.02;
    drawCoverImage(ctx, assets.batteryPack, 0, 0, w, h, packScale, 0, packPanY, crossfade);
  }

  // Dark blue cinematic vignette scrim
  const scrim = ctx.createLinearGradient(0, 0, 0, h);
  scrim.addColorStop(0, 'rgba(4, 8, 18, 0.55)');
  scrim.addColorStop(0.5, 'rgba(4, 8, 18, 0.28)');
  scrim.addColorStop(1, 'rgba(4, 8, 18, 0.90)');
  ctx.fillStyle = scrim;
  ctx.fillRect(0, 0, w, h);

  drawTechGrid(ctx, w, h, 0.05);

  // Subtle diagnostic scan bar sweeping across battery pack in second half
  if (t >= 4.2) {
    const scanProg = ((t - 4.2) * 0.42) % 1;
    const scanY = scanProg * h;
    const scanGrad = ctx.createLinearGradient(0, scanY - 70, 0, scanY + 70);
    scanGrad.addColorStop(0, 'rgba(6, 182, 212, 0)');
    scanGrad.addColorStop(0.5, 'rgba(56, 189, 248, 0.22)');
    scanGrad.addColorStop(1, 'rgba(6, 182, 212, 0)');
    ctx.fillStyle = scanGrad;
    ctx.fillRect(0, scanY - 70, w, 140);

    ctx.strokeStyle = 'rgba(56, 189, 248, 0.65)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, scanY);
    ctx.lineTo(w, scanY);
    ctx.stroke();

    // Cell telemetry lock boxes over battery pack
    const boxAlpha = easeOutCubic((t - 5.0) / 1.2) * 0.85;
    ctx.save();
    ctx.globalAlpha = boxAlpha;
    const cells = [
      { x: 580, y: 390, label: 'MODULE A · 31.2 °C' },
      { x: 960, y: 310, label: 'CELL ARRAY 21700 · 400V BUS' },
      { x: 1210, y: 500, label: 'HV INTERCONNECT · NOMINAL' },
    ];
    cells.forEach((c) => {
      ctx.strokeStyle = '#38BDF8';
      ctx.lineWidth = 2;
      ctx.strokeRect(c.x - 16, c.y - 16, 32, 32);
      ctx.fillStyle = 'rgba(8, 15, 30, 0.82)';
      roundRectPath(ctx, c.x + 24, c.y - 18, 300, 36, 4);
      ctx.fill();
      ctx.strokeStyle = 'rgba(56, 189, 248, 0.45)';
      ctx.stroke();
      ctx.fillStyle = '#E0F2FE';
      ctx.font = '600 15px "JetBrains Mono", monospace';
      ctx.textBaseline = 'middle';
      ctx.fillText(c.label, c.x + 36, c.y);
    });
    ctx.restore();
  }

  // Main Title Card Overlay (appears crisply at 0.8s, stays crisp through 10s)
  const titleAlpha = easeOutCubic(t / 1.1);
  ctx.save();
  ctx.globalAlpha = titleAlpha;

  const panelY = h - 300;
  ctx.fillStyle = 'rgba(5, 10, 22, 0.78)';
  roundRectPath(ctx, 56, panelY, w - 112, 220, 10);
  ctx.fill();
  ctx.strokeStyle = 'rgba(56, 189, 248, 0.35)';
  ctx.lineWidth = 1.5;
  ctx.stroke();

  ctx.fillStyle = '#38BDF8';
  ctx.font = '600 20px "JetBrains Mono", monospace';
  ctx.textBaseline = 'top';
  ctx.fillText('ECE ENGINEERING PROTOTYPE DEMONSTRATION', 96, panelY + 34);

  ctx.fillStyle = '#F8FAFC';
  ctx.font = '700 54px "Chakra Petch", sans-serif';
  ctx.fillText('AI-Powered EV Battery Safety Monitoring', 96, panelY + 72);

  ctx.fillStyle = '#94A3B8';
  ctx.font = '500 24px "Plus Jakarta Sans", sans-serif';
  ctx.fillText(
    'AI Electric Vehicle Battery Safety & Thermal Anomaly Monitoring System',
    96,
    panelY + 148
  );
  ctx.restore();
}

function drawScene2(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  t: number,
  assets: LoadedVideoAssets
) {
  const localT = t - 10; // 0 to 10s
  const scale = 1.02 + easeInOutCubic(localT / 10) * 0.06;
  const panX = 0.015 - (localT / 10) * 0.03;

  drawCoverImage(ctx, assets.ecePrototype, 0, 0, w, h, scale, panX, 0, 1);

  // Subtle dark slate overlay for callout contrast
  const scrim = ctx.createRadialGradient(w * 0.5, h * 0.5, 220, w * 0.5, h * 0.5, w * 0.75);
  scrim.addColorStop(0, 'rgba(4, 7, 15, 0.14)');
  scrim.addColorStop(1, 'rgba(4, 7, 15, 0.72)');
  ctx.fillStyle = scrim;
  ctx.fillRect(0, 0, w, h);

  // Signal flow pulses from sensors -> ESP32 -> IoT
  const espX = (73 / 100) * w;
  const espY = (50 / 100) * h;

  HARDWARE_NODES.forEach((node, idx) => {
    const appearAt = idx * 1.15 + 0.35;
    const prog = clamp((localT - appearAt) / 0.65, 0, 1);
    if (prog <= 0) return;

    const ax = (node.anchorX / 100) * w;
    const ay = (node.anchorY / 100) * h;
    const lx = (node.labelX / 100) * w;
    const ly = (node.labelY / 100) * h;

    ctx.save();
    ctx.globalAlpha = easeOutCubic(prog);

    // Subtle bus pulse towards ESP32 if it's a sensor
    if (node.id !== 'esp32') {
      const pulsePhase = ((localT * 0.9 + idx * 0.23) % 1);
      const px = ax + (espX - ax) * pulsePhase;
      const py = ay + (espY - ay) * pulsePhase;
      ctx.fillStyle = 'rgba(56, 189, 248, 0.75)';
      ctx.beginPath();
      ctx.arc(px, py, 4.5, 0, Math.PI * 2);
      ctx.fill();
    }

    // Callout leader line
    const boxW = 390;
    const boxH = 82;
    const anchorToX = lx + boxW / 2;
    const anchorToY = ly > h / 2 ? ly : ly + boxH;

    ctx.strokeStyle = '#38BDF8';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(ax, ay);
    ctx.lineTo(anchorToX, anchorToY);
    ctx.stroke();

    // Target node dot
    ctx.fillStyle = '#06B6D4';
    ctx.beginPath();
    ctx.arc(ax, ay, 7, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#E0F2FE';
    ctx.lineWidth = 2;
    ctx.stroke();

    // Hardware Callout Card
    ctx.fillStyle = 'rgba(7, 13, 27, 0.90)';
    roundRectPath(ctx, lx, ly, boxW, boxH, 6);
    ctx.fill();
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.55)';
    ctx.lineWidth = 1.5;
    ctx.stroke();

    ctx.fillStyle = '#F8FAFC';
    ctx.font = '700 22px "Chakra Petch", sans-serif';
    ctx.textBaseline = 'top';
    ctx.fillText(node.name, lx + 18, ly + 14);

    ctx.fillStyle = '#38BDF8';
    ctx.font = '500 15px "JetBrains Mono", monospace';
    ctx.fillText(`${node.partNumber} · ${node.interfaceBus}`, lx + 18, ly + 46);

    ctx.restore();
  });
}

function drawScene3(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  t: number,
  assets: LoadedVideoAssets
) {
  const localT = t - 20; // 0 to 10s
  const snap = getTelemetryAtTime(t);

  // Dark background
  ctx.fillStyle = '#040812';
  ctx.fillRect(0, 0, w, h);
  drawTechGrid(ctx, w, h, 0.06);

  // Left Side: Hardware Bench Live Feed (40% width)
  const feedX = 56;
  const feedY = 104;
  const feedW = 700;
  const feedH = h - 160;

  drawCoverImage(ctx, assets.ecePrototype, feedX, feedY, feedW, feedH, 1.15 + localT * 0.008, -0.04, 0, 1);

  ctx.strokeStyle = 'rgba(56, 189, 248, 0.4)';
  ctx.lineWidth = 2;
  ctx.strokeRect(feedX, feedY, feedW, feedH);

  // Live Feed Scrim Header
  ctx.fillStyle = 'rgba(4, 8, 18, 0.85)';
  ctx.fillRect(feedX, feedY, feedW, 56);
  ctx.fillStyle = '#38BDF8';
  ctx.font = '600 18px "JetBrains Mono", monospace';
  ctx.textBaseline = 'middle';
  ctx.fillText('LIVE BENCH FEED  ·  ESP32 TELEMETRY @ 100 Hz', feedX + 20, feedY + 28);

  // Bottom readout on hardware feed
  ctx.fillStyle = 'rgba(4, 8, 18, 0.88)';
  ctx.fillRect(feedX, feedY + feedH - 96, feedW, 96);
  ctx.fillStyle = '#E2E8F0';
  ctx.font = '600 20px "Plus Jakarta Sans", sans-serif';
  ctx.fillText('Continuous Sensor Acquisition Active', feedX + 20, feedY + feedH - 60);
  ctx.fillStyle = '#94A3B8';
  ctx.font = '500 16px "JetBrains Mono", monospace';
  ctx.fillText('BUS: I2C 400kHz + 1-Wire  ·  MQTT PACKET STREAM: OK', feedX + 20, feedY + feedH - 28);

  // Right Side: Real-Time Computer Monitoring Dashboard
  const dashX = feedX + feedW + 32;
  const dashY = 104;
  const dashW = w - dashX - 56;
  const dashH = h - 160;

  ctx.fillStyle = '#091224';
  roundRectPath(ctx, dashX, dashY, dashW, dashH, 8);
  ctx.fill();
  ctx.strokeStyle = '#1E3252';
  ctx.lineWidth = 1.5;
  ctx.stroke();

  // Dashboard Header
  ctx.fillStyle = '#F8FAFC';
  ctx.font = '700 28px "Chakra Petch", sans-serif';
  ctx.textBaseline = 'top';
  ctx.fillText('EV Battery Real-Time Diagnostic Dashboard', dashX + 28, dashY + 24);

  ctx.fillStyle = '#34D399';
  ctx.font = '600 17px "JetBrains Mono", monospace';
  ctx.fillText('● PACK STATUS: NOMINAL  ·  AI INFERENCE: 18 ms', dashX + 28, dashY + 62);

  // 3 Primary KPI Readout Cards
  const kpiW = (dashW - 88) / 3;
  const kpiY = dashY + 106;
  const kpis = [
    {
      label: 'CELL TEMPERATURE',
      value: `${snap.hotCellTemp.toFixed(1)} °C`,
      sub: `Ambient: ${snap.ambientTemp.toFixed(1)} °C`,
      accent: '#38BDF8',
    },
    {
      label: 'PACK VOLTAGE',
      value: `${snap.packVoltage.toFixed(2)} V`,
      sub: '4S Li-Ion Nominal',
      accent: '#60A5FA',
    },
    {
      label: 'DISCHARGE CURRENT',
      value: `${snap.loadCurrent.toFixed(2)} A`,
      sub: `Power: ${(snap.packVoltage * snap.loadCurrent).toFixed(1)} W`,
      accent: '#34D399',
    },
  ];

  kpis.forEach((k, i) => {
    const kx = dashX + 28 + i * (kpiW + 16);
    ctx.fillStyle = '#0E1A32';
    roundRectPath(ctx, kx, kpiY, kpiW, 134, 6);
    ctx.fill();
    ctx.strokeStyle = '#1D3354';
    ctx.lineWidth = 1;
    ctx.stroke();

    ctx.fillStyle = '#94A3B8';
    ctx.font = '600 14px "JetBrains Mono", monospace';
    ctx.fillText(k.label, kx + 18, kpiY + 18);

    ctx.fillStyle = k.accent;
    ctx.font = '700 42px "JetBrains Mono", monospace';
    ctx.fillText(k.value, kx + 18, kpiY + 46);

    ctx.fillStyle = '#CBD5E1';
    ctx.font = '500 15px "JetBrains Mono", monospace';
    ctx.fillText(k.sub, kx + 18, kpiY + 102);
  });

  // Live Multi-Channel Oscilloscope Waveform Panel
  const chartX = dashX + 28;
  const chartY = kpiY + 156;
  const chartW = dashW - 56;
  const chartH = 310;

  ctx.fillStyle = '#060C1A';
  roundRectPath(ctx, chartX, chartY, chartW, chartH, 6);
  ctx.fill();
  ctx.strokeStyle = '#1D3354';
  ctx.stroke();

  ctx.fillStyle = '#94A3B8';
  ctx.font = '600 15px "JetBrains Mono", monospace';
  ctx.fillText('LIVE SENSOR WAVEFORMS (TEMP °C  /  VOLTAGE V  /  CURRENT A)', chartX + 20, chartY + 16);

  // Horizontal grid lines
  for (let g = 1; g <= 4; g++) {
    const gy = chartY + 50 + (g * (chartH - 74)) / 5;
    ctx.strokeStyle = 'rgba(30, 50, 82, 0.7)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(chartX + 20, gy);
    ctx.lineTo(chartX + chartW - 20, gy);
    ctx.stroke();
  }

  // Plot rolling 10-second waveforms
  const plotSamples = 90;
  const plotLeft = chartX + 20;
  const plotW = chartW - 40;
  const plotTop = chartY + 56;
  const plotH = chartH - 80;

  const series = [
    {
      color: '#38BDF8',
      label: 'Temp',
      getVal: (st: number) => 0.45 + Math.sin(st * 1.4) * 0.04 + (st / 30) * 0.08,
    },
    {
      color: '#60A5FA',
      label: 'Volt',
      getVal: (st: number) => 0.72 + Math.cos(st * 2.3) * 0.025,
    },
    {
      color: '#34D399',
      label: 'Curr',
      getVal: (st: number) => 0.25 + Math.sin(st * 3.1) * 0.05 + Math.cos(st * 1.1) * 0.02,
    },
  ];

  series.forEach((s) => {
    ctx.strokeStyle = s.color;
    ctx.lineWidth = 2.8;
    ctx.beginPath();
    for (let i = 0; i <= plotSamples; i++) {
      const st = Math.max(0, t - 8 + (i / plotSamples) * 8);
      const px = plotLeft + (i / plotSamples) * plotW;
      const py = plotTop + (1 - s.getVal(st)) * plotH;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.stroke();
  });

  // Cell Matrix Thermal Grid (12 cells)
  const matY = chartY + chartH + 22;
  const matH = dashY + dashH - matY - 24;
  ctx.fillStyle = '#0E1A32';
  roundRectPath(ctx, chartX, matY, chartW, matH, 6);
  ctx.fill();
  ctx.strokeStyle = '#1D3354';
  ctx.stroke();

  ctx.fillStyle = '#94A3B8';
  ctx.font = '600 14px "JetBrains Mono", monospace';
  ctx.fillText('4S3P CELL THERMAL MATRIX (12 MONITORED NODES)', chartX + 20, matY + 16);

  const cellW = (chartW - 40 - 11 * 10) / 12;
  snap.cellTemps.forEach((temp, idx) => {
    const cx = chartX + 20 + idx * (cellW + 10);
    const cy = matY + 46;
    const ch = matH - 64;
    ctx.fillStyle = 'rgba(14, 165, 233, 0.16)';
    roundRectPath(ctx, cx, cy, cellW, ch, 4);
    ctx.fill();
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.45)';
    ctx.stroke();

    ctx.fillStyle = '#94A3B8';
    ctx.font = '600 12px "JetBrains Mono", monospace';
    ctx.fillText(`C${String(idx + 1).padStart(2, '0')}`, cx + 8, cy + 12);

    ctx.fillStyle = '#E0F2FE';
    ctx.font = '700 16px "JetBrains Mono", monospace';
    ctx.fillText(`${temp.toFixed(1)}°`, cx + 8, cy + 38);
  });
}

function drawScene4(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  t: number,
  assets: LoadedVideoAssets
) {
  const localT = t - 30; // 0 to 12s (30s -> 42s)
  const snap = getTelemetryAtTime(t);
  const heatProgress = clamp(localT / 12, 0, 1);

  // Macro zoom slowly onto central Kapton-taped overheating cell
  const scale = 1.0 + easeInOutCubic(heatProgress) * 0.14;
  drawCoverImage(ctx, assets.cellOverheating, 0, 0, w, h, scale, 0, 0.02, 1);

  // Subtle dark contrast tint
  ctx.fillStyle = 'rgba(4, 7, 15, 0.36)';
  ctx.fillRect(0, 0, w, h);

  // FLIR Ironbow Thermal Camera Viewport Effect centered on Cell #07
  // In scene4_cell_overheating.jpg, the central Kapton-taped cell is around x=51%, y=46%
  const hotX = w * 0.51;
  const hotY = h * 0.46;

  // Thermal camera lens vignette overlay across center region
  const thermW = 860;
  const thermH = 540;
  const thermX = hotX - thermW / 2 - 40;
  const thermY = hotY - thermH / 2 + 10;

  ctx.save();
  roundRectPath(ctx, thermX, thermY, thermW, thermH, 12);
  ctx.clip();

  // Ironbow thermal ambient tint inside thermal camera window
  ctx.fillStyle = `rgba(30, 12, 66, ${0.38 + heatProgress * 0.12})`;
  ctx.fillRect(thermX, thermY, thermW, thermH);

  // Neighboring cool cells glow (purple/blue)
  const coolSpots = [
    { x: hotX - 140, y: hotY + 10, r: 120 },
    { x: hotX + 140, y: hotY - 10, r: 120 },
    { x: hotX - 60, y: hotY - 125, r: 110 },
    { x: hotX + 80, y: hotY - 110, r: 110 },
  ];
  coolSpots.forEach((cs) => {
    const cg = ctx.createRadialGradient(cs.x, cs.y, 10, cs.x, cs.y, cs.r);
    cg.addColorStop(0, `rgba(147, 51, 234, ${0.3 + heatProgress * 0.2})`);
    cg.addColorStop(0.6, 'rgba(59, 130, 246, 0.2)');
    cg.addColorStop(1, 'rgba(15, 23, 42, 0)');
    ctx.fillStyle = cg;
    ctx.beginPath();
    ctx.arc(cs.x, cs.y, cs.r, 0, Math.PI * 2);
    ctx.fill();
  });

  // Expanding FLIR Ironbow hotspot on Cell #07
  const radius = 140 + heatProgress * 190;
  const shimmer = Math.sin(localT * 6) * 6;
  const heatGrad = ctx.createRadialGradient(hotX, hotY, 8, hotX, hotY, radius + shimmer);

  if (heatProgress < 0.25) {
    heatGrad.addColorStop(0, 'rgba(249, 115, 22, 0.72)');
    heatGrad.addColorStop(0.45, 'rgba(190, 24, 93, 0.55)');
    heatGrad.addColorStop(1, 'rgba(88, 28, 135, 0)');
  } else {
    heatGrad.addColorStop(0, `rgba(255, 252, 220, ${0.75 + heatProgress * 0.2})`);
    heatGrad.addColorStop(0.22, 'rgba(250, 204, 21, 0.82)');
    heatGrad.addColorStop(0.48, 'rgba(239, 68, 68, 0.74)');
    heatGrad.addColorStop(0.75, 'rgba(147, 51, 234, 0.45)');
    heatGrad.addColorStop(1, 'rgba(30, 27, 75, 0)');
  }

  ctx.globalCompositeOperation = 'screen';
  ctx.fillStyle = heatGrad;
  ctx.beginPath();
  ctx.arc(hotX, hotY, radius + shimmer, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Thermal Camera Frame Border & Crosshair
  ctx.save();
  ctx.strokeStyle = t >= 34 ? 'rgba(239, 68, 68, 0.85)' : 'rgba(56, 189, 248, 0.75)';
  ctx.lineWidth = 2;
  roundRectPath(ctx, thermX, thermY, thermW, thermH, 12);
  ctx.stroke();

  // Corner brackets inside thermal frame
  ctx.fillStyle = 'rgba(4, 7, 15, 0.86)';
  ctx.fillRect(thermX + 16, thermY + 14, 340, 34);
  ctx.fillStyle = '#F8FAFC';
  ctx.font = '600 16px "JetBrains Mono", monospace';
  ctx.textBaseline = 'middle';
  ctx.fillText('THERMAL IR VIEW · EMISSIVITY 0.92', thermX + 26, thermY + 31);

  // Thermal Scale Legend on right edge of IR window
  const scaleX = thermX + thermW - 56;
  const scaleY = thermY + 70;
  const scaleH = thermH - 140;
  const barGrad = ctx.createLinearGradient(0, scaleY, 0, scaleY + scaleH);
  barGrad.addColorStop(0, '#FEF08A');
  barGrad.addColorStop(0.25, '#F97316');
  barGrad.addColorStop(0.55, '#DC2626');
  barGrad.addColorStop(0.8, '#7E22CE');
  barGrad.addColorStop(1, '#1E1B4B');
  ctx.fillStyle = barGrad;
  ctx.fillRect(scaleX, scaleY, 18, scaleH);
  ctx.strokeStyle = 'rgba(255,255,255,0.4)';
  ctx.strokeRect(scaleX, scaleY, 18, scaleH);

  ctx.fillStyle = '#FEF08A';
  ctx.font = '600 14px "JetBrains Mono", monospace';
  ctx.fillText('70°C', scaleX - 4, scaleY - 14);
  ctx.fillStyle = '#CBD5E1';
  ctx.fillText('25°C', scaleX - 4, scaleY + scaleH + 18);

  // Target Crosshair on Cell #07
  ctx.strokeStyle = t >= 34 ? '#FACC15' : '#38BDF8';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(hotX, hotY, 44, 0, Math.PI * 2);
  ctx.moveTo(hotX - 64, hotY);
  ctx.lineTo(hotX - 24, hotY);
  ctx.moveTo(hotX + 24, hotY);
  ctx.lineTo(hotX + 64, hotY);
  ctx.moveTo(hotX, hotY - 64);
  ctx.lineTo(hotX, hotY - 24);
  ctx.moveTo(hotX, hotY + 24);
  ctx.lineTo(hotX, hotY + 64);
  ctx.stroke();

  // Spot Temp Tag beside reticle
  ctx.fillStyle = 'rgba(7, 11, 22, 0.90)';
  roundRectPath(ctx, hotX + 58, hotY - 40, 220, 72, 6);
  ctx.fill();
  ctx.strokeStyle = t >= 34 ? '#EF4444' : '#38BDF8';
  ctx.stroke();

  ctx.fillStyle = '#94A3B8';
  ctx.font = '600 14px "JetBrains Mono", monospace';
  ctx.textBaseline = 'top';
  ctx.fillText('CELL #07 SPOT', hotX + 72, hotY - 28);
  ctx.fillStyle = t >= 34 ? '#FCA5A5' : '#38BDF8';
  ctx.font = '700 28px "JetBrains Mono", monospace';
  ctx.fillText(`${snap.hotCellTemp.toFixed(1)} °C`, hotX + 72, hotY - 4);
  ctx.restore();

  // Right Side AI Anomaly Diagnostic Panel
  const aiX = w - 470;
  const aiY = 112;
  const aiW = 414;
  const aiH = 380;

  ctx.save();
  ctx.fillStyle = 'rgba(7, 13, 27, 0.90)';
  roundRectPath(ctx, aiX, aiY, aiW, aiH, 8);
  ctx.fill();
  ctx.strokeStyle = t >= 34 ? 'rgba(239, 68, 68, 0.65)' : 'rgba(56, 189, 248, 0.45)';
  ctx.lineWidth = 1.5;
  ctx.stroke();

  ctx.fillStyle = '#38BDF8';
  ctx.font = '600 15px "JetBrains Mono", monospace';
  ctx.textBaseline = 'top';
  ctx.fillText('AI THERMAL ANOMALY ENGINE', aiX + 24, aiY + 22);

  ctx.fillStyle = '#F8FAFC';
  ctx.font = '700 24px "Chakra Petch", sans-serif';
  ctx.fillText('dT/dt Gradient Analysis', aiX + 24, aiY + 50);

  // Anomaly Score Bar
  ctx.fillStyle = '#94A3B8';
  ctx.font = '600 14px "JetBrains Mono", monospace';
  ctx.fillText(`ANOMALY SCORE: ${snap.aiAnomalyScore.toFixed(2)} / 1.00`, aiX + 24, aiY + 102);

  ctx.fillStyle = '#1E293B';
  roundRectPath(ctx, aiX + 24, aiY + 128, aiW - 48, 16, 4);
  ctx.fill();
  ctx.fillStyle = snap.aiAnomalyScore > 0.6 ? '#EF4444' : '#F59E0B';
  roundRectPath(ctx, aiX + 24, aiY + 128, (aiW - 48) * snap.aiAnomalyScore, 16, 4);
  ctx.fill();

  // Metrics
  const metrics = [
    ['PEAK CELL TEMP', `${snap.hotCellTemp.toFixed(1)} °C`],
    ['THERMAL SLOPE (dT/dt)', `+${snap.thermalSlope.toFixed(2)} °C/s`],
    ['DISCHARGE CURRENT', `${snap.loadCurrent.toFixed(2)} A`],
    ['CLASSIFICATION', t >= 34 ? 'THERMAL ANOMALY' : 'MONITORING RISE'],
  ];
  metrics.forEach(([label, val], idx) => {
    const my = aiY + 174 + idx * 46;
    ctx.fillStyle = '#94A3B8';
    ctx.font = '500 15px "JetBrains Mono", monospace';
    ctx.fillText(label, aiX + 24, my);

    ctx.textAlign = 'right';
    ctx.fillStyle = idx === 3 && t >= 34 ? '#F87171' : '#F8FAFC';
    ctx.font = '700 17px "JetBrains Mono", monospace';
    ctx.fillText(val, aiX + aiW - 24, my);
    ctx.textAlign = 'left';
  });
  ctx.restore();

  // WARNING BANNER (34s -> 42s)
  if (t >= 34) {
    const warnAlpha = easeOutCubic((t - 34) / 0.5);
    const pulse = 0.85 + Math.sin((t - 34) * 7) * 0.15;
    ctx.save();
    ctx.globalAlpha = warnAlpha;

    const bw = 1120;
    const bh = 124;
    const bx = (w - bw) / 2;
    const by = h - 166;

    ctx.fillStyle = 'rgba(26, 6, 10, 0.94)';
    roundRectPath(ctx, bx, by, bw, bh, 8);
    ctx.fill();
    ctx.strokeStyle = `rgba(239, 68, 68, ${pulse})`;
    ctx.lineWidth = 3;
    ctx.stroke();

    // Left warning symbol triangle
    ctx.fillStyle = '#EF4444';
    ctx.beginPath();
    ctx.moveTo(bx + 64, by + 34);
    ctx.lineTo(bx + 94, by + 88);
    ctx.lineTo(bx + 34, by + 88);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#090D16';
    ctx.font = '700 28px "JetBrains Mono", monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('!', bx + 64, by + 68);

    ctx.textAlign = 'left';
    ctx.fillStyle = '#FEE2E2';
    ctx.font = '700 40px "Chakra Petch", sans-serif';
    ctx.fillText('WARNING: BATTERY OVERHEATING DETECTED', bx + 124, by + 48);

    ctx.fillStyle = '#FCA5A5';
    ctx.font = '500 20px "JetBrains Mono", monospace';
    ctx.fillText(
      `AI THERMAL ANOMALY CONFIRMED ON CELL #07  ·  TEMP: ${snap.hotCellTemp.toFixed(1)} °C  ·  INITIATING SAFETY PROTOCOL`,
      bx + 124,
      by + 92
    );
    ctx.restore();
  }
}

function drawScene5(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  t: number,
  assets: LoadedVideoAssets
) {
  const localT = t - 42; // 0 to 10s (42s -> 52s)
  const snap = getTelemetryAtTime(t);
  const scale = 1.02 + easeInOutCubic(localT / 10) * 0.06;

  drawCoverImage(ctx, assets.iotMobileAlert, 0, 0, w, h, scale, 0, 0, 1);

  const scrim = ctx.createLinearGradient(0, 0, w, 0);
  scrim.addColorStop(0, 'rgba(4, 7, 15, 0.85)');
  scrim.addColorStop(0.55, 'rgba(4, 7, 15, 0.35)');
  scrim.addColorStop(1, 'rgba(4, 7, 15, 0.72)');
  ctx.fillStyle = scrim;
  ctx.fillRect(0, 0, w, h);

  // Subtle spinning airflow HUD ring over the real cooling fan on the right (~x=76%, y=46%)
  const fanX = w * 0.765;
  const fanY = h * 0.45;
  ctx.save();
  ctx.strokeStyle = 'rgba(56, 189, 248, 0.7)';
  ctx.lineWidth = 2.5;
  ctx.setLineDash([18, 12]);
  ctx.translate(fanX, fanY);
  ctx.rotate(localT * 10);
  ctx.beginPath();
  ctx.arc(0, 0, 118, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();

  // Animated IoT signal arcs from ESP32 (~55%, 54%) toward Smartphone (~32%, 52%)
  const espX = w * 0.56;
  const espY = h * 0.54;
  const phoneX = w * 0.31;
  const phoneY = h * 0.50;

  if (localT >= 0.8) {
    const prog = clamp((localT - 0.8) / 1.4, 0, 1);
    ctx.save();
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.75)';
    ctx.lineWidth = 3;
    ctx.setLineDash([10, 8]);
    ctx.beginPath();
    ctx.moveTo(espX, espY);
    ctx.quadraticCurveTo((espX + phoneX) / 2, espY - 170, phoneX, phoneY);
    ctx.stroke();

    // Packet dot traveling along IoT arc
    const pPhase = (localT * 1.1) % 1;
    const tInv = 1 - pPhase;
    const cx = (espX + phoneX) / 2;
    const cy = espY - 170;
    const px = tInv * tInv * espX + 2 * tInv * pPhase * cx + pPhase * pPhase * phoneX;
    const py = tInv * tInv * espY + 2 * tInv * pPhase * cy + pPhase * pPhase * phoneY;

    ctx.fillStyle = '#38BDF8';
    ctx.globalAlpha = prog;
    ctx.beginPath();
    ctx.arc(px, py, 9, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // Left Panel: Automated ESP32 Safety Sequence
  const panelX = 56;
  const panelY = 112;
  const panelW = 540;

  ctx.save();
  ctx.fillStyle = 'rgba(7, 13, 27, 0.92)';
  roundRectPath(ctx, panelX, panelY, panelW, 430, 8);
  ctx.fill();
  ctx.strokeStyle = 'rgba(56, 189, 248, 0.5)';
  ctx.lineWidth = 1.5;
  ctx.stroke();

  ctx.fillStyle = '#38BDF8';
  ctx.font = '600 16px "JetBrains Mono", monospace';
  ctx.textBaseline = 'top';
  ctx.fillText('AUTOMATIC SAFETY RESPONSE', panelX + 24, panelY + 24);

  ctx.fillStyle = '#F8FAFC';
  ctx.font = '700 30px "Chakra Petch", sans-serif';
  ctx.fillText('ESP32 Mitigation Active', panelX + 24, panelY + 54);

  const actions = [
    {
      title: '1. Acoustic Alarm Triggered',
      detail: 'Piezo Buzzer 2.4 kHz · Local Alert',
      active: localT >= 0.2,
      color: '#F87171',
    },
    {
      title: '2. Cooling Fan Activated (100% PWM)',
      detail: '4500 RPM Forced Convection Cooling',
      active: localT >= 0.5,
      color: '#38BDF8',
    },
    {
      title: '3. High-Current Load Disconnected',
      detail: `Load Relay Open · Current: ${snap.loadCurrent.toFixed(2)} A`,
      active: localT >= 1.0,
      color: '#FBBF24',
    },
    {
      title: '4. IoT Emergency Alert Dispatched',
      detail: 'MQTT TLS Push Sent to Mobile App',
      active: localT >= 1.6,
      color: '#34D399',
    },
  ];

  actions.forEach((act, idx) => {
    const ay = panelY + 112 + idx * 74;
    const alpha = act.active ? 1 : 0.32;
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.fillStyle = '#0D1930';
    roundRectPath(ctx, panelX + 24, ay, panelW - 48, 60, 6);
    ctx.fill();
    ctx.strokeStyle = act.active ? act.color : '#1E293B';
    ctx.lineWidth = 1.5;
    ctx.stroke();

    ctx.fillStyle = act.color;
    ctx.font = '700 18px "Chakra Petch", sans-serif';
    ctx.fillText(act.title, panelX + 42, ay + 11);

    ctx.fillStyle = '#CBD5E1';
    ctx.font = '500 14px "JetBrains Mono", monospace';
    ctx.fillText(act.detail, panelX + 42, ay + 35);
    ctx.restore();
  });
  ctx.restore();

  // Crisp Mobile Emergency Notification Inset (appearing at 43.6s)
  if (localT >= 1.5) {
    const mobAlpha = easeOutCubic((localT - 1.5) / 0.6);
    ctx.save();
    ctx.globalAlpha = mobAlpha;

    const mx = 56;
    const my = h - 340;
    const mw = 540;
    const mh = 270;

    ctx.fillStyle = 'rgba(11, 18, 34, 0.96)';
    roundRectPath(ctx, mx, my, mw, mh, 12);
    ctx.fill();
    ctx.strokeStyle = '#EF4444';
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.fillStyle = '#EF4444';
    ctx.fillRect(mx, my, mw, 48);
    ctx.fillStyle = '#FFFFFF';
    ctx.font = '700 17px "JetBrains Mono", monospace';
    ctx.textBaseline = 'middle';
    ctx.fillText('MOBILE IOT EMERGENCY NOTIFICATION', mx + 22, my + 24);

    ctx.textBaseline = 'top';
    ctx.fillStyle = '#F8FAFC';
    ctx.font = '700 26px "Chakra Petch", sans-serif';
    ctx.fillText('CRITICAL: EV Battery Overheat', mx + 22, my + 68);

    ctx.fillStyle = '#CBD5E1';
    ctx.font = '500 18px "Plus Jakarta Sans", sans-serif';
    ctx.fillText(`Cell #07 reached 65.4 °C · Now cooling: ${snap.hotCellTemp.toFixed(1)} °C`, mx + 22, my + 112);
    ctx.fillText('ESP32 fan engaged at 100% & HV load isolated.', mx + 22, my + 144);

    ctx.fillStyle = '#34D399';
    ctx.font = '600 16px "JetBrains Mono", monospace';
    ctx.fillText('DEVICE: EV-PACK-01  ·  DELIVERY: 118 ms VIA MQTT', mx + 22, my + 206);

    ctx.restore();
  }

  // Right bottom thermal cooldown badge
  ctx.save();
  ctx.fillStyle = 'rgba(7, 13, 27, 0.90)';
  roundRectPath(ctx, w - 420, h - 140, 364, 86, 8);
  ctx.fill();
  ctx.strokeStyle = 'rgba(56, 189, 248, 0.5)';
  ctx.stroke();
  ctx.fillStyle = '#94A3B8';
  ctx.font = '600 14px "JetBrains Mono", monospace';
  ctx.textBaseline = 'top';
  ctx.fillText('ACTIVE THERMAL COOLDOWN', w - 396, h - 124);
  ctx.fillStyle = '#38BDF8';
  ctx.font = '700 32px "JetBrains Mono", monospace';
  ctx.fillText(`${snap.hotCellTemp.toFixed(1)} °C  ↓ SAFE`, w - 396, h - 98);
  ctx.restore();
}

function drawScene6(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  t: number,
  assets: LoadedVideoAssets
) {
  const localT = t - 52; // 0 to 8s (52s -> 60s)
  const snap = getTelemetryAtTime(t);

  // 52s - 56.2s: Safe operating EV + 4 Key Pillars
  // 56.2s - 60s: Final Impact Title Card
  const finaleFade = clamp((localT - 4.0) / 1.0, 0, 1);

  drawCoverImage(ctx, assets.evRoad, 0, 0, w, h, 1.06 + localT * 0.01, 0, 0, 1 - finaleFade * 0.72);

  // Dark slate/blue background gradient
  const scrim = ctx.createLinearGradient(0, 0, 0, h);
  scrim.addColorStop(0, 'rgba(4, 7, 15, 0.78)');
  scrim.addColorStop(1, 'rgba(4, 7, 15, 0.94)');
  ctx.fillStyle = scrim;
  ctx.fillRect(0, 0, w, h);
  drawTechGrid(ctx, w, h, 0.07);

  if (finaleFade < 1) {
    ctx.save();
    ctx.globalAlpha = 1 - finaleFade;

    // Top Safe Telemetry Summary Bar
    ctx.fillStyle = 'rgba(7, 15, 30, 0.90)';
    roundRectPath(ctx, 56, 114, w - 112, 112, 8);
    ctx.fill();
    ctx.strokeStyle = 'rgba(52, 211, 153, 0.5)';
    ctx.lineWidth = 1.5;
    ctx.stroke();

    ctx.fillStyle = '#34D399';
    ctx.font = '700 22px "JetBrains Mono", monospace';
    ctx.textBaseline = 'top';
    ctx.fillText('● BATTERY PACK OPERATING SAFELY', 92, 138);

    ctx.fillStyle = '#E2E8F0';
    ctx.font = '600 22px "JetBrains Mono", monospace';
    ctx.fillText(
      `CELL TEMP: ${snap.hotCellTemp.toFixed(1)} °C   ·   VOLTAGE: ${snap.packVoltage.toFixed(2)} V   ·   CURRENT: ${snap.loadCurrent.toFixed(2)} A   ·   STATUS: NOMINAL`,
      92,
      178
    );

    // 4 Core System Pillars Grid
    const pillars = [
      {
        num: '01',
        title: 'Real-Time Battery Monitoring',
        desc: 'Continuous 100 Hz sensing of cell temperature, bus voltage, and discharge current.',
      },
      {
        num: '02',
        title: 'AI-Based Anomaly Detection',
        desc: 'Machine learning model identifies abnormal thermal gradients before runaway onset.',
      },
      {
        num: '03',
        title: 'Early Warning System',
        desc: 'Sub-second local alarm, PWM cooling fan activation, and protective load isolation.',
      },
      {
        num: '04',
        title: 'IoT Emergency Alerts',
        desc: 'Instant cloud-to-mobile emergency alerts for drivers, fleet operators, and first responders.',
      },
    ];

    const cardW = (w - 112 - 36) / 2;
    const cardH = 240;
    pillars.forEach((p, idx) => {
      const col = idx % 2;
      const row = Math.floor(idx / 2);
      const px = 56 + col * (cardW + 36);
      const py = 264 + row * (cardH + 28);
      const itemAlpha = easeOutCubic((localT - idx * 0.3) / 0.6);

      ctx.save();
      ctx.globalAlpha = (1 - finaleFade) * itemAlpha;
      ctx.fillStyle = 'rgba(9, 18, 36, 0.92)';
      roundRectPath(ctx, px, py, cardW, cardH, 8);
      ctx.fill();
      ctx.strokeStyle = 'rgba(56, 189, 248, 0.42)';
      ctx.lineWidth = 1.5;
      ctx.stroke();

      ctx.fillStyle = '#38BDF8';
      ctx.font = '700 20px "JetBrains Mono", monospace';
      ctx.fillText(p.num, px + 32, py + 32);

      ctx.fillStyle = '#F8FAFC';
      ctx.font = '700 34px "Chakra Petch", sans-serif';
      ctx.fillText(p.title, px + 32, py + 72);

      ctx.fillStyle = '#94A3B8';
      ctx.font = '500 22px "Plus Jakarta Sans", sans-serif';
      // Simple 2-line wrap
      const words = p.desc.split(' ');
      let line1 = '';
      let line2 = '';
      for (const word of words) {
        if ((line1 + ' ' + word).length < 48) {
          line1 = (line1 + ' ' + word).trim();
        } else {
          line2 = (line2 + ' ' + word).trim();
        }
      }
      ctx.fillText(line1, px + 32, py + 134);
      if (line2) ctx.fillText(line2, px + 32, py + 168);
      ctx.restore();
    });

    ctx.restore();
  }

  // Closing Title Card (56s - 60s)
  if (finaleFade > 0.01) {
    ctx.save();
    ctx.globalAlpha = finaleFade;

    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    ctx.fillStyle = '#38BDF8';
    ctx.font = '600 22px "JetBrains Mono", monospace';
    ctx.fillText(
      'AI ELECTRIC VEHICLE BATTERY SAFETY & THERMAL ANOMALY MONITORING SYSTEM',
      w / 2,
      h / 2 - 96
    );

    ctx.fillStyle = '#F8FAFC';
    ctx.font = '700 68px "Chakra Petch", sans-serif';
    ctx.fillText('SMARTER BATTERIES.', w / 2, h / 2 - 14);
    ctx.fillStyle = '#38BDF8';
    ctx.fillText('SAFER ELECTRIC VEHICLES.', w / 2, h / 2 + 68);

    ctx.fillStyle = '#94A3B8';
    ctx.font = '500 22px "Plus Jakarta Sans", sans-serif';
    ctx.fillText('Developed by ECE Engineering Team  ·  Working Hardware & AI Prototype', w / 2, h / 2 + 152);
    ctx.restore();
  }
}

export function renderVideoFrame(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  timeSec: number,
  assets: LoadedVideoAssets
) {
  const t = clamp(timeSec, 0, TOTAL_DURATION_SEC);
  const scene = getSceneAtTime(t);
  const snap = getTelemetryAtTime(t);

  ctx.clearRect(0, 0, w, h);

  if (t < 10) {
    drawScene1(ctx, w, h, t, assets);
  } else if (t < 20) {
    drawScene2(ctx, w, h, t, assets);
  } else if (t < 30) {
    drawScene3(ctx, w, h, t, assets);
  } else if (t < 42) {
    drawScene4(ctx, w, h, t, assets);
  } else if (t < 52) {
    drawScene5(ctx, w, h, t, assets);
  } else {
    drawScene6(ctx, w, h, t, assets);
  }

  // Top Engineering Chrome
  const stateColor =
    snap.systemState === 'Warning: Overheating'
      ? '#F87171'
      : snap.systemState === 'Mitigating'
      ? '#FBBF24'
      : snap.systemState === 'Safe'
      ? '#34D399'
      : '#38BDF8';

  drawTopSceneChrome(ctx, w, t, scene.title, snap.systemState.toUpperCase(), stateColor);

  // Subtle bottom 2px timeline progress bar embedded in video frame
  ctx.fillStyle = 'rgba(15, 23, 42, 0.75)';
  ctx.fillRect(0, h - 4, w, 4);
  ctx.fillStyle = snap.systemState === 'Warning: Overheating' ? '#EF4444' : '#06B6D4';
  ctx.fillRect(0, h - 4, (t / TOTAL_DURATION_SEC) * w, 4);
}
