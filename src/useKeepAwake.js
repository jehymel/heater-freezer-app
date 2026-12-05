// src/useKeepAwake.js
// Keeps the phone screen awake while scoring in a golf cart.
// 1. Acquires native Screen Wake Lock API directly inside the user click gesture.
// 2. Automatically falls back to a muted inline playsInline canvas-stream video
//    when Wake Lock is blocked (e.g., inside embedded previews or older iOS PWAs).
// 3. Re-acquires automatically when returning to the app (visibilitychange) and persists across tabs.

import { useCallback, useEffect, useRef, useState } from 'react';

export function useKeepAwake({ onFeedback } = {}) {
  const [keepAwake, setKeepAwake] = useState(false);
  const [awakeMode, setAwakeMode] = useState(null); // 'native' | 'video' | null

  const activeRef = useRef(false);
  const wakeLockRef = useRef(null);
  const fallbackRef = useRef(null); // { video, stream, timer }

  const stopFallbackVideo = useCallback(() => {
    const fb = fallbackRef.current;
    if (!fb) return;
    if (fb.timer) clearInterval(fb.timer);
    try {
      fb.video.pause();
      fb.video.srcObject = null;
      if (fb.video.parentNode) fb.video.parentNode.removeChild(fb.video);
    } catch {
      // ignore cleanup errors
    }
    try {
      fb.stream?.getTracks?.().forEach((t) => t.stop());
    } catch {
      // ignore
    }
    fallbackRef.current = null;
  }, []);

  const stopNativeWakeLock = useCallback(async () => {
    const lock = wakeLockRef.current;
    wakeLockRef.current = null;
    if (lock) {
      try {
        await lock.release();
      } catch {
        // ignore
      }
    }
  }, []);

  const startNativeWakeLock = useCallback(async () => {
    if (typeof navigator === 'undefined' || !navigator.wakeLock?.request) {
      return false;
    }
    try {
      if (wakeLockRef.current && !wakeLockRef.current.released) return true;
      const lock = await navigator.wakeLock.request('screen');
      wakeLockRef.current = lock;
      lock.addEventListener?.('release', () => {
        if (wakeLockRef.current === lock) {
          wakeLockRef.current = null;
        }
      });
      return true;
    } catch {
      return false;
    }
  }, []);

  const startFallbackVideo = useCallback(async () => {
    if (typeof document === 'undefined') return false;
    try {
      if (fallbackRef.current?.video) {
        await fallbackRef.current.video.play();
        return true;
      }

      const canvas = document.createElement('canvas');
      canvas.width = 2;
      canvas.height = 2;
      const ctx = canvas.getContext('2d');
      if (!ctx || typeof canvas.captureStream !== 'function') {
        return false;
      }

      let toggle = false;
      const drawFrame = () => {
        toggle = !toggle;
        ctx.fillStyle = toggle ? '#010101' : '#020202';
        ctx.fillRect(0, 0, 2, 2);
      };
      drawFrame();

      const stream = canvas.captureStream(1);
      const video = document.createElement('video');
      video.setAttribute('playsinline', '');
      video.setAttribute('muted', '');
      video.setAttribute('loop', '');
      video.playsInline = true;
      video.muted = true;
      video.loop = true;
      video.srcObject = stream;
      video.style.position = 'fixed';
      video.style.width = '1px';
      video.style.height = '1px';
      video.style.opacity = '0.001';
      video.style.pointerEvents = 'none';
      video.style.bottom = '0';
      video.style.left = '0';
      video.style.zIndex = '-1';
      document.body.appendChild(video);

      await video.play();
      const timer = setInterval(drawFrame, 10000);
      fallbackRef.current = { video, stream, timer };
      return true;
    } catch {
      stopFallbackVideo();
      return false;
    }
  }, [stopFallbackVideo]);

  const disableKeepAwake = useCallback(async () => {
    activeRef.current = false;
    setKeepAwake(false);
    setAwakeMode(null);
    await stopNativeWakeLock();
    stopFallbackVideo();
  }, [stopNativeWakeLock, stopFallbackVideo]);

  const enableKeepAwake = useCallback(async () => {
    // 1. Try native Screen Wake Lock first (inside user click gesture)
    const nativeOk = await startNativeWakeLock();
    if (nativeOk) {
      stopFallbackVideo();
      activeRef.current = true;
      setKeepAwake(true);
      setAwakeMode('native');
      onFeedback?.('Screen will stay awake while scoring', 'success');
      return true;
    }

    // 2. Fallback to silent inline canvas-stream video (works in iframes & older iOS PWAs)
    const fallbackOk = await startFallbackVideo();
    if (fallbackOk) {
      activeRef.current = true;
      setKeepAwake(true);
      setAwakeMode('video');
      onFeedback?.('Screen will stay awake while scoring', 'success');
      return true;
    }

    activeRef.current = false;
    setKeepAwake(false);
    setAwakeMode(null);
    onFeedback?.(
      'Keep Awake is blocked in this browser view — open directly in Safari or Chrome',
      'error'
    );
    return false;
  }, [startNativeWakeLock, startFallbackVideo, stopFallbackVideo, onFeedback]);

  const toggleKeepAwake = useCallback(async () => {
    if (activeRef.current) {
      await disableKeepAwake();
      onFeedback?.('Keep Awake turned off', 'info');
    } else {
      await enableKeepAwake();
    }
  }, [disableKeepAwake, enableKeepAwake, onFeedback]);

  // Re-acquire lock/video automatically when returning from background/lock screen
  useEffect(() => {
    if (typeof document === 'undefined') return;
    const handleVisibility = async () => {
      if (document.visibilityState === 'visible' && activeRef.current) {
        if (awakeMode === 'native') {
          const ok = await startNativeWakeLock();
          if (!ok) {
            await startFallbackVideo();
          }
        } else if (awakeMode === 'video') {
          await startFallbackVideo();
        }
      }
    };
    document.addEventListener('visibilitychange', handleVisibility);
    return () => {
      document.removeEventListener('visibilitychange', handleVisibility);
    };
  }, [awakeMode, startNativeWakeLock, startFallbackVideo]);

  // Clean up on app unmount
  useEffect(() => {
    return () => {
      activeRef.current = false;
      stopNativeWakeLock();
      stopFallbackVideo();
    };
  }, [stopNativeWakeLock, stopFallbackVideo]);

  return {
    keepAwake,
    awakeMode,
    toggleKeepAwake
  };
}
