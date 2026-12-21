import { useEffect, useRef } from 'react';

const COLORS = ['#ff4d6d', '#ffb703', '#3a86ff', '#06d6a0', '#8338ec', '#fb5607', '#ff99c8'];
const TAU = Math.PI * 2;
const rand = (min, max) => min + Math.random() * (max - min);
const pick = () => COLORS[Math.floor(Math.random() * COLORS.length)];

/**
 * Explosão de confettis e balões por cima do ecrã. Cada vez que `burstKey` muda, a festa recomeça.
 * Não bloqueia cliques e fica desligada para quem prefere menos movimento.
 */
export default function Celebration({ burstKey }) {
  const canvasRef = useRef(null);

  useEffect(() => {
    if (!burstKey) return undefined;
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return undefined;
    const canvas = canvasRef.current;
    if (!canvas) return undefined;
    const ctx = canvas.getContext('2d');
    const ratio = window.devicePixelRatio || 1;
    const resize = () => {
      canvas.width = window.innerWidth * ratio;
      canvas.height = window.innerHeight * ratio;
      ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    };
    resize();
    window.addEventListener('resize', resize);

    const confetti = [];
    const balloons = [];
    const emojis = [];
    const waves = [0, 600, 1300, 2100];
    const fired = new Set();
    let balloonsLeft = 16;
    let nextBalloon = 0;
    let raf = 0;
    const start = performance.now();
    let last = start;

    const cannon = (x, angle, amount) => {
      for (let i = 0; i < amount; i += 1) {
        const direction = angle + rand(-0.5, 0.5);
        const speed = rand(9, 19);
        confetti.push({
          x,
          y: window.innerHeight + 10,
          vx: Math.cos(direction) * speed,
          vy: -Math.sin(direction) * speed,
          size: rand(6, 12),
          rotation: rand(0, TAU),
          spin: rand(-0.3, 0.3),
          color: pick(),
          round: Math.random() < 0.3,
        });
      }
    };

    const rain = (amount) => {
      for (let i = 0; i < amount; i += 1) {
        confetti.push({
          x: rand(0, window.innerWidth),
          y: rand(-80, -10),
          vx: rand(-1.5, 1.5),
          vy: rand(1.5, 4),
          size: rand(6, 11),
          rotation: rand(0, TAU),
          spin: rand(-0.2, 0.2),
          color: pick(),
          round: Math.random() < 0.3,
        });
      }
    };

    const drawBalloon = (balloon) => {
      const { x, y, radius, color, phase } = balloon;
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(Math.sin(phase) * 0.12);
      ctx.strokeStyle = 'rgba(60,60,80,0.35)';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(0, radius * 1.25);
      ctx.quadraticCurveTo(Math.sin(phase * 1.3) * 14, radius * 1.25 + 40, 0, radius * 1.25 + 80);
      ctx.stroke();
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.ellipse(0, 0, radius, radius * 1.2, 0, 0, TAU);
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(-5, radius * 1.2 + 6);
      ctx.lineTo(5, radius * 1.2 + 6);
      ctx.lineTo(0, radius * 1.2 - 2);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.45)';
      ctx.beginPath();
      ctx.ellipse(-radius * 0.38, -radius * 0.45, radius * 0.16, radius * 0.3, -0.5, 0, TAU);
      ctx.fill();
      ctx.restore();
    };

    const frame = (now) => {
      const step = Math.min(2.5, (now - last) / 16.67);
      last = now;
      const elapsed = now - start;
      const width = window.innerWidth;
      const height = window.innerHeight;

      waves.forEach((time, index) => {
        if (elapsed >= time && !fired.has(time)) {
          fired.add(time);
          cannon(0, Math.PI / 3, 70);
          cannon(width, (2 * Math.PI) / 3, 70);
          if (index % 2 === 0) cannon(width / 2, Math.PI / 2, 50);
          for (let i = 0; i < 3; i += 1) {
            emojis.push({
              x: rand(width * 0.15, width * 0.85),
              y: rand(height * 0.25, height * 0.6),
              life: 0,
              size: rand(30, 56),
            });
          }
        }
      });
      if (elapsed < 2600) rain(2);
      if (balloonsLeft > 0 && elapsed >= nextBalloon) {
        balloonsLeft -= 1;
        nextBalloon = elapsed + rand(90, 230);
        balloons.push({
          x: rand(40, width - 40),
          y: height + 90,
          vy: rand(1.4, 3),
          radius: rand(26, 42),
          color: pick(),
          phase: rand(0, TAU),
        });
      }

      ctx.clearRect(0, 0, width, height);

      balloons.forEach((balloon) => {
        balloon.y -= balloon.vy * step;
        balloon.phase += 0.03 * step;
        balloon.x += Math.sin(balloon.phase) * 0.6 * step;
        drawBalloon(balloon);
      });
      for (let i = balloons.length - 1; i >= 0; i -= 1) {
        if (balloons[i].y < -160) balloons.splice(i, 1);
      }

      confetti.forEach((piece) => {
        piece.vx *= 0.992;
        piece.vy += 0.28 * step;
        piece.vy *= 0.995;
        piece.x += piece.vx * step;
        piece.y += piece.vy * step;
        piece.rotation += piece.spin * step;
        ctx.save();
        ctx.translate(piece.x, piece.y);
        ctx.rotate(piece.rotation);
        ctx.fillStyle = piece.color;
        if (piece.round) {
          ctx.beginPath();
          ctx.arc(0, 0, piece.size / 2, 0, TAU);
          ctx.fill();
        } else {
          ctx.fillRect(-piece.size / 2, -piece.size / 4, piece.size, piece.size / 2);
        }
        ctx.restore();
      });
      for (let i = confetti.length - 1; i >= 0; i -= 1) {
        if (confetti[i].y > height + 40) confetti.splice(i, 1);
      }

      ctx.textAlign = 'center';
      emojis.forEach((item) => {
        item.life += step;
        const progress = item.life / 70;
        ctx.globalAlpha = Math.max(0, 1 - progress);
        ctx.font = `${item.size * (0.6 + Math.min(1, progress * 3) * 0.6)}px serif`;
        ctx.fillText('🎉', item.x, item.y - item.life * 0.8);
      });
      ctx.globalAlpha = 1;
      for (let i = emojis.length - 1; i >= 0; i -= 1) {
        if (emojis[i].life > 70) emojis.splice(i, 1);
      }

      const finished = elapsed > 3000 && !confetti.length && !balloons.length && !emojis.length;
      if (finished) {
        ctx.clearRect(0, 0, width, height);
      } else {
        raf = requestAnimationFrame(frame);
      }
    };
    raf = requestAnimationFrame(frame);

    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('resize', resize);
      ctx.clearRect(0, 0, canvas.width, canvas.height);
    };
  }, [burstKey]);

  return <canvas ref={canvasRef} className="portal-celebration" aria-hidden="true" />;
}
