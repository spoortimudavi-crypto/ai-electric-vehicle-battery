import { useCallback, useRef, useState } from 'react';
import { VideoTheaterPlayer } from './components/VideoTheaterPlayer';
import { EngineeringBreakdown } from './components/EngineeringBreakdown';
import { audioEngine } from './utils/audioEngine';

export default function App() {
  const [currentTime, setCurrentTime] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const theaterRef = useRef<HTMLDivElement | null>(null);

  const handleJumpToScene = useCallback((startSec: number) => {
    audioEngine.reset();
    setCurrentTime(startSec);
    setIsPlaying(true);
    theaterRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
  }, []);

  const handlePresentFullscreen = useCallback(async () => {
    setIsPlaying(true);
    if (!theaterRef.current) return;
    try {
      if (!document.fullscreenElement) {
        await theaterRef.current.requestFullscreen();
      }
    } catch {
      theaterRef.current.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
  }, []);

  return (
    <div className="min-h-screen bg-[#04070D] text-slate-100 flex flex-col">
      {/* 3-Zone Top Bar */}
      <header className="border-b border-[#162238] bg-[#04070D]/95 backdrop-blur-sm sticky top-0 z-30">
        <div className="max-w-[1360px] mx-auto px-6 py-3.5 flex items-center justify-between gap-8">
          <a
            href="#demonstration"
            className="font-display text-lg font-bold tracking-tight text-slate-100 whitespace-nowrap shrink-0"
          >
            EV ThermalGuard
          </a>

          <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-slate-400">
            <a
              href="#demonstration"
              className="hover:text-slate-100 transition-colors whitespace-nowrap shrink-0"
            >
              Demonstration
            </a>
            <a
              href="#scenes"
              className="hover:text-slate-100 transition-colors whitespace-nowrap shrink-0"
            >
              Scene Breakdown
            </a>
            <a
              href="#hardware"
              className="hover:text-slate-100 transition-colors whitespace-nowrap shrink-0"
            >
              Hardware Setup
            </a>
            <a
              href="#ai-pipeline"
              className="hover:text-slate-100 transition-colors whitespace-nowrap shrink-0"
            >
              AI Analytics
            </a>
          </nav>

          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={handlePresentFullscreen}
              className="px-4 py-2 text-xs font-semibold text-slate-950 bg-cyan-400 rounded-md hover:bg-cyan-300 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Present Fullscreen
            </button>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 max-w-[1360px] w-full mx-auto px-6 py-8">
        {/* Project Header */}
        <section id="demonstration" className="mb-6">
          <div className="flex flex-wrap items-center gap-2 text-xs font-mono text-slate-400 mb-2">
            <span className="text-cyan-400">ECE Prototype Demonstration</span>
            <span aria-hidden="true">·</span>
            <span>60-Second Widescreen 16:9 Presentation</span>
            <span aria-hidden="true">·</span>
            <span>ESP32 + TinyML + IoT Safety Response</span>
          </div>

          <h1
            className="font-display text-2xl sm:text-3xl lg:text-4xl font-bold text-slate-50 tracking-tight max-w-4xl"
            style={{ textWrap: 'balance' }}
          >
            AI Electric Vehicle Battery Safety &amp; Thermal Anomaly Monitoring System
          </h1>
        </section>

        {/* Primary Focal Anchor: 16:9 Widescreen Video Theater */}
        <VideoTheaterPlayer
          currentTime={currentTime}
          isPlaying={isPlaying}
          onTimeChange={setCurrentTime}
          onPlayingChange={setIsPlaying}
          theaterRef={theaterRef}
        />

        {/* Supporting Engineering Storyboard, Hardware BOM & AI Curve */}
        <EngineeringBreakdown
          currentTime={currentTime}
          onJumpToScene={handleJumpToScene}
        />
      </main>

      {/* Quiet Footer */}
      <footer className="border-t border-[#162238] mt-16 py-6 px-6">
        <div className="max-w-[1360px] mx-auto flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-slate-500">
          <p>
            AI Electric Vehicle Battery Safety &amp; Thermal Anomaly Monitoring System · ECE Student Engineering Prototype
          </p>
          <p className="font-mono">
            Smarter Batteries. Safer Electric Vehicles.
          </p>
        </div>
      </footer>
    </div>
  );
}
