import { useEffect, useRef, useState } from 'react';
import type { RefObject } from 'react';
import type { TemplateData } from './types';
import {
  getDefaultDurationForTemplate, preloadTemplateAssets, renderTemplateFrame,
  TEMPLATE_FPS, type PreloadedAssets, type TemplateType,
} from '@/lib/canvasRenderer';

type Scene = {
  template: TemplateType;
  data: TemplateData;
  theme: 'dark' | 'light';
};

export function usePreviewAssets(template: TemplateType, data: TemplateData, theme: Scene['theme']) {
  const [loaded, setLoaded] = useState<(Scene & { assets: PreloadedAssets }) | null>(null);
  useEffect(() => {
    let active = true;
    preloadTemplateAssets(template, data, theme).then(assets => {
      if (active) setLoaded({ template, data, theme, assets });
    });
    return () => { active = false; };
  }, [template, data, theme]);
  return loaded?.template === template && loaded.data === data && loaded.theme === theme
    ? loaded.assets : null;
}

export function ExportPreview({ template, data, theme, assets, canvasRef, animated, replay, paused }: Scene & {
  assets: PreloadedAssets;
  canvasRef: RefObject<HTMLCanvasElement>;
  animated: boolean;
  replay: number;
  paused: boolean;
}) {
  const pausedRef = useRef(paused);
  pausedRef.current = paused;
  useEffect(() => {
    const ctx = canvasRef.current?.getContext('2d');
    if (!ctx) return;
    const duration = getDefaultDurationForTemplate(template);
    const draw = (seconds: number) => renderTemplateFrame(ctx, template, data, theme, seconds, assets);
    if (!animated) {
      draw(duration);
      return;
    }
    const start = performance.now();
    let lastFrame = 0;
    let raf = 0;
    draw(0);
    const tick = (now: number) => {
      const frame = Math.floor((now - start) * TEMPLATE_FPS / 1000) % (duration * TEMPLATE_FPS);
      if (!pausedRef.current && frame !== lastFrame) {
        draw(frame / TEMPLATE_FPS);
        lastFrame = frame;
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [template, data, theme, assets, canvasRef, animated, replay]);

  return <canvas ref={canvasRef} width={1600} height={900} role="img"
    aria-label={`${template} preview for ${data.owner}/${data.repo}, ${data.stars.toLocaleString()} stars`}
    className="block h-full w-full" />;
}
