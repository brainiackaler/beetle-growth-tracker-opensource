import { SelectionLens } from './DockGlass';
import { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import { translate as tr } from '../i18n';


const COLORS = {
  weight:      { line: '#43dba9', fill: 'rgba(67,219,169,0.18)', dot: '#74e8c1' },
  length:      { line: '#5cc2f2', fill: 'rgba(92,194,242,0.18)', dot: '#94d9fa' },
  temperature: { line: '#e5c36c', fill: 'rgba(229,195,108,0.18)', dot: '#f3d893' },
  humidity:    { line: '#c6a2f5', fill: 'rgba(198,162,245,0.18)', dot: '#dcc4fb' }
};

const UNITS = {
  weight: 'g',
  length: 'mm',
  temperature: '℃',
  humidity: '%'
};

const LABELS = {
  weight: '⚖️ 体重',
  length: '📏 体长',
  temperature: '🌡️ 温度',
  humidity: '💧 湿度'
};

export default function GrowthChart({ records = [] }) {
  const [activeTab, setActiveTab] = useState('weight');
  const canvasRef = useRef(null);
  const containerRef = useRef(null);

  const points = useMemo(() => records
    .filter(r => r?.recordDate && /^\d{4}-\d{2}-\d{2}$/.test(r.recordDate)
      && Number.isFinite(Date.parse(r.recordDate)) && new Date(r.recordDate).toISOString().slice(0, 10) === r.recordDate
      && r[activeTab] != null && String(r[activeTab]).trim() !== '')
    .map(r => ({ date: r.recordDate, value: Number(r[activeTab]) }))
    .filter(p => Number.isFinite(p.value) &&
      (activeTab === 'temperature' || (activeTab === 'humidity' ? p.value >= 0 && p.value <= 100 : p.value > 0)))
    .sort((a, b) => a.date.localeCompare(b.date)), [activeTab, records]);

  const drawChart = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const ctx = canvas.getContext('2d');
    const container = containerRef.current;
    if (!container) return;

    // Get actual layout size of container
    const width = container.clientWidth;
    const height = container.clientHeight;

    // Adjust for High DPI screens
    const dpr = window.devicePixelRatio || 1;
    canvas.width = width * dpr;
    canvas.height = height * dpr;
    canvas.style.width = `${width}px`;
    canvas.style.height = `${height}px`;

    ctx.scale(dpr, dpr);
    ctx.clearRect(0, 0, width, height);

    if (points.length < 2 || width < 100 || height < 80) return;
    const light = window.matchMedia('(prefers-color-scheme: light)').matches;
    const accent = { weight: '#0c6e54', length: '#17618f', temperature: '#9a6a12', humidity: '#68479c' }[activeTab];
    const color = light ? { ...COLORS[activeTab], line: accent, dot: accent } : COLORS[activeTab];
    const style = getComputedStyle(canvas);
    const ink = style.getPropertyValue('--text-secondary').trim();
    const unit = UNITS[activeTab];

    // Margins
    const padLeft = 58;
    const padRight = 24;
    const padTop = 30;
    const padBottom = 30;
    const chartW = width - padLeft - padRight;
    const chartH = height - padTop - padBottom;

    // Range calculation
    const values = points.map(p => p.value);
    let minVal = Math.min(...values);
    let maxVal = Math.max(...values);

    if (minVal === maxVal) {
      minVal -= 1;
      maxVal += 1;
    }
    const valRange = maxVal - minVal;
    const verticalPadding = valRange * 0.15;
    minVal = activeTab === 'temperature' ? minVal - verticalPadding : Math.max(0, minVal - verticalPadding); // Avoid negative values for weight/length
    maxVal += verticalPadding;

    // --- Draw Grid Lines & Y-Axis Labels ---
    const gridLines = 4;
    ctx.strokeStyle = style.getPropertyValue('--chart-rule').trim();
    ctx.lineWidth = 1;
    ctx.font = '12px -apple-system, sans-serif';
    ctx.fillStyle = ink;
    ctx.textAlign = 'right';
    ctx.textBaseline = 'middle';

    for (let i = 0; i <= gridLines; i++) {
      const y = padTop + (chartH / gridLines) * i;
      const val = maxVal - ((maxVal - minVal) / gridLines) * i;

      ctx.beginPath();
      ctx.moveTo(padLeft, y);
      ctx.lineTo(width - padRight, y);
      ctx.stroke();

      ctx.fillText(val.toFixed(1), padLeft - 8, y);
    }

    // --- Draw Brass-Calibrated Baseline Ticks ---
    const brassStroke = style.getPropertyValue('--brass-line').trim() || style.getPropertyValue('--chart-rule').trim();
    ctx.strokeStyle = brassStroke;
    ctx.lineWidth = 1;
    const tickCount = 20;
    for (let t = 0; t <= tickCount; t++) {
      const tx = padLeft + (chartW / tickCount) * t;
      const major = t % 5 === 0;
      ctx.beginPath();
      ctx.moveTo(tx, padTop + chartH);
      ctx.lineTo(tx, padTop + chartH + (major ? 5 : 2.5));
      ctx.stroke();
    }

    // --- Calculate Node Coordinates ---
    const coords = points.map((p, i) => ({
      x: padLeft + (chartW / (points.length - 1)) * i,
      y: padTop + chartH - ((p.value - minVal) / (maxVal - minVal)) * chartH,
      date: p.date,
      value: p.value
    }));

    // --- Draw Shadow Area under the line ---
    ctx.beginPath();
    ctx.moveTo(coords[0].x, padTop + chartH);
    coords.forEach(c => ctx.lineTo(c.x, c.y));
    ctx.lineTo(coords[coords.length - 1].x, padTop + chartH);
    ctx.closePath();

    const gradient = ctx.createLinearGradient(0, padTop, 0, padTop + chartH);
    gradient.addColorStop(0, color.fill);
    gradient.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = gradient;
    ctx.fill();

    // --- Draw Connecting Line ---
    ctx.beginPath();
    ctx.strokeStyle = color.line;
    ctx.lineWidth = 2.5;
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    coords.forEach((c, i) => {
      if (i === 0) ctx.moveTo(c.x, c.y);
      else ctx.lineTo(c.x, c.y);
    });
    ctx.stroke();

    // --- Draw Nodes ---
    coords.forEach(c => {
      // Glow Outer Ring
      ctx.beginPath();
      ctx.arc(c.x, c.y, 6, 0, Math.PI * 2);
      ctx.fillStyle = color.fill;
      ctx.fill();

      // Solid Core Dot
      ctx.beginPath();
      ctx.arc(c.x, c.y, 3.5, 0, Math.PI * 2);
      ctx.fillStyle = color.dot;
      ctx.fill();
    });

    // --- Draw X-Axis Date Labels ---
    ctx.fillStyle = ink;
    ctx.font = '12px -apple-system, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';

    const last = coords.at(-1);
    const multiYear = last.date.slice(0, 4) !== coords[0].date.slice(0, 4);
    const gap = multiYear ? 84 : 48;
    let previous = -Infinity;
    let previousDate;
    coords.forEach((c, index) => {
      if (c.date === previousDate || c.x - previous < gap) return;
      if (index > 0 && c !== last && (c.date === last.date || last.x - c.x < gap)) return;
      const atRight = multiYear && c === last;
      ctx.textAlign = atRight ? 'right' : 'center';
      ctx.fillText(multiYear ? c.date : c.date.slice(5), atRight ? width - 4 : c.x, padTop + chartH + 8);
      previousDate = c.date;
      previous = c.x;
    });

    // --- Unit Label ---
    ctx.fillStyle = ink;
    ctx.font = '12px -apple-system, sans-serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'bottom';
    ctx.fillText(`${unit}`, padLeft, padTop - 8);
  }, [points, activeTab]);

  useEffect(() => {
    const observer = new ResizeObserver(drawChart);
    observer.observe(containerRef.current);
    const theme = window.matchMedia('(prefers-color-scheme: light)');
    theme.addEventListener('change', drawChart);
    drawChart();
    return () => {
      theme.removeEventListener('change', drawChart);
      observer.disconnect();
    };
  }, [drawChart]);

  const hasData = points.length >= 2;

  return (
    <div className="card chart-card">
      <div className="section-title">{tr("📊 成长曲线")}</div>
      <div className="tab-bar" data-liquid-track="segment">
        <SelectionLens value={activeTab} />
        {Object.keys(LABELS).map(key => (
          <button
            type="button"
            data-liquid-item=""
            aria-pressed={activeTab === key}
            key={key}
            className={`tab-item ${activeTab === key ? 'active' : ''}`}
            onClick={() => setActiveTab(key)}
          >
            {tr(LABELS[key])}
          </button>
        ))}
      </div>
      <div className="canvas-container" ref={containerRef}>
        <canvas className="canvas-element" role="img" aria-label={tr(LABELS[activeTab])} ref={canvasRef} />
        {!hasData && (
          <div className="chart-no-data">
            <div>{tr("📈 数据点不足 (需要至少 2 个记录)")}</div>
          </div>
        )}
      </div>
    </div>
  );
}
