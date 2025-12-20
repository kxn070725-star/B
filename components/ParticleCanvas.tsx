import React, { useRef, useEffect, useState, useCallback } from 'react';
import { HandData, HandGesture, Point, ParticleConfig } from '../types';
import { detectHand, initializeMediaPipe } from '../services/mediapipeService';
import { WEBCAM_HEIGHT, WEBCAM_WIDTH, MAX_PARTICLE_COUNT, DEFAULT_PARTICLE_SPACING } from '../constants';
import { Camera, RefreshCw } from 'lucide-react';
import { audioService } from '../services/audioService';

interface Particle {
  x: number;
  y: number;
  originX: number;
  originY: number;
  originZ: number; 
  // Local 3D Coordinates (Current interpolated)
  lx: number;
  ly: number;
  lz: number;
  // Local 3D Coordinates (Target for shape)
  tx: number;
  ty: number;
  tz: number;
  
  color: string;      
  grayColor: string; 
  isRevealed: boolean; 
  vx: number;
  vy: number;
  size: number;
  neighbors?: Particle[];
  r: number;
  g: number;
  b: number;
  
  // Dynamic color for modes
  targetColor?: string;
  
  // Rain Logic
  isRain?: boolean;
  rainSpeed?: number;
  rainResetY?: number;
  rainLimitY?: number;
}

interface ParticleCanvasProps {
  imageSrc: string | null;
}

const MESSAGES = [
    "Firm in stance, flowing in action; timely in chance, boundless in traction.",
    "山止川行，风禾尽起。",
    "Find joy in the ordinary; Find peace in the fulfilled.",
    "以如常为喜，以如愿为安。",
    "May your path be bright and every wish come true; May your heart be calm and your days serene, all the years through.",
    "熠熠顺意，年年清宁。",
    "I walk through the wilds, Lush is the wheat.",
    "我行其野，芃芃其麦。",
    "Fullness in little things, love at the perfect hour.",
    "小得盈满，爱逢其时。",
    "The sun and the moon grace the same firmament, bright and grand, An era of brilliant light and splendid accord reigns over the land.",
    "日月相望，光明盛吕。",
    "My heart's lamp borrows no light; It shines on my path, step by step, clear and bright.",
    "心灯不借他人火，自照乾坤步步明。",
    "Though the harsh winter approaches, the galaxy of hope will remain eternally bright.",
    "凛冬将至，星河长明。",
    "Half the creek shimmers under the bright moon; My pillow’s filled with the cooling breeze.",
    "半溪明月，一枕清风。",
    "Diligent by day, watchful by night; No honest effort is wasted.",
    "朝乾夕惕，功不唐捐。",
    "The inner light borrows no fire from others; It shines by itself, to walk the world in clarity, step by step.",
    "A rose, by being itself in full bloom, will draw the sunset sky to bow low in its splendor.",
    "玫瑰不用长高，晚霞自会俯腰。",
    "Day after day, tomorrow never comes, My only wish is for your carefree heart.",
    "明朝明朝待明朝，只愿卿卿意逍遥。",
    "The bright moon shines directly in; I have a heart above suspicion.",
    "明月直入，无心可猜。"
];

// Defined Cyber/Neon Palette
const COLOR_PALETTE = [
    'rgb(0, 200, 255)',   // Cyan/Blue
    'rgb(60, 130, 255)',  // Deep Blue
    'rgb(180, 80, 255)',  // Purple
    'rgb(255, 60, 200)',  // Hot Pink
    'rgb(255, 140, 220)'  // Light Pink
];

const getRandomPaletteColor = () => COLOR_PALETTE[Math.floor(Math.random() * COLOR_PALETTE.length)];

const ParticleCanvas: React.FC<ParticleCanvasProps> = ({ imageSrc }) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const requestRef = useRef<number>(0);
  
  const [loading, setLoading] = useState(true);
  const [cameraActive, setCameraActive] = useState(false);
  const [handStatus, setHandStatus] = useState<string>("Initializing AI...");
  const [handDebugInfo, setHandDebugInfo] = useState<string>("");
  
  const particlesRef = useRef<Particle[]>([]);
  const handDataRef = useRef<HandData[]>([]);
  
  // 3D State
  const rotationRef = useRef<number>(0);
  const modeTransitionRef = useRef<number>(0); // 0 = 2D, 1 = 3D
  const cloudScaleRef = useRef<number>(1.0); // Shrinks over time
  const shapeIndexRef = useRef<number>(0); 
  const handsDownTriggerRef = useRef<boolean>(false); 

  // Text / Message State
  const textModeTriggerRef = useRef<boolean>(false);
  const currentMessageIndexRef = useRef<number>(0);

  // Configuration
  const config: ParticleConfig = {
    spacing: DEFAULT_PARTICLE_SPACING, 
    friction: 0.92, 
    ease: 0.08,
    disruptionRadius: 100,
  };

  // --- Target Calculators ---

  const calculateTextTargets = useCallback((message: string, particles: Particle[], width: number, height: number) => {
      // Create off-screen canvas to render text
      const offCanvas = document.createElement('canvas');
      offCanvas.width = width;
      offCanvas.height = height;
      const ctx = offCanvas.getContext('2d');
      if (!ctx) return;

      // --- Randomize Font Style ---
      const fonts = ['"Microsoft YaHei"', '"SimSun"', '"KaiTi"', '"PingFang SC"', '"Hiragino Sans GB"', '"Impact"', 'serif', 'sans-serif'];
      const weights = ['normal', 'bold', '900', 'bolder'];
      
      const randomFont = fonts[Math.floor(Math.random() * fonts.length)];
      const randomWeight = weights[Math.floor(Math.random() * weights.length)];
      // Randomize size multiplier between 0.8 and 1.4
      const sizeMultiplier = 0.8 + Math.random() * 0.6;
      
      const baseFontSize = Math.floor(width / 10); 
      const fontSize = Math.floor(baseFontSize * sizeMultiplier);

      ctx.font = `${randomWeight} ${fontSize}px ${randomFont}`;
      ctx.fillStyle = 'white'; // Used for pixel scanning only
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      
      const maxWidth = width * 0.8;
      const chars = message.split('');
      let line = '';
      const lines = [];

      // Line wrapping logic
      // Check if it's English (words) or Chinese (chars)
      const isEnglish = /^[a-zA-Z\s,.!]+$/.test(message);
      
      if (isEnglish) {
          const words = message.split(' ');
          let currentLine = words[0];
          for (let i = 1; i < words.length; i++) {
              const testLine = currentLine + " " + words[i];
              const metrics = ctx.measureText(testLine);
              if (metrics.width > maxWidth) {
                  lines.push(currentLine);
                  currentLine = words[i];
              } else {
                  currentLine = testLine;
              }
          }
          lines.push(currentLine);
      } else {
          // Character based wrapping for Chinese
          for(let n = 0; n < chars.length; n++) {
            const testLine = line + chars[n];
            const metrics = ctx.measureText(testLine);
            const testWidth = metrics.width;
            if (testWidth > maxWidth && n > 0) {
              lines.push(line);
              line = chars[n];
            } else {
              line = testLine;
            }
          }
          lines.push(line);
      }

      const lineHeight = fontSize * 1.2;
      const totalHeight = lines.length * lineHeight;
      // Position text slightly above center
      let startY = (height / 2) - (totalHeight / 2) - (height * 0.1);

      for (let i = 0; i < lines.length; i++) {
          ctx.fillText(lines[i], width / 2, startY + (i * lineHeight));
      }

      const imgData = ctx.getImageData(0, 0, width, height);
      const data = imgData.data;
      
      // 1. Identify Text Pixels
      const textPixels: {x: number, y: number}[] = [];
      const step = 4; 
      for (let y = 0; y < height; y+=step) {
          for (let x = 0; x < width; x+=step) {
              const alpha = data[(y * width + x) * 4 + 3];
              if (alpha > 128) {
                  textPixels.push({x, y});
              }
          }
      }

      const cx = width/2;
      const cy = height/2;
      let pIndex = 0;
      const maxParticles = particles.length;

      // 2. Assign Particles to Text
      textPixels.forEach(tp => {
          if (pIndex < maxParticles) {
              const p = particles[pIndex];
              p.tx = tp.x - cx;
              p.ty = tp.y - cy;
              p.tz = 0;
              p.isRain = false; 
              
              // Force Random Palette Color (Blue/Purple/Pink)
              p.targetColor = getRandomPaletteColor();
              
              pIndex++;
          }
      });

      // 3. Create Horizontal Line (closer to text)
      const lineYLocal = (startY + totalHeight) - cy + 15; 
      const lineWidth = width * 0.8;
      const lineStart = -lineWidth / 2;
      // Much higher density for a solid, thick look
      const pointsOnLine = 4000; 

      for (let i = 0; i < pointsOnLine; i++) {
          if (pIndex >= maxParticles) break;
          const p = particles[pIndex];
          
          const t = i / pointsOnLine;
          p.tx = lineStart + t * lineWidth;
          // Thicker line: random spread of +/- 6 pixels
          p.ty = lineYLocal + (Math.random() - 0.5) * 12; 
          p.tz = (Math.random() - 0.5) * 10; // Slight depth volume
          p.isRain = false;
          
          // Line particles also use palette
          p.targetColor = getRandomPaletteColor();
          
          pIndex++;
      }

      // 4. Create Dripping Particles (Rain)
      const rainCount = Math.min(3000, maxParticles - pIndex);
      
      for (let i = 0; i < rainCount; i++) {
          const p = particles[pIndex];
          // Random X along the line
          p.tx = lineStart + Math.random() * lineWidth;
          p.ty = lineYLocal; // Start at line
          p.tz = (Math.random() - 0.5) * 50;
          
          p.isRain = true;
          p.rainResetY = lineYLocal;
          p.rainLimitY = lineYLocal + 50 + Math.random() * (height * 0.6); // Long trails
          p.rainSpeed = 4 + Math.random() * 6; // Faster rain
          
          // Rain uses palette too
          p.targetColor = getRandomPaletteColor();
          pIndex++;
      }

      // 5. Remaining particles -> Hide them
      while (pIndex < maxParticles) {
          const p = particles[pIndex];
          const angle = Math.random() * Math.PI * 2;
          const r = (Math.min(width, height) / 2) * (1.5 + Math.random());
          p.tx = Math.cos(angle) * r;
          p.ty = Math.sin(angle) * r;
          p.tz = (Math.random() - 0.5) * 1000;
          p.targetColor = 'rgba(0,0,0,0)'; // Invisible
          p.isRain = false;
          pIndex++;
      }

  }, []);

  const calculateShapeTargets = useCallback((shapeIndex: number, particles: Particle[], width: number, height: number) => {
      const cx = width / 2;
      const cy = height / 2;
      const baseRadius = Math.min(width, height) * 0.35;
      
      particles.forEach((p, i) => {
          p.targetColor = undefined;
          p.isRain = false;

          // Ambient Orbiters: 8% of particles
          const isOrbiter = (i % 12) === 0;

          if (isOrbiter && shapeIndex !== 0) {
              const orbitR = baseRadius * (1.5 + Math.random() * 1.5);
              const orbitTheta = Math.random() * Math.PI * 2;
              const orbitPhi = Math.random() * Math.PI;
              
              p.tx = orbitR * Math.sin(orbitPhi) * Math.cos(orbitTheta);
              p.ty = orbitR * Math.cos(orbitPhi);
              p.tz = orbitR * Math.sin(orbitPhi) * Math.sin(orbitTheta);
              return; 
          }

          const u = p.originX / width;
          const v = p.originY / height;
          let tx=0, ty=0, tz=0;
          const effectiveShape = shapeIndex % 5;

          switch (effectiveShape) {
              case 0: // Original Cloud
                  tx = p.originX - cx;
                  ty = p.originY - cy;
                  tz = p.originZ;
                  break;
              case 1: // Cosmic Vortex 
                  const angle = u * Math.PI * 4 + (v * Math.PI); 
                  const r = v * baseRadius * 1.8;
                  const h = Math.exp(-v * 5) * baseRadius * 1.2;
                  tx = r * Math.cos(angle);
                  tz = r * Math.sin(angle);
                  ty = (Math.random() - 0.5) * 20 + (u > 0.5 ? h : -h);
                  break;
              case 2: // Lissajous Tangle 
                  const t = (u * 10 + v * 5) * Math.PI * 2;
                  const R = baseRadius * 0.9;
                  tx = R * Math.sin(3 * t + Math.PI/2);
                  ty = R * Math.sin(4 * t);
                  tz = R * Math.sin(5 * t + Math.PI/4);
                  tx += (Math.random() - 0.5) * 30;
                  ty += (Math.random() - 0.5) * 30;
                  tz += (Math.random() - 0.5) * 30;
                  break;
              case 3: // Geometric Crystal 
                  const theta = u * Math.PI * 2;
                  const phi = v * Math.PI;
                  const x = Math.sin(phi) * Math.cos(theta);
                  const y = Math.cos(phi);
                  const z = Math.sin(phi) * Math.sin(theta);
                  const manhattan = Math.abs(x) + Math.abs(y) + Math.abs(z);
                  const r2 = (baseRadius * 1.2) / Math.max(0.1, manhattan);
                  tx = x * r2;
                  ty = y * r2;
                  tz = z * r2;
                  break;
              case 4: // Super-shape Rose 
                  const k = 6; 
                  const theta2 = u * Math.PI * 2;
                  const phi2 = v * Math.PI - (Math.PI/2);
                  const rr = baseRadius * (0.6 + 0.4 * Math.cos(k * theta2) * Math.cos(k * phi2));
                  tx = rr * Math.cos(theta2) * Math.cos(phi2);
                  ty = rr * Math.sin(theta2) * Math.cos(phi2);
                  tz = rr * Math.sin(phi2);
                  break;
          }
          p.tx = tx;
          p.ty = ty;
          p.tz = tz;
      });
  }, []);

  const initParticles = useCallback((img: HTMLImageElement, canvas: HTMLCanvasElement) => {
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    if (!ctx) return;

    const parent = containerRef.current;
    if (parent) {
      canvas.width = parent.clientWidth;
      canvas.height = parent.clientHeight;
    }

    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
    
    const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
    const data = imageData.data;
    const particles: Particle[] = [];

    const totalPixels = (canvas.width / config.spacing) * (canvas.height / config.spacing);
    let step = config.spacing;
    if (totalPixels > MAX_PARTICLE_COUNT) {
      step = Math.ceil(Math.sqrt((canvas.width * canvas.height) / MAX_PARTICLE_COUNT));
    }

    const gridCols = Math.ceil(canvas.width / step);
    const gridRows = Math.ceil(canvas.height / step);
    const grid: (Particle | null)[][] = Array.from({ length: gridRows }, () => new Array(gridCols).fill(null));

    const cx = canvas.width / 2;
    const cy = canvas.height / 2;
    const maxDepth = 400; 

    for (let y = 0; y < canvas.height; y += step) {
      for (let x = 0; x < canvas.width; x += step) {
        const index = (y * canvas.width + x) * 4;
        const r = data[index];
        const g = data[index + 1];
        const b = data[index + 2];
        const a = data[index + 3];

        if (a > 30) { 
          const gray = Math.floor(r * 0.299 + g * 0.587 + b * 0.114);
          const mix = 0.85;
          const dr = Math.floor(r * mix + gray * (1 - mix));
          const dg = Math.floor(g * mix + gray * (1 - mix));
          const db = Math.floor(b * mix + gray * (1 - mix));

          const angle = Math.random() * Math.PI * 2;
          const dist = Math.max(canvas.width, canvas.height) * (0.6 + Math.random() * 0.5);
          const startX = cx + Math.cos(angle) * dist;
          const startY = cy + Math.sin(angle) * dist;
          
          const originZ = (Math.random() - 0.5) * maxDepth * 2;
          const lx = x - cx;
          const ly = y - cy;
          const lz = originZ;

          const p: Particle = {
            x: startX,
            y: startY,
            originX: x,
            originY: y,
            originZ,
            lx, ly, lz,
            tx: lx, ty: ly, tz: lz, 
            color: `rgb(${r},${g},${b})`,
            grayColor: `rgba(${dr},${dg},${db}, 0.25)`,
            isRevealed: false,
            vx: 0,
            vy: 0,
            size: Math.max(1, step * 0.5), 
            neighbors: [],
            r, g, b
          };
          
          particles.push(p);
          
          const gridX = Math.floor(x / step);
          const gridY = Math.floor(y / step);
          if(gridY < gridRows && gridX < gridCols) {
            grid[gridY][gridX] = p;
          }
        }
      }
    }

    particles.forEach(p => {
        const gx = Math.floor(p.originX / step);
        const gy = Math.floor(p.originY / step);
        
        if (gx + 1 < gridCols && grid[gy][gx + 1]) p.neighbors?.push(grid[gy][gx + 1]!);
        if (gy + 1 < gridRows && grid[gy + 1][gx]) p.neighbors?.push(grid[gy + 1][gx]!);
        if (gy + 1 < gridRows && gx + 1 < gridCols && grid[gy + 1][gx + 1]) p.neighbors?.push(grid[gy + 1][gx + 1]!);
    });
    
    particlesRef.current = particles;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
  }, [config.spacing]);

  // Handle Logic Loop
  const animate = useCallback(() => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    
    if (canvas && ctx && particlesRef.current.length > 0) {
      // Clear Background
      ctx.fillStyle = 'rgb(5, 10, 20)'; 
      ctx.fillRect(0, 0, canvas.width, canvas.height);

      const hands = handDataRef.current;
      
      const fistCount = hands.filter(h => h.gesture === HandGesture.CLOSED_FIST).length;
      const okCount = hands.filter(h => h.gesture === HandGesture.OK).length;
      const openCount = hands.filter(h => h.gesture === HandGesture.OPEN_PALM).length;
      
      // -- Determine Mode --
      // Changed to require 2 OK gestures
      const isMessage = okCount >= 2;
      const is3DMode = openCount >= 2 && !isMessage;
      
      const fistHand = hands.find(h => h.gesture === HandGesture.CLOSED_FIST);
      const openHand = hands.find(h => h.gesture === HandGesture.OPEN_PALM);
      const anyHand = hands[0]; // Any hand for audio control
      
      const cx = canvas.width / 2;
      const cy = canvas.height / 2;

      // --- AUDIO CONTROL INTEGRATION ---
      if (anyHand) {
        const isFistState = anyHand.gesture === HandGesture.CLOSED_FIST;
        audioService.update(anyHand.position.x, anyHand.position.y, isFistState, true);
      } else {
        audioService.update(0.5, 0.5, false, false);
      }
      
      // -- Mode Specific Logic --

      // Message Logic
      if (isMessage) {
          if (!textModeTriggerRef.current) {
              // Trigger once when entering text mode
              textModeTriggerRef.current = true;
              // Randomly select a message from the list
              currentMessageIndexRef.current = Math.floor(Math.random() * MESSAGES.length);
              calculateTextTargets(MESSAGES[currentMessageIndexRef.current], particlesRef.current, canvas.width, canvas.height);
          }
          // Slow rotation for text
          rotationRef.current += 0.01;
      } else {
          textModeTriggerRef.current = false;
      }
      
      // 3D Shape Logic
      if (is3DMode) {
          modeTransitionRef.current = Math.min(1, modeTransitionRef.current + 0.05);
          const time = Date.now() / 1000;
          const wobble = Math.sin(time) * 0.005; 
          rotationRef.current += 0.02 + wobble; 
          cloudScaleRef.current = Math.max(0.08, cloudScaleRef.current - 0.001);

          let avgY = 0;
          hands.forEach(h => avgY += h.position.y);
          avgY /= hands.length;

          if (avgY > 0.75 && !handsDownTriggerRef.current) {
              handsDownTriggerRef.current = true;
              shapeIndexRef.current = (shapeIndexRef.current + 1); 
              calculateShapeTargets(shapeIndexRef.current, particlesRef.current, canvas.width, canvas.height);
          } else if (avgY < 0.6) {
              handsDownTriggerRef.current = false;
          }

      } else {
          modeTransitionRef.current = Math.max(0, modeTransitionRef.current - 0.05);
          cloudScaleRef.current = Math.min(1.0, cloudScaleRef.current + 0.02);
          
          if (modeTransitionRef.current === 0 && shapeIndexRef.current !== 0 && !isMessage) {
              shapeIndexRef.current = 0;
              calculateShapeTargets(0, particlesRef.current, canvas.width, canvas.height);
          }
      }
      
      const transition = modeTransitionRef.current;
      const rotation = rotationRef.current;
      const cloudScale = cloudScaleRef.current;
      const time = Date.now() / 1000;
      const focalLength = 1000;
      
      const glowIntensity = is3DMode ? Math.max(0, (1 - cloudScale * 3)) : 0; 

      ctx.lineWidth = 1.0;

      const mouseX = fistHand || openHand ? (fistHand || openHand)!.position.x * canvas.width : -1000;
      const mouseY = fistHand || openHand ? (fistHand || openHand)!.position.y * canvas.height : -1000;
      const isFist = !!fistHand;
      const isOpen = !!openHand && !is3DMode && !isMessage;
      const maxDistance = config.disruptionRadius;

      // 1. UPDATE PHYSICS
      particlesRef.current.forEach(p => {
         
         let targetX, targetY;

         if (isMessage) {
             // 3D Rotation for Text Mode
             
             // First update local coords to target
             p.lx += (p.tx - p.lx) * 0.1;

             // Handle RAIN Logic specifically for ly/ty
             if (p.isRain && p.rainSpeed && p.rainResetY !== undefined && p.rainLimitY !== undefined) {
                 // For rain, ly (local y) keeps increasing
                 p.ly += p.rainSpeed;
                 if (p.ly > p.rainLimitY) {
                     p.ly = p.rainResetY;
                 }
                 // Ensure rain stays flat in Z
                 p.lz += (0 - p.lz) * 0.1;

             } else {
                 // Standard Text/Line particles
                 p.ly += (p.ty - p.ly) * 0.1;
                 p.lz += (p.tz - p.lz) * 0.1;
             }

             // Rotate around Y axis
             const cos = Math.cos(rotationRef.current);
             const sin = Math.sin(rotationRef.current);
             const x3d = p.lx * cos - p.lz * sin;
             const z3d = p.lx * sin + p.lz * cos;
             
             // Simple Projection
             const scale = focalLength / (focalLength + z3d);
             targetX = cx + x3d * scale;
             targetY = cy + p.ly * scale;

         } else {
             // 3D Shape or 2D Image
             p.lx += (p.tx - p.lx) * 0.1;
             p.ly += (p.ty - p.ly) * 0.1;
             p.lz += (p.tz - p.lz) * 0.1;

             const cos = Math.cos(rotation);
             const sin = Math.sin(rotation);
             const x3d = p.lx * cos - p.lz * sin;
             const z3d = p.lx * sin + p.lz * cos;
             
             const scaledX = x3d * cloudScale;
             const scaledY = p.ly * cloudScale;
             const scaledZ = z3d * cloudScale;

             const scale = focalLength / (focalLength + scaledZ);
             const x2d_target = scaledX * scale + cx;
             const y2d_target = scaledY * scale + cy;
             
             const homeX = p.originX;
             const homeY = p.originY;
             
             targetX = homeX * (1 - transition) + x2d_target * transition;
             targetY = homeY * (1 - transition) + y2d_target * transition;
         }

         const dx = targetX! - p.x;
         const dy = targetY! - p.y;
         
         // Interaction (Only in standard modes)
         let revealed = false;
         
         if (!isMessage) {
            const distToCursor = Math.sqrt((mouseX - p.x)**2 + (mouseY - p.y)**2);
            if (isFist && distToCursor < maxDistance && transition < 0.5) {
                p.isRevealed = true;
                revealed = true;
            }

            if (p.isRevealed) {
                if (!is3DMode && distToCursor < maxDistance) {
                    const force = (maxDistance - distToCursor) / maxDistance;
                    if (isFist) {
                        p.vx += dx * 0.1;
                        p.vy += dy * 0.1;
                    } else if (isOpen) {
                        const angle = Math.atan2(mouseY - p.y, mouseX - p.x);
                        const push = -15 * force;
                        p.vx += Math.cos(angle) * push + (Math.random() - 0.5);
                        p.vy += Math.sin(angle) * push + (Math.random() - 0.5);
                    }
                }
            }
         }
         
         // Variable Ease/Friction based on mode
         let currentEase = config.ease;
         let currentFriction = config.friction;

         if (isMessage) {
             currentEase = 0.1;
             currentFriction = 0.88;
         } else if (revealed) {
             currentEase = config.ease;
         }

         p.vx += dx * currentEase;
         p.vy += dy * currentEase;
         p.vx *= currentFriction;
         p.vy *= currentFriction;
         p.x += p.vx;
         p.y += p.vy;
      });

      // 2. RENDER LINKS (Disable in Message for cleaner look)
      if (!isMessage) {
        ctx.globalCompositeOperation = 'lighter';
        const linkThresholdSq = (config.spacing * 10) ** 2;
        const linkThreshold3DSq = (config.spacing * 15 * cloudScale) ** 2; 

        particlesRef.current.forEach(p => {
            if (!p.isRevealed && transition < 0.1) return; 
            
            if (p.neighbors) {
                p.neighbors.forEach(n => {
                    if (!n.isRevealed && transition < 0.1) return;

                    const dx = p.x - n.x;
                    const dy = p.y - n.y;
                    const distSq = dx*dx + dy*dy;
                    
                    const threshold = transition > 0.5 ? linkThreshold3DSq : linkThresholdSq;

                    if (distSq < threshold) {
                        ctx.beginPath();
                        ctx.moveTo(p.x, p.y);
                        ctx.lineTo(n.x, n.y);

                        if (transition > 0.5) {
                            const baseAlpha = 0.5 * transition;
                            const glowAlpha = glowIntensity * 0.5;
                            const alpha = Math.min(1, baseAlpha + glowAlpha);
                            ctx.strokeStyle = `rgba(${p.r}, ${p.g}, ${p.b}, ${alpha})`;
                            ctx.lineWidth = (1.5 * transition) + (glowIntensity * 2);
                        } else {
                            const wave = Math.sin(time * 2 + (p.x * 0.005) + (p.y * 0.005));
                            const rShift = wave * 40;
                            const r = Math.min(255, Math.max(0, p.r + rShift));
                            const alpha = 0.3 + (1 - distSq/linkThresholdSq) * 0.2;
                            ctx.strokeStyle = `rgba(${r.toFixed(0)},${p.g},${p.b}, ${alpha.toFixed(2)})`;
                            ctx.lineWidth = 1;
                        }
                        ctx.stroke();
                    }
                });
            }
        });
        ctx.globalCompositeOperation = 'source-over';
      }

      // 3. RENDER PARTICLES
      if (glowIntensity > 0) {
          ctx.shadowBlur = 15 + glowIntensity * 30; 
          ctx.shadowColor = 'white';
          ctx.globalCompositeOperation = 'lighter'; 
      }
      
      // Global glow for text mode
      if (isMessage) {
          ctx.shadowBlur = 5;
          ctx.shadowColor = 'rgba(255,255,255,0.5)';
      }

      particlesRef.current.forEach(p => {
        // Render based on targetColor (Text/Line)
        if (p.targetColor) {
             ctx.fillStyle = p.targetColor;
             // Slightly larger particle size for brightness impact
             ctx.fillRect(p.x, p.y, 2, 2);
             return;
        }

        if (isMessage) {
            // Rain Logic: uses original color but slightly brighter/visible
            // Use targetColor logic mostly, but if fallback needed:
             ctx.fillStyle = `rgba(${p.r}, ${p.g}, ${p.b}, 1)`;
            ctx.fillRect(p.x, p.y, 2, 2);
            return;
        }

        // Standard Logic
        if (!p.isRevealed && transition < 0.5) {
            ctx.fillStyle = p.grayColor;
            ctx.beginPath();
            ctx.arc(p.x, p.y, p.size / 2, 0, Math.PI * 2);
            ctx.fill();
        } else {
             if (glowIntensity > 0.5) {
                 ctx.fillStyle = `rgba(${p.r},${p.g},${p.b}, ${0.5 + glowIntensity * 0.5})`;
             } else {
                 ctx.fillStyle = p.color;
                 if (!is3DMode) ctx.shadowBlur = 15;
                 if (!is3DMode) ctx.shadowColor = p.color;
             }
             
             const drawSize = is3DMode ? (config.spacing * cloudScale + 1) : (config.spacing + 1);
             ctx.fillRect(p.x - drawSize/2, p.y - drawSize/2, drawSize, drawSize);
             
             if (!is3DMode) {
                 ctx.shadowBlur = 0;
                 ctx.shadowColor = 'transparent';
             }
        }
      });
      
      ctx.shadowBlur = 0;
      ctx.globalCompositeOperation = 'source-over';
      
      // Debug Cursor
      if (!is3DMode && !isMessage && (isFist || isOpen)) {
         ctx.beginPath();
         ctx.arc(mouseX, mouseY, maxDistance, 0, Math.PI * 2);
         ctx.strokeStyle = isFist ? 'rgba(255, 255, 255, 0.4)' : 'rgba(0, 200, 255, 0.2)'; 
         ctx.lineWidth = 1;
         ctx.stroke();
      }
    }
    
    requestRef.current = requestAnimationFrame(animate);
  }, [config.disruptionRadius, config.ease, config.friction, config.spacing, calculateShapeTargets, calculateTextTargets]);


  // Initialize MediaPipe and Camera
  useEffect(() => {
    const startCamera = async () => {
      setHandStatus("Loading Vision Models...");
      await initializeMediaPipe();
      setHandStatus("Starting Camera...");

      if (videoRef.current) {
        try {
          const stream = await navigator.mediaDevices.getUserMedia({
            video: {
              width: WEBCAM_WIDTH,
              height: WEBCAM_HEIGHT,
              frameRate: { ideal: 30 }
            }
          });
          videoRef.current.srcObject = stream;
          videoRef.current.addEventListener('loadeddata', () => {
             setCameraActive(true);
             setHandStatus("Ready. Show your hands.");
             predictWebcam();
          });
        } catch (err) {
          console.error("Camera error:", err);
          setHandStatus("Camera Error. Check permissions.");
        }
      }
    };

    startCamera();

    const predictWebcam = () => {
      if (videoRef.current && videoRef.current.readyState === 4) {
        const hands = detectHand(videoRef.current);
        handDataRef.current = hands;
        
        const openCount = hands.filter(h => h.gesture === HandGesture.OPEN_PALM).length;
        const fistCount = hands.filter(h => h.gesture === HandGesture.CLOSED_FIST).length;
        const okCount = hands.filter(h => h.gesture === HandGesture.OK).length;
        
        let status = "None";
        if (okCount >= 2) status = "Message from Future (2 OKs)";
        else if (openCount >= 2) status = "3D Galaxy (Hands Down to Morph)";
        else if (fistCount > 0) status = "Paint Mode (Fist)";
        else if (openCount > 0) status = "Disrupt Mode (Open)";
        
        setHandDebugInfo(status);
      }
      requestAnimationFrame(predictWebcam);
    };

  }, []);

  // Handle Image Change
  useEffect(() => {
    if (imageSrc && canvasRef.current) {
      setLoading(true);
      const img = new Image();
      img.crossOrigin = "Anonymous";
      img.src = imageSrc;
      img.onload = () => {
        if (canvasRef.current) {
            initParticles(img, canvasRef.current);
            setLoading(false);
        }
      };
    }
  }, [imageSrc, initParticles]);

  // Start Animation Loop
  useEffect(() => {
    requestRef.current = requestAnimationFrame(animate);
    return () => {
        if (requestRef.current) cancelAnimationFrame(requestRef.current);
    };
  }, [animate]);


  return (
    <div ref={containerRef} className="relative w-full h-full bg-slate-900 overflow-hidden rounded-xl shadow-2xl border border-slate-700">
      
      {/* Visible Webcam Preview in Top Right */}
      <div className={`absolute top-4 right-4 z-40 transition-opacity duration-500 ${cameraActive ? 'opacity-100' : 'opacity-0'}`}>
          <div className="relative overflow-hidden rounded-lg border-2 border-white/20 shadow-2xl bg-black w-32 sm:w-48 aspect-video">
              <video 
                ref={videoRef} 
                className="w-full h-full object-cover scale-x-[-1]"
                autoPlay 
                playsInline
                muted
              />
              <div className="absolute top-2 left-2 flex items-center gap-1.5 px-2 py-0.5 bg-black/40 backdrop-blur-md rounded text-[10px] font-bold text-white border border-white/10">
                  <div className="w-1.5 h-1.5 rounded-full bg-red-500 animate-pulse" />
                  <span>LIVE</span>
              </div>
          </div>
      </div>

      {/* Main Canvas */}
      <canvas 
        ref={canvasRef} 
        className="block w-full h-full object-cover cursor-none"
      />

      {/* UI Overlay */}
      <div className="absolute top-4 left-4 z-20 flex flex-col gap-2 pointer-events-none">
         <div className="flex items-center gap-2 px-3 py-1.5 bg-black/60 backdrop-blur-md rounded-full text-xs text-white border border-white/10">
            <Camera size={14} className={cameraActive ? "text-green-400 animate-pulse" : "text-red-400"} />
            <span>{handStatus}</span>
         </div>
         {cameraActive && (
             <div className="flex items-center gap-2 px-3 py-1.5 bg-black/60 backdrop-blur-md rounded-full text-xs text-white border border-white/10">
                <span className={`w-2 h-2 rounded-full ${handDebugInfo.includes('3D') || handDebugInfo.includes('Message') ? 'bg-purple-500 animate-pulse' : handDebugInfo.includes('Paint') ? 'bg-white' : handDebugInfo.includes('Disrupt') ? 'bg-blue-400' : 'bg-gray-500'}`} />
                <span>{handDebugInfo}</span>
             </div>
         )}
      </div>

      {loading && (
        <div className="absolute inset-0 flex items-center justify-center bg-slate-900 z-30">
          <RefreshCw className="animate-spin text-blue-500" size={48} />
          <span className="ml-3 text-lg font-medium text-slate-300">Generating Particles...</span>
        </div>
      )}
      
      {!loading && imageSrc && (
         <div className="absolute bottom-6 left-1/2 -translate-x-1/2 text-center pointer-events-none opacity-80 w-full px-4">
             <p className="text-sm text-slate-200 bg-black/60 px-5 py-3 rounded-xl backdrop-blur-md border border-white/10 shadow-xl inline-block">
                 ✊ <b>Fist</b> to Paint | 👌👌 <b>2 OKs</b> for Message | 👐 <b>2 Hands</b> for 3D
             </p>
         </div>
      )}
    </div>
  );
};

export default ParticleCanvas;