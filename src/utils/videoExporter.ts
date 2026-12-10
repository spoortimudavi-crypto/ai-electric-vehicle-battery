import { TOTAL_DURATION_SEC } from '../data/videoTimeline';
import { LoadedVideoAssets, renderVideoFrame } from './videoFrameRenderer';

export interface ExportProgress {
  elapsedSec: number;
  totalSec: number;
  percent: number;
}

export async function exportDemoVideoWebM(
  assets: LoadedVideoAssets,
  onProgress: (progress: ExportProgress) => void,
  signal: AbortSignal
): Promise<Blob> {
  if (typeof MediaRecorder === 'undefined') {
    throw new Error('MediaRecorder is not supported in this browser.');
  }

  const canvas = document.createElement('canvas');
  canvas.width = 1280;
  canvas.height = 720;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Unable to initialize 2D canvas context for video export.');
  }

  // Render first frame before starting stream
  renderVideoFrame(ctx, canvas.width, canvas.height, 0, assets);

  const stream = canvas.captureStream(30);
  const mimeTypes = [
    'video/webm;codecs=vp9',
    'video/webm;codecs=vp8',
    'video/webm',
  ];
  const selectedMime = mimeTypes.find((m) => MediaRecorder.isTypeSupported(m)) || '';

  const recorder = selectedMime
    ? new MediaRecorder(stream, { mimeType: selectedMime, videoBitsPerSecond: 4_500_000 })
    : new MediaRecorder(stream);

  const chunks: BlobPart[] = [];
  recorder.ondataavailable = (e) => {
    if (e.data && e.data.size > 0) {
      chunks.push(e.data);
    }
  };

  return new Promise<Blob>((resolve, reject) => {
    let rafId = 0;
    const startTime = performance.now();

    const cleanup = () => {
      if (rafId) cancelAnimationFrame(rafId);
      stream.getTracks().forEach((track) => track.stop());
    };

    const onAbort = () => {
      cleanup();
      if (recorder.state !== 'inactive') {
        recorder.stop();
      }
      reject(new Error('Video export cancelled.'));
    };

    signal.addEventListener('abort', onAbort, { once: true });

    recorder.onerror = () => {
      cleanup();
      signal.removeEventListener('abort', onAbort);
      reject(new Error('MediaRecorder encountered an error while recording.'));
    };

    recorder.onstop = () => {
      cleanup();
      signal.removeEventListener('abort', onAbort);
      if (signal.aborted) return;
      const blob = new Blob(chunks, { type: selectedMime || 'video/webm' });
      resolve(blob);
    };

    recorder.start(250);

    const step = (now: number) => {
      if (signal.aborted) return;
      const elapsedSec = Math.min((now - startTime) / 1000, TOTAL_DURATION_SEC);
      renderVideoFrame(ctx, canvas.width, canvas.height, elapsedSec, assets);
      onProgress({
        elapsedSec,
        totalSec: TOTAL_DURATION_SEC,
        percent: Math.round((elapsedSec / TOTAL_DURATION_SEC) * 100),
      });

      if (elapsedSec >= TOTAL_DURATION_SEC) {
        setTimeout(() => {
          if (recorder.state !== 'inactive') {
            recorder.stop();
          }
        }, 120);
        return;
      }

      rafId = requestAnimationFrame(step);
    };

    rafId = requestAnimationFrame(step);
  });
}
