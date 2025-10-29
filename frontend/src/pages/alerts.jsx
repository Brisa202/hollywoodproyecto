// src/pages/alerts.jsx
import React, { useEffect } from "react";
import { createRoot } from "react-dom/client";

// Infra mínima de portal (no necesitas Provider)
let root, host, queue = [];
function ensureRoot() {
  if (root) return root;
  host = document.createElement("div");
  document.body.appendChild(host);
  root = createRoot(host);
  return root;
}
function push(modal) { queue.push(modal); render(); }
function pop(result) { const m = queue.shift(); m?.resolve?.(result); render(); }
function render() { ensureRoot().render(<Renderer modals={queue} />); }

// API pública que vas a importar por página
export function confirm({ title="¿Confirmar?", message="", okText="Aceptar", cancelText="Cancelar", tone="warn" } = {}) {
  return new Promise(r => push({ kind:"confirm", title, message, okText, cancelText, tone, resolve:r }));
}
export function success({ title="Operación exitosa", message="", okText="Entendido" } = {}) {
  return new Promise(r => push({ kind:"success", title, message, okText, tone:"success", resolve:r }));
}
export function error({ title="Ocurrió un error", message="", okText="Entendido" } = {}) {
  return new Promise(r => push({ kind:"error", title, message, okText, tone:"danger", resolve:r }));
}

function Renderer({ modals }) {
  if (!modals.length) return null;
  const m = modals[0];
  return (
    <div className="alrt-overlay">
      <Card modal={m} />
    </div>
  );
}

function Card({ modal }) {
  const { kind, title, message, okText, cancelText, tone } = modal;
  useEsc(() => pop(false));
  const color = tone==="danger" ? "#ef4444" : tone==="success" ? "#22c55e" : tone==="warn" ? "#f59e0b" : "#3b82f6";

  return (
    <div className="alrt-card">
      <div className="alrt-icon" style={{ color }}>
        <svg viewBox="0 0 24 24" width="28" height="28" stroke="currentColor" strokeWidth="2" fill="none">
          {kind==="success" && <path d="M5 13l4 4L19 7" />}
          {kind==="error" && (<><path d="M6 6l12 12"/><path d="M18 6L6 18"/></>)}
          {kind!=="success" && kind!=="error" && <path d="M12 9v4m0 4h.01M12 2L2 22h20L12 2z" />}
        </svg>
      </div>
      {title && <h3 className="alrt-title">{title}</h3>}
      {message && <p className="alrt-msg">{message}</p>}
      <div className="alrt-actions">
        {kind==="confirm" && <button className="alrt-btn ghost" onClick={()=>pop(false)}>{cancelText||"Cancelar"}</button>}
        <button className="alrt-btn primary" onClick={()=>pop(true)}>{okText||"Aceptar"}</button>
      </div>
      <style>{css}</style>
    </div>
  );
}
function useEsc(fn){ useEffect(()=>{ const h=e=>e.key==="Escape"&&fn(); document.addEventListener("keydown",h); return()=>document.removeEventListener("keydown",h); },[fn]); }

const css = `
.alrt-overlay{position:fixed;inset:0;background:rgba(0,0,0,.55);display:flex;align-items:center;justify-content:center;z-index:9999}
.alrt-card{width:min(560px,92vw);background:#111;color:#fff;border-radius:18px;padding:22px 22px 18px;box-shadow:0 20px 60px rgba(0,0,0,.5),0 0 0 1px rgba(255,255,255,.06) inset}
.alrt-icon{width:40px;height:40px;border-radius:12px;background:#0b0b0b;display:grid;place-items:center;margin-bottom:10px;box-shadow:inset 0 0 0 1px rgba(255,255,255,.07)}
.alrt-title{font-size:18px;margin:4px 0 6px;font-weight:700}
.alrt-msg{color:#b0b0b0;margin:0 0 12px;line-height:1.35}
.alrt-actions{display:flex;gap:10px;justify-content:flex-end;margin-top:6px}
.alrt-btn{border:0;border-radius:999px;padding:10px 16px;font-weight:700;cursor:pointer;transition:transform .05s ease}
.alrt-btn.primary{background:#FFD700;color:#111}
.alrt-btn.primary:hover{transform:translateY(-1px)}
.alrt-btn.ghost{background:#1f2937;color:#fff}
.alrt-btn.ghost:hover{transform:translateY(-1px)}
`;
