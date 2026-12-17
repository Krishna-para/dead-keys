// Pick a photo, drag it and zoom it inside the circle, then save a small 256x256 copy.
// The picture is shrunk in the browser, so only a small file is ever uploaded.
import { useEffect, useRef, useState } from 'react';

const BOX = 260; // the circle on screen
const OUT = 256; // saved size
const MAX_FILE = 15 * 1024 * 1024;

export default function PictureCrop({ file, onCancel, onSave }) {
  const [img, setImg] = useState(null);
  const [error, setError] = useState('');
  const [zoom, setZoom] = useState(1);
  const [pos, setPos] = useState({ x: 0, y: 0 });
  const [saving, setSaving] = useState(false);
  const drag = useRef(null);
  const boxRef = useRef(null);

  useEffect(() => {
    if (!file) return undefined;
    if (!/^image\/(jpeg|png|webp|gif|heic|heif)$/i.test(file.type)) {
      setError('Please choose a photo (JPG, PNG or WebP).');
      return undefined;
    }
    if (file.size > MAX_FILE) {
      setError('That photo is too big (15 MB at most).');
      return undefined;
    }
    let alive = true; // ignore a load that finishes after this picture was replaced or closed
    const url = URL.createObjectURL(file);
    const im = new Image();
    im.onload = () => {
      if (!alive) return;
      setError('');
      setImg(im);
      const s = BOX / Math.min(im.naturalWidth, im.naturalHeight);
      setPos({ x: (BOX - im.naturalWidth * s) / 2, y: (BOX - im.naturalHeight * s) / 2 });
    };
    im.onerror = () => alive && setError("That photo couldn't be opened. Try a JPG or PNG.");
    im.src = url;
    return () => {
      alive = false;
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    };
  }, [file]);

  const scale = img ? (BOX / Math.min(img.naturalWidth, img.naturalHeight)) * zoom : 1;
  const w = img ? img.naturalWidth * scale : BOX;
  const h = img ? img.naturalHeight * scale : BOX;
  const clamp = (p) => ({ x: Math.min(0, Math.max(BOX - w, p.x)), y: Math.min(0, Math.max(BOX - h, p.y)) });
  const at = clamp(pos);

  // the whole game is scaled to fit the window, so mouse movement is divided by that scale
  const k = () => {
    const el = boxRef.current;
    return el ? el.getBoundingClientRect().width / el.offsetWidth || 1 : 1;
  };
  const onDown = (e) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    drag.current = { x: e.clientX, y: e.clientY, start: at };
  };
  const onMove = (e) => {
    if (!drag.current) return;
    const d = drag.current;
    setPos(clamp({ x: d.start.x + (e.clientX - d.x) / k(), y: d.start.y + (e.clientY - d.y) / k() }));
  };
  const onZoom = (z) => {
    // zoom around the middle of the circle
    const s0 = scale;
    const s1 = (BOX / Math.min(img.naturalWidth, img.naturalHeight)) * z;
    const cx = (BOX / 2 - at.x) / s0;
    const cy = (BOX / 2 - at.y) / s0;
    setZoom(z);
    setPos({ x: BOX / 2 - cx * s1, y: BOX / 2 - cy * s1 });
  };
  const onKey = (e) => {
    const step = { ArrowLeft: [8, 0], ArrowRight: [-8, 0], ArrowUp: [0, 8], ArrowDown: [0, -8] }[e.key];
    if (step) {
      e.preventDefault();
      setPos(clamp({ x: at.x + step[0], y: at.y + step[1] }));
    }
  };

  const save = () => {
    setSaving(true);
    const c = document.createElement('canvas');
    c.width = OUT;
    c.height = OUT;
    const ctx = c.getContext('2d');
    const f = OUT / BOX;
    ctx.fillStyle = '#0d141b';
    ctx.fillRect(0, 0, OUT, OUT);
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(img, at.x * f, at.y * f, w * f, h * f);
    c.toBlob(
      async (blob) => {
        try {
          await onSave(blob);
        } catch (err) {
          setError(err.message);
          setSaving(false);
        }
      },
      'image/jpeg',
      0.86,
    );
  };

  return (
    <div className="crop-wrap" role="dialog" aria-modal="true" aria-label="Crop your picture">
      <div className="crop">
        <div className="label">Move and zoom your picture</div>
        {error ? (
          <p className="race-warn" style={{ marginTop: 16 }}>{error}</p>
        ) : (
          <>
            <div
              ref={boxRef}
              className="crop-box"
              style={{ width: BOX, height: BOX }}
              tabIndex={0}
              aria-label="Picture position: drag, or use the arrow keys"
              onPointerDown={onDown}
              onPointerMove={onMove}
              onPointerUp={() => (drag.current = null)}
              onKeyDown={onKey}
            >
              {img && <img src={img.src} alt="" draggable={false} style={{ width: w, height: h, transform: `translate(${at.x}px, ${at.y}px)` }} />}
              <div className="crop-ring" />
            </div>
            <label className="crop-zoom">
              <span className="label">Zoom</span>
              <input type="range" min="1" max="3" step="0.01" value={zoom} disabled={!img} onChange={(e) => onZoom(Number(e.target.value))} />
            </label>
          </>
        )}
        <div className="crop-actions">
          <button type="button" className="btn" onClick={onCancel}>Cancel</button>
          {!error && <button type="button" className="btn primary" disabled={!img || saving} onClick={save}>{saving ? 'Saving…' : 'Use this picture'}</button>}
        </div>
      </div>
    </div>
  );
}
