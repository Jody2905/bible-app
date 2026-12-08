import { useEffect, useRef, useState } from "react";

// Turns a verse into a 1080 x 1350 image (a good size for Instagram, WhatsApp status and Facebook).
const W = 1080;
const H = 1350;

const STYLES = {
  night: {
    label: "Night",
    bg: ["#1a2848", "#0f1a2e"],
    glow: "rgba(216, 180, 106, 0.30)",
    text: "#ece7dd",
    ref: "#d8b46a",
    brand: "rgba(236, 231, 221, 0.7)",
    tile: ["#22335a", "#111c33"],
  },
  dawn: {
    label: "Dawn",
    bg: ["#f6efe2", "#e7dcc6"],
    glow: "rgba(216, 180, 106, 0.45)",
    text: "#1b2540",
    ref: "#8a5f17",
    brand: "rgba(27, 37, 64, 0.65)",
    tile: ["#22335a", "#111c33"],
  },
};

const SERIF = '"Literata Variable", "Literata", Georgia, serif';
const SANS = '"Instrument Sans", system-ui, sans-serif';

function wrap(ctx, text, maxWidth) {
  const words = text.split(/\s+/);
  const lines = [];
  let line = "";
  for (const w of words) {
    const test = line ? `${line} ${w}` : w;
    if (ctx.measureText(test).width > maxWidth && line) {
      lines.push(line);
      line = w;
    } else line = test;
  }
  if (line) lines.push(line);
  return lines;
}

function drawLogo(ctx, x, y, size, s) {
  const k = size / 40;
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(k, k);
  const tile = ctx.createLinearGradient(0, 0, 40, 40);
  tile.addColorStop(0, s.tile[0]);
  tile.addColorStop(1, s.tile[1]);
  ctx.fillStyle = tile;
  ctx.beginPath();
  ctx.roundRect(0, 0, 40, 40, 11);
  ctx.fill();
  const gold = ctx.createLinearGradient(0, 0, 0, 40);
  gold.addColorStop(0, "#f0d79e");
  gold.addColorStop(1, "#c99a4a");
  ctx.fillStyle = gold;
  ctx.beginPath();
  ctx.roundRect(17.6, 7, 4.8, 26, 2.4);
  ctx.roundRect(10, 13, 20, 4.6, 2.3);
  ctx.fill();
  ctx.strokeStyle = "#a9c99a";
  ctx.fillStyle = "#a9c99a";
  ctx.lineWidth = 1.6;
  ctx.lineCap = "round";
  ctx.stroke(new Path2D("M22.4 29c4.6-.8 6.8-5 4.2-11.2"));
  ctx.fill(new Path2D("M25.6 12.9c-.2-3.3 1.9-5.4 5.4-5.6.1 3.4-1.9 5.4-5.4 5.6z"));
  ctx.fill(new Path2D("M27.3 23.6c1.9-.9 3.6-.4 4.6 1.2-1.8.8-3.5.4-4.6-1.2z"));
  ctx.restore();
}

async function render(canvas, verse, styleId) {
  const s = STYLES[styleId];
  await Promise.all([
    document.fonts.load(`500 60px ${SERIF}`),
    document.fonts.load(`italic 400 60px ${SERIF}`),
    document.fonts.load(`600 36px ${SANS}`),
  ]).catch(() => {});

  const ctx = canvas.getContext("2d");
  const bg = ctx.createLinearGradient(0, 0, 0, H);
  bg.addColorStop(0, s.bg[0]);
  bg.addColorStop(1, s.bg[1]);
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);
  const glow = ctx.createRadialGradient(W / 2, -120, 40, W / 2, -120, 900);
  glow.addColorStop(0, s.glow);
  glow.addColorStop(1, "rgba(0,0,0,0)");
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, W, H);

  drawLogo(ctx, W / 2 - 48, 120, 96, s);

  // Fit the verse: start large and shrink until it fits the space.
  const maxWidth = W - 200;
  const top = 300;
  const bottom = H - 300;
  let size = 76;
  let lines;
  ctx.textAlign = "center";
  ctx.textBaseline = "alphabetic";
  do {
    ctx.font = `500 ${size}px ${SERIF}`;
    lines = wrap(ctx, `“${verse.text}”`, maxWidth);
    size -= 2;
  } while (lines.length * size * 1.42 > bottom - top && size > 30);
  size += 2;
  const lineHeight = size * 1.42;
  const blockHeight = lines.length * lineHeight;
  let y = top + (bottom - top - blockHeight) / 2 + size;
  ctx.fillStyle = s.text;
  for (const line of lines) {
    ctx.fillText(line, W / 2, y);
    y += lineHeight;
  }

  ctx.font = `600 38px ${SANS}`;
  ctx.fillStyle = s.ref;
  ctx.fillText(`${verse.reference}  (${verse.translation.toUpperCase()})`, W / 2, y + 40);

  ctx.font = `italic 400 34px ${SERIF}`;
  ctx.fillStyle = s.brand;
  ctx.fillText("Abide", W / 2, H - 110);
}

const fileName = (reference) => `abide-${reference.toLowerCase().replace(/[^a-z0-9]+/g, "-")}.png`;

export default function ShareImage({ verse, onClose }) {
  const dialogRef = useRef(null);
  const canvasRef = useRef(null);
  const [styleId, setStyleId] = useState("night");
  const [status, setStatus] = useState("");
  const canShareFiles = typeof navigator !== "undefined" && "canShare" in navigator;

  useEffect(() => {
    const d = dialogRef.current;
    if (d && !d.open) d.showModal();
  }, []);

  useEffect(() => {
    if (canvasRef.current) render(canvasRef.current, verse, styleId);
  }, [verse, styleId]);

  const toBlob = () => new Promise((resolve) => canvasRef.current.toBlob(resolve, "image/png"));

  const download = async () => {
    const blob = await toBlob();
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = fileName(verse.reference);
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 2000);
    setStatus("Image downloaded.");
  };

  const share = async () => {
    const blob = await toBlob();
    const file = new File([blob], fileName(verse.reference), { type: "image/png" });
    if (navigator.canShare?.({ files: [file] })) {
      try {
        await navigator.share({ files: [file], title: verse.reference });
        setStatus("");
      } catch {
        /* the person closed the share sheet */
      }
    } else {
      download();
    }
  };

  return (
    <dialog ref={dialogRef} className="share-dialog" onClose={onClose} aria-labelledby="share-title">
      <div className="share-head">
        <h2 id="share-title" className="share-title">Share {verse.reference}</h2>
        <button type="button" className="icon-button" onClick={() => dialogRef.current.close()} aria-label="Close">
          ×
        </button>
      </div>

      <canvas ref={canvasRef} width={W} height={H} className="share-canvas" role="img" aria-label={`Image of ${verse.reference}: ${verse.text}`} />

      <div className="segmented share-styles" role="group" aria-label="Image style">
        {Object.entries(STYLES).map(([id, s]) => (
          <button key={id} type="button" className="segment" aria-pressed={styleId === id} onClick={() => setStyleId(id)}>
            {s.label}
          </button>
        ))}
      </div>

      <div className="share-actions">
        {canShareFiles && (
          <button type="button" className="btn btn-gold" onClick={share}>Share image</button>
        )}
        <button type="button" className={`btn ${canShareFiles ? "btn-ghost" : "btn-gold"}`} onClick={download}>
          Download image
        </button>
      </div>
      <p className="share-status" role="status">{status}</p>
    </dialog>
  );
}
