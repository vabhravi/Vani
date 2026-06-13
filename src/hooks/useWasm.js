import { useState, useEffect, useRef, useCallback } from 'react';

/**
 * useWasm — Async loader for the Emscripten-generated WASM module.
 *
 * Loads `createCoreModule` from /wasm/core.js, initializes it,
 * and exposes ccall, cwrap, UTF8ToString, _malloc, _free
 * through a React-friendly interface.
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
        const script = document.createElement('script');
        script.src = '/wasm/core.js';

        const loadPromise = new Promise((resolve, reject) => {
          script.onload = resolve;
          script.onerror = () => reject(new Error('Failed to load core.js'));
        });

        document.head.appendChild(script);
        await loadPromise;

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

  /**
   * Allocate memory on the WASM heap. Returns a pointer (number).
   * Caller is responsible for freeing with wasmFree().
   */
  const wasmMalloc = useCallback((bytes) => {
    if (!moduleRef.current) return 0;
    return moduleRef.current._malloc(bytes);
  }, []);

  /**
   * Free WASM heap memory.
   */
  const wasmFree = useCallback((ptr) => {
    if (!moduleRef.current || !ptr) return;
    moduleRef.current._free(ptr);
  }, []);

  /**
   * Read a C string from the WASM heap at the given pointer.
   */
  const readString = useCallback((ptr) => {
    if (!moduleRef.current || !ptr) return '';
    return moduleRef.current.UTF8ToString(ptr);
  }, []);

  /**
   * Write a Float32Array into WASM heap memory.
   * Returns the pointer — caller must free it.
   */
  const writeF32Array = useCallback((array) => {
    if (!moduleRef.current) return 0;
    const bytes = array.length * 4; // 4 bytes per float32
    const ptr = moduleRef.current._malloc(bytes);
    moduleRef.current.HEAPF32.set(array, ptr >> 2); // ptr >> 2 = float offset
    return ptr;
  }, []);

  return {
    status,
    error,
    module: moduleRef.current,
    ccall,
    cwrap,
    wasmMalloc,
    wasmFree,
    readString,
    writeF32Array,
  };
}
