import { FilesetResolver, HandLandmarker, DrawingUtils } from '@mediapipe/tasks-vision';
import { HandGesture, HandData, Point } from '../types';

let handLandmarker: HandLandmarker | null = null;

export const initializeMediaPipe = async (): Promise<void> => {
  if (handLandmarker) return;

  const vision = await FilesetResolver.forVisionTasks(
    "https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.0/wasm"
  );

  handLandmarker = await HandLandmarker.createFromOptions(vision, {
    baseOptions: {
      modelAssetPath: `https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task`,
      delegate: "GPU"
    },
    runningMode: "VIDEO",
    numHands: 2
  });
};

export const detectHand = (video: HTMLVideoElement): HandData[] => {
  if (!handLandmarker) return [];

  const startTimeMs = performance.now();
  const results = handLandmarker.detectForVideo(video, startTimeMs);

  const detectedHands: HandData[] = [];

  if (results.landmarks && results.landmarks.length > 0) {
    
    for (const landmarks of results.landmarks) {
        // Determine Gesture
        
        const wrist = landmarks[0];
        const thumbTip = landmarks[4];
        const indexTip = landmarks[8];
        const middleTip = landmarks[12];
        const ringTip = landmarks[16];
        const pinkyTip = landmarks[20];
        
        const getDist = (p1: any, p2: any) => {
          return Math.sqrt(Math.pow(p1.x - p2.x, 2) + Math.pow(p1.y - p2.y, 2) + Math.pow(p1.z - p2.z, 2));
        }

        // 1. Detect OK Gesture (Thumb Tip touching Index Tip)
        const thumbIndexDist = getDist(thumbTip, indexTip);
        // Use proximity to wrist to scale threshold (approx hand size)
        const handSize = getDist(wrist, middleTip); 
        const isPinch = thumbIndexDist < (handSize * 0.15); // Threshold relative to hand size

        // Check if other fingers are somewhat extended (optional, but helps avoid false positives with fist)
        const middleExtended = getDist(wrist, middleTip) > getDist(wrist, landmarks[9]);
        const ringExtended = getDist(wrist, ringTip) > getDist(wrist, landmarks[13]);

        let gesture = HandGesture.UNKNOWN;

        if (isPinch && middleExtended && ringExtended) {
            gesture = HandGesture.OK;
        } else {
            // Check curled fingers for Fist vs Open
            let curledFingers = 0;
            if (getDist(wrist, landmarks[8]) < getDist(wrist, landmarks[5]) * 1.2) curledFingers++; // Index
            if (getDist(wrist, landmarks[12]) < getDist(wrist, landmarks[9]) * 1.2) curledFingers++; // Middle
            if (getDist(wrist, landmarks[16]) < getDist(wrist, landmarks[13]) * 1.2) curledFingers++; // Ring
            if (getDist(wrist, landmarks[20]) < getDist(wrist, landmarks[17]) * 1.2) curledFingers++; // Pinky

            gesture = curledFingers >= 3 ? HandGesture.CLOSED_FIST : HandGesture.OPEN_PALM;
        }

        // Position: Use Index Tip or geometric center
        // We need to mirror X because webcam is usually mirrored
        const position: Point = {
          x: 1 - indexTip.x, 
          y: indexTip.y
        };

        detectedHands.push({
          gesture,
          position,
          rawLandmarks: landmarks
        });
    }
  }

  return detectedHands;
};