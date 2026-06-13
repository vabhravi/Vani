import { useState, useEffect, useRef, useCallback } from 'react';

/**
 * useWasm — Async loader for the Emscripten-generated WASM module.
 * 
 * Loads `createCoreModule` from /wasm/core.js, initializes it,
 * and exposes `ccall` / `cwrap` through a React-friendly interface.
 */
export function useWasm() {
  const [status, setStatus] = useState('idle');       // idle | loading | ready | error
  const [error, setError] = useState(null);
  const moduleRef = useRef(null);

  useEffect(() => {
    let cancelled = false;

    async function loadWasm() {
      setStatus('loading');

      try {
        // Dynamically import the Emscripten glue JS from /public/wasm/
        // Vite serves files from public/ at the root path
        const script = document.createElement('script');
        script.src = '/wasm/core.js';

        const loadPromise = new Promise((resolve, reject) => {
          script.onload = resolve;
          script.onerror = () => reject(new Error('Failed to load core.js'));
        });

        document.head.appendChild(script);
        await loadPromise;

        // createCoreModule is now on window (from MODULARIZE + EXPORT_NAME)
        if (!window.createCoreModule) {
          throw new Error('createCoreModule not found — WASM glue did not load correctly.');
        }

        const instance = await window.createCoreModule({
          locateFile: (path) => `/wasm/${path}`,
          print: (text) => console.log('[WASM stdout]', text),
          printErr: (text) => console.warn('[WASM stderr]', text),
        });

        if (!cancelled) {
          moduleRef.current = instance;
          setStatus('ready');
        }
      } catch (err) {
        if (!cancelled) {
          console.error('[useWasm] Load failed:', err);
          setError(err.message || 'Unknown WASM error');
          setStatus('error');
        }
      }
    }

    loadWasm();

    return () => {
      cancelled = true;
    };
  }, []);

  /**
   * Safely call an exported C function via Emscripten's ccall.
   * @param {string} name  — C function name (without leading _)
   * @param {string} returnType — 'number' | 'string' | null
   * @param {string[]} argTypes — Array of 'number' | 'string'
   * @param {any[]} args — Actual arguments
   */
  const ccall = useCallback((name, returnType, argTypes, args) => {
    if (!moduleRef.current) {
      console.warn('[useWasm] Module not ready — cannot ccall', name);
      return null;
    }
    return moduleRef.current.ccall(name, returnType, argTypes, args);
  }, []);

  /**
   * Get a wrapped JS function for a C export via Emscripten's cwrap.
   */
  const cwrap = useCallback((name, returnType, argTypes) => {
    if (!moduleRef.current) {
      console.warn('[useWasm] Module not ready — cannot cwrap', name);
      return null;
    }
    return moduleRef.current.cwrap(name, returnType, argTypes);
  }, []);

  return {
    status,
    error,
    module: moduleRef.current,
    ccall,
    cwrap,
  };
}
