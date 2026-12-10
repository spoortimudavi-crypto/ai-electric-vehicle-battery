import React, { useState } from 'react';
import {
  getSceneAtTime,
  getTelemetryAtTime,
  HARDWARE_NODES,
  SCENES,
} from '../data/videoTimeline';

interface EngineeringBreakdownProps {
  currentTime: number;
  onJumpToScene: (startSec: number) => void;
}

const CURVE_POINTS = Array.from({ length: 61 }, (_, sec) => {
  const snap = getTelemetryAtTime(sec);
  // Nominal reference baseline (31.2 C -> 33.0 C steady)
  const normalTemp = 31.2 + (sec / 60) * 1.8 + Math.sin(sec * 0.4) * 0.12;
  return {
    sec,
    cellTemp: snap.hotCellTemp,
    normalTemp: Number(normalTemp.toFixed(1)),
    anomalyScore: snap.aiAnomalyScore,
    currentA: snap.loadCurrent,
  };
});

export const EngineeringBreakdown: React.FC<EngineeringBreakdownProps> = ({
  currentTime,
  onJumpToScene,
}) => {
  const activeScene = getSceneAtTime(currentTime);
  const [hoverSec, setHoverSec] = useState<number | null>(null);

  const inspectedSec = hoverSec !== null ? hoverSec : Math.round(currentTime);
  const inspectedPoint = CURVE_POINTS[Math.min(60, Math.max(0, inspectedSec))];

  // SVG Chart geometry
  const svgW = 860;
  const svgH = 270;
  const padL = 54;
  const padR = 24;
  const padT = 24;
  const padB = 38;
  const plotW = svgW - padL - padR;
  const plotH = svgH - padT - padB;

  const toX = (sec: number) => padL + (sec / 60) * plotW;
  const toY = (temp: number) => padT + (1 - (temp - 25) / 45) * plotH; // 25 C to 70 C range

  const anomalyPath = CURVE_POINTS.map(
    (p, idx) => `${idx === 0 ? 'M' : 'L'} ${toX(p.sec).toFixed(1)} ${toY(p.cellTemp).toFixed(1)}`
  ).join(' ');

  const normalPath = CURVE_POINTS.map(
    (p, idx) => `${idx === 0 ? 'M' : 'L'} ${toX(p.sec).toFixed(1)} ${toY(p.normalTemp).toFixed(1)}`
  ).join(' ');

  return (
    <div className="space-y-16 mt-12">
      {/* 01. Scene Breakdown & Interactive Storyboard */}
      <section id="scenes" aria-labelledby="scenes-heading">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 pb-4 border-b border-[#162238]">
          <div>
            <p className="text-xs font-mono text-cyan-400 mb-1">
              01. 60-Second Timeline Storyboard
            </p>
            <h2
              id="scenes-heading"
              className="font-display text-2xl font-semibold text-slate-100"
            >
              Scene Breakdown &amp; Synchronized Script
            </h2>
          </div>
          <p className="text-xs font-mono text-slate-400">
            Select any scene card to seek and play from that timestamp
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 mt-6">
          {SCENES.map((scene) => {
            const isActive = activeScene.id === scene.id;
            return (
              <button
                key={scene.id}
                type="button"
                onClick={() => onJumpToScene(scene.startSec)}
                className={`text-left p-5 rounded-lg border transition-colors cursor-pointer flex flex-col justify-between gap-3 ${
                  isActive
                    ? 'bg-[#0D1B33] border-cyan-400/70'
                    : 'bg-[#080F1D] border-[#162238] hover:border-slate-600'
                }`}
              >
                <div>
                  <div className="flex items-center justify-between gap-2 text-xs font-mono text-slate-400 mb-2">
                    <span className={isActive ? 'text-cyan-300 font-semibold' : 'text-cyan-400'}>
                      Scene {scene.number}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>
                      {scene.startSec}–{scene.endSec}s
                    </span>
                    <span className="ml-auto text-slate-500">
                      {isActive ? 'Playing' : 'Jump'}
                    </span>
                  </div>
                  <h3 className="font-display text-base font-semibold text-slate-100 mb-1.5">
                    {scene.title.replace(/^Scene \d+ – /, '')}
                  </h3>
                  <p className="text-sm text-slate-400 leading-relaxed">
                    {scene.summary}
                  </p>
                </div>

                <div className="pt-3 border-t border-[#162238] text-xs font-mono text-slate-300 truncate">
                  Display: {scene.keyDisplayText}
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* 02. ECE Hardware Prototype Architecture */}
      <section id="hardware" aria-labelledby="hardware-heading">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 pb-4 border-b border-[#162238]">
          <div>
            <p className="text-xs font-mono text-cyan-400 mb-1">
              02. ECE Working Prototype
            </p>
            <h2
              id="hardware-heading"
              className="font-display text-2xl font-semibold text-slate-100"
            >
              Hardware Architecture &amp; Sensor Integration
            </h2>
          </div>
          <p className="text-xs font-mono text-slate-400">
            6 integrated subsystems · 100 Hz telemetry sampling · ESP32 edge control
          </p>
        </div>

        <div className="mt-6 bg-[#080F1D] border border-[#162238] rounded-lg overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-[#162238] text-xs font-mono text-slate-400">
                <th className="py-3.5 px-4 font-medium">Subsystem</th>
                <th className="py-3.5 px-4 font-medium">Component</th>
                <th className="py-3.5 px-4 font-medium">Bus / Interface</th>
                <th className="py-3.5 px-4 font-medium">Key Specification</th>
                <th className="py-3.5 px-4 font-medium">Safety Role</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#131E33] text-sm">
              {HARDWARE_NODES.map((node) => (
                <tr key={node.id} className="hover:bg-[#0C162B] transition-colors">
                  <td className="py-3.5 px-4 font-medium text-slate-100 whitespace-nowrap">
                    {node.name}
                  </td>
                  <td className="py-3.5 px-4 font-mono text-xs text-cyan-300 whitespace-nowrap">
                    {node.partNumber}
                  </td>
                  <td className="py-3.5 px-4 font-mono text-xs text-slate-300 whitespace-nowrap">
                    {node.interfaceBus}
                  </td>
                  <td className="py-3.5 px-4 font-mono text-xs text-slate-400 whitespace-nowrap">
                    {node.spec}
                  </td>
                  <td className="py-3.5 px-4 text-slate-300 max-w-md">
                    {node.role}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* 03. AI Thermal Anomaly Curve & Verification */}
      <section id="ai-pipeline" aria-labelledby="ai-heading">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 pb-4 border-b border-[#162238]">
          <div>
            <p className="text-xs font-mono text-cyan-400 mb-1">
              03. Predictive Thermal Analytics
            </p>
            <h2
              id="ai-heading"
              className="font-display text-2xl font-semibold text-slate-100"
            >
              AI Thermal Anomaly Detection &amp; Mitigation Curve
            </h2>
          </div>
          <div className="flex items-center gap-4 text-xs font-mono text-slate-300">
            <span>Solid Cyan: Cell #07 Measured</span>
            <span aria-hidden="true">·</span>
            <span className="text-slate-400">Dashed Slate: Normal Baseline</span>
          </div>
        </div>

        <div className="mt-6 bg-[#080F1D] border border-[#162238] rounded-lg p-5">
          <div className="flex flex-wrap items-center justify-between gap-4 mb-4">
            <div className="flex flex-wrap items-center gap-6 text-xs font-mono">
              <div>
                <span className="text-slate-400">Time: </span>
                <span className="text-slate-100 font-semibold">{inspectedPoint.sec}s</span>
              </div>
              <div>
                <span className="text-slate-400">Cell #07 Temp: </span>
                <span
                  className={
                    inspectedPoint.cellTemp > 48
                      ? 'text-rose-400 font-semibold'
                      : 'text-cyan-300 font-semibold'
                  }
                >
                  {inspectedPoint.cellTemp.toFixed(1)} °C
                </span>
              </div>
              <div>
                <span className="text-slate-400">Baseline: </span>
                <span className="text-slate-300">{inspectedPoint.normalTemp.toFixed(1)} °C</span>
              </div>
              <div>
                <span className="text-slate-400">AI Anomaly Score: </span>
                <span
                  className={
                    inspectedPoint.anomalyScore > 0.6
                      ? 'text-amber-400 font-semibold'
                      : 'text-emerald-400 font-semibold'
                  }
                >
                  {inspectedPoint.anomalyScore.toFixed(2)}
                </span>
              </div>
            </div>
            <p className="text-xs font-mono text-slate-400">
              Hover chart to inspect · Click to seek video
            </p>
          </div>

          <div className="w-full overflow-x-auto">
            <svg
              viewBox={`0 0 ${svgW} ${svgH}`}
              className="w-full h-auto min-w-[600px] cursor-crosshair select-none"
              onMouseMove={(e) => {
                const rect = e.currentTarget.getBoundingClientRect();
                const relX = ((e.clientX - rect.left) / rect.width) * svgW;
                const sec = Math.round(((relX - padL) / plotW) * 60);
                setHoverSec(Math.max(0, Math.min(60, sec)));
              }}
              onMouseLeave={() => setHoverSec(null)}
              onClick={() => {
                if (hoverSec !== null) {
                  onJumpToScene(hoverSec);
                }
              }}
            >
              {/* Anomaly Detection Window Highlight (30s - 42s) */}
              <rect
                x={toX(30)}
                y={padT}
                width={toX(42) - toX(30)}
                height={plotH}
                fill="rgba(239, 68, 68, 0.08)"
              />
              {/* Mitigation Window Highlight (42s - 52s) */}
              <rect
                x={toX(42)}
                y={padT}
                width={toX(52) - toX(42)}
                height={plotH}
                fill="rgba(56, 189, 248, 0.06)"
              />

              {/* Horizontal Grid Lines */}
              {[30, 40, 50, 60, 70].map((temp) => (
                <g key={temp}>
                  <line
                    x1={padL}
                    y1={toY(temp)}
                    x2={svgW - padR}
                    y2={toY(temp)}
                    stroke="#162238"
                    strokeDasharray="3 3"
                  />
                  <text
                    x={padL - 10}
                    y={toY(temp) + 4}
                    textAnchor="end"
                    fill="#64748B"
                    fontSize="11"
                    fontFamily="JetBrains Mono, monospace"
                  >
                    {temp}°C
                  </text>
                </g>
              ))}

              {/* X-Axis Scene Time Ticks */}
              {[0, 10, 20, 30, 42, 52, 60].map((sec) => (
                <g key={sec}>
                  <line
                    x1={toX(sec)}
                    y1={padT}
                    x2={toX(sec)}
                    y2={padT + plotH}
                    stroke="#162238"
                  />
                  <text
                    x={toX(sec)}
                    y={svgH - 12}
                    textAnchor="middle"
                    fill="#64748B"
                    fontSize="11"
                    fontFamily="JetBrains Mono, monospace"
                  >
                    {sec}s
                  </text>
                </g>
              ))}

              {/* Normal Baseline Curve (Dashed) */}
              <path
                d={normalPath}
                fill="none"
                stroke="#64748B"
                strokeWidth="2"
                strokeDasharray="6 4"
              />

              {/* Cell #07 Measured Thermal Curve */}
              <path
                d={anomalyPath}
                fill="none"
                stroke="#38BDF8"
                strokeWidth="2.5"
              />

              {/* Warning Threshold Line at 50 C */}
              <line
                x1={padL}
                y1={toY(50)}
                x2={svgW - padR}
                y2={toY(50)}
                stroke="rgba(245, 158, 11, 0.55)"
                strokeDasharray="4 4"
              />
              <text
                x={padL + 8}
                y={toY(50) - 6}
                fill="#F59E0B"
                fontSize="10"
                fontFamily="JetBrains Mono, monospace"
              >
                AI EARLY WARNING THRESHOLD (50.0 °C / dT/dt &gt; 1.2 °C/s)
              </text>

              {/* Active Playhead / Hover Crosshair */}
              <line
                x1={toX(inspectedPoint.sec)}
                y1={padT}
                x2={toX(inspectedPoint.sec)}
                y2={padT + plotH}
                stroke="#E2E8F0"
                strokeWidth="1"
                strokeDasharray="2 2"
              />
              <circle
                cx={toX(inspectedPoint.sec)}
                cy={toY(inspectedPoint.cellTemp)}
                r="5"
                fill={inspectedPoint.cellTemp > 48 ? '#EF4444' : '#38BDF8'}
                stroke="#04070D"
                strokeWidth="2"
              />
            </svg>
          </div>
        </div>
      </section>
    </div>
  );
};
