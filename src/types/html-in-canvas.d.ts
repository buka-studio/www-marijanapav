export {};

declare global {
  interface CanvasPaintEvent extends Event {
    readonly changedElements: readonly Element[];
  }

  interface ElementImageSize {
    width: number;
    height: number;
  }

  interface ElementGeometry {
    canvasTransform?: DOMMatrix;
  }

  interface HTMLCanvasElement {
    content: 'drawable' | 'fallback';
    onpaint: ((this: HTMLCanvasElement, event: CanvasPaintEvent) => void) | null;
    requestPaint(): void;
    getElementImageDefaultSize(element: Element): ElementImageSize;
    updateElementGeometry(element: Element, geometry: ElementGeometry): void;
    clearElementGeometry(element: Element): void;
  }

  interface HTMLElementEventMap {
    paint: CanvasPaintEvent;
  }

  interface ElementImageSlice {
    sx?: number;
    sy?: number;
    swidth?: number;
    sheight?: number;
    width?: number;
    height?: number;
  }

  // Chrome 157+: https://developer.chrome.com/docs/web-platform/html-in-canvas
  interface WebGLTexElementImage {
    texElementSubImage2D(
      target: number,
      level: number,
      xoffset: number,
      yoffset: number,
      element: Element,
      slice?: ElementImageSlice,
    ): void;
  }

  interface WebGLRenderingContext extends WebGLTexElementImage {}
  interface WebGL2RenderingContext extends WebGLTexElementImage {}
}
