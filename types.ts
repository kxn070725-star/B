export interface Point {
  x: number;
  y: number;
}

export enum HandGesture {
  UNKNOWN = 'UNKNOWN',
  OPEN_PALM = 'OPEN_PALM',
  CLOSED_FIST = 'CLOSED_FIST',
  OK = 'OK',
}

export interface HandData {
  gesture: HandGesture;
  position: Point; // Normalized 0-1
  rawLandmarks?: any[];
}

export interface ParticleConfig {
  spacing: number;
  friction: number;
  ease: number;
  disruptionRadius: number;
}