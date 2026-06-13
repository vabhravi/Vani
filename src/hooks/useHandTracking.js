import { useState, useEffect, useRef, useCallback } from 'react';
import { FilesetResolver, HandLandmarker, DrawingUtils } from '@mediapipe/tasks-vision';

/**
 * MediaPipe hand landmark indices.
 * @see https://ai.google.dev/edge/mediapipe/solutions/vision/hand_landmarker#models
 */
export const LANDMARKS = {
  WRIST: 0,
  THUMB_CMC: 1, THUMB_MCP: 2, THUMB_IP: 3, THUMB_TIP: 4,
  INDEX_MCP: 5, INDEX_PIP: 6, INDEX_DIP: 7, INDEX_TIP: 8,
  MIDDLE_MCP: 9, MIDDLE_PIP: 10, MIDDLE_DIP: 11, MIDDLE_TIP: 12,
  RING_MCP: 13, RING_PIP: 14, RING_DIP: 15, RING_TIP: 16,
  PINKY_MCP: 17, PINKY_PIP: 18, PINKY_DIP: 19, PINKY_TIP: 20,
};

/**
 * Hand connections for drawing skeleton lines.
 * Each pair [a, b] draws a line from landmark a to landmark b.
 */
const HAND_CONNECTIONS = [
  [0, 1], [1, 2], [2, 3], [3, 4],       // Thumb
  [0, 5], [5, 6], [6, 7], [7, 8],       // Index
  [0, 9], [9, 10], [10, 11], [11, 12],  // Middle
  [0, 13], [13, 14], [14, 15], [15, 16],// Ring
  [0, 17], [17, 18], [18, 19], [19, 20],// Pinky
  [5, 9], [9, 13], [13, 17],            // Palm
];

/**
 * useHandTracking — Manages MediaPipe HandLandmarker lifecycle.
 *
 * @param {object} options
 * @param {React.RefObject<HTMLVideoElement>} options.videoRef — Ref to the webcam <video>
 * @param {React.RefObject<HTMLCanvasElement>} options.canvasRef — Ref to the overlay <canvas>
 * @param {boolean} options.enabled — Whether tracking should be active
 * @param {function} options.onResults — Callback with (landmarks, handedness) per frame
 */
export function useHandTracking({ videoRef, canvasRef, enabled = false, onResults }) {
  const [status, setStatus] = useState('idle');  // idle | loading | running | error
  const [error, setError] = useState(null);
  const [fps, setFps] = useState(0);
  const [handsDetected, setHandsDetected] = useState(0);

  const landmarkerRef = useRef(null);
  const rafIdRef = useRef(null);
  const lastTimestampRef = useRef(-1);
  const fpsCounterRef = useRef({ frames: 0, lastTime: performance.now() });

  // ── Initialize HandLandmarker ──────────────────────────
  useEffect(() => {
    let cancelled = false;

    async function init() {
      if (!enabled) return;

      setStatus('loading');
      setError(null);

      try {
        const vision = await FilesetResolver.forVisionTasks(
          'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@latest/wasm'
        );

        const handLandmarker = await HandLandmarker.createFromOptions(vision, {
          baseOptions: {
            modelAssetPath: 'https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task',
            delegate: 'GPU',
          },
          runningMode: 'VIDEO',
          numHands: 2,
          minHandDetectionConfidence: 0.5,
          minHandPresenceConfidence: 0.5,
          minTrackingConfidence: 0.5,
        });

        if (!cancelled) {
          landmarkerRef.current = handLandmarker;
          setStatus('running');
        } else {
          handLandmarker.close();
        }
      } catch (err) {
        if (!cancelled) {
          console.error('[useHandTracking] Init failed:', err);
          setError(err.message || 'Failed to initialize hand tracking');
          setStatus('error');
        }
      }
    }

    init();

    return () => {
      cancelled = true;
      if (landmarkerRef.current) {
        landmarkerRef.current.close();
        landmarkerRef.current = null;
      }
    };
  }, [enabled]);

  // ── Detection Loop ─────────────────────────────────────
  const detectFrame = useCallback(() => {
    const video = videoRef?.current;
    const canvas = canvasRef?.current;
    const landmarker = landmarkerRef.current;

    if (!video || !canvas || !landmarker || video.readyState < 2) {
      rafIdRef.current = requestAnimationFrame(detectFrame);
      return;
    }

    const ctx = canvas.getContext('2d');

    // Match canvas size to video display size
    const displayWidth = video.clientWidth;
    const displayHeight = video.clientHeight;
    if (canvas.width !== displayWidth || canvas.height !== displayHeight) {
      canvas.width = displayWidth;
      canvas.height = displayHeight;
    }

    // Avoid duplicate timestamps (MediaPipe requires strictly increasing)
    const now = performance.now();
    if (now <= lastTimestampRef.current) {
      rafIdRef.current = requestAnimationFrame(detectFrame);
      return;
    }
    lastTimestampRef.current = now;

    // ── Detect ───────────────────────────────────────────
    const results = landmarker.detectForVideo(video, now);

    // ── Clear canvas ─────────────────────────────────────
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    const numHands = results.landmarks?.length || 0;
    setHandsDetected(numHands);

    if (numHands > 0) {
      const drawingUtils = new DrawingUtils(ctx);

      for (let i = 0; i < numHands; i++) {
        const landmarks = results.landmarks[i];
        const handedness = results.handednesses?.[i]?.[0]?.categoryName || 'Unknown';

        // Determine color per hand
        const isRight = handedness === 'Right';
        const connectionColor = isRight ? '#6c5ce7' : '#00e5ff';
        const landmarkColor = isRight ? '#a29bfe' : '#80ffea';

        // Draw connections (skeleton lines)
        drawingUtils.drawConnectors(landmarks, HandLandmarker.HAND_CONNECTIONS, {
          color: connectionColor,
          lineWidth: 3,
        });

        // Draw landmarks (joint dots)
        drawingUtils.drawLandmarks(landmarks, {
          color: landmarkColor,
          fillColor: connectionColor,
          lineWidth: 1,
          radius: 4,
        });

        // Highlight index fingertip (landmark 8) with a larger ring
        const indexTip = landmarks[LANDMARKS.INDEX_TIP];
        if (indexTip) {
          const px = indexTip.x * canvas.width;
          const py = indexTip.y * canvas.height;

          ctx.beginPath();
          ctx.arc(px, py, 10, 0, 2 * Math.PI);
          ctx.strokeStyle = '#00e676';
          ctx.lineWidth = 2.5;
          ctx.stroke();

          // Subtle label
          ctx.font = '10px "JetBrains Mono", monospace';
          ctx.fillStyle = '#00e676';
          ctx.fillText(`(${(indexTip.x * 1000).toFixed(0)}, ${(indexTip.y * 1000).toFixed(0)})`, px + 14, py - 4);
        }
      }

      // Fire callback with all landmarks and handedness data
      if (onResults) {
        onResults(results.landmarks, results.handednesses);
      }
    }

    // ── FPS counter ──────────────────────────────────────
    fpsCounterRef.current.frames++;
    const elapsed = now - fpsCounterRef.current.lastTime;
    if (elapsed >= 1000) {
      setFps(Math.round((fpsCounterRef.current.frames * 1000) / elapsed));
      fpsCounterRef.current.frames = 0;
      fpsCounterRef.current.lastTime = now;
    }

    rafIdRef.current = requestAnimationFrame(detectFrame);
  }, [videoRef, canvasRef, onResults]);

  // ── Start/stop the loop based on status ────────────────
  useEffect(() => {
    if (status === 'running' && enabled) {
      lastTimestampRef.current = -1;
      fpsCounterRef.current = { frames: 0, lastTime: performance.now() };
      rafIdRef.current = requestAnimationFrame(detectFrame);
    }

    return () => {
      if (rafIdRef.current) {
        cancelAnimationFrame(rafIdRef.current);
        rafIdRef.current = null;
      }
    };
  }, [status, enabled, detectFrame]);

  // ── Cleanup on unmount ─────────────────────────────────
  useEffect(() => {
    return () => {
      if (rafIdRef.current) {
        cancelAnimationFrame(rafIdRef.current);
      }
      if (landmarkerRef.current) {
        landmarkerRef.current.close();
        landmarkerRef.current = null;
      }
    };
  }, []);

  return {
    status,
    error,
    fps,
    handsDetected,
  };
}
