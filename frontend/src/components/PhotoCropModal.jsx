import { useCallback, useEffect, useState } from "react";
import Cropper from "react-easy-crop";
import { Check, RefreshCw, RotateCcw, RotateCw, X } from "lucide-react";

/**
 * src/components/PhotoCropModal.jsx
 *
 * Crop / rotate / adjust a player photo before it is uploaded.
 *   - default frame = the photo's own shape, so NOTHING is cropped
 *   - optional crop presets (4:5 portrait, 1:1 square)
 *   - drag to move, scroll / pinch / slider to zoom
 *   - rotate with the slider or 90-degree buttons
 *   - brightness + contrast
 *
 * Needs:  npm install react-easy-crop
 *
 * Props
 *   file       File chosen by the user
 *   onCancel   () => void
 *   onConfirm  (editedFile: File) => void     (JPEG, longest side max 1600px)
 *   accent     hex colour for buttons (optional)
 */

const FRAMES = [
  { id: "original", label: "Original (no crop)", ratio: null },
  { id: "portrait", label: "Portrait 4:5", ratio: 4 / 5 },
  { id: "square", label: "Square 1:1", ratio: 1 },
];
const MAX_SOURCE = 2400; // longest side of the image shown in the editor
const OUTPUT_MAX = 1600; // longest side of the exported photo

function loadImage(src) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error("Could not read this image"));
    img.src = src;
  });
}

function canvasToBlob(canvas, type = "image/jpeg", quality = 0.92) {
  return new Promise((resolve, reject) => {
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("Could not export image"))), type, quality);
  });
}

/* Downscales big phone photos (and bakes in EXIF orientation) so the editor stays smooth */
async function prepareSource(file) {
  const raw = URL.createObjectURL(file);
  try {
    const img = await loadImage(raw);
    const scale = Math.min(1, MAX_SOURCE / Math.max(img.naturalWidth, img.naturalHeight));
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(img.naturalWidth * scale);
    canvas.height = Math.round(img.naturalHeight * scale);
    const ctx = canvas.getContext("2d");
    ctx.fillStyle = "#fff";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
    const blob = await canvasToBlob(canvas, "image/jpeg", 0.95);
    return { url: URL.createObjectURL(blob), width: canvas.width, height: canvas.height };
  } finally {
    URL.revokeObjectURL(raw);
  }
}

function rotateSize(width, height, rotation) {
  const r = (rotation * Math.PI) / 180;
  return {
    width: Math.abs(Math.cos(r) * width) + Math.abs(Math.sin(r) * height),
    height: Math.abs(Math.sin(r) * width) + Math.abs(Math.cos(r) * height),
  };
}

/* Renders the rotated image, cuts out the chosen area and applies brightness / contrast */
async function renderCropped(src, pixelCrop, rotation, brightness, contrast) {
  const image = await loadImage(src);
  const rad = (rotation * Math.PI) / 180;
  const box = rotateSize(image.width, image.height, rotation);

  const full = document.createElement("canvas");
  full.width = Math.round(box.width);
  full.height = Math.round(box.height);
  const fctx = full.getContext("2d");
  fctx.fillStyle = "#fff";
  fctx.fillRect(0, 0, full.width, full.height);
  fctx.translate(full.width / 2, full.height / 2);
  fctx.rotate(rad);
  fctx.translate(-image.width / 2, -image.height / 2);
  fctx.drawImage(image, 0, 0);

  const scale = Math.min(1, OUTPUT_MAX / Math.max(pixelCrop.width, pixelCrop.height));
  const out = document.createElement("canvas");
  out.width = Math.round(pixelCrop.width * scale);
  out.height = Math.round(pixelCrop.height * scale);
  const octx = out.getContext("2d");
  octx.fillStyle = "#fff";
  octx.fillRect(0, 0, out.width, out.height);
  octx.drawImage(full, pixelCrop.x, pixelCrop.y, pixelCrop.width, pixelCrop.height, 0, 0, out.width, out.height);

  if (brightness !== 1 || contrast !== 1) {
    const data = octx.getImageData(0, 0, out.width, out.height);
    const px = data.data;
    for (let i = 0; i < px.length; i += 4) {
      for (let c = 0; c < 3; c += 1) {
        const v = (px[i + c] * brightness) / 255; // same order as CSS: brightness, then contrast
        px[i + c] = Math.max(0, Math.min(255, ((v - 0.5) * contrast + 0.5) * 255));
      }
    }
    octx.putImageData(data, 0, 0);
  }

  return canvasToBlob(out);
}

const wrapAngle = (v) => ((((v + 180) % 360) + 360) % 360) - 180;

function Slider({ label, value, min, max, step, onChange, display }) {
  return (
    <label className="block">
      <div className="mb-1 flex items-center justify-between text-[11px] font-bold uppercase tracking-wider text-white/60">
        <span>{label}</span>
        <span className="font-mono text-white/80">{display}</span>
      </div>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        className="h-2 w-full cursor-pointer accent-sky-400"
      />
    </label>
  );
}

export default function PhotoCropModal({ file, onCancel, onConfirm, accent = "#38bdf8" }) {
  const [src, setSrc] = useState("");
  const [size, setSize] = useState({ width: 4, height: 5 });
  const [frame, setFrame] = useState("original");
  const [crop, setCrop] = useState({ x: 0, y: 0 });
  const [zoom, setZoom] = useState(1);
  const [rotation, setRotation] = useState(0);
  const [brightness, setBrightness] = useState(1);
  const [contrast, setContrast] = useState(1);
  const [areaPixels, setAreaPixels] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  /* Load the chosen file */
  useEffect(() => {
    let active = true;
    let url = "";
    setSrc("");
    setError("");
    prepareSource(file)
      .then(({ url: u, width, height }) => {
        url = u;
        if (active) {
          setSize({ width, height });
          setSrc(u);
        } else URL.revokeObjectURL(u);
      })
      .catch((e) => active && setError(e.message || "Could not open this image"));
    return () => {
      active = false;
      if (url) URL.revokeObjectURL(url);
    };
  }, [file]);

  /* Esc closes, page scroll locked */
  useEffect(() => {
    const onKey = (e) => e.key === "Escape" && !busy && onCancel();
    window.addEventListener("keydown", onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = prev;
    };
  }, [busy, onCancel]);

  const onCropComplete = useCallback((_area, pixels) => setAreaPixels(pixels), []);

  /* "Original" keeps the whole photo: the frame follows the photo's own shape
     (swapped when it is turned sideways). Presets are optional crops. */
  const sideways = Math.abs(Math.sin((rotation * Math.PI) / 180)) > 0.7071;
  const naturalRatio = sideways ? size.height / size.width : size.width / size.height;
  const preset = FRAMES.find((f) => f.id === frame)?.ratio;
  const aspect = preset || naturalRatio;

  function chooseFrame(id) {
    setFrame(id);
    setCrop({ x: 0, y: 0 });
    setZoom(1);
  }

  function reset() {
    setFrame("original");
    setCrop({ x: 0, y: 0 });
    setZoom(1);
    setRotation(0);
    setBrightness(1);
    setContrast(1);
  }

  async function confirm() {
    if (!src || !areaPixels) return;
    setBusy(true);
    setError("");
    try {
      const blob = await renderCropped(src, areaPixels, rotation, brightness, contrast);
      const base = (file.name || "photo").replace(/\.[^.]+$/, "");
      onConfirm(new File([blob], `${base}-edited.jpg`, { type: "image/jpeg" }));
    } catch (e) {
      setError(e.message || "Could not process the photo");
      setBusy(false);
    }
  }

  return (
    <div className="fixed inset-0 z-[10010] flex flex-col bg-black/90 backdrop-blur-sm sm:items-center sm:justify-center sm:p-4">
      <div className="flex h-full w-full max-w-2xl flex-col overflow-hidden border-white/10 bg-slate-950 text-white sm:h-auto sm:max-h-[96vh] sm:rounded-2xl sm:border">
        {/* Header */}
        <div className="flex items-center justify-between gap-3 border-b border-white/10 px-4 py-3">
          <div>
            <h2 className="text-sm font-black uppercase tracking-wider">Adjust your photo</h2>
            <p className="text-[11px] text-white/50">
              Your whole photo is kept by default. Rotate or adjust it, or pick a frame to crop.
            </p>
          </div>
          <button
            type="button"
            onClick={onCancel}
            disabled={busy}
            aria-label="Cancel"
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-white/15 text-white/70 hover:bg-white/10 hover:text-white disabled:opacity-40"
          >
            <X size={18} />
          </button>
        </div>

        {/* Cropper */}
        <div className="relative h-[46vh] shrink-0 bg-black sm:h-[50vh]">
          {src ? (
            <Cropper
              image={src}
              crop={crop}
              zoom={zoom}
              rotation={rotation}
              aspect={aspect}
              minZoom={1}
              maxZoom={4}
              showGrid
              onCropChange={setCrop}
              onZoomChange={setZoom}
              onRotationChange={setRotation}
              onCropComplete={onCropComplete}
              style={{ mediaStyle: { filter: `brightness(${brightness}) contrast(${contrast})` } }}
            />
          ) : (
            <div className="flex h-full items-center justify-center text-sm text-white/60">
              {error || "Loading photo…"}
            </div>
          )}
        </div>

        {/* Controls */}
        <div className="flex-1 space-y-4 overflow-y-auto px-4 py-4">
          <div>
            <div className="mb-1.5 text-[11px] font-bold uppercase tracking-wider text-white/60">Frame</div>
            <div className="flex flex-wrap gap-2">
              {FRAMES.map((f) => (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => chooseFrame(f.id)}
                  className={`rounded-lg border px-3 py-2 text-xs font-bold transition ${
                    frame === f.id
                      ? "border-transparent text-[#04121f]"
                      : "border-white/15 text-white/80 hover:bg-white/10"
                  }`}
                  style={frame === f.id ? { background: accent } : undefined}
                >
                  {f.label}
                </button>
              ))}
            </div>
          </div>

          <Slider
            label="Zoom"
            value={zoom}
            min={1}
            max={4}
            step={0.01}
            onChange={setZoom}
            display={`${zoom.toFixed(2)}x`}
          />

          <div className="space-y-2">
            <Slider
              label="Rotate"
              value={rotation}
              min={-180}
              max={180}
              step={1}
              onChange={setRotation}
              display={`${Math.round(rotation)}°`}
            />
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setRotation((r) => wrapAngle(r - 90))}
                className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg border border-white/15 px-3 py-2 text-xs font-bold text-white/80 hover:bg-white/10"
              >
                <RotateCcw size={14} /> 90° left
              </button>
              <button
                type="button"
                onClick={() => setRotation((r) => wrapAngle(r + 90))}
                className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg border border-white/15 px-3 py-2 text-xs font-bold text-white/80 hover:bg-white/10"
              >
                <RotateCw size={14} /> 90° right
              </button>
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <Slider
              label="Brightness"
              value={brightness}
              min={0.6}
              max={1.5}
              step={0.01}
              onChange={setBrightness}
              display={`${Math.round(brightness * 100)}%`}
            />
            <Slider
              label="Contrast"
              value={contrast}
              min={0.6}
              max={1.5}
              step={0.01}
              onChange={setContrast}
              display={`${Math.round(contrast * 100)}%`}
            />
          </div>

          {error && src && <p className="text-xs font-semibold text-rose-400">{error}</p>}
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between gap-2 border-t border-white/10 px-4 py-3">
          <button
            type="button"
            onClick={reset}
            disabled={busy}
            className="inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-xs font-bold text-white/70 hover:bg-white/10 hover:text-white disabled:opacity-40"
          >
            <RefreshCw size={14} /> Reset
          </button>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={onCancel}
              disabled={busy}
              className="rounded-xl border border-white/15 px-4 py-2.5 text-sm font-bold text-white/80 hover:bg-white/10 disabled:opacity-40"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={confirm}
              disabled={busy || !src || !areaPixels}
              className="inline-flex items-center gap-1.5 rounded-xl px-5 py-2.5 text-sm font-black text-[#04121f] transition hover:brightness-110 disabled:opacity-50"
              style={{ background: accent }}
            >
              <Check size={16} strokeWidth={3} /> {busy ? "Processing…" : "Use photo"}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}