export interface SceneDefinition {
  id: string;
  number: string;
  title: string;
  shortTitle: string;
  startSec: number;
  endSec: number;
  summary: string;
  narration: string;
  keyDisplayText: string;
}

export interface HardwareNode {
  id: string;
  name: string;
  partNumber: string;
  interfaceBus: string;
  role: string;
  spec: string;
  // Normalized coordinates (0-100%) on Scene 2 prototype image
  anchorX: number;
  anchorY: number;
  labelX: number;
  labelY: number;
}

export interface TelemetrySnapshot {
  timeSec: number;
  packVoltage: number;
  loadCurrent: number;
  ambientTemp: number;
  cellTemps: number[]; // 12 cells (4S3P matrix), cell index 6 (Cell #07) overheats in Scene 4
  hotCellTemp: number;
  thermalSlope: number; // deg C per sec
  aiAnomalyScore: number; // 0.00 to 1.00
  fanPwmPercent: number;
  alarmActive: boolean;
  relayDisconnected: boolean;
  iotAlertSent: boolean;
  systemState: 'Nominal' | 'Elevated' | 'Warning: Overheating' | 'Mitigating' | 'Safe';
}

export const VIDEO_ASSETS = {
  evRoad: '/src/assets/images/scene1_ev_road_1795761178051.jpg',
  batteryPack: '/src/assets/images/scene1_ev_battery_pack_1795761178023.jpg',
  ecePrototype: '/src/assets/images/scene2_ece_prototype_1795761179223.jpg',
  cellOverheating: '/src/assets/images/scene4_cell_overheating_1795761178630.jpg',
  iotMobileAlert: '/src/assets/images/scene5_iot_mobile_alert_1795761179873.jpg',
} as const;

export const TOTAL_DURATION_SEC = 60;

export const SCENES: SceneDefinition[] = [
  {
    id: 'scene-1',
    number: '01',
    title: 'Scene 1 – Introduction',
    shortTitle: 'Introduction',
    startSec: 0,
    endSec: 10,
    summary: 'Electric vehicle in motion transitioning into the high-voltage lithium-ion battery pack module.',
    narration:
      'Modern electric vehicles rely on densely packed lithium-ion cells. Protecting every cell requires intelligent, real-time thermal supervision.',
    keyDisplayText: 'AI-Powered EV Battery Safety Monitoring',
  },
  {
    id: 'scene-2',
    number: '02',
    title: 'Scene 2 – Hardware Setup',
    shortTitle: 'Hardware Setup',
    startSec: 10,
    endSec: 20,
    summary: 'Working ECE lab prototype integrating ESP32, DS18B20 thermal probe, INA219 sensors, cooling fan, and IoT link.',
    narration:
      'Our working ECE prototype integrates a 4S lithium-ion battery pack, ESP32 microcontroller, temperature, voltage, and current sensors, an active cooling fan, and an IoT telemetry module.',
    keyDisplayText: 'Integrated ECE Hardware Prototype',
  },
  {
    id: 'scene-3',
    number: '03',
    title: 'Scene 3 – Real-Time Monitoring',
    shortTitle: 'Real-Time Monitoring',
    startSec: 20,
    endSec: 30,
    summary: 'Continuous high-frequency sampling of cell temperature, bus voltage, and discharge current on the live dashboard.',
    narration:
      'Temperature, voltage, and discharge current are continuously sampled at 100 Hertz and streamed to the real-time diagnostic dashboard.',
    keyDisplayText: 'Continuous Sensor Telemetry Stream',
  },
  {
    id: 'scene-4',
    number: '04',
    title: 'Scene 4 – AI Thermal Anomaly Detection',
    shortTitle: 'AI Thermal Anomaly',
    startSec: 30,
    endSec: 42,
    summary: 'Thermal imaging visualization captures Cell #07 overheating while AI classifies the abnormal thermal gradient.',
    narration:
      'When Cell 7 begins to overheat, thermal imaging and our AI anomaly model detect the abnormal temperature gradient before runaway occurs.',
    keyDisplayText: 'WARNING: BATTERY OVERHEATING DETECTED',
  },
  {
    id: 'scene-5',
    number: '05',
    title: 'Scene 5 – Automatic Safety Response',
    shortTitle: 'Safety Response',
    startSec: 42,
    endSec: 52,
    summary: 'ESP32 triggers the acoustic buzzer, drives the PWM cooling fan at 100%, isolates load, and sends an IoT mobile alert.',
    narration:
      'The ESP32 immediately triggers the audible alarm, drives the cooling fan at full speed, isolates the load, and pushes an emergency IoT alert to the mobile device.',
    keyDisplayText: 'Automated Cooling & IoT Emergency Dispatch',
  },
  {
    id: 'scene-6',
    number: '06',
    title: 'Scene 6 – Final Impact',
    shortTitle: 'Final Impact',
    startSec: 52,
    endSec: 60,
    summary: 'EV battery pack returns to nominal thermal equilibrium with four core safety pillars and closing title.',
    narration:
      'With predictive AI and instant hardware mitigation, we achieve smarter batteries and safer electric vehicles.',
    keyDisplayText: 'SMARTER BATTERIES. SAFER ELECTRIC VEHICLES.',
  },
];

export const HARDWARE_NODES: HardwareNode[] = [
  {
    id: 'battery-pack',
    name: 'Lithium-Ion Battery Pack',
    partNumber: '4S3P 18650 Li-Ion',
    interfaceBus: '14.8V Nominal · 16.8V Max',
    role: 'Primary EV energy storage test module under thermal & electrical load',
    spec: '2500 mAh/cell · Nickel Spot-Welded',
    anchorX: 33,
    anchorY: 38,
    labelX: 8,
    labelY: 14,
  },
  {
    id: 'temp-sensor',
    name: 'Temperature Sensor',
    partNumber: 'DS18B20 + NTC Probe',
    interfaceBus: '1-Wire / 12-bit ADC',
    role: 'Direct cell-surface thermal acquisition with Kapton thermal coupling',
    spec: '-55°C to +125°C · ±0.5°C Accuracy',
    anchorX: 46,
    anchorY: 46,
    labelX: 38,
    labelY: 14,
  },
  {
    id: 'volt-curr-sensor',
    name: 'Voltage & Current Sensors',
    partNumber: 'INA219 Bidirectional',
    interfaceBus: 'I2C Bus (0x40)',
    role: 'Continuous pack bus voltage, shunt current, and power draw sensing',
    spec: '0–26V · ±3.2A–20A Shunt · 100 Hz',
    anchorX: 31,
    anchorY: 71,
    labelX: 7,
    labelY: 84,
  },
  {
    id: 'cooling-fan',
    name: 'Cooling Fan',
    partNumber: '12V PWM Brushless DC',
    interfaceBus: 'GPIO18 MOSFET Driver',
    role: 'Active forced-air thermal dissipation triggered on anomaly detection',
    spec: '4500 RPM · 24 CFM Active Airflow',
    anchorX: 49,
    anchorY: 67,
    labelX: 40,
    labelY: 88,
  },
  {
    id: 'esp32',
    name: 'ESP32 Microcontroller',
    partNumber: 'ESP32-WROOM-32U',
    interfaceBus: '240 MHz Dual-Core MCU',
    role: 'Edge sensor fusion, TinyML thermal inference, relay & alarm control',
    spec: '520 KB SRAM · Wi-Fi / BLE 4.2',
    anchorX: 73,
    anchorY: 50,
    labelX: 66,
    labelY: 16,
  },
  {
    id: 'iot-module',
    name: 'IoT Communication Module',
    partNumber: 'Wi-Fi MQTT / RP-SMA Link',
    interfaceBus: 'TLS 1.2 · Port 8883',
    role: 'Low-latency telemetry streaming and emergency push alert dispatch',
    spec: '<120 ms Alert Delivery Latency',
    anchorX: 88,
    anchorY: 43,
    labelX: 74,
    labelY: 84,
  },
];

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * clamp(t, 0, 1);
}

/**
 * Deterministic physics-inspired telemetry generator synced to the 60s video timeline.
 * Allows smooth scrubbing to any timestamp while preserving exact physical trends.
 */
export function getTelemetryAtTime(timeSec: number): TelemetrySnapshot {
  const t = clamp(timeSec, 0, TOTAL_DURATION_SEC);
  const ripple = Math.sin(t * 2.7) * 0.04 + Math.cos(t * 1.3) * 0.03;

  let hotCellTemp = 31.4;
  let packVoltage = 14.84 + ripple * 0.25;
  let loadCurrent = 4.62 + Math.sin(t * 1.8) * 0.14;
  let thermalSlope = 0.02;
  let aiAnomalyScore = 0.06;
  let fanPwmPercent = 20;
  let alarmActive = false;
  let relayDisconnected = false;
  let iotAlertSent = false;
  let systemState: TelemetrySnapshot['systemState'] = 'Nominal';

  if (t < 30) {
    // Scenes 1–3: Nominal steady operation
    hotCellTemp = 31.2 + (t / 30) * 1.4 + Math.sin(t * 1.1) * 0.15;
    thermalSlope = 0.04;
    aiAnomalyScore = 0.05 + (t / 30) * 0.04;
    fanPwmPercent = 20;
    systemState = 'Nominal';
  } else if (t >= 30 && t < 42) {
    // Scene 4: Thermal anomaly onset on Cell #07 (30s -> 42s)
    const p = (t - 30) / 12;
    // Exponential-like heating curve from 32.6 C up to 65.4 C
    hotCellTemp = 32.6 + Math.pow(p, 1.35) * 32.8 + Math.sin(t * 4) * 0.18;
    thermalSlope = 0.4 + p * 2.45;
    packVoltage = 14.82 - p * 0.42 + ripple * 0.15;
    loadCurrent = 4.65 + p * 3.15; // internal short/overdraw current rise
    aiAnomalyScore = clamp(0.12 + Math.pow(p, 0.85) * 0.86, 0, 0.98);
    fanPwmPercent = p > 0.75 ? 60 : 25;
    systemState = t >= 33.5 ? 'Warning: Overheating' : 'Elevated';
  } else if (t >= 42 && t < 52) {
    // Scene 5: Automatic Safety Response (fan 100%, alarm, load cut, IoT alert)
    const p = (t - 42) / 10;
    hotCellTemp = lerp(65.4, 43.2, Math.pow(p, 0.85)) + Math.sin(t * 3) * 0.12;
    thermalSlope = lerp(1.1, -2.1, p);
    packVoltage = lerp(14.4, 14.78, p);
    loadCurrent = t > 43.2 ? 0.12 : lerp(7.8, 0.12, (t - 42) / 1.2); // load isolated!
    aiAnomalyScore = lerp(0.98, 0.42, p);
    fanPwmPercent = 100;
    alarmActive = true;
    relayDisconnected = t >= 43.0;
    iotAlertSent = t >= 43.8;
    systemState = 'Mitigating';
  } else {
    // Scene 6: Safe stabilized state (52s -> 60s)
    const p = (t - 52) / 8;
    hotCellTemp = lerp(43.2, 33.6, Math.pow(p, 0.75));
    thermalSlope = lerp(-1.2, -0.05, p);
    packVoltage = 14.81 + ripple * 0.12;
    loadCurrent = 3.25 + Math.sin(t * 1.4) * 0.08;
    aiAnomalyScore = lerp(0.35, 0.08, p);
    fanPwmPercent = lerp(75, 35, p);
    alarmActive = false;
    relayDisconnected = false;
    iotAlertSent = true;
    systemState = 'Safe';
  }

  // Generate 12 cell temperatures (Cell #07 at index 6 is the hot spot)
  const baseAmbient = 29.8 + Math.sin(t * 0.5) * 0.2;
  const cellOffsets = [-0.4, -0.1, 0.2, -0.3, 0.3, 0.6, 0, 0.5, -0.2, 0.1, -0.5, 0.0];
  const neighborBleed = Math.max(0, (hotCellTemp - 33) * 0.18);

  const cellTemps = cellOffsets.map((offset, idx) => {
    if (idx === 6) return Number(hotCellTemp.toFixed(1));
    // Adjacent cells (index 2, 5, 7, 10) pick up slight conductive heat during anomaly
    const isNeighbor = idx === 2 || idx === 5 || idx === 7 || idx === 10;
    const temp = 31.1 + offset + (isNeighbor ? neighborBleed : neighborBleed * 0.25);
    return Number(temp.toFixed(1));
  });

  return {
    timeSec: t,
    packVoltage: Number(packVoltage.toFixed(2)),
    loadCurrent: Number(loadCurrent.toFixed(2)),
    ambientTemp: Number(baseAmbient.toFixed(1)),
    cellTemps,
    hotCellTemp: Number(hotCellTemp.toFixed(1)),
    thermalSlope: Number(thermalSlope.toFixed(2)),
    aiAnomalyScore: Number(aiAnomalyScore.toFixed(2)),
    fanPwmPercent: Math.round(fanPwmPercent),
    alarmActive,
    relayDisconnected,
    iotAlertSent,
    systemState,
  };
}

export function getSceneAtTime(timeSec: number): SceneDefinition {
  const clamped = clamp(timeSec, 0, TOTAL_DURATION_SEC - 0.001);
  return SCENES.find((s) => clamped >= s.startSec && clamped < s.endSec) ?? SCENES[SCENES.length - 1];
}
