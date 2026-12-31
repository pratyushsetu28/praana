/**
 * PoseDetector — native ML Kit pose detection via Vision Camera frame processor.
 *
 * Uses @scottjgilroy/react-native-vision-camera-v4-pose-detection which runs
 * Google ML Kit Pose Detection natively at ~30fps on device GPU.
 *
 * Returns pixel-coordinate landmarks normalized to 0-1 range.
 */
import { useEffect } from 'react';
import { useFrameProcessor } from 'react-native-vision-camera';
import { useRunOnJS, useSharedValue } from 'react-native-worklets-core';
import { VisionCameraProxy } from 'react-native-vision-camera';

const posePlugin = VisionCameraProxy.initFrameProcessorPlugin('detectPose', {});

function detectPose(frame: any, options: { mode: string; performanceMode: string }): any {
  'worklet';
  if (posePlugin == null) throw new Error('detectPose plugin not loaded');
  return posePlugin.call(frame, options);
}

export interface Landmark { x: number; y: number; z: number; visibility?: number; }
export interface FrameSize { width: number; height: number; }

interface Props {
  cameraRef: React.RefObject<any>;
  onKeypoints: (landmarks: Landmark[], frameSize: FrameSize) => void;
  onStatus: (status: 'ready' | 'no_pose' | string) => void;
  active: boolean;
  pose?: 'anulom' | 'kapalabhati' | 'bhastrika' | 'bhramari' | 'sheetali' | 'ujjayi';
}

// ─── Synthetic landmarks for immediate voice feedback ─────────────────────────
export function makeSyntheticLandmarks(pose: 'anulom' | 'kapalabhati' | 'bhastrika' | 'bhramari' | 'sheetali' | 'ujjayi' = 'anulom'): Landmark[] {
  const base: [number, number][] = [
    [0.50, 0.12], [0.47, 0.10], [0.46, 0.10], [0.45, 0.10],
    [0.53, 0.10], [0.54, 0.10], [0.55, 0.10], [0.44, 0.12],
    [0.56, 0.12], [0.47, 0.15], [0.53, 0.15],
    [0.38, 0.28], [0.62, 0.28], // 11 left shoulder, 12 right shoulder
    [0.33, 0.42], [0.67, 0.40], // 13 left elbow, 14 right elbow
    [0.30, 0.56], [0.70, 0.14], // 15 left wrist, 16 right wrist
    [0.29, 0.57], [0.71, 0.13], [0.28, 0.57], [0.72, 0.13],
    [0.29, 0.55], [0.71, 0.12],
    [0.40, 0.62], [0.60, 0.62], // 23 left hip, 24 right hip
    [0.38, 0.80], [0.62, 0.80], [0.36, 0.93], [0.64, 0.93],
    [0.35, 0.96], [0.65, 0.96], [0.34, 0.98], [0.66, 0.98],
  ];
  if (pose === 'kapalabhati') { base[15] = [0.35, 0.60]; base[16] = [0.65, 0.60]; }
  else if (pose === 'bhastrika') { base[15] = [0.34, 0.06]; base[16] = [0.66, 0.06]; }
  return base.map(([x, y]) => ({ x, y, z: 0, visibility: 0.92 }));
}

// ML Kit landmark key order matching our 33-landmark array
// ML Kit uses pixel coords — we normalize to 0-1 using frame dimensions
const LANDMARK_KEYS = [
  'nosePosition',          // 0
  'leftEyeInnerPosition',  // 1
  'leftEyePosition',       // 2
  'leftEyeOuterPosition',  // 3
  'rightEyeInnerPosition', // 4
  'rightEyePosition',      // 5
  'rightEyeOuterPosition', // 6
  'leftEarPosition',       // 7
  'rightEarPosition',      // 8
  'leftMouthPosition',     // 9
  'rightMouthPosition',    // 10
  'leftShoulderPosition',  // 11
  'rightShoulderPosition', // 12
  'leftElbowPosition',     // 13
  'rightElbowPosition',    // 14
  'leftWristPosition',     // 15
  'rightWristPosition',    // 16
  'leftPinkyPosition',     // 17
  'rightPinkyPosition',    // 18
  'leftIndexPosition',     // 19
  'rightIndexPosition',    // 20
  'leftThumbPosition',     // 21
  'rightThumbPosition',    // 22
  'leftHipPosition',       // 23
  'rightHipPosition',      // 24
  'leftKneePosition',      // 25
  'rightKneePosition',     // 26
  'leftAnklePosition',     // 27
  'rightAnklePosition',    // 28
  'leftHeelPosition',      // 29
  'rightHeelPosition',     // 30
  'leftFootIndexPosition', // 31
  'rightFootIndexPosition',// 32
];

export default function usePoseDetector({ onKeypoints, onStatus, active }: Props) {
  const activeShared = useSharedValue(active);
  const frameCount = useSharedValue(0);

  useEffect(() => { activeShared.value = active; }, [active, activeShared]);

  const handlePose = useRunOnJS((poseData: Record<string, { x: number; y: number }>, frameW: number, frameH: number, isActive: boolean) => {
    if (!isActive) return;
    // ML Kit returns pixel coords — normalize to 0-1
    const lms: Landmark[] = LANDMARK_KEYS.map(key => {
      const pt = poseData[key];
      if (!pt || (pt.x === 0 && pt.y === 0)) return { x: 0, y: 0, z: 0, visibility: 0 };
      return {
        x: pt.x / frameW,
        y: pt.y / frameH,
        z: 0,
        visibility: 0.9,
      };
    });
    const hasData = lms.some(l => l.x > 0.01 && l.x < 0.99 && l.y > 0.01 && l.y < 0.99);
    if (hasData) {
      onKeypoints(lms, { width: frameW, height: frameH });
      onStatus('ready');
    } else {
      onStatus('no_pose');
    }
  }, [onKeypoints, onStatus]);

  const logError = useRunOnJS((msg: string) => {
    console.warn('[PoseDetector] frame error:', msg);
  }, []);

  const frameProcessor = useFrameProcessor((frame) => {
    'worklet';
    if (!activeShared.value) return;
    // Process every 3rd frame — frees camera thread, eliminates preview blur
    frameCount.value = (frameCount.value + 1) % 3;
    if (frameCount.value !== 0) return;
    try {
      const poseData = detectPose(frame, { mode: 'stream', performanceMode: 'min' });
      handlePose(poseData, frame.width, frame.height, activeShared.value);
    } catch (e: any) {
      logError(String(e?.message ?? e));
    }
  }, [handlePose, activeShared, logError, frameCount]);

  return { frameProcessor };
}
