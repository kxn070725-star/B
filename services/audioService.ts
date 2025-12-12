// A melodious, crisp piano track
const MUSIC_URL = "https://cdn.pixabay.com/audio/2022/05/27/audio_1808fbf07a.mp3";

class AudioController {
  private ctx: AudioContext | null = null;
  private source: AudioBufferSourceNode | null = null;
  private buffer: AudioBuffer | null = null;
  
  // Nodes
  private gainNode: GainNode | null = null;
  private pannerNode: StereoPannerNode | null = null;
  private filterNode: BiquadFilterNode | null = null;

  private isPlaying: boolean = false;
  private isLoaded: boolean = false;

  constructor() {
    // AudioContext must be initialized after user interaction usually, 
    // but we can prep the class.
  }

  async init() {
    if (this.ctx) return;
    
    const AudioContextClass = window.AudioContext || (window as any).webkitAudioContext;
    this.ctx = new AudioContextClass();
    
    // Create Nodes
    this.gainNode = this.ctx.createGain();
    this.pannerNode = this.ctx.createStereoPanner();
    this.filterNode = this.ctx.createBiquadFilter();

    // Initial Configuration
    this.gainNode.gain.value = 0.5;
    
    this.filterNode.type = 'lowpass';
    this.filterNode.frequency.value = 20000; // Open by default
    this.filterNode.Q.value = 1;

    // Connect Graph: Source -> Filter -> Panner -> Gain -> Destination
    this.filterNode.connect(this.pannerNode);
    this.pannerNode.connect(this.gainNode);
    this.gainNode.connect(this.ctx.destination);

    await this.loadAudio();
  }

  async loadAudio() {
    if (!this.ctx) return;
    try {
      const response = await fetch(MUSIC_URL);
      const arrayBuffer = await response.arrayBuffer();
      this.buffer = await this.ctx.decodeAudioData(arrayBuffer);
      this.isLoaded = true;
    } catch (error) {
      console.error("Failed to load audio:", error);
    }
  }

  play() {
    if (!this.ctx || !this.buffer || this.isPlaying) return;
    
    if (this.ctx.state === 'suspended') {
      this.ctx.resume();
    }

    this.source = this.ctx.createBufferSource();
    this.source.buffer = this.buffer;
    this.source.loop = true;
    
    // Connect Source to the start of our graph (Filter)
    this.source.connect(this.filterNode!);
    
    this.source.start(0);
    this.isPlaying = true;
  }

  pause() {
    if (this.source && this.isPlaying) {
      this.source.stop();
      this.source.disconnect();
      this.source = null;
      this.isPlaying = false;
    }
  }

  toggle() {
    if (this.isPlaying) {
      this.pause();
      return false;
    } else {
      this.play();
      return true;
    }
  }

  /**
   * Update audio properties based on hand data
   * @param x - Normalized X position (0 to 1)
   * @param y - Normalized Y position (0 to 1)
   * @param isFist - If true, applies a heavy low-pass filter (muffled sound)
   * @param hasHand - If false, returns to neutral settings
   */
  update(x: number, y: number, isFist: boolean, hasHand: boolean) {
    if (!this.ctx || !this.pannerNode || !this.filterNode) return;

    const currentTime = this.ctx.currentTime;
    const timeConstant = 0.1; // Smooth transition time

    if (!hasHand) {
      // Return to neutral if no hand detected
      this.pannerNode.pan.setTargetAtTime(0, currentTime, 1.0);
      this.filterNode.frequency.setTargetAtTime(20000, currentTime, 1.0);
      return;
    }

    // 1. Panning (X Axis)
    // Left hand (0) -> Pan Left (-1)
    // Right hand (1) -> Pan Right (1)
    // We invert X if using webcam mirroring visual logic, but usually audio matches screen position.
    // Let's assume Screen Left = Audio Left.
    // Map 0..1 to -1..1
    const panValue = Math.max(-1, Math.min(1, (x * 2) - 1));
    this.pannerNode.pan.setTargetAtTime(panValue, currentTime, timeConstant);

    // 2. Filter Frequency (Y Axis & Gesture)
    // Fist = Muffled (Low Pass ~200Hz)
    // Open Hand Y=0 (Top) = Bright (20000Hz)
    // Open Hand Y=1 (Bottom) = Mellow (500Hz)
    
    let targetFrequency = 20000;

    if (isFist) {
        targetFrequency = 300; // Deep underwater sound
    } else {
        // Map Y (0=Top, 1=Bottom) to Frequency range [500Hz, 15000Hz]
        // Inverting Y because typically Up (0) is associated with "High/Bright" pitch
        const normalizedY = 1 - Math.max(0, Math.min(1, y));
        // Exponential scale feels more natural for frequency
        targetFrequency = 500 + (Math.pow(normalizedY, 2) * 14500);
    }

    this.filterNode.frequency.setTargetAtTime(targetFrequency, currentTime, timeConstant);
  }

  getIsPlaying() {
      return this.isPlaying;
  }
}

// Singleton instance
export const audioService = new AudioController();
