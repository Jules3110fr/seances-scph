import { useEffect, useRef, useState } from 'preact/hooks';
import type { PDFDocumentProxy } from 'pdfjs-dist';

// pdf.js est chargé à la demande (import dynamique) pour garder le bundle initial léger.
let pdfjsPromise: Promise<typeof import('pdfjs-dist')> | null = null;
function loadPdfjs() {
  pdfjsPromise ??= (async () => {
    const [lib, worker] = await Promise.all([import('pdfjs-dist'), import('pdfjs-dist/build/pdf.worker.min.mjs?url')]);
    lib.GlobalWorkerOptions.workerSrc = worker.default;
    return lib;
  })();
  return pdfjsPromise;
}

function PdfPage({ doc, pageNumber }: { doc: PDFDocumentProxy; pageNumber: number }) {
  const wrap = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const [ratio, setRatio] = useState(1.414);
  const [rendered, setRendered] = useState(false);

  useEffect(() => {
    let cancelled = false;
    let task: { cancel: () => void } | null = null;
    const el = wrap.current!;
    const render = async () => {
      const page = await doc.getPage(pageNumber);
      if (cancelled) return;
      const base = page.getViewport({ scale: 1 });
      setRatio(base.height / base.width);
      const cssWidth = el.clientWidth || 360;
      // Résolution x1.5 par rapport à l'écran (pour rester net en zoomant) ; plafonnée pour la mémoire des mobiles.
      const target = Math.min(1600, cssWidth * Math.min(window.devicePixelRatio || 1, 2) * 1.5);
      const viewport = page.getViewport({ scale: target / base.width });
      const c = canvas.current!;
      c.width = Math.floor(viewport.width);
      c.height = Math.floor(viewport.height);
      const t = page.render({ canvasContext: c.getContext('2d')!, viewport });
      task = t;
      try {
        await t.promise;
        if (!cancelled) setRendered(true);
      } catch {
        /* rendu annulé */
      }
    };
    const io = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          io.disconnect();
          void render();
        }
      },
      { rootMargin: '800px 0px' },
    );
    io.observe(el);
    return () => {
      cancelled = true;
      io.disconnect();
      task?.cancel();
    };
  }, [doc, pageNumber]);

  return (
    <div class="pdf-page" ref={wrap} style={{ aspectRatio: `1 / ${ratio}` }}>
      <canvas ref={canvas} aria-label={`Page ${pageNumber}`} style={{ opacity: rendered ? 1 : 0 }} />
      {!rendered && <div class="pdf-page-loading" aria-hidden="true" />}
    </div>
  );
}

export function PdfViewer({ blob }: { blob: Blob }) {
  const [doc, setDoc] = useState<PDFDocumentProxy | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    let loaded: PDFDocumentProxy | null = null;
    (async () => {
      try {
        const [lib, data] = await Promise.all([loadPdfjs(), blob.arrayBuffer()]);
        const d = await lib.getDocument({ data: new Uint8Array(data) }).promise;
        if (cancelled) {
          void d.destroy();
          return;
        }
        loaded = d;
        setDoc(d);
      } catch {
        if (!cancelled) setError('Ce PDF ne peut pas être affiché. Essaie de le télécharger.');
      }
    })();
    return () => {
      cancelled = true;
      void loaded?.destroy();
    };
  }, [blob]);

  if (error) return <p class="notice notice-error">{error}</p>;
  if (!doc) return <div class="pdf-loading">Préparation du PDF…</div>;
  return (
    <div class="pdf-pages">
      {Array.from({ length: doc.numPages }, (_, i) => (
        <PdfPage key={i} doc={doc} pageNumber={i + 1} />
      ))}
    </div>
  );
}
