import { useState, useEffect, useRef, useCallback } from 'react';

/**
 * useCamera — Manages webcam access via getUserMedia.
 * 
 * Returns a ref to attach to a <video> element, stream status,
 * and controls for starting/stopping the camera.
 */
export function useCamera() {
  const videoRef = useRef(null);
  const streamRef = useRef(null);
  const [status, setStatus] = useState('idle');  // idle | requesting | active | denied | error
  const [error, setError] = useState(null);
  const [facingMode, setFacingMode] = useState('user'); // 'user' | 'environment'

  const startCamera = useCallback(async (facing = facingMode) => {
    setStatus('requesting');
    setError(null);

    try {
      // Stop any existing stream first
      if (streamRef.current) {
        streamRef.current.getTracks().forEach(track => track.stop());
      }

      const constraints = {
        video: {
          facingMode: facing,
          width: { ideal: 1280 },
          height: { ideal: 720 },
          frameRate: { ideal: 30 },
        },
        audio: false,
      };

      const stream = await navigator.mediaDevices.getUserMedia(constraints);
      streamRef.current = stream;

      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play();
      }

      setFacingMode(facing);
      setStatus('active');
    } catch (err) {
      console.error('[useCamera] Error:', err);

      if (err.name === 'NotAllowedError' || err.name === 'PermissionDeniedError') {
        setStatus('denied');
        setError('Camera permission was denied. Please allow camera access to use Vani.');
      } else if (err.name === 'NotFoundError' || err.name === 'DevicesNotFoundError') {
        setStatus('error');
        setError('No camera found. Please connect a webcam.');
      } else {
        setStatus('error');
        setError(err.message || 'Could not access the camera.');
      }
    }
  }, [facingMode]);

  const stopCamera = useCallback(() => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach(track => track.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    setStatus('idle');
  }, []);

  const toggleFacing = useCallback(() => {
    const next = facingMode === 'user' ? 'environment' : 'user';
    startCamera(next);
  }, [facingMode, startCamera]);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      if (streamRef.current) {
        streamRef.current.getTracks().forEach(track => track.stop());
      }
    };
  }, []);

  return {
    videoRef,
    status,
    error,
    facingMode,
    startCamera,
    stopCamera,
    toggleFacing,
  };
}
