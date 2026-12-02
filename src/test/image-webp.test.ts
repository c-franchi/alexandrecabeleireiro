import { afterEach, describe, expect, it, vi } from 'vitest';
import { convertImageToWebP } from '@/lib/image-webp';

describe('convertImageToWebP', () => {
  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  it('keeps PDF files untouched', async () => {
    const pdf = new File([new Uint8Array([0x25, 0x50, 0x44, 0x46])], 'comprovante.pdf', {
      type: 'application/pdf',
    });
    const result = await convertImageToWebP(pdf);
    expect(result).toBe(pdf);
    expect(result.type).toBe('application/pdf');
    expect(result.name).toBe('comprovante.pdf');
  });

  it('keeps SVG files untouched', async () => {
    const svg = new File(['<svg></svg>'], 'logo.svg', { type: 'image/svg+xml' });
    const result = await convertImageToWebP(svg);
    expect(result).toBe(svg);
  });

  it('falls back safely when canvas 2d context is unavailable', async () => {
    const png = new File([new Uint8Array([137, 80, 78, 71])], 'foto.png', { type: 'image/png' });
    const result = await convertImageToWebP(png);
    expect(result).toBe(png);
  });

  it('resizes oversized images to max 1600px and converts to WebP', async () => {
    const drawImage = vi.fn();
    const close = vi.fn();
    vi.stubGlobal(
      'createImageBitmap',
      vi.fn(async () => ({ width: 3200, height: 1600, close })),
    );
    const origCreateElement = document.createElement.bind(document);
    let capturedCanvas: { width: number; height: number } | undefined;
    vi.spyOn(document, 'createElement').mockImplementation(((tag: string) => {
      if (tag === 'canvas') {
        const fakeCanvas = {
          width: 0,
          height: 0,
          getContext: vi.fn(() => ({ drawImage })),
          toBlob: vi.fn((cb: (blob: Blob | null) => void, type: string, quality: number) => {
            expect(type).toBe('image/webp');
            expect(quality).toBe(0.82);
            cb(new Blob([new Uint8Array([82, 73, 70, 70])], { type: 'image/webp' }));
          }),
        };
        capturedCanvas = fakeCanvas;
        return fakeCanvas as unknown as HTMLCanvasElement;
      }
      return origCreateElement(tag);
    }) as typeof document.createElement);

    const jpg = new File([new Uint8Array(100)], 'corte-cliente.JPG', { type: 'image/jpeg' });
    const result = await convertImageToWebP(jpg);

    expect(capturedCanvas?.width).toBe(1600);
    expect(capturedCanvas?.height).toBe(800);
    expect(drawImage).toHaveBeenCalledWith(expect.anything(), 0, 0, 1600, 800);
    expect(close).toHaveBeenCalled();
    expect(result.type).toBe('image/webp');
    expect(result.name).toBe('corte-cliente.webp');
  });
});
