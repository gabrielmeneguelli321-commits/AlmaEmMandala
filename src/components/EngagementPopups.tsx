import { useEffect, useMemo, useRef, useState } from 'react';
import { createCheckoutUrl, FUNNEL_CONFIG } from '../config';

type Result = 'retry' | 'coupon';
const sessionKey = 'alma-em-mandala-engagement-session';

function readSession(): Record<string, boolean> {
  try { return JSON.parse(sessionStorage.getItem(sessionKey) || '{}'); } catch { return {}; }
}

function writeSession(value: Record<string, boolean>) {
  try { sessionStorage.setItem(sessionKey, JSON.stringify(value)); } catch { /* storage is optional */ }
}

export default function EngagementPopups({ onBuy }: { onBuy: (coupon?: string) => void }) {
  const coupons = FUNNEL_CONFIG.rouletteCoupons.map((item) => item.trim()).filter(Boolean);
  const checkoutReady = Boolean(createCheckoutUrl());
  const [open, setOpen] = useState(false);
  const [spinning, setSpinning] = useState(false);
  const [result, setResult] = useState<Result | null>(null);
  const [copied, setCopied] = useState(false);
  const [selectedCoupon, setSelectedCoupon] = useState('');
  const [rotation, setRotation] = useState(0);
  const [targetRotation, setTargetRotation] = useState(0);
  const shownRef = useRef(false);
  const segments = useMemo(() => ['TENTE DE NOVO', 'CONDIÇÃO ESPECIAL', 'TENTE DE NOVO', 'CONDIÇÃO ESPECIAL', 'TENTE DE NOVO', 'CONDIÇÃO ESPECIAL', 'TENTE DE NOVO', 'CONDIÇÃO ESPECIAL'], []);

  useEffect(() => {
    // Sem cupom confirmado, a roleta fica preparada, mas não cria desconto fictício.
    if (!coupons.length || !checkoutReady || readSession().roulette) return undefined;
    const openRoulette = () => { if (!shownRef.current) { shownRef.current = true; setOpen(true); } };
    const timer = window.setTimeout(openRoulette, 40000);
    const onScroll = () => {
      const total = document.documentElement.scrollHeight - window.innerHeight;
      if (total > 0 && window.scrollY / total > 0.58) { window.removeEventListener('scroll', onScroll); window.setTimeout(openRoulette, 650); }
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => { window.clearTimeout(timer); window.removeEventListener('scroll', onScroll); };
  }, [checkoutReady, coupons.length]);

  if (!open) return null;

  function spin() {
    if (spinning || result === 'coupon') return;
    const winningIndex = Math.floor(Math.random() * segments.length);
    const winningResult: Result = segments[winningIndex] === 'CONDIÇÃO ESPECIAL' ? 'coupon' : 'retry';
    const nextRotation = rotation + 5 * 360 + ((360 - winningIndex * 45 - rotation) % 360 + 360) % 360;
    setSelectedCoupon(coupons[Math.floor(Math.random() * coupons.length)] ?? '');
    setTargetRotation(nextRotation); setSpinning(true);
    window.setTimeout(() => { setRotation(nextRotation); setSpinning(false); setResult(winningResult); }, 3200);
  }

  async function copyCoupon() {
    try { await navigator.clipboard.writeText(selectedCoupon); } catch {
      const area = document.createElement('textarea'); area.value = selectedCoupon; area.style.position = 'fixed'; area.style.opacity = '0'; document.body.appendChild(area); area.select(); document.execCommand('copy'); area.remove();
    }
    setCopied(true);
  }

  function close() { writeSession({ ...readSession(), roulette: true }); setOpen(false); }

  return (
    <div className="roulette-backdrop" role="dialog" aria-modal="true" aria-labelledby="alma-roulette-title">
      <div className="roulette-modal">
        <button className="roulette-close" type="button" onClick={close} aria-label="Fechar condição especial">×</button>
        <div className="alma-wheel-frame" aria-hidden="true"><span className="alma-wheel-pointer" /><div className={`alma-wheel${spinning ? ' alma-wheel--spinning' : ''}`} style={{ '--wheel-start': `${rotation}deg`, '--wheel-stop': `${targetRotation}deg` } as React.CSSProperties}>{segments.map((label, index) => <span className="alma-wheel-label" style={{ '--wheel-angle': `${index * 45}deg` } as React.CSSProperties} key={`${label}-${index}`}>{label}</span>)}<span className="alma-wheel-center">ALMA<br />EM MANDALA</span></div></div>
        {result === null && <><span className="eyebrow">Uma condição especial para esta visita</span><h2 id="alma-roulette-title">Quer girar e descobrir?</h2><p>A roleta pode liberar uma condição especial para o seu guia de mandalas.</p><button className="roulette-spin" type="button" onClick={spin} disabled={spinning}>{spinning ? 'A roleta está girando…' : 'Girar e revelar minha condição'}</button><small>Se cair em “tente de novo”, você pode girar novamente.</small></>}
        {result === 'retry' && <div role="status" aria-live="polite"><span className="eyebrow">Mais uma chance</span><h2 id="alma-roulette-title">Tente girar novamente!</h2><p>A roleta ainda não liberou a condição. Você pode tentar mais uma vez.</p><button className="roulette-spin" type="button" onClick={spin}>Girar novamente</button></div>}
        {result === 'coupon' && <div role="status" aria-live="polite"><span className="eyebrow">Sua condição especial</span><h2 id="alma-roulette-title">Seu cupom está liberado!</h2><p>Copie o código e confirme o desconto no checkout antes de concluir a compra.</p><div className="coupon-box">{selectedCoupon}</div><button className="coupon-copy-button" type="button" onClick={copyCoupon}>{copied ? '✓ Cupom copiado!' : 'Copiar cupom'}</button>{copied ? <button className="roulette-spin coupon-checkout-button" type="button" onClick={() => { close(); onBuy(selectedCoupon); }}>Ir para o checkout</button> : <small>Copie o cupom acima para liberar o checkout.</small>}</div>}
      </div>
    </div>
  );
}
