import { useEffect, useRef } from 'react';
import {
  CubismWebGLRenderer,
  type LoadedModelPayload,
  type RendererOptions,
} from '../cubism/CubismWebGLRenderer';
import type { ModelConfig } from '../cubism/types';

interface CubismCanvasProps {
  modelConfig: ModelConfig;
  options: RendererOptions;
  backdrop: 'white' | 'grid' | 'dark';
  onRendererReady: (renderer: CubismWebGLRenderer) => void;
  onModelLoaded: (payload: LoadedModelPayload) => void;
  onModelError: (message: string) => void;
  onLoadingChange: (loading: boolean) => void;
  onParametersSample: (values: Record<string, number>) => void;
  onZoomChange: (nextZoom: number) => void;
  onPanChange: (nextX: number, nextY: number) => void;
}

export function CubismCanvas({
  modelConfig,
  options,
  backdrop,
  onRendererReady,
  onModelLoaded,
  onModelError,
  onLoadingChange,
  onParametersSample,
  onZoomChange,
  onPanChange,
}: CubismCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const rendererRef = useRef<CubismWebGLRenderer | null>(null);
  const optionsRef = useRef(options);
  optionsRef.current = options;

  const callbacksRef = useRef({
    onRendererReady,
    onModelLoaded,
    onModelError,
    onLoadingChange,
    onParametersSample,
    onZoomChange,
    onPanChange,
  });
  callbacksRef.current = {
    onRendererReady,
    onModelLoaded,
    onModelError,
    onLoadingChange,
    onParametersSample,
    onZoomChange,
    onPanChange,
  };

  const dragStateRef = useRef<{
    dragging: boolean;
    startX: number;
    startY: number;
    originOffsetX: number;
    originOffsetY: number;
  }>({
    dragging: false,
    startX: 0,
    startY: 0,
    originOffsetX: 0,
    originOffsetY: 0,
  });

  // Mount WebGLRenderer once
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    let renderer: CubismWebGLRenderer;
    try {
      renderer = new CubismWebGLRenderer(canvas, (sample) => {
        callbacksRef.current.onParametersSample(sample);
      });
      rendererRef.current = renderer;
      renderer.setOptions(optionsRef.current);
      callbacksRef.current.onRendererReady(renderer);
    } catch (err) {
      callbacksRef.current.onModelError(
        err instanceof Error ? err.message : 'WebGL 初始化失败'
      );
      return;
    }

    const observer = new ResizeObserver(() => {
      renderer.resize();
    });
    observer.observe(canvas);

    return () => {
      observer.disconnect();
      renderer.dispose();
      rendererRef.current = null;
    };
  }, []);

  // Load model whenever modelConfig changes
  useEffect(() => {
    const renderer = rendererRef.current;
    if (!renderer) return;

    let cancelled = false;
    callbacksRef.current.onLoadingChange(true);
    callbacksRef.current.onModelError('');

    renderer
      .loadModel(modelConfig)
      .then((payload) => {
        if (cancelled) return;
        callbacksRef.current.onModelLoaded(payload);
        callbacksRef.current.onLoadingChange(false);
      })
      .catch((err) => {
        if (cancelled) return;
        callbacksRef.current.onModelError(
          err instanceof Error ? err.message : '模型加载失败'
        );
        callbacksRef.current.onLoadingChange(false);
      });

    return () => {
      cancelled = true;
    };
  }, [modelConfig]);

  // Sync live options without recreating WebGL
  useEffect(() => {
    rendererRef.current?.setOptions(options);
  }, [options]);

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    const renderer = rendererRef.current;
    if (!canvas || !renderer) return;
    const rect = canvas.getBoundingClientRect();

    if (dragStateRef.current.dragging) {
      const dx = (e.clientX - dragStateRef.current.startX) / Math.max(rect.height, 1);
      const dy = (e.clientY - dragStateRef.current.startY) / Math.max(rect.height, 1);
      const factor = 1.6 / Math.max(optionsRef.current.zoom, 0.5);
      callbacksRef.current.onPanChange(
        Number((dragStateRef.current.originOffsetX + dx * factor).toFixed(3)),
        Number((dragStateRef.current.originOffsetY - dy * factor).toFixed(3))
      );
      return;
    }

    const nx = ((e.clientX - rect.left) / Math.max(rect.width, 1)) * 2 - 1;
    const ny = -(((e.clientY - rect.top) / Math.max(rect.height, 1)) * 2 - 1);
    renderer.setGazeTarget(nx, ny);
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    dragStateRef.current = {
      dragging: true,
      startX: e.clientX,
      startY: e.clientY,
      originOffsetX: optionsRef.current.offsetX,
      originOffsetY: optionsRef.current.offsetY,
    };
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (dragStateRef.current.dragging) {
      dragStateRef.current.dragging = false;
      if (e.currentTarget.hasPointerCapture(e.pointerId)) {
        e.currentTarget.releasePointerCapture(e.pointerId);
      }
    }
  };

  const handlePointerLeave = () => {
    if (!dragStateRef.current.dragging) {
      rendererRef.current?.setGazeTarget(0, 0);
    }
  };

  const handleWheel = (e: React.WheelEvent<HTMLCanvasElement>) => {
    e.preventDefault();
    const delta = e.deltaY > 0 ? -0.14 : 0.14;
    const next = Math.max(0.7, Math.min(4.2, Number((optionsRef.current.zoom + delta).toFixed(2))));
    callbacksRef.current.onZoomChange(next);
  };

  const backdropClass =
    backdrop === 'dark'
      ? 'bg-slate-900'
      : backdrop === 'grid'
        ? 'studio-grid-bg'
        : 'bg-white';

  return (
    <canvas
      ref={canvasRef}
      data-testid="cubism-webgl-canvas"
      aria-label={`Live2D Cubism WebGL 角色画布 - ${modelConfig.name}`}
      onPointerMove={handlePointerMove}
      onPointerDown={handlePointerDown}
      onPointerUp={handlePointerUp}
      onPointerLeave={handlePointerLeave}
      onWheel={handleWheel}
      className={`block h-full w-full cursor-grab active:cursor-grabbing transition-colors duration-200 ${backdropClass}`}
    />
  );
}
