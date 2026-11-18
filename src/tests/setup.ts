import '@testing-library/jest-dom/vitest';

if (typeof HTMLCanvasElement !== 'undefined') {
  HTMLCanvasElement.prototype.getContext = (() => {
    return {
      imageSmoothingEnabled: false,
      clearRect: () => {},
      putImageData: () => {},
      fillRect: () => {},
      fillStyle: '',
    } as unknown as CanvasRenderingContext2D;
  }) as unknown as typeof HTMLCanvasElement.prototype.getContext;
}
