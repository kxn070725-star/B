export const generateAbstractPattern = (width: number, height: number): string => {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) return '';

  // 1. Deep Background
  ctx.fillStyle = '#050a14'; // Darker, bluer background
  ctx.fillRect(0, 0, width, height);

  const cx = width / 2;
  const cy = height / 2;

  // 2. Setup Palette (Restricted to Blue, Purple, Pink)
  // Blue ~220, Purple ~270, Pink ~320
  const allowedHues = [210, 240, 280, 320];
  const primaryHue = allowedHues[Math.floor(Math.random() * allowedHues.length)];
  
  const getColor = (opacity = 1, variance = 40) => {
    // Pick a base hue from our allowed set, but add slight variance
    const base = allowedHues[Math.floor(Math.random() * allowedHues.length)];
    const hue = (base + (Math.random() * variance - (variance/2))) % 360;
    
    const sat = 80 + Math.random() * 20; // High Saturation
    const light = 50 + Math.random() * 20; // 50-70% Lightness
    return `hsla(${hue}, ${sat}%, ${light}%, ${opacity})`;
  };

  ctx.globalCompositeOperation = 'screen'; // Additive blending for glow

  // 3. Draw "Tendrils" extending to the edges/corners
  // This ensures the pattern is not a box and reaches outwards
  const tentacles = 12;
  ctx.lineWidth = 150;
  ctx.lineCap = 'round';
  ctx.filter = 'blur(60px)'; // Heavy blur to make them cloud-like
  
  for (let i = 0; i < tentacles; i++) {
     const angle = (i / tentacles) * Math.PI * 2;
     // Randomize length to reach edges or corners
     const length = Math.max(width, height) * (0.4 + Math.random() * 0.4); 
     
     const ex = cx + Math.cos(angle) * length;
     const ey = cy + Math.sin(angle) * length;

     ctx.strokeStyle = getColor(0.4, 20); // Lower opacity for background trails
     ctx.beginPath();
     ctx.moveTo(cx, cy);
     // Use a quadratic curve for organic flow
     const cpX = cx + (Math.random() - 0.5) * 400;
     const cpY = cy + (Math.random() - 0.5) * 400;
     ctx.quadraticCurveTo(cpX, cpY, ex, ey);
     ctx.stroke();
  }
  ctx.filter = 'none'; // Reset filter

  // 4. Draw Central Organic Clusters (The "Meat" of the pattern)
  // Irregular blobs concentrated in the center 2/3 but not a rect
  const blobs = 25;
  
  for (let i = 0; i < blobs; i++) {
    // Bias random position towards center using power
    const angle = Math.random() * Math.PI * 2;
    const dist = (Math.random() ** 1.5) * (Math.min(width, height) * 0.45);
    
    const x = cx + Math.cos(angle) * dist;
    const y = cy + Math.sin(angle) * dist;
    const r = 40 + Math.random() * 150;

    const grad = ctx.createRadialGradient(x, y, 0, x, y, r);
    const colorStart = getColor(0.8, 20);
    const colorEnd = getColor(0, 20); // Fade out

    grad.addColorStop(0, colorStart);
    grad.addColorStop(1, "transparent");

    ctx.fillStyle = grad;
    ctx.beginPath();
    // Distorted circle
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  // 5. Hard Edge Details (Geometric Accents)
  // Adds sharp lines to contrast the soft clouds, extending randomly
  ctx.globalCompositeOperation = 'lighter';
  ctx.lineWidth = 2;
  const lines = 15;
  for (let i = 0; i < lines; i++) {
      ctx.strokeStyle = getColor(0.6, 60); 
      ctx.beginPath();
      // Start near center
      const sx = cx + (Math.random() - 0.5) * 200;
      const sy = cy + (Math.random() - 0.5) * 200;
      
      // End anywhere
      const ex = width * Math.random();
      const ey = height * Math.random();

      ctx.moveTo(sx, sy);
      ctx.lineTo(ex, ey);
      ctx.stroke();
  }

  return canvas.toDataURL('image/png');
};