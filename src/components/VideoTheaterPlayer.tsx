import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Camera,
  Download,
  Maximize2,
  Minimize2,
  Pause,
  Play,
  RotateCcw,
  Volume2,
  VolumeX,
  Mic,
  MicOff,
  X,
} from 'lucide-react';
import {
  getSceneAtTime,
  getTelemetryAtTime,
  SCENES,
  TOTAL_DURATION_SEC,
} from '../data/videoTimeline';
import { audioEngine } from '../utils/audioEngine';
import { exportDemoVideoWebM, ExportProgress } from '../utils/videoExporter';
import {
  LoadedVideoAssets,
  preloadVideoAssets,
  renderVideoFrame,
} from '../utils/videoFrameRenderer';

interface VideoTheaterPlayerProps {
  currentTime: number;
  isPlaying: boolean;
  onTimeChange: (timeSec: number) => void;
  onPlayingChange: (playing: boolean) => void;
  theaterRef: React.RefObject<HTMLDivElement | null>;
}

function formatTimecode(sec: number): string {
  const clamped = Math.max(0, Math.min(sec, TOTAL_DURATION_SEC));
  const mins = Math.floor(clamped / 60);
  const secs = Math.floor(clamped % 60);
  const tenths = Math.floor((clamped % 1) * 10);
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}.${tenths}`;
}

export const VideoTheaterPlayer: React.FC<VideoTheaterPlayerProps> = ({
  currentTime,
  isPlaying,
  onTimeChange,
  onPlayingChange,
  theaterRef,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const assetsRef = useRef<LoadedVideoAssets | null>(null);
  const timeRef = useRef<number>(currentTime);
  const isPlayingRef = useRef<boolean>(isPlaying);

  const [assetsLoaded, setAssetsLoaded] = useState(false);
  const [soundEnabled, setSoundEnabled] = useState(true);
  const [narrationEnabled, setNarrationEnabled] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [exportProgress, setExportProgress] = useState<ExportProgress | null>(null);
  const [exportError, setExportError] = useState<string | null>(null);
  const exportAbortRef = useRef<AbortController | null>(null);

  // Sync external props into refs for animation loop
  useEffect(() => {
    timeRef.current = currentTime;
  }, [currentTime]);

  useEffect(() => {
    isPlayingRef.current = isPlaying;
    if (!isPlaying) {
      audioEngine.stopSpeech();
    }
  }, [isPlaying]);

  useEffect(() => {
    audioEngine.setSoundEnabled(soundEnabled);
  }, [soundEnabled]);

  useEffect(() => {
    audioEngine.setNarrationEnabled(narrationEnabled);
  }, [narrationEnabled]);

  // Preload photographic hardware & EV assets + wait for custom fonts
  useEffect(() => {
    let active = true;
    Promise.all([preloadVideoAssets(), document.fonts.ready]).then(([loaded]) => {
      if (!active) return;
      assetsRef.current = loaded;
      setAssetsLoaded(true);
    });
    return () => {
      active = false;
      audioEngine.reset();
    };
  }, []);

  // Main 60fps render loop
  useEffect(() => {
    if (!assetsLoaded) return;
    let rafId = 0;
    let lastTimestamp = performance.now();

    const loop = (now: number) => {
      const dt = Math.min((now - lastTimestamp) / 1000, 0.1);
      lastTimestamp = now;

      let t = timeRef.current;
      if (isPlayingRef.current) {
        t += dt;
        if (t >= TOTAL_DURATION_SEC) {
          t = TOTAL_DURATION_SEC;
          isPlayingRef.current = false;
          onPlayingChange(false);
        }
        timeRef.current = t;
        onTimeChange(t);
        audioEngine.syncFrame(t, true);
      }

      const canvas = canvasRef.current;
      const assets = assetsRef.current;
      if (canvas && assets) {
        const ctx = canvas.getContext('2d');
        if (ctx) {
          renderVideoFrame(ctx, canvas.width, canvas.height, t, assets);
        }
      }

      rafId = requestAnimationFrame(loop);
    };

    rafId = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(rafId);
  }, [assetsLoaded, onPlayingChange, onTimeChange]);

  // Keyboard shortcuts (Space to play/pause, Left/Right arrows to scrub 2s)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      if (e.code === 'Space') {
        e.preventDefault();
        if (timeRef.current >= TOTAL_DURATION_SEC) {
          audioEngine.reset();
          onTimeChange(0);
        }
        onPlayingChange(!isPlayingRef.current);
      } else if (e.code === 'ArrowRight') {
        onTimeChange(Math.min(TOTAL_DURATION_SEC, timeRef.current + 2));
      } else if (e.code === 'ArrowLeft') {
        onTimeChange(Math.max(0, timeRef.current - 2));
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onPlayingChange, onTimeChange]);

  // Track fullscreen state
  useEffect(() => {
    const onFsChange = () => {
      setIsFullscreen(Boolean(document.fullscreenElement));
    };
    document.addEventListener('fullscreenchange', onFsChange);
    return () => document.removeEventListener('fullscreenchange', onFsChange);
  }, []);

  const handlePlayPause = useCallback(() => {
    if (timeRef.current >= TOTAL_DURATION_SEC) {
      audioEngine.reset();
      onTimeChange(0);
      onPlayingChange(true);
    } else {
      onPlayingChange(!isPlaying);
    }
  }, [isPlaying, onPlayingChange, onTimeChange]);

  const handleRestart = useCallback(() => {
    audioEngine.reset();
    onTimeChange(0);
    onPlayingChange(true);
  }, [onPlayingChange, onTimeChange]);

  const handleSeek = (e: React.ChangeEvent<HTMLInputElement>) => {
    const next = parseFloat(e.target.value);
    audioEngine.reset();
    onTimeChange(next);
  };

  const toggleFullscreen = async () => {
    if (!theaterRef.current) return;
    try {
      if (!document.fullscreenElement) {
        await theaterRef.current.requestFullscreen();
      } else {
        await document.exitFullscreen();
      }
    } catch {
      // Ignore fullscreen denial in restricted iframes
    }
  };

  const handleDownloadSnapshot = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const url = canvas.toDataURL('image/png');
    const a = document.createElement('a');
    a.href = url;
    a.download = `ev-battery-safety-frame-${currentTime.toFixed(1)}s.png`;
    a.click();
  };

  const handleExportVideo = async () => {
    if (!assetsRef.current || exportProgress) return;
    setExportError(null);
    const controller = new AbortController();
    exportAbortRef.current = controller;
    setExportProgress({ elapsedSec: 0, totalSec: TOTAL_DURATION_SEC, percent: 0 });

    try {
      const blob = await exportDemoVideoWebM(
        assetsRef.current,
        (prog) => setExportProgress(prog),
        controller.signal
      );
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'AI_EV_Battery_Safety_Monitoring_60s.webm';
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 3000);
    } catch (err) {
      if (!controller.signal.aborted) {
        setExportError(err instanceof Error ? err.message : 'Unable to export WebM video.');
      }
    } finally {
      setExportProgress(null);
      exportAbortRef.current = null;
    }
  };

  const handleCancelExport = () => {
    exportAbortRef.current?.abort();
    setExportProgress(null);
  };

  const activeScene = getSceneAtTime(currentTime);
  const telemetry = getTelemetryAtTime(currentTime);

  return (
    <div
      ref={theaterRef}
      className={`bg-[#070D19] border border-[#17253D] rounded-lg overflow-hidden ${
        isFullscreen ? 'flex flex-col justify-center bg-[#03050A] p-4' : ''
      }`}
    >
      {/* 16:9 Widescreen Video Canvas Stage */}
      <div className="relative aspect-video w-full bg-[#04070D] overflow-hidden">
        <canvas
          ref={canvasRef}
          width={1920}
          height={1080}
          onClick={handlePlayPause}
          className="w-full h-full block cursor-pointer"
          aria-label="AI Electric Vehicle Battery Safety & Thermal Anomaly Monitoring System 60-second project demonstration video"
        />

        {!assetsLoaded && (
          <div className="absolute inset-0 flex flex-col items-center justify-center bg-[#04070D] text-slate-300 gap-3">
            <div className="w-8 h-8 border-2 border-cyan-500 border-t-transparent rounded-full animate-spin" />
            <p className="text-sm font-mono text-slate-400">
              Loading 16:9 hardware media assets...
            </p>
          </div>
        )}

        {/* Center Play Trigger when paused at 00:00 or paused mid-playback */}
        {assetsLoaded && !isPlaying && (
          <button
            type="button"
            onClick={handlePlayPause}
            aria-label={currentTime >= TOTAL_DURATION_SEC ? 'Replay demonstration video' : 'Play demonstration video'}
            className="absolute inset-0 m-auto w-20 h-20 flex items-center justify-center rounded-full bg-slate-950/80 border border-cyan-400/60 text-cyan-300 hover:bg-cyan-500 hover:text-slate-950 transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-cyan-400"
          >
            {currentTime >= TOTAL_DURATION_SEC ? (
              <RotateCcw className="w-8 h-8" />
            ) : (
              <Play className="w-8 h-8 ml-1" />
            )}
          </button>
        )}

        {/* Video Export Overlay Progress */}
        {exportProgress && (
          <div className="absolute inset-0 bg-slate-950/85 flex flex-col items-center justify-center p-6 z-20">
            <div className="w-full max-w-md bg-[#0A1324] border border-cyan-500/40 rounded-lg p-6">
              <div className="flex items-center justify-between mb-3">
                <h3 className="font-display text-lg font-semibold text-slate-100">
                  Rendering 16:9 WebM Video
                </h3>
                <button
                  type="button"
                  onClick={handleCancelExport}
                  className="text-slate-400 hover:text-slate-100 p-1 cursor-pointer"
                  aria-label="Cancel video export"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <p className="text-sm text-slate-400 mb-4">
                Encoding real-time 60-second demonstration stream ({formatTimecode(exportProgress.elapsedSec)} / 01:00.0).
              </p>
              <div className="w-full h-2 bg-slate-800 rounded-full overflow-hidden mb-3">
                <div
                  className="h-full bg-cyan-400 transition-all duration-150"
                  style={{ width: `${exportProgress.percent}%` }}
                />
              </div>
              <div className="flex items-center justify-between text-xs font-mono text-slate-400">
                <span>1280×720 · 30 fps · WebM</span>
                <span>{exportProgress.percent}%</span>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Scrubbable Timeline & Scene Marker Track */}
      <div className="px-4 pt-3 pb-2 bg-[#070D19] border-t border-[#162238]">
        <div className="relative flex items-center h-6">
          {/* Scene Boundary Ticks */}
          <div className="absolute inset-x-0 top-1/2 -translate-y-1/2 h-1.5 pointer-events-none flex">
            {SCENES.map((scene) => {
              const widthPct = ((scene.endSec - scene.startSec) / TOTAL_DURATION_SEC) * 100;
              const isAlert = scene.id === 'scene-4';
              return (
                <div
                  key={scene.id}
                  style={{ width: `${widthPct}%` }}
                  className={`h-full border-r border-[#04070D] first:rounded-l last:rounded-r ${
                    isAlert ? 'bg-rose-950/60' : 'bg-slate-800/80'
                  }`}
                />
              );
            })}
          </div>
          <input
            type="range"
            min={0}
            max={TOTAL_DURATION_SEC}
            step={0.1}
            value={currentTime}
            onChange={handleSeek}
            aria-label="Video timeline scrubber"
            className="relative z-10 w-full accent-cyan-400 cursor-pointer h-4 bg-transparent"
          />
        </div>

        {/* Quick Scene Chapter Strip */}
        <div className="grid grid-cols-3 md:grid-cols-6 gap-1.5 mt-1.5 mb-2">
          {SCENES.map((scene) => {
            const isActive = activeScene.id === scene.id;
            return (
              <button
                key={scene.id}
                type="button"
                onClick={() => {
                  audioEngine.reset();
                  onTimeChange(scene.startSec);
                  onPlayingChange(true);
                }}
                className={`text-left px-2.5 py-1.5 rounded border text-xs transition-colors cursor-pointer truncate ${
                  isActive
                    ? 'bg-cyan-500/15 border-cyan-400/60 text-cyan-200'
                    : 'bg-[#0A1324] border-[#162238] text-slate-400 hover:text-slate-200 hover:border-slate-700'
                }`}
              >
                <span className="font-mono text-[11px] text-cyan-400 mr-1.5">{scene.number}</span>
                <span className="font-medium">{scene.shortTitle}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Transport Controls & Export Actions */}
      <div className="px-4 py-3 bg-[#091120] border-t border-[#162238] flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handlePlayPause}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-md bg-cyan-500 text-slate-950 font-semibold text-xs hover:bg-cyan-400 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            {isPlaying ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
            <span>{isPlaying ? 'Pause' : currentTime >= TOTAL_DURATION_SEC ? 'Replay' : 'Play'}</span>
          </button>

          <button
            type="button"
            onClick={handleRestart}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-md bg-[#0F1B33] border border-[#1E3252] text-slate-200 text-xs font-medium hover:border-cyan-500/50 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            title="Restart from 00:00"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Restart</span>
          </button>

          <span className="font-mono text-xs text-slate-300 ml-2 whitespace-nowrap">
            {formatTimecode(currentTime)} <span className="text-slate-500">/</span> 01:00.0
          </span>
        </div>

        {/* Live Telemetry Summary Inline Text (Zero-pill) */}
        <div className="hidden xl:flex items-center gap-3 text-xs font-mono text-slate-400">
          <span>
            Cell #07:{' '}
            <strong
              className={
                telemetry.hotCellTemp > 50 ? 'text-rose-400' : 'text-cyan-300'
              }
            >
              {telemetry.hotCellTemp.toFixed(1)} °C
            </strong>
          </span>
          <span aria-hidden="true">·</span>
          <span>
            Bus: <strong className="text-slate-200">{telemetry.packVoltage.toFixed(2)} V</strong>
          </span>
          <span aria-hidden="true">·</span>
          <span>
            Load: <strong className="text-slate-200">{telemetry.loadCurrent.toFixed(2)} A</strong>
          </span>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setSoundEnabled((v) => !v)}
            className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-md border text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              soundEnabled
                ? 'bg-[#0F1B33] border-[#1E3252] text-slate-200 hover:border-cyan-500/50'
                : 'bg-[#0A101D] border-[#162238] text-slate-500 hover:text-slate-300'
            }`}
            title="Toggle synthesized engineering audio cues"
          >
            {soundEnabled ? <Volume2 className="w-3.5 h-3.5" /> : <VolumeX className="w-3.5 h-3.5" />}
            <span>Audio</span>
          </button>

          <button
            type="button"
            onClick={() => setNarrationEnabled((v) => !v)}
            className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-md border text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              narrationEnabled
                ? 'bg-cyan-500/15 border-cyan-400/50 text-cyan-200'
                : 'bg-[#0F1B33] border-[#1E3252] text-slate-300 hover:border-cyan-500/50'
            }`}
            title="Toggle spoken English scene narration"
          >
            {narrationEnabled ? <Mic className="w-3.5 h-3.5" /> : <MicOff className="w-3.5 h-3.5" />}
            <span>Voiceover</span>
          </button>

          <button
            type="button"
            onClick={handleDownloadSnapshot}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-md bg-[#0F1B33] border border-[#1E3252] text-slate-200 text-xs font-medium hover:border-cyan-500/50 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            title="Save current 16:9 frame as PNG"
          >
            <Camera className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Frame PNG</span>
          </button>

          <button
            type="button"
            onClick={handleExportVideo}
            disabled={Boolean(exportProgress)}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-md bg-[#0F1B33] border border-cyan-500/40 text-cyan-200 text-xs font-medium hover:bg-cyan-500/20 transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50"
            title="Render and download 60-second 16:9 WebM video"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Export WebM</span>
          </button>

          <button
            type="button"
            onClick={toggleFullscreen}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-md bg-[#0F1B33] border border-[#1E3252] text-slate-200 text-xs font-medium hover:border-cyan-500/50 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            title="Toggle fullscreen 16:9 presentation"
          >
            {isFullscreen ? <Minimize2 className="w-3.5 h-3.5" /> : <Maximize2 className="w-3.5 h-3.5" />}
          </button>
        </div>
      </div>

      {exportError && (
        <div className="px-4 py-2 bg-rose-950/60 border-t border-rose-500/40 text-xs text-rose-200">
          Export notice: {exportError}
        </div>
      )}
    </div>
  );
};
