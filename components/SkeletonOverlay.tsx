/**
 * SkeletonOverlay — live skeleton drawn from detected landmarks.
 * Bones animate: green = correct, red = needs correction.
 * Tracks the user's actual moving body — no static reference image.
 */
import React from 'react';
import Svg, { Line, Circle } from 'react-native-svg';
import { StyleSheet, View } from 'react-native';
import type { Landmark, FrameSize } from './PoseDetector';
import type { PranayamaType } from '@/models/StudentModel';

interface Props {
  landmarks: Landmark[];
  pose: PranayamaType;
  width: number;
  height: number;
  frameSize?: FrameSize;
}

const BONES: [number, number][] = [
  [11, 12], // shoulders
  [11, 23], // left torso
  [12, 24], // right torso
  [23, 24], // hips
  [11, 13], [13, 15], // left arm
  [12, 14], [14, 16], // right arm
  [0, 11],  [0, 12],  // head to shoulders
];

// Key joints to show dots on
const KEY_JOINTS = [0, 11, 12, 13, 14, 15, 16, 23, 24];

function isBoneCorrect(bone: [number, number], lm: Landmark[], pose: PranayamaType): boolean {
  const [i, j] = bone;
  const key = `${Math.min(i,j)}-${Math.max(i,j)}`;

  if (pose === 'Anulom Vilom') {
    if (key === '11-12') return Math.abs(lm[11].y - lm[12].y) < 0.06;
    if (key === '11-23') {
      const smx = (lm[11].x + lm[12].x) / 2;
      const hmx = (lm[23].x + lm[24].x) / 2;
      return Math.abs(smx - hmx) < 0.09;
    }
    if (key === '12-24') {
      const smx = (lm[11].x + lm[12].x) / 2;
      const hmx = (lm[23].x + lm[24].x) / 2;
      return Math.abs(smx - hmx) < 0.09;
    }
    // Right arm: wrist near nose height
    if (key === '12-14' || key === '14-16') {
      return Math.abs(lm[16].y - lm[0].y) < 0.18;
    }
  }

  if (pose === 'Kapalabhati') {
    if (key === '11-12') return Math.abs(lm[11].y - lm[12].y) < 0.06;
    if (key === '11-23' || key === '12-24') {
      const smx = (lm[11].x + lm[12].x) / 2;
      const hmx = (lm[23].x + lm[24].x) / 2;
      return Math.abs(smx - hmx) < 0.09;
    }
    // Wrists should be at or below shoulders (resting on knees)
    if (key === '13-15') return lm[15].y > lm[11].y - 0.05;
    if (key === '14-16') return lm[16].y > lm[12].y - 0.05;
  }

  if (pose === 'Bhastrika') {
    if (key === '11-23' || key === '12-24') {
      const smx = (lm[11].x + lm[12].x) / 2;
      const hmx = (lm[23].x + lm[24].x) / 2;
      return Math.abs(smx - hmx) < 0.11;
    }
    // Wrists should be above shoulders
    if (key === '11-13' || key === '13-15') return lm[15].y < lm[11].y + 0.05;
    if (key === '12-14' || key === '14-16') return lm[16].y < lm[12].y + 0.05;
  }

  if (pose === 'Bhramari') {
    if (key === '11-12') return Math.abs(lm[11].y - lm[12].y) < 0.10;
    if (key === '11-23' || key === '12-24') {
      const smx = (lm[11].x + lm[12].x) / 2;
      const hmx = (lm[23].x + lm[24].x) / 2;
      return Math.abs(smx - hmx) < 0.10;
    }
    // Hands lift to the ears: wrists at/above shoulder level, near head height
    if (key === '13-15') return lm[15].y < lm[11].y;
    if (key === '14-16') return lm[16].y < lm[12].y;
    // Elbows stay relaxed, not hiked above the shoulders
    if (key === '11-13') return lm[13].y > lm[11].y - 0.12;
    if (key === '12-14') return lm[14].y > lm[12].y - 0.12;
  }

  if (pose === 'Sheetali' || pose === 'Ujjayi') {
    if (key === '11-12') return Math.abs(lm[11].y - lm[12].y) < 0.10;
    if (key === '11-23' || key === '12-24') {
      const smx = (lm[11].x + lm[12].x) / 2;
      const hmx = (lm[23].x + lm[24].x) / 2;
      return Math.abs(smx - hmx) < 0.10;
    }
    // Seated with hands resting on the knees — wrists at or below shoulders
    if (key === '13-15') return lm[15].y > lm[11].y - 0.05;
    if (key === '14-16') return lm[16].y > lm[12].y - 0.05;
  }

  return true;
}

// All bones are "key" — everything gets red/green feedback
const KEY_BONE_SET: Record<PranayamaType, Set<string>> = {
  'Anulom Vilom': new Set(['11-12', '11-23', '12-24', '12-14', '14-16']),
  'Kapalabhati':  new Set(['11-12', '11-23', '12-24', '13-15', '14-16']),
  'Bhastrika':    new Set(['11-23', '12-24', '11-13', '13-15', '12-14', '14-16']),
  'Bhramari':     new Set(['11-12', '11-23', '12-24', '11-13', '13-15', '12-14', '14-16']),
  'Sheetali':     new Set(['11-12', '11-23', '12-24', '13-15', '14-16']),
  'Ujjayi':       new Set(['11-12', '11-23', '12-24', '13-15', '14-16']),
};

// ML Kit plugin reports frame=640x480 but landmarks are already normalized to portrait display.
// When frameW > frameH, treat frameW as portrait height and frameH as portrait width.
// lm.x → portrait Y (top→bottom), lm.y → portrait X (left→right, mirrored for front cam).
// Landmarks are in portrait orientation already (x=horizontal 0→1, y=vertical 0→1+).
// Front camera preview is mirrored — mirror landmarks to match.
function lmToScreen(lm: Landmark, _frameW: number, _frameH: number, screenW: number, screenH: number): { x: number; y: number } {
  return { x: (1 - lm.x) * screenW, y: lm.y * screenH };
}

export default function SkeletonOverlay({ landmarks, pose, width: W, height: H, frameSize }: Props) {
  const lm = landmarks;
  if (!lm || lm.length < 17) return null;

  // Guard: if pose isn't a valid PranayamaType, use Anulom Vilom as default
  const validPose: PranayamaType = (pose === 'Anulom Vilom' || pose === 'Kapalabhati' || pose === 'Bhastrika')
    ? pose : 'Anulom Vilom';

  const keySet = KEY_BONE_SET[validPose];
  const fw = frameSize?.width ?? W;
  const fh = frameSize?.height ?? H;
  const px = (lmItem: Landmark) => lmToScreen(lmItem, fw, fh, W, H).x;
  const py = (lmItem: Landmark) => lmToScreen(lmItem, fw, fh, W, H).y;

  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none">
      <Svg width={W} height={H}>
        {BONES.map(([i, j]) => {
          const a = lm[i], b = lm[j];
          if (!a || !b) return null;

          const boneKey = `${Math.min(i,j)}-${Math.max(i,j)}`;
          const isKey = keySet.has(boneKey);
          const correct = !isKey || isBoneCorrect([i, j], lm, validPose);
          const color = isKey
            ? (correct ? '#00E676' : '#FF1744')
            : 'rgba(255,255,255,0.45)';
          const sw = isKey ? 3.5 : 2;

          return (
            <Line
              key={`bone-${i}-${j}`}
              x1={px(a)} y1={py(a)}
              x2={px(b)} y2={py(b)}
              stroke={color}
              strokeWidth={sw}
              strokeLinecap="round"
            />
          );
        })}

        {KEY_JOINTS.map(i => {
          const p = lm[i];
          if (!p || (p.visibility ?? 0) < 0.2) return null;

          // Check if any bone involving this joint is incorrect
          const isWrong = BONES.some(([bi, bj]) => {
            if (bi !== i && bj !== i) return false;
            const bk = `${Math.min(bi,bj)}-${Math.max(bi,bj)}`;
            return keySet.has(bk) && !isBoneCorrect([bi, bj], lm, validPose);
          });

          return (
            <Circle
              key={`dot-${i}`}
              cx={px(p)} cy={py(p)}
              r={i === 0 ? 7 : 5}
              fill={isWrong ? '#FF1744' : '#00E676'}
              opacity={0.92}
            />
          );
        })}
      </Svg>
    </View>
  );
}
