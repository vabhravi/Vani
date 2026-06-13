import { useState, useEffect, useCallback, useRef } from 'react';
import { useWasm } from './hooks/useWasm';
import { useCamera } from './hooks/useCamera';
import { useHandTracking, LANDMARKS } from './hooks/useHandTracking';
import { useTTS } from './hooks/useTTS';

/* ── Inline SVG Icons ────────────────────────────────── */
const Icon = ({ d, size = 20, className = '' }) => (
  <svg className={className} width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d={d} /></svg>
);
const IconCamera = (p) => <Icon {...p} d="M14.5 4h-5L7 7H4a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2h-3l-2.5-3z M12 13a3 3 0 1 0 0-6 3 3 0 0 0 0 6z" />;
const IconFlip = (p) => <Icon {...p} size={18} d="M21 2v6h-6 M3 12a9 9 0 0 1 15-6.7L21 8 M3 22v-6h6 M21 12a9 9 0 0 1-15 6.7L3 16" />;
const IconStop = (p) => <svg {...p} width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><rect x="6" y="6" width="12" height="12" rx="2" /></svg>;
const IconTerminal = (p) => <Icon {...p} size={16} d="M4 17l6-6-6-6 M12 19h8" />;
const IconWave = (p) => <Icon {...p} size={18} d="M2 12h2l3-9 4 18 4-18 3 9h2" />;
const IconHand = (p) => <Icon {...p} size={16} d="M18 11V6a2 2 0 0 0-4 0 M14 10V4a2 2 0 0 0-4 0v2 M10 10.5V6a2 2 0 0 0-4 0v8 M18 8a2 2 0 1 1 4 0v6a8 8 0 0 1-8 8h-2c-2.8 0-4.5-.86-5.99-2.34l-3.6-3.6a2 2 0 0 1 2.83-2.82L7 15" />;

/* ── Gesture Emoji Map ───────────────────────────────── */
const GESTURE_EMOJI = {
  'Open Palm': '🖐️', 'Closed Fist': '✊', 'Peace Sign': '✌️',
  'Thumbs Up': '👍', 'Pointing': '☝️', 'Rock On': '🤟',
  'Three': '3️⃣', 'Four': '4️⃣', 'Call Me': '🤙', 'Unknown': '❓',
};

/* ── Status Badge ────────────────────────────────────── */
function StatusBadge({ status, label, detail }) {
  const c = { idle: 'text-vani-text-muted border-vani-border', loading: 'text-vani-warning border-vani-warning/30', requesting: 'text-vani-warning border-vani-warning/30', ready: 'text-vani-success border-vani-success/30', active: 'text-vani-success border-vani-success/30', running: 'text-vani-success border-vani-success/30', error: 'text-vani-danger border-vani-danger/30', denied: 'text-vani-danger border-vani-danger/30' };
  const animate = ['loading', 'requesting', 'active', 'running'].includes(status) ? 'animate-live-dot' : '';
  return (
    <div className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-full text-xs font-medium border bg-vani-surface-2 ${c[status] || c.idle}`}>
      <span className={`w-1.5 h-1.5 rounded-full bg-current ${animate}`} />
      <span>{label}</span>
      {detail && <span className="text-[10px] opacity-60">({detail})</span>}
    </div>
  );
}

/* ── Gesture Display ─────────────────────────────────── */
function GestureDisplay({ gesture }) {
  if (!gesture) return (
    <div className="h-full flex flex-col items-center justify-center text-center gap-3">
      <div className="w-16 h-16 rounded-2xl bg-vani-surface-2 border border-vani-border flex items-center justify-center">
        <IconWave className="text-vani-text-muted w-7 h-7" />
      </div>
      <p className="text-vani-text-muted text-sm max-w-[240px]">Detected gestures will appear here in real-time</p>
    </div>
  );
  return (
    <div className="h-full flex flex-col items-center justify-center gap-4 animate-fade-in">
      <span className="text-7xl">{GESTURE_EMOJI[gesture] || '❓'}</span>
      <p className="text-3xl font-bold text-vani-text tracking-tight">{gesture}</p>
    </div>
  );
}

/* ── Translation Output Panel ────────────────────────── */
function TranslationOutput({ gesture, history, bridgeLog, ttsEnabled, ttsSpeaking, onToggleTTS }) {
  const consoleEndRef = useRef(null);
  useEffect(() => { consoleEndRef.current?.scrollIntoView({ behavior: 'smooth' }); }, [bridgeLog.length]);

  return (
    <div className="flex flex-col gap-4 h-full">
      {/* Live gesture */}
      <div className="flex-1 rounded-2xl bg-vani-surface border border-vani-border p-6 flex flex-col">
        <div className="flex items-center gap-2 mb-4">
          <IconWave className="text-vani-accent" />
          <h2 className="text-sm font-semibold text-vani-text">Detected Gesture</h2>
          <div className="ml-auto flex items-center gap-2">
            {ttsSpeaking && <span className="text-[10px] text-vani-accent animate-live-dot font-mono">♪ speaking</span>}
            <button
              id="btn-tts-toggle"
              onClick={onToggleTTS}
              className={`p-2 rounded-lg border text-sm transition-all duration-200 cursor-pointer ${
                ttsEnabled
                  ? 'bg-vani-accent/15 border-vani-accent/40 text-vani-accent hover:bg-vani-accent/25'
                  : 'bg-vani-surface-2 border-vani-border text-vani-text-muted hover:text-vani-text'
              }`}
              title={ttsEnabled ? 'Mute voice' : 'Enable voice'}
              aria-label={ttsEnabled ? 'Mute voice output' : 'Enable voice output'}
            >
              {ttsEnabled ? '🔊' : '🔇'}
            </button>
          </div>
        </div>
        <div id="gesture-display" className="flex-1 rounded-xl bg-vani-bg/50 border border-vani-border/50 p-5 overflow-hidden" role="status" aria-live="polite" aria-label="Detected gesture">
          <GestureDisplay gesture={gesture} />
        </div>
      </div>

      {/* Gesture history */}
      {history.length > 0 && (
        <div className="rounded-2xl bg-vani-surface border border-vani-border p-4">
          <h3 className="text-xs font-semibold text-vani-text-muted uppercase tracking-wider mb-3">Recent Gestures</h3>
          <div className="flex flex-wrap gap-2">
            {history.map((g, i) => (
              <span key={i} className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-vani-surface-2 border border-vani-border text-xs font-medium text-vani-text animate-slide-up">
                <span>{GESTURE_EMOJI[g.text] || '❓'}</span>{g.text}
              </span>
            ))}
          </div>
        </div>
      )}

      {/* Engine Console */}
      <div className="rounded-2xl bg-vani-surface border border-vani-border p-4">
        <div className="flex items-center gap-2 mb-3">
          <IconTerminal className="text-vani-cyan" />
          <h3 className="text-xs font-semibold text-vani-text-muted uppercase tracking-wider">Engine Console</h3>
        </div>
        <div id="bridge-console" className="rounded-lg bg-vani-bg/80 border border-vani-border/50 p-3 max-h-[180px] overflow-y-auto font-mono text-xs" role="log" aria-label="WASM engine console">
          {bridgeLog.length === 0 ? (
            <span className="text-vani-text-muted">Waiting for WASM engine…</span>
          ) : bridgeLog.map((e, i) => (
            <div key={i} className={`py-0.5 ${e.type === 'error' ? 'text-vani-danger' : e.type === 'success' ? 'text-vani-success' : e.type === 'data' ? 'text-vani-cyan' : 'text-vani-text-muted'}`}>
              <span className="text-vani-accent/50 select-none mr-2">{'>>'}</span>{e.message}
            </div>
          ))}
          <div ref={consoleEndRef} />
        </div>
      </div>
    </div>
  );
}

/* ── Main App ────────────────────────────────────────── */
export default function App() {
  const { status: wasmStatus, error: wasmError, ccall, wasmFree, readString, writeF32Array } = useWasm();
  const { videoRef, status: camStatus, error: camError, startCamera, stopCamera, toggleFacing, facingMode } = useCamera();
  const { speak, toggle: toggleTTS, enabled: ttsEnabled, speaking: ttsSpeaking } = useTTS({ cooldownMs: 1800, rate: 0.95, pitch: 1.15 });
  const canvasRef = useRef(null);

  const [currentGesture, setCurrentGesture] = useState(null);
  const [gestureHistory, setGestureHistory] = useState([]);
  const [bridgeLog, setBridgeLog] = useState([]);
  const [bridgeVerified, setBridgeVerified] = useState(false);

  const lastGestureRef = useRef(null);
  const lastBridgeCallRef = useRef(0);

  const addLog = useCallback((message, type = 'info') => {
    setBridgeLog(prev => {
      const next = [...prev, { message, type, time: Date.now() }];
      return next.length > 100 ? next.slice(-80) : next;
    });
  }, []);

  // ── MediaPipe → WASM gesture pipeline ────────────────
  const handleHandResults = useCallback((landmarks, handednesses) => {
    if (!landmarks?.length || wasmStatus !== 'ready') return;

    const now = Date.now();
    if (now - lastBridgeCallRef.current < 150) return; // Throttle to ~6-7 calls/sec
    lastBridgeCallRef.current = now;

    const hand = landmarks[0];
    // Build flat Float32Array: [x0..x20, y0..y20]
    const flat = new Float32Array(42);
    for (let i = 0; i < 21; i++) {
      flat[i] = hand[i].x;       // x coords
      flat[i + 21] = hand[i].y;  // y coords
    }

    // Write to WASM heap, call predict_gesture, read result, free
    const ptr = writeF32Array(flat);
    if (!ptr) return;

    try {
      const resultPtr = ccall('predict_gesture', 'number', ['number', 'number'], [ptr, 42]);
      const gesture = readString(resultPtr);

      if (gesture && gesture !== 'Error: Invalid input') {
        setCurrentGesture(gesture);

        // Only log, speak & add to history when gesture changes
        if (gesture !== lastGestureRef.current) {
          lastGestureRef.current = gesture;
          const handName = handednesses?.[0]?.[0]?.categoryName || '?';
          addLog(`[${handName}] → "${gesture}"`, 'data');
          if (gesture !== 'Unknown') {
            speak(gesture);
            setGestureHistory(prev => [{ text: gesture, time: now }, ...prev].slice(0, 12));
          }
        }
      }
    } catch (err) {
      addLog(`WASM error: ${err.message}`, 'error');
    } finally {
      wasmFree(ptr);
    }
  }, [wasmStatus, ccall, readString, writeF32Array, wasmFree, addLog, speak]);

  // Clear gesture when no hands are detected for 1s
  const noHandsTimerRef = useRef(null);
  const handleHandResultsWrapped = useCallback((landmarks, handednesses) => {
    if (noHandsTimerRef.current) { clearTimeout(noHandsTimerRef.current); noHandsTimerRef.current = null; }
    handleHandResults(landmarks, handednesses);
  }, [handleHandResults]);

  const trackingEnabled = camStatus === 'active';
  const { status: trackingStatus, error: trackingError, fps: trackingFps, handsDetected } = useHandTracking({
    videoRef, canvasRef, enabled: trackingEnabled, onResults: handleHandResultsWrapped,
  });

  // Clear gesture when hands disappear
  useEffect(() => {
    if (trackingStatus === 'running' && handsDetected === 0) {
      noHandsTimerRef.current = setTimeout(() => {
        setCurrentGesture(null);
        lastGestureRef.current = null;
      }, 800);
    }
    return () => { if (noHandsTimerRef.current) clearTimeout(noHandsTimerRef.current); };
  }, [handsDetected, trackingStatus]);

  // ── WASM bridge verification ──────────────────────────
  useEffect(() => {
    if (wasmStatus === 'loading') addLog('Loading WASM module…');
    if (wasmStatus === 'error') addLog(`WASM load failed: ${wasmError}`, 'error');
    if (wasmStatus === 'ready' && !bridgeVerified) {
      addLog('WASM module loaded successfully.', 'success');
      try {
        const r = ccall('add_coordinates', 'number', ['number', 'number'], [42, 58]);
        if (r === 100) {
          addLog(`Bridge verified ✓ add_coordinates(42, 58) = ${r}`, 'success');
          addLog('Gesture classifier ready — show your hands!', 'success');
          setBridgeVerified(true);
        }
      } catch (err) { addLog(`Bridge call failed: ${err.message}`, 'error'); }
    }
  }, [wasmStatus, wasmError, bridgeVerified, ccall, addLog]);

  // ── Status logging ────────────────────────────────────
  useEffect(() => {
    if (camStatus === 'active') addLog('Camera stream active.', 'success');
    else if (camStatus === 'requesting') addLog('Requesting camera permission…');
    else if (camStatus === 'denied') addLog(`Camera denied: ${camError}`, 'error');
    else if (camStatus === 'error') addLog(`Camera error: ${camError}`, 'error');
  }, [camStatus, camError, addLog]);

  useEffect(() => {
    if (trackingStatus === 'loading') addLog('Initializing MediaPipe HandLandmarker…');
    else if (trackingStatus === 'running') addLog('Hand tracking active.', 'success');
    else if (trackingStatus === 'error') addLog(`Tracking error: ${trackingError}`, 'error');
  }, [trackingStatus, trackingError, addLog]);

  const displayFps = trackingStatus === 'running' ? trackingFps : 0;

  return (
    <div className="min-h-dvh flex flex-col">
      {/* Header */}
      <header className="border-b border-vani-border bg-vani-surface/80 backdrop-blur-xl sticky top-0 z-50">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-vani-accent to-vani-cyan flex items-center justify-center shadow-lg shadow-vani-accent/20">
              <span className="text-white font-bold text-sm">V</span>
            </div>
            <div>
              <h1 className="text-base font-bold text-vani-text tracking-tight leading-none">Vani</h1>
              <p className="text-[10px] text-vani-text-muted tracking-widest uppercase mt-0.5">Sign Language Translator</p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <StatusBadge status={wasmStatus} label={wasmStatus === 'ready' ? 'Engine Ready' : wasmStatus === 'loading' ? 'Loading' : 'Idle'} detail="WASM" />
            <StatusBadge status={trackingStatus} label={trackingStatus === 'running' ? 'Tracking' : trackingStatus === 'loading' ? 'Loading' : 'Idle'} detail="MediaPipe" />
            <StatusBadge status={camStatus} label={camStatus === 'active' ? 'Live' : camStatus === 'requesting' ? 'Requesting' : 'Off'} detail="Camera" />
          </div>
        </div>
      </header>

      {/* Main */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-6">
        <div className="grid grid-cols-1 lg:grid-cols-5 gap-6 h-full">
          {/* Video Panel */}
          <div className="lg:col-span-3 flex flex-col gap-4">
            <div className="relative rounded-2xl overflow-hidden bg-vani-surface border border-vani-border animate-pulse-glow">
              <div className="aspect-video bg-vani-bg relative overflow-hidden">
                <video ref={videoRef} id="camera-feed" className="w-full h-full object-cover" autoPlay playsInline muted aria-label="Live camera feed" />
                <canvas ref={canvasRef} id="landmark-overlay" className="absolute inset-0 w-full h-full pointer-events-none" aria-hidden="true" />

                {camStatus !== 'active' && (
                  <div className="absolute inset-0 flex flex-col items-center justify-center bg-vani-bg/90 backdrop-blur-sm gap-4">
                    <div className="w-20 h-20 rounded-3xl bg-vani-surface-2 border border-vani-border flex items-center justify-center animate-shimmer">
                      <IconCamera className="w-9 h-9 text-vani-text-muted" />
                    </div>
                    <p className="text-vani-text font-medium">{camStatus === 'denied' ? 'Camera Access Denied' : camStatus === 'error' ? 'Camera Error' : camStatus === 'requesting' ? 'Requesting Permission…' : 'Camera Not Started'}</p>
                    <p className="text-vani-text-muted text-sm max-w-[300px] text-center">{camError || 'Start the camera to begin sign language detection'}</p>
                  </div>
                )}

                {camStatus === 'active' && (
                  <div className="absolute top-4 left-4 flex items-center gap-2">
                    <div className="flex items-center gap-2 px-3 py-1.5 rounded-full bg-black/50 backdrop-blur-md border border-white/10">
                      <span className="w-2 h-2 rounded-full bg-red-500 animate-live-dot" /><span className="text-white text-xs font-semibold">LIVE</span>
                    </div>
                    {handsDetected > 0 && (
                      <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-black/50 backdrop-blur-md border border-vani-success/30">
                        <IconHand className="text-vani-success w-3.5 h-3.5" />
                        <span className="text-vani-success text-xs font-semibold">{handsDetected} {handsDetected === 1 ? 'hand' : 'hands'}</span>
                      </div>
                    )}
                    {currentGesture && (
                      <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-vani-accent/20 backdrop-blur-md border border-vani-accent/40">
                        <span className="text-sm">{GESTURE_EMOJI[currentGesture]}</span>
                        <span className="text-vani-accent-light text-xs font-bold">{currentGesture}</span>
                      </div>
                    )}
                  </div>
                )}

                {camStatus === 'active' && trackingStatus === 'loading' && (
                  <div className="absolute inset-0 flex items-center justify-center bg-vani-bg/50 backdrop-blur-sm">
                    <div className="flex flex-col items-center gap-3">
                      <div className="w-10 h-10 rounded-full border-2 border-vani-accent border-t-transparent animate-spin" />
                      <p className="text-vani-text text-sm font-medium">Loading hand tracking model…</p>
                    </div>
                  </div>
                )}
              </div>

              <div className="p-4 flex items-center justify-center gap-3 bg-vani-surface border-t border-vani-border/50">
                {camStatus === 'active' ? (
                  <>
                    <button id="btn-stop-camera" onClick={stopCamera} className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-vani-danger/10 border border-vani-danger/30 text-vani-danger font-medium text-sm hover:bg-vani-danger/20 transition-all duration-200 cursor-pointer"><IconStop />Stop</button>
                    <button id="btn-flip-camera" onClick={toggleFacing} className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-vani-surface-2 border border-vani-border text-vani-text font-medium text-sm hover:border-vani-accent/40 hover:text-vani-accent transition-all duration-200 cursor-pointer"><IconFlip />Flip</button>
                  </>
                ) : (
                  <button id="btn-start-camera" onClick={() => startCamera()} disabled={camStatus === 'requesting'} className="inline-flex items-center gap-2 px-8 py-3 rounded-xl bg-gradient-to-r from-vani-accent to-vani-cyan text-white font-semibold text-sm shadow-lg shadow-vani-accent/25 hover:shadow-vani-accent/40 hover:scale-[1.02] active:scale-[0.98] transition-all duration-200 disabled:opacity-50 cursor-pointer">
                    <IconCamera />{camStatus === 'requesting' ? 'Requesting…' : 'Start Camera'}
                  </button>
                )}
              </div>
            </div>

            <div className="grid grid-cols-4 gap-3">
              {[
                { label: 'Engine', value: wasmStatus === 'ready' ? 'Online' : 'Offline', color: wasmStatus === 'ready' ? 'text-vani-success' : 'text-vani-text-muted' },
                { label: 'FPS', value: displayFps > 0 ? `${displayFps}` : '—', color: displayFps > 20 ? 'text-vani-success' : displayFps > 0 ? 'text-vani-warning' : 'text-vani-text-muted' },
                { label: 'Hands', value: trackingStatus === 'running' ? `${handsDetected}` : '—', color: handsDetected > 0 ? 'text-vani-cyan' : 'text-vani-text-muted' },
                { label: 'Gesture', value: currentGesture || '—', color: currentGesture ? 'text-vani-accent-light' : 'text-vani-text-muted' },
              ].map(({ label, value, color }) => (
                <div key={label} className="rounded-xl bg-vani-surface border border-vani-border p-3 text-center">
                  <p className="text-[10px] text-vani-text-muted uppercase tracking-widest mb-1">{label}</p>
                  <p className={`text-base font-bold font-mono truncate ${color}`}>{value}</p>
                </div>
              ))}
            </div>
          </div>

          {/* Output Panel */}
          <div className="lg:col-span-2">
            <TranslationOutput gesture={currentGesture} history={gestureHistory} bridgeLog={bridgeLog} ttsEnabled={ttsEnabled} ttsSpeaking={ttsSpeaking} onToggleTTS={toggleTTS} />
          </div>
        </div>
      </main>

      <footer className="border-t border-vani-border bg-vani-surface/50 backdrop-blur-sm py-4">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex items-center justify-between text-xs text-vani-text-muted">
          <span>Vani — Edge-Computed, Offline-First</span>
          <span className="font-mono">WASM + MediaPipe</span>
        </div>
      </footer>
    </div>
  );
}
