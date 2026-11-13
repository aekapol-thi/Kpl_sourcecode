import { useRef, useState } from 'react';

interface Props {
  onMove: (x: number, y: number) => void;
}

const RADIUS = 48;

/** จอยสติ๊กเสมือนสำหรับมือถือ — ส่งค่า -1..1 กลับไปให้ FirstPersonControls */
export function TouchJoystick({ onMove }: Props) {
  const baseRef = useRef<HTMLDivElement>(null);
  const [knob, setKnob] = useState({ x: 0, y: 0 });

  const handle = (e: React.TouchEvent) => {
    const base = baseRef.current;
    const touch = e.touches[0];
    if (!base || !touch) return;
    const rect = base.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    let dx = touch.clientX - cx;
    let dy = touch.clientY - cy;
    const dist = Math.hypot(dx, dy);
    if (dist > RADIUS) {
      dx = (dx / dist) * RADIUS;
      dy = (dy / dist) * RADIUS;
    }
    setKnob({ x: dx, y: dy });
    onMove(dx / RADIUS, dy / RADIUS);
  };

  const release = () => {
    setKnob({ x: 0, y: 0 });
    onMove(0, 0);
  };

  return (
    <div
      ref={baseRef}
      className="joystick"
      onTouchStart={handle}
      onTouchMove={handle}
      onTouchEnd={release}
      onTouchCancel={release}
      aria-hidden="true"
    >
      <div className="joystick-knob" style={{ transform: `translate(${knob.x}px, ${knob.y}px)` }} />
    </div>
  );
}
