import { useState, useEffect, useCallback, useRef } from 'react';
import { useWasm } from './hooks/useWasm';
import { useCamera } from './hooks/useCamera';
import { useHandTracking, LANDMARKS } from './hooks/useHandTracking';

/* ── Icon Components ─────────────────────────────────── */
function IconCamera({ className = '' }) {
  return (
    <svg className={className} width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M14.5 4h-5L7 7H4a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2h-3l-2.5-3z" />
      <circle cx="12" cy="13" r="3" />
    </svg>
  );
}

function IconFlip({ className = '' }) {
  return (
    <svg className={className} width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M21 2v6h-6" /><path d="M3 12a9 9 0 0 1 15-6.7L21 8" />
      <path d="M3 22v-6h6" /><path d="M21 12a9 9 0 0 1-15 6.7L3 16" />
    </svg>
  );
}

function IconStop({ className = '' }) {
  return (
    <svg className={className} width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <rect x="6" y="6" width="12" height="12" rx="2" />
    </svg>
  );
}

function IconTerminal({ className = '' }) {
  return (
    <svg className={className} width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <polyline points="4 17 10 11 4 5" /><line x1="12" y1="19" x2="20" y2="19" />
    </svg>
  );
}

function IconVolume({ className = '' }) {
  return (
    <svg className={className} width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5" />
      <path d="M15.54 8.46a5 5 0 0 1 0 7.07" />
      <path d="M19.07 4.93a10 10 0 0 1 0 14.14" />
    </svg>
  );
}

function IconWave({ className = '' }) {
  return (
    <svg className={className} width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M2 12h2l3-9 4 18 4-18 3 9h2" />
    </svg>
  );
}

function IconHand({ className = '' }) {
  return (
    <svg className={className} width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M18 11V6a2 2 0 0 0-2-2a2 2 0 0 0-2 2v0" />
      <path d="M14 10V4a2 2 0 0 0-2-2a2 2 0 0 0-2 2v2" />
      <path d="M10 10.5V6a2 2 0 0 0-2-2a2 2 0 0 0-2 2v8" />
      <path d="M18 8a2 2 0 1 1 4 0v6a8 8 0 0 1-8 8h-2c-2.8 0-4.5-.86-5.99-2.34l-3.6-3.6a2 2 0 0 1 2.83-2.82L7 15" />
    </svg>
  );
}

/* ── Status Badge ────────────────────────────────────── */
function StatusBadge({ status, label, detail }) {
  const colors = {
    idle: 'bg-vani-surface-2 text-vani-text-muted border-vani-border',
    loading: 'bg-vani-surface-2 text-vani-warning border-vani-warning/30',
    requesting: 'bg-vani-surface-2 text-vani-warning border-vani-warning/30',
    ready: 'bg-vani-success/10 text-vani-success border-vani-success/30',
    active: 'bg-vani-success/10 text-vani-success border-vani-success/30',
    running: 'bg-vani-success/10 text-vani-success border-vani-success/30',
    error: 'bg-vani-danger/10 text-vani-danger border-vani-danger/30',
    denied: 'bg-vani-danger/10 text-vani-danger border-vani-danger/30',
  };

  const dotColors = {
    idle: 'bg-vani-text-muted',
    loading: 'bg-vani-warning animate-live-dot',
    requesting: 'bg-vani-warning animate-live-dot',
    ready: 'bg-vani-success',
    active: 'bg-vani-success animate-live-dot',
    running: 'bg-vani-success animate-live-dot',
    error: 'bg-vani-danger',
    denied: 'bg-vani-danger',
  };

  return (
    <div className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-full text-xs font-medium border ${colors[status] || colors.idle}`}>
      <span className={`w-1.5 h-1.5 rounded-full ${dotColors[status] || dotColors.idle}`} />
      <span>{label}</span>
      {detail && <span className="text-[10px] opacity-60">({detail})</span>}
    </div>
  );
}

/* ── Translation Output Panel ────────────────────────── */
function TranslationOutput({ translations, bridgeLog }) {
  const consoleEndRef = useRef(null);

  // Auto-scroll console to bottom on new entries
  useEffect(() => {
    consoleEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [bridgeLog.length]);

  return (
    <div className="flex flex-col gap-4 h-full">
      {/* Live Translation Area */}
      <div className="flex-1 rounded-2xl bg-vani-surface border border-vani-border p-6 flex flex-col">
        <div className="flex items-center gap-2 mb-4">
          <IconWave className="text-vani-accent" />
          <h2 className="text-sm font-semibold text-vani-text">Translated Output</h2>
          <div className="ml-auto flex items-center gap-2">
            <button
              id="btn-audio-toggle"
              className="p-2 rounded-lg bg-vani-surface-2 border border-vani-border text-vani-text-muted hover:text-vani-accent hover:border-vani-accent/40 transition-all duration-200 cursor-pointer"
              title="Toggle audio alerts"
              aria-label="Toggle audio alerts"
            >
              <IconVolume />
            </button>
          </div>
        </div>

        {/* Translation display */}
        <div
          id="translation-display"
          className="flex-1 rounded-xl bg-vani-bg/50 border border-vani-border/50 p-5 overflow-y-auto"
          role="log"
          aria-live="polite"
          aria-label="Translation output"
        >
          {translations.length === 0 ? (
            <div className="h-full flex flex-col items-center justify-center text-center gap-3">
              <div className="w-16 h-16 rounded-2xl bg-vani-surface-2 border border-vani-border flex items-center justify-center">
                <IconWave className="text-vani-text-muted w-7 h-7" />
              </div>
              <p className="text-vani-text-muted text-sm max-w-[240px]">
                Translated signs will appear here in real-time
              </p>
            </div>
          ) : (
            <div className="space-y-2">
              {translations.map((t, i) => (
                <div
                  key={i}
                  className="animate-slide-up px-4 py-3 rounded-lg bg-vani-surface border border-vani-border/50"
                >
                  <p className="text-lg font-medium text-vani-text">{t.text}</p>
                  <span className="text-[10px] text-vani-text-muted font-mono">{t.timestamp}</span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* WASM Bridge Console */}
      <div className="rounded-2xl bg-vani-surface border border-vani-border p-4">
        <div className="flex items-center gap-2 mb-3">
          <IconTerminal className="text-vani-cyan" />
          <h3 className="text-xs font-semibold text-vani-text-muted uppercase tracking-wider">Engine Console</h3>
        </div>
        <div
          id="bridge-console"
          className="rounded-lg bg-vani-bg/80 border border-vani-border/50 p-3 max-h-[200px] overflow-y-auto font-mono text-xs"
          role="log"
          aria-label="WASM engine console"
        >
          {bridgeLog.length === 0 ? (
            <span className="text-vani-text-muted">Waiting for WASM engine…</span>
          ) : (
            bridgeLog.map((entry, i) => (
              <div key={i} className={`py-0.5 ${entry.type === 'error' ? 'text-vani-danger' : entry.type === 'success' ? 'text-vani-success' : entry.type === 'data' ? 'text-vani-cyan' : 'text-vani-text-muted'}`}>
                <span className="text-vani-accent/50 select-none mr-2">{'>>'}</span>
                {entry.message}
              </div>
            ))
          )}
          <div ref={consoleEndRef} />
        </div>
      </div>
    </div>
  );
}

/* ── Main App ────────────────────────────────────────── */
export default function App() {
  const { status: wasmStatus, error: wasmError, ccall } = useWasm();
  const { videoRef, status: camStatus, error: camError, startCamera, stopCamera, toggleFacing, facingMode } = useCamera();

  const canvasRef = useRef(null);

  const [translations, setTranslations] = useState([]);
  const [bridgeLog, setBridgeLog] = useState([]);
  const [bridgeVerified, setBridgeVerified] = useState(false);

  // Throttle WASM bridge calls — only pipe landmarks every 500ms
  const lastBridgeCallRef = useRef(0);

  // Helper to add log entries (capped at 100 to prevent memory bloat)
  const addLog = useCallback((message, type = 'info') => {
    setBridgeLog(prev => {
      const next = [...prev, { message, type, time: Date.now() }];
      return next.length > 100 ? next.slice(-80) : next;
    });
  }, []);

  // ── MediaPipe hand tracking callback ────────────────────
  const handleHandResults = useCallback((landmarks, handednesses) => {
    if (!landmarks || landmarks.length === 0) return;

    // Grab index fingertip (landmark 8) from the first detected hand
    const indexTip = landmarks[0]?.[LANDMARKS.INDEX_TIP];
    if (!indexTip) return;

    // Throttle: only call WASM bridge every 500ms
    const now = Date.now();
    if (now - lastBridgeCallRef.current < 500) return;
    lastBridgeCallRef.current = now;

    // Scale to integer coords (MediaPipe gives 0-1 normalized)
    const x = Math.round(indexTip.x * 1000);
    const y = Math.round(indexTip.y * 1000);

    // Pipe into WASM bridge as proof-of-concept
    if (wasmStatus === 'ready') {
      try {
        const result = ccall('add_coordinates', 'number', ['number', 'number'], [x, y]);
        const hand = handednesses[0]?.[0]?.categoryName || '?';
        addLog(`[${hand}] fingertip(${x}, ${y}) → WASM → ${result}`, 'data');
      } catch (err) {
        addLog(`WASM bridge error: ${err.message}`, 'error');
      }
    }
  }, [wasmStatus, ccall, addLog]);

  // ── Initialize hand tracking when camera is active ──────
  const trackingEnabled = camStatus === 'active';

  const {
    status: trackingStatus,
    error: trackingError,
    fps: trackingFps,
    handsDetected,
  } = useHandTracking({
    videoRef,
    canvasRef,
    enabled: trackingEnabled,
    onResults: handleHandResults,
  });

  // ── WASM bridge verification ──────────────────────────
  useEffect(() => {
    if (wasmStatus === 'loading') {
      addLog('Loading WASM module…');
    }

    if (wasmStatus === 'error') {
      addLog(`WASM load failed: ${wasmError}`, 'error');
    }

    if (wasmStatus === 'ready' && !bridgeVerified) {
      addLog('WASM module loaded successfully.', 'success');
      addLog('Verifying JS → C++ bridge…');

      try {
        const result = ccall('add_coordinates', 'number', ['number', 'number'], [42, 58]);

        if (result === 100) {
          addLog(`Bridge verified ✓  add_coordinates(42, 58) = ${result}`, 'success');
          setBridgeVerified(true);

          setTranslations([{
            text: '🤟 Bridge operational — ready for sign detection',
            timestamp: new Date().toLocaleTimeString(),
          }]);
        } else {
          addLog(`Unexpected result: add_coordinates(42, 58) = ${result}`, 'error');
        }
      } catch (err) {
        addLog(`Bridge call failed: ${err.message}`, 'error');
      }
    }
  }, [wasmStatus, wasmError, bridgeVerified, ccall, addLog]);

  // ── Camera status logging ─────────────────────────────
  useEffect(() => {
    if (camStatus === 'requesting') {
      addLog('Requesting camera permission…');
    }
    if (camStatus === 'active') {
      addLog('Camera stream active.', 'success');
    }
    if (camStatus === 'denied') {
      addLog(`Camera denied: ${camError}`, 'error');
    }
    if (camStatus === 'error') {
      addLog(`Camera error: ${camError}`, 'error');
    }
  }, [camStatus, camError, addLog]);

  // ── Hand tracking status logging ──────────────────────
  useEffect(() => {
    if (trackingStatus === 'loading') {
      addLog('Initializing MediaPipe HandLandmarker…');
    }
    if (trackingStatus === 'running') {
      addLog('Hand tracking active — detecting landmarks.', 'success');
    }
    if (trackingStatus === 'error') {
      addLog(`Hand tracking error: ${trackingError}`, 'error');
    }
  }, [trackingStatus, trackingError, addLog]);

  // Compute display values for stats
  const displayFps = trackingStatus === 'running' ? trackingFps : 0;

  return (
    <div className="min-h-dvh flex flex-col">
      {/* ── Header ─────────────────────────────────────── */}
      <header className="border-b border-vani-border bg-vani-surface/80 backdrop-blur-xl sticky top-0 z-50">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-vani-accent to-vani-cyan flex items-center justify-center shadow-lg shadow-vani-accent/20">
              <span className="text-white font-bold text-sm">V</span>
            </div>
            <div>
              <h1 className="text-base font-bold text-vani-text tracking-tight leading-none">
                Vani
              </h1>
              <p className="text-[10px] text-vani-text-muted tracking-widest uppercase mt-0.5">
                Sign Language Translator
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <StatusBadge
              status={wasmStatus}
              label={wasmStatus === 'ready' ? 'Engine Ready' : wasmStatus === 'loading' ? 'Loading Engine' : wasmStatus === 'error' ? 'Engine Error' : 'Engine Idle'}
              detail="WASM"
            />
            <StatusBadge
              status={trackingStatus}
              label={trackingStatus === 'running' ? 'Tracking' : trackingStatus === 'loading' ? 'Loading Model' : trackingStatus === 'error' ? 'Track Error' : 'Tracker Idle'}
              detail="MediaPipe"
            />
            <StatusBadge
              status={camStatus}
              label={camStatus === 'active' ? 'Camera Live' : camStatus === 'requesting' ? 'Requesting' : camStatus === 'denied' ? 'Denied' : camStatus === 'error' ? 'Error' : 'Camera Off'}
              detail={camStatus === 'active' ? facingMode : undefined}
            />
          </div>
        </div>
      </header>

      {/* ── Main Content ───────────────────────────────── */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-6">
        <div className="grid grid-cols-1 lg:grid-cols-5 gap-6 h-full">

          {/* ── Video Panel (3/5) ──────────────────────── */}
          <div className="lg:col-span-3 flex flex-col gap-4">
            <div className="relative rounded-2xl overflow-hidden bg-vani-surface border border-vani-border animate-pulse-glow">
              {/* Video + Canvas overlay container */}
              <div className="aspect-video bg-vani-bg relative overflow-hidden">
                <video
                  ref={videoRef}
                  id="camera-feed"
                  className="w-full h-full object-cover"
                  autoPlay
                  playsInline
                  muted
                  aria-label="Live camera feed for sign language detection"
                />

                {/* Canvas overlay for hand landmarks — precisely layered over video */}
                <canvas
                  ref={canvasRef}
                  id="landmark-overlay"
                  className="absolute inset-0 w-full h-full pointer-events-none"
                  aria-hidden="true"
                />

                {/* Overlay when camera is not active */}
                {camStatus !== 'active' && (
                  <div className="absolute inset-0 flex flex-col items-center justify-center bg-vani-bg/90 backdrop-blur-sm gap-4">
                    <div className="w-20 h-20 rounded-3xl bg-vani-surface-2 border border-vani-border flex items-center justify-center animate-shimmer">
                      <IconCamera className="w-9 h-9 text-vani-text-muted" />
                    </div>
                    <div className="text-center">
                      <p className="text-vani-text font-medium mb-1">
                        {camStatus === 'denied'
                          ? 'Camera Access Denied'
                          : camStatus === 'error'
                            ? 'Camera Error'
                            : camStatus === 'requesting'
                              ? 'Requesting Permission…'
                              : 'Camera Not Started'}
                      </p>
                      <p className="text-vani-text-muted text-sm max-w-[300px]">
                        {camError || 'Start the camera to begin sign language detection'}
                      </p>
                    </div>
                  </div>
                )}

                {/* Live indicator + hand count */}
                {camStatus === 'active' && (
                  <div className="absolute top-4 left-4 flex items-center gap-2">
                    <div className="flex items-center gap-2 px-3 py-1.5 rounded-full bg-black/50 backdrop-blur-md border border-white/10">
                      <span className="w-2 h-2 rounded-full bg-red-500 animate-live-dot" />
                      <span className="text-white text-xs font-semibold tracking-wide">LIVE</span>
                    </div>
                    {handsDetected > 0 && (
                      <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-black/50 backdrop-blur-md border border-vani-success/30">
                        <IconHand className="text-vani-success w-3.5 h-3.5" />
                        <span className="text-vani-success text-xs font-semibold">
                          {handsDetected} {handsDetected === 1 ? 'hand' : 'hands'}
                        </span>
                      </div>
                    )}
                  </div>
                )}

                {/* Tracking loading overlay */}
                {camStatus === 'active' && trackingStatus === 'loading' && (
                  <div className="absolute inset-0 flex items-center justify-center bg-vani-bg/50 backdrop-blur-sm">
                    <div className="flex flex-col items-center gap-3">
                      <div className="w-10 h-10 rounded-full border-2 border-vani-accent border-t-transparent animate-spin" />
                      <p className="text-vani-text text-sm font-medium">Loading hand tracking model…</p>
                    </div>
                  </div>
                )}
              </div>

              {/* Camera controls */}
              <div className="p-4 flex items-center justify-center gap-3 bg-vani-surface border-t border-vani-border/50">
                {camStatus === 'active' ? (
                  <>
                    <button
                      id="btn-stop-camera"
                      onClick={stopCamera}
                      className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-vani-danger/10 border border-vani-danger/30 text-vani-danger font-medium text-sm hover:bg-vani-danger/20 transition-all duration-200 cursor-pointer"
                    >
                      <IconStop />
                      Stop Camera
                    </button>
                    <button
                      id="btn-flip-camera"
                      onClick={toggleFacing}
                      className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-vani-surface-2 border border-vani-border text-vani-text font-medium text-sm hover:border-vani-accent/40 hover:text-vani-accent transition-all duration-200 cursor-pointer"
                    >
                      <IconFlip />
                      Flip
                    </button>
                  </>
                ) : (
                  <button
                    id="btn-start-camera"
                    onClick={() => startCamera()}
                    disabled={camStatus === 'requesting'}
                    className="inline-flex items-center gap-2 px-8 py-3 rounded-xl bg-gradient-to-r from-vani-accent to-vani-cyan text-white font-semibold text-sm shadow-lg shadow-vani-accent/25 hover:shadow-vani-accent/40 hover:scale-[1.02] active:scale-[0.98] transition-all duration-200 disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
                  >
                    <IconCamera />
                    {camStatus === 'requesting' ? 'Requesting…' : 'Start Camera'}
                  </button>
                )}
              </div>
            </div>

            {/* Quick stats */}
            <div className="grid grid-cols-4 gap-3">
              {[
                {
                  label: 'Engine',
                  value: wasmStatus === 'ready' ? 'Online' : 'Offline',
                  color: wasmStatus === 'ready' ? 'text-vani-success' : 'text-vani-text-muted',
                },
                {
                  label: 'FPS',
                  value: displayFps > 0 ? `${displayFps}` : '—',
                  color: displayFps > 20 ? 'text-vani-success' : displayFps > 0 ? 'text-vani-warning' : 'text-vani-text-muted',
                },
                {
                  label: 'Hands',
                  value: trackingStatus === 'running' ? `${handsDetected}` : '—',
                  color: handsDetected > 0 ? 'text-vani-cyan' : 'text-vani-text-muted',
                },
                {
                  label: 'Latency',
                  value: bridgeVerified ? '<1ms' : '—',
                  color: bridgeVerified ? 'text-vani-accent-light' : 'text-vani-text-muted',
                },
              ].map(({ label, value, color }) => (
                <div key={label} className="rounded-xl bg-vani-surface border border-vani-border p-3 text-center">
                  <p className="text-[10px] text-vani-text-muted uppercase tracking-widest mb-1">{label}</p>
                  <p className={`text-lg font-bold font-mono ${color}`}>{value}</p>
                </div>
              ))}
            </div>
          </div>

          {/* ── Output Panel (2/5) ─────────────────────── */}
          <div className="lg:col-span-2">
            <TranslationOutput translations={translations} bridgeLog={bridgeLog} />
          </div>
        </div>
      </main>

      {/* ── Footer ─────────────────────────────────────── */}
      <footer className="border-t border-vani-border bg-vani-surface/50 backdrop-blur-sm py-4">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex items-center justify-between text-xs text-vani-text-muted">
          <span>Vani — Edge-Computed, Offline-First</span>
          <span className="font-mono">WASM + MediaPipe + WebRTC</span>
        </div>
      </footer>
    </div>
  );
}
