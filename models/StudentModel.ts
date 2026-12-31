import * as Speech from 'expo-speech';

/** Verbose per-frame pose logging — off by default, it costs frames. */
const DEBUG_DETECT = false;

export type PranayamaType = 'Anulom Vilom' | 'Kapalabhati' | 'Bhastrika' | 'Bhramari' | 'Sheetali' | 'Ujjayi';

export interface InferenceResult {
  posture: PranayamaType | 'Unknown';
  confidence: number;
  feedback: string;
}

// ─────────────────────────────────────────────────────────────────────────────
// Voice Speaker — single serialised queue, corrections interrupt guide
// Priority: 'correction' > 'guide' > 'encourage'
// ─────────────────────────────────────────────────────────────────────────────
const PREFERRED_VOICES = [
  // Preserve the male Indian-English coach used on Android.
  'en-in-x-end-network', 'en-in-x-end-local',
  // iOS exposes its own system voices rather than Android's TTS voices.
  'com.apple.voice.premium.en-IN.Rishi',
  'com.apple.voice.enhanced.en-IN.Rishi',
  'com.apple.voice.compact.en-IN.Rishi',
  'com.apple.voice.compact.en-GB.Daniel',
  'com.apple.speech.synthesis.voice.Alex',
];

type VoicePriority = 'correction' | 'guide' | 'encourage';

class VoiceSpeaker {
  private resolvedVoice: string | null = null;
  private isSpeaking = false;
  private currentPriority: VoicePriority | null = null;
  private muted = false; // when true, all new speech is blocked until unmuted

  // Callbacks so GuidedSession knows when it was interrupted
  onCorrectionStart?: () => void;
  onCorrectionEnd?: () => void;

  private async resolveVoice(): Promise<string | undefined> {
    if (this.resolvedVoice !== null) return this.resolvedVoice || undefined;
    try {
      const available = await Speech.getAvailableVoicesAsync();
      for (const v of PREFERRED_VOICES) {
        if (available.find(a => a.identifier === v)) { this.resolvedVoice = v; return v; }
      }
      // Quality matters more than accent for how soft a voice sounds:
      // network/premium voices are far less robotic than compact ones.
      const maleName = /\b(Rishi|Ravi|Daniel|Alex|Aaron|Arthur|Oliver|Gordon|Fred)\b/i;
      const maleVoices = available.filter(v => maleName.test(v.name) || /-end-/.test(v.identifier));
      const en = maleVoices.find(v => v.language.startsWith('en-IN'))
        ?? maleVoices.find(v => v.language.startsWith('en'))
        ?? available.find(v => v.language.startsWith('en-IN'))
        ?? available.find(v => v.language.startsWith('en'));
      this.resolvedVoice = en?.identifier ?? '';
      return this.resolvedVoice || undefined;
    } catch { this.resolvedVoice = ''; return undefined; }
  }

  // Returns a promise that resolves when speech finishes
  async say(text: string, priority: VoicePriority = 'guide'): Promise<void> {
    if (!text || this.muted) return;

    if (this.isSpeaking) {
      // Only corrections may interrupt; guide/encourage wait or skip
      if (priority === 'correction') {
        await Speech.stop();
        await new Promise(r => setTimeout(r, 120));
      } else {
        // Wait for the current utterance to finish. Bounded: if TTS never
        // reports completion these polls would otherwise run forever.
        await new Promise<void>(resolve => {
          let waited = 0;
          const poll = setInterval(() => {
            waited += 100;
            if (!this.isSpeaking || waited >= 8000) { clearInterval(poll); resolve(); }
          }, 100);
        });
      }
    }

    if (priority === 'correction') this.onCorrectionStart?.();

    this.isSpeaking = true;
    this.currentPriority = priority;

    // Wait for voice resolution on first call so we use consistent voice
    if (this.resolvedVoice === null) {
      await this.resolveVoice().catch(() => {});
    }
    const voiceId = this.resolvedVoice || undefined;
    if (this.muted) return; // re-check after any awaits
    if (DEBUG_DETECT) console.log(`[Voice:${priority}] ${text}`);

    await new Promise<void>((resolve) => {
      if (this.muted) { resolve(); return; }
      Speech.speak(text, {
        // Unhurried and a touch lower: the same words at 0.82 rate read as
        // calm guidance rather than instruction.
        rate: priority === 'correction' ? 0.86 : 0.82,
        pitch: 1.0,
        volume: 0.9,
        language: 'en-IN',
        ...(voiceId ? { voice: voiceId } : {}),
        onDone:    () => { this.isSpeaking = false; this.currentPriority = null; resolve(); },
        onError:   () => { this.isSpeaking = false; this.currentPriority = null; resolve(); },
        onStopped: () => { this.isSpeaking = false; this.currentPriority = null; resolve(); },
      });
    });

    if (priority === 'correction') this.onCorrectionEnd?.();
    // A longer settle after each cue. 150ms ran cues together; ~600ms leaves
    // space to actually breathe between instructions.
    await new Promise(r => setTimeout(r, 600));
  }

  async stop() {
    this.muted = true;
    this.isSpeaking = false;
    this.currentPriority = null;
    try { Speech.stop(); } catch {}
    // Android sometimes needs a second stop after a brief delay
    setTimeout(() => { try { Speech.stop(); } catch {} }, 150);
  }

  unmute() { this.muted = false; }

  get isCorrection() { return this.currentPriority === 'correction'; }
}

export const voice = new VoiceSpeaker();

// Compatibility shim for existing greet/stop calls in index.tsx
export const voiceFeedback = {
  greet: async (poseName: string) => {
    // Setup cues drawn from Bihar School / Yoga Institute / Art of Living
    // teaching. Each names the posture, the hands, and what to expect.
    const greetings: Record<string, string> = {
      'Anulom Vilom': "Let's begin Anulom Vilom. Sit with your spine tall and your shoulders relaxed. Right hand to the nose, left hand resting on your knee. Eyes closed.",
      'Kapalabhati':  "Starting Kapalabhati. Sit tall, hands resting on your knees. Only the belly will move — keep your shoulders still and your face soft.",
      'Bhastrika':    "Beginning Bhastrika. Sit tall with your hands on your knees. Breath in and out with equal force, moving from the diaphragm.",
      'Bhramari':     "Let's begin Bhramari. Thumbs rest gently on the ear flaps, elbows wide, shoulders soft. Teeth slightly apart so the hum can fill your head.",
      'Sheetali':     "Starting Sheetali. Roll your tongue into a tube just past the lips and sip the air in. Close the mouth and breathe out slowly through the nose.",
      'Ujjayi':       "Beginning Ujjayi. Mouth closed, jaw soft. Narrow the throat gently so the breath sounds like distant waves — loud enough for you to hear, no louder.",
    };
    await voice.say(greetings[poseName] ?? `Let's begin ${poseName}.`, 'guide');

    // The forceful practices carry real, documented risk (hypocapnia; a
    // pneumothorax case report exists for Kapalabhati). Dizziness is the
    // universal stop signal, so say it before they start — not after.
    if (poseName === 'Kapalabhati' || poseName === 'Bhastrika') {
      await voice.say(
        "If you feel dizzy or light-headed at any point, stop and breathe normally.",
        'guide',
      );
    }
  },
  stop: () => voice.stop(),
};

// ─────────────────────────────────────────────────────────────────────────────
// Breath Detector — tracks shoulder y-coords to detect inhale/exhale
// Shoulders rise on inhale (y decreases), drop on exhale (y increases)
// ─────────────────────────────────────────────────────────────────────────────
export type BreathPhase = 'inhale' | 'exhale' | 'hold' | 'unknown';

class BreathDetector {
  private buffer: number[] = [];           // rolling shoulder-midpoint y values
  private readonly BUFFER_SIZE = 60;       // ~6s at 10fps
  private readonly SMOOTH_WINDOW = 5;      // smoothing window
  private lastPhase: BreathPhase = 'unknown';
  private phaseStartedAt = 0;
  private breathCount = 0;
  private lastBreathAt = 0;

  get currentPhase(): BreathPhase { return this.lastPhase; }
  get breaths(): number { return this.breathCount; }

  // Estimated breaths per minute from recent data
  get bpm(): number {
    if (this.breathCount < 2 || !this.lastBreathAt || !this.phaseStartedAt) return 0;
    const elapsed = Date.now() - this.phaseStartedAt;
    if (elapsed < 5000) return 0;
    return Math.round((this.breathCount / (elapsed / 60000)));
  }

  reset() {
    this.buffer = [];
    this.lastPhase = 'unknown';
    this.phaseStartedAt = Date.now();
    this.breathCount = 0;
    this.lastBreathAt = 0;
  }

  // Push a frame's shoulder midpoint y-value (0-1 normalised, lower = higher on screen)
  push(shoulderMidY: number) {
    this.buffer.push(shoulderMidY);
    if (this.buffer.length > this.BUFFER_SIZE) this.buffer.shift();
  }

  // Detect current breath phase from the smoothed shoulder signal
  detect(): BreathPhase {
    if (this.buffer.length < this.SMOOTH_WINDOW * 2 + 1) return 'unknown';

    // Smooth the signal with a moving average
    const smoothed: number[] = [];
    for (let i = 0; i < this.buffer.length; i++) {
      const start = Math.max(0, i - this.SMOOTH_WINDOW);
      const end = Math.min(this.buffer.length, i + this.SMOOTH_WINDOW + 1);
      let sum = 0;
      for (let j = start; j < end; j++) sum += this.buffer[j];
      smoothed.push(sum / (end - start));
    }

    // Look at the trend of the last few smoothed values
    const recent = smoothed.slice(-5);
    if (recent.length < 3) return 'unknown';

    // Calculate slope: negative slope = y decreasing = shoulders rising = inhale
    let slope = 0;
    for (let i = 1; i < recent.length; i++) {
      slope += recent[i] - recent[i - 1];
    }
    slope /= (recent.length - 1);

    const THRESHOLD = 0.0008; // minimum movement to register as breath
    let phase: BreathPhase;

    if (slope < -THRESHOLD) {
      phase = 'inhale';  // shoulders rising (y decreasing)
    } else if (slope > THRESHOLD) {
      phase = 'exhale';  // shoulders dropping (y increasing)
    } else {
      phase = 'hold';    // minimal movement
    }

    // Count breath transitions (inhale→exhale = 1 breath)
    if (this.lastPhase === 'inhale' && phase === 'exhale') {
      this.breathCount++;
      this.lastBreathAt = Date.now();
    }

    this.lastPhase = phase;
    return phase;
  }
}

export const breathDetector = new BreathDetector();

// ─────────────────────────────────────────────────────────────────────────────
// Pose metrics from frame buffer
// ─────────────────────────────────────────────────────────────────────────────
function avgMetric(frames: number[][], fn: (f: number[]) => number): number {
  if (!frames.length) return 0;
  return frames.reduce((s, f) => s + fn(f), 0) / frames.length;
}

interface PoseMetrics {
  spineOffset: number;
  shoulderTilt: number;
  headForward: number;
  rightWristVsNose: number;
  leftWristY: number;
  rightWristY: number;
  leftShoulderY: number;
  rightShoulderY: number;
  leftElbowY: number;
  rightElbowY: number;
  hipY: number;
  shoulderY: number;
  torsoLen: number;
  wristMotion: number;
  shoulderMotion: number;  // frame-to-frame shoulder Y oscillation (for Kapalabhati belly pump)
  // Hand landmark metrics (landmarks 17-22)
  rightThumbVsNose: number;    // distance from right thumb (21→22 in ML Kit, index 22) to nose
  rightIndexVsNose: number;    // distance from right index tip (20) to nose
  rightPinkyVsNose: number;    // distance from right pinky tip (18) to nose
  handOpenness: number;        // spread between index and pinky (open vs closed hand)
  thumbNearNostril: boolean;   // thumb tip close to nose y-level
  ringFingerSide: boolean;     // inferred: index+pinky away, thumb near = Vishnu Mudra likely
  leftHandOnKnee: boolean;     // left wrist near/below hip level (resting on knee)
  breathPhase: BreathPhase;    // detected breath phase
}

function computeMetrics(frames: number[][]): PoseMetrics {
  const gX = (f: number[], i: number) => f[i * 3] ?? 0;
  const gY = (f: number[], i: number) => f[i * 3 + 1] ?? 0;
  const gZ = (f: number[], i: number) => f[i * 3 + 2] ?? 0;
  const avg = (fn: (f: number[]) => number) => avgMetric(frames, fn);

  let wristMotion = 0;
  let shoulderMotion = 0;
  if (frames.length >= 2) {
    for (let i = 1; i < frames.length; i++) {
      wristMotion += Math.abs(gY(frames[i], 15) - gY(frames[i-1], 15));
      wristMotion += Math.abs(gY(frames[i], 16) - gY(frames[i-1], 16));
      // Shoulder midpoint Y oscillation — detects torso pumping (Kapalabhati)
      const sMidCur = (gY(frames[i], 11) + gY(frames[i], 12)) / 2;
      const sMidPrev = (gY(frames[i-1], 11) + gY(frames[i-1], 12)) / 2;
      shoulderMotion += Math.abs(sMidCur - sMidPrev);
    }
    wristMotion /= (frames.length - 1);
    shoulderMotion /= (frames.length - 1);
  }

  // Hand landmarks: 17=L pinky, 18=R pinky, 19=L index, 20=R index, 21=L thumb, 22=R thumb
  const rightThumbVsNose = avg(f => Math.sqrt(
    (gX(f,22) - gX(f,0)) ** 2 + (gY(f,22) - gY(f,0)) ** 2
  ));
  const rightIndexVsNose = avg(f => Math.sqrt(
    (gX(f,20) - gX(f,0)) ** 2 + (gY(f,20) - gY(f,0)) ** 2
  ));
  const rightPinkyVsNose = avg(f => Math.sqrt(
    (gX(f,18) - gX(f,0)) ** 2 + (gY(f,18) - gY(f,0)) ** 2
  ));
  // Spread between right index and pinky tips — larger = hand open
  const handOpenness = avg(f => Math.sqrt(
    (gX(f,20) - gX(f,18)) ** 2 + (gY(f,20) - gY(f,18)) ** 2
  ));
  // Thumb near nose y-level (within ~8% of frame height)
  const thumbNearNostril = avg(f => Math.abs(gY(f,22) - gY(f,0))) < 0.08;
  // Vishnu Mudra inference: thumb close to nose, index+pinky further away (folded back)
  const ringFingerSide = thumbNearNostril && rightIndexVsNose > rightThumbVsNose * 1.3;
  // Left hand resting on knee: left wrist at or below shoulder midpoint (generous — covers most sitting positions)
  const leftHandOnKnee = avg(f => gY(f,15)) >= avg(f => (gY(f,11) + gY(f,12)) / 2) + 0.05;

  const breathPhase = breathDetector.detect();

  return {
    spineOffset:      avg(f => Math.abs((gX(f,11)+gX(f,12))/2 - (gX(f,23)+gX(f,24))/2)),
    shoulderTilt:     avg(f => Math.abs(gY(f,11) - gY(f,12))),
    headForward:      avg(f => gZ(f,0) - (gZ(f,11)+gZ(f,12))/2),
    rightWristVsNose: avg(f => Math.abs(gY(f,16) - gY(f,0))),
    leftWristY:       avg(f => gY(f,15)),
    rightWristY:      avg(f => gY(f,16)),
    leftShoulderY:    avg(f => gY(f,11)),
    rightShoulderY:   avg(f => gY(f,12)),
    leftElbowY:       avg(f => gY(f,13)),
    rightElbowY:      avg(f => gY(f,14)),
    hipY:             avg(f => (gY(f,23)+gY(f,24))/2),
    shoulderY:        avg(f => (gY(f,11)+gY(f,12))/2),
    torsoLen:         avg(f => Math.abs(gY(f,11) - gY(f,23))),
    wristMotion,
    shoulderMotion,
    rightThumbVsNose,
    rightIndexVsNose,
    rightPinkyVsNose,
    handOpenness,
    thumbNearNostril,
    ringFingerSide,
    leftHandOnKnee,
    breathPhase,
  };
}

// ─────────────────────────────────────────────────────────────────────────────
// Rule-based correction detector — returns KEY issue or null if form is good
// ─────────────────────────────────────────────────────────────────────────────
type CorrectionKey =
  | 'spine_bad' | 'spine_drift'
  | 'elbow_up' | 'wrist_far' | 'wrist_close'
  | 'shoulder_tilt_bad' | 'shoulder_tilt_mild'
  | 'head_forward' | 'wrist_moving'
  | 'slumping' | 'no_belly_pump' | 'weak_belly_pump' | 'torso_hidden'
  | 'arms_down' | 'arms_partial' | 'spine_moving' | 'elbow_bent'
  | 'arm_slow' | 'arm_fast'
  // Hand position corrections
  | 'thumb_not_at_nose' | 'hand_too_open' | 'left_hand_not_resting'
  // Kapalabhati-specific
  | 'hands_up_kapal' | 'spine_curved'
  // Bhramari-specific
  | 'hands_not_at_ears' | 'elbows_too_high'
  // Sheetali/Ujjayi (seated, hands on knees)
  | 'hands_not_on_knees'
  // Research-backed additions
  | 'shoulders_pumping'   // Kapalabhati/Bhastrika: #1 observed fault
  | 'chin_jutting'        // Ujjayi: neck extends to 'find' the sound
  | 'elbows_dropping'     // Bhramari: arms fatigue mid-round
  | 'torso_rocking'       // Bhastrika: whole body rocks with rhythm
  // Breath sync corrections
  | 'breath_too_fast' | 'breath_too_shallow'
  // Camera / visibility
  | 'adjust_camera';

function detectCorrection(pose: PranayamaType, m: PoseMetrics): CorrectionKey | null {
  if (pose === 'Anulom Vilom') {
    // Visibility first: unreliable landmarks must not produce confident posture cues
    if (m.torsoLen < 0.25)              return 'torso_hidden';
    if (m.spineOffset > 0.22)           return 'spine_bad';
    if (m.spineOffset > 0.12)           return 'spine_drift';
    if (m.rightElbowY < m.rightShoulderY - 0.05) return 'elbow_up';
    if (m.rightWristVsNose > 0.35)      return 'wrist_far';
    if (m.rightWristVsNose > 0.18)      return 'wrist_close';
    // Hand/finger checks — only when hand is near nose
    if (m.rightWristVsNose < 0.18) {
      if (!m.thumbNearNostril)          return 'thumb_not_at_nose';
      if (m.handOpenness > 0.12)        return 'hand_too_open';
    }
    if (!m.leftHandOnKnee)              return 'left_hand_not_resting';
    if (m.shoulderTilt > 0.10)          return 'shoulder_tilt_bad';
    if (m.shoulderTilt > 0.06)          return 'shoulder_tilt_mild';
    if (m.headForward > 0.08)           return 'head_forward';
    if (m.wristMotion > 0.04)           return 'wrist_moving';
    // Breath checks
    if (breathDetector.bpm > 20)        return 'breath_too_fast';
    if (m.breathPhase === 'hold' && breathDetector.bpm > 0 && breathDetector.bpm < 3) return 'breath_too_shallow';
    return null;
  }
  if (pose === 'Kapalabhati') {
    // Hands should be resting on knees — if wrists are above shoulders, tell user to drop them
    if (m.torsoLen < 0.25)              return 'torso_hidden';
    const handsUp = m.leftWristY < m.leftShoulderY || m.rightWristY < m.rightShoulderY;
    if (handsUp)                         return 'hands_up_kapal';
    // The single most diagnostic Kapalabhati fault: the stroke is abdominal,
    // so the shoulders should be motionless. Visible oscillation = chest pumping.
    if (m.shoulderMotion > 0.018)        return 'shoulders_pumping';
    if (m.spineOffset > 0.18)           return 'spine_bad';
    if (m.spineOffset > 0.10)           return 'spine_drift';
    if (m.headForward > 0.10)           return 'spine_curved';
    if (m.shoulderTilt > 0.10)          return 'shoulder_tilt_bad';
    // Belly pump motion is too subtle to detect reliably from camera — skip
    return null;
  }
  if (pose === 'Bhastrika') {
    // Bhastrika: arms sweep up on inhale, down on exhale — dynamic movement.
    // Y increases downward: wristY > shoulderY = hands below shoulders.
    // Key metric: wristMotion — arms MUST be moving. Static = wrong.
    if (m.torsoLen < 0.25)               return 'torso_hidden';
    const bothHandsDown = m.leftWristY > m.leftShoulderY && m.rightWristY > m.rightShoulderY;

    // Primary check: arms not moving at all (hands just resting)
    if (m.wristMotion < 0.03)  {
      // Hands are still — are they down (resting) or up (frozen)?
      if (bothHandsDown)                 return 'arms_down';
      return 'arm_slow'; // hands up but frozen
    }
    // Hands are moving but staying below shoulders (not reaching up)
    if (bothHandsDown && m.wristMotion < 0.06) return 'arms_partial';
    // Arms moving too fast / jerky
    if (m.wristMotion > 0.15)            return 'arm_fast';
    if (m.shoulderMotion > 0.030)        return 'shoulders_pumping';
    if (m.spineOffset > 0.18)            return 'spine_moving';
    if (m.spineOffset > 0.10)            return 'spine_drift';
    if (m.headForward > 0.10)            return 'spine_curved';
    if (m.shoulderTilt > 0.10)           return 'shoulder_tilt_bad';
    return null;
  }
  if (pose === 'Bhramari') {
    // Bhramari: thumbs on ears, fingers over face. Both wrists should be near ear level (near nose Y).
    // If hands are down on knees, they need to come up.
    if (m.torsoLen < 0.25)               return 'torso_hidden';
    const bothHandsDown = m.leftWristY > m.leftShoulderY && m.rightWristY > m.rightShoulderY;
    if (bothHandsDown)                    return 'hands_not_at_ears';
    // Elbows shouldn't be strained too high above shoulders
    const elbowsTooHigh = m.rightElbowY < m.rightShoulderY - 0.12;
    if (elbowsTooHigh)                    return 'elbows_too_high';
    // Arms fatigue through the round and the elbows sag toward the ribs.
    const elbowsSagging = m.rightElbowY > m.rightShoulderY + 0.18
                       && m.leftElbowY  > m.leftShoulderY  + 0.18;
    if (elbowsSagging)                    return 'elbows_dropping';
    if (m.spineOffset > 0.18)            return 'spine_bad';
    if (m.spineOffset > 0.10)            return 'spine_drift';
    if (m.headForward > 0.08)            return 'head_forward';
    if (m.shoulderTilt > 0.10)           return 'shoulder_tilt_bad';
    return null;
  }
  if (pose === 'Sheetali' || pose === 'Ujjayi') {
    // Both are seated with hands on knees — similar to Kapalabhati posture
    if (m.torsoLen < 0.25)               return 'torso_hidden';
    const handsUp = m.leftWristY < m.leftShoulderY || m.rightWristY < m.rightShoulderY;
    if (handsUp)                          return 'hands_not_on_knees';
    if (m.spineOffset > 0.18)            return 'spine_bad';
    if (m.spineOffset > 0.10)            return 'spine_drift';
    // Ujjayi specifically: the neck extends as people reach for the throat sound.
    if (pose === 'Ujjayi' && m.headForward > 0.07) return 'chin_jutting';
    if (m.headForward > 0.10)            return 'head_forward';
    if (m.shoulderTilt > 0.10)           return 'shoulder_tilt_bad';
    if (breathDetector.bpm > 15)         return 'breath_too_fast';
    return null;
  }
  return null;
}

// ─────────────────────────────────────────────────────────────────────────────
// Varied phrase banks — rotate so it never sounds like a recording
// ─────────────────────────────────────────────────────────────────────────────
const PHRASES: Record<CorrectionKey, string[]> = {
  spine_bad:          ["Let's bring the spine back to center. Imagine a thread pulling the crown of your head straight up.", "Your torso is leaning — ground through your sitting bones and lengthen upward.", "Gently come back to center. Spine tall, like you're sitting against a wall."],
  spine_drift:        ["Notice the spine drifting slightly — just lift a little taller through the top of your head.", "A gentle reminder to lengthen up. Crown of the head toward the sky.", "Just a small adjustment — imagine your spine stacking up one vertebra at a time."],
  elbow_up:           ["Let the right elbow soften and drop. It should feel relaxed, not lifted.", "Right elbow down — the arm does less work when it's relaxed.", "Ease the elbow down. The hand does the work, not the shoulder."],
  wrist_far:          ["Bring your right hand up to nose level. Thumb rests lightly on the right nostril.", "Your hand needs to come up — right to nose height, gentle touch on the nostril.", "Lift the right hand a little more — it should meet your nose, not reach for it."],
  wrist_close:        ["Almost there — just a little higher with the right hand. Right at nose level.", "Right hand slightly higher. You're nearly there.", "Just a touch higher — find your nose with the thumb."],
  shoulder_tilt_bad:  ["The right shoulder has crept up. Let it melt away from your ear.", "Soften that right shoulder down. Both shoulders should feel level and easy.", "Notice the shoulders — release any tension and let them settle evenly."],
  shoulder_tilt_mild: ["Let both shoulders drop equally. Feel them release with each exhale.", "Gently even out the shoulders — they want to be level and relaxed.", "Small adjustment — let the shoulders melt down, away from the ears."],
  head_forward:       ["The head is inching forward. Softly draw the chin back, finding length in the back of the neck.", "Keep the head over the heart. Chin slightly in, neck long.", "Let the head float back over the spine — just a gentle retraction of the chin."],
  wrist_moving:       ["Let the hand become very still. Only the breath moves, not the fingers.", "Complete stillness in the hand. The breath is the only movement here.", "Relax the hand — let it rest. The breathing does all the work."],
  slumping:           ["Roll the shoulders back and sit tall. The chest wants to be open and lifted.", "Come back up — you're slumping slightly. Lift through the sternum.", "Sit up a little taller. Imagine you're proud of your practice — chest open."],
  no_belly_pump:      ["Wake up the belly — sharp exhale, let the inhale come naturally. The belly drives the breath.", "Engage the navel. Each exhale is a strong contraction inward.", "The belly is quiet — let it pump. Exhale sharply, inhale passively."],
  weak_belly_pump:    ["More power in the exhale. Contract the belly firmly — like blowing out a candle hard.", "Stronger pumps. The belly should be doing real work on each out-breath.", "Increase the force of the exhale. The inhale takes care of itself."],
  torso_hidden:       ["I need to see more of you — step back a little so your full torso is visible.", "Come back a bit in the frame so I can check your breathing fully.", "Step back slightly — I want to see your whole upper body."],
  arms_down:          ["Raise both arms overhead with every inhale. Full reach — arms all the way up.", "Arms need to come up. Sweep them overhead on the in-breath.", "Let the arms rise with the breath. Full extension above the head on every inhale."],
  arms_partial:       ["Reach all the way up — full extension. Arms straight overhead.", "A little higher with the arms. Complete the reach on every inhale.", "Go all the way — arms fully extended over the head."],
  spine_moving:       ["Keep the spine still as the arms move. The core holds you steady.", "Ground the spine. The movement is in the arms — let the torso be a pillar.", "The torso wants to stay still. Let the arms do the sweeping, not the back."],
  elbow_bent:         ["Straighten the arms on the way up. Full reach, elbows extended.", "Lengthen through the elbows — arms fully straight at the top.", "Extend all the way — straight arms, reaching high."],
  arm_slow:           ["Let the arms move with the breath — rise on the inhale, sweep down on the exhale.", "Connect the arms to the breathing. Inhale up, exhale down — find the rhythm.", "The arms and breath are partners. Let them move together now."],
  arm_fast:           ["Slow it down slightly. Power comes with control — two full seconds each way.", "Let the breath lead, not the speed. Measured, powerful strokes.", "A little slower — find the rhythm that feels strong and sustainable."],
  // Hand position
  thumb_not_at_nose:  ["Bring your thumb right to the nostril. It should lightly touch the side of the nose.", "The thumb needs to be at nose level — gently resting on the right nostril.", "Place the thumb closer to your nose. Light contact on the right nostril."],
  hand_too_open:      ["Fold your index and middle fingers in. Only the thumb and ring finger work in Vishnu Mudra.", "Close the hand more — index and middle finger curl toward the palm. Thumb and ring finger stay active.", "In Nasagra Mudra, tuck the index and middle fingers in. Only thumb and ring finger touch the nostrils."],
  left_hand_not_resting: ["Let your left hand rest on your knee. Palm up, relaxed in Chin Mudra.", "The left hand should be resting gently on the left knee. No tension.", "Place the left hand down on the knee. It has no work to do — just rest."],
  // Breath sync
  breath_too_fast:    ["Slow the breath down. Each inhale should be long and controlled, not rushed.", "You're breathing too quickly. Let the breath stretch — slow and deep.", "The breath is racing. Soften it. Long inhale, longer exhale."],
  breath_too_shallow: ["I can barely see you breathing. Let the chest expand fully on each inhale.", "Breathe deeper. The shoulders should rise gently as you fill the lungs.", "The breath is very shallow. Take a full, deep breath — let the chest open."],
  hands_up_kapal: ["Drop your hands down to your knees. In Kapalabhati the hands rest gently — all the work is in the belly.", "Relax the arms. Let both hands rest on the knees in Gyan Mudra. Only the abdomen moves.", "Bring your hands down. Shoulders relaxed, hands on knees — the breath does the work, not the arms."],
  spine_curved: ["Your back is rounding. Sit tall — lift from the crown of your head and lengthen the spine.", "The spine is curving forward. Roll your shoulders back and sit up straight.", "Straighten up. Imagine a string pulling the top of your head toward the ceiling."],
  adjust_camera: ["I can't see your full body clearly. Please adjust your camera so your head, shoulders, and hands are all visible.", "Move back a little or adjust the angle — I need to see your upper body fully to guide you.", "I'm having trouble seeing you. Make sure your face, shoulders, and arms are in the frame."],
  hands_not_at_ears: ["Bring your hands up to your ears. Thumbs gently close the ear flaps — let the world go quiet.", "In Bhramari, the thumbs rest on the tragus of each ear. Fingers lightly over the eyes and forehead.", "Cover the ears with your thumbs. The humming resonates best when outside sound is blocked."],
  elbows_too_high: ["Let the elbows drop a little. They should be roughly level with the shoulders, not strained upward.", "Relax the elbows down to shoulder height. The arms shouldn't feel tense.", "Ease the elbows down — shoulder level is perfect. Let gravity help."],
  // ── Research-backed cues (Bihar School / Yoga Institute / Art of Living) ──
  shoulders_pumping: [
    "Your shoulders are lifting with each breath. Let them drop — move only from the belly.",
    "Keep the chest still. The belly does all the work here.",
    "Shoulders quiet, ribs quiet. Only the navel moves.",
  ],
  chin_jutting: [
    "Your chin is pushing forward. Bring it back over your chest.",
    "Let the head sit level — the sound comes from the throat, not the neck.",
    "Soften the jaw and draw the chin gently back.",
  ],
  elbows_dropping: [
    "Your elbows are sinking. Lift them back out to the sides.",
    "Elbows wide, shoulders soft.",
    "Bring the elbows up level again — let the shoulders stay down.",
  ],
  torso_rocking: [
    "Your whole body is rocking. Let the spine stay still and move from the diaphragm.",
    "Steady the torso — only the belly moves.",
  ],
  hands_not_on_knees: ["Rest both hands on your knees. Palms can face up or down — whichever feels natural.", "Bring the hands to the knees. No work for the arms here — just quiet rest.", "Let both hands settle gently on the knees. Relaxed, still, grounded."],
};

const ENCOURAGEMENT: Record<PranayamaType, string[]> = {
  'Anulom Vilom': [
    "Beautiful. Let the breath find its own pace — in for four, hold, out for eight.",
    "You're doing well. Feel the two sides of the breath balancing each other.",
    "Lovely rhythm. Stay soft in the face and the hand. Just breathe.",
    "That's it. Slow, steady, alternate. Each cycle is a small reset for the nervous system.",
    "Perfect form. The breath is doing its work. Just follow it.",
  ],
  'Kapalabhati': [
    "Good rhythm. Keep the belly pumping — sharp exhale, passive inhale. You've got this.",
    "That's the energy. Let the exhales get crisper, the belly more engaged.",
    "Strong practice. The mind clears with every pump. Stay with it.",
    "Nice. Feel the heat building in the belly. Keep that pace.",
    "You're in the flow now. Sharp, steady, rhythmic.",
  ],
  'Bhastrika': [
    "Strong. Arms and breath perfectly synced. Keep that power.",
    "Beautiful bellows breath. Feel the energy rising through the body.",
    "That's the full expression. Big inhale up, strong exhale down. Magnificent.",
    "You're building real vitality here. Stay with the rhythm.",
    "Excellent form. Let each breath be bigger than the last.",
  ],
  'Bhramari': [
    "Beautiful humming. Let the vibration fill your entire skull.",
    "Feel the sound resonating. Each hum is calming your nervous system.",
    "Wonderful. Close the ears gently, let the world fall away.",
    "The bee breath is doing its work. Feel the calm spreading.",
    "Perfect. Let the hum be long and steady. You're doing beautifully.",
  ],
  'Sheetali': [
    "Good. Curl the tongue and breathe in that cool air. Feel the calm.",
    "Nice cooling breath. Let the exhale be slow through the nose.",
    "That's it. The body is cooling down. Stay with this gentle rhythm.",
    "Beautiful Sheetali. Feel the pitta calming with each breath.",
    "Perfect form. Cool inhale, warm exhale. Balance in every breath.",
  ],
  'Ujjayi': [
    "Beautiful ocean sound. Let the throat guide the breath gently.",
    "That's it. The gentle constriction is building inner heat and focus.",
    "Wonderful Ujjayi. Each breath sounds like waves on the shore.",
    "Stay with that oceanic rhythm. The mind quiets with each wave.",
    "Perfect. Let the sound be soft, the breath long and steady.",
  ],
};


function pickRandom<T>(arr: T[]): T { return arr[Math.floor(Math.random() * arr.length)]; }

// ─────────────────────────────────────────────────────────────────────────────
// Student Model — orchestrates ML Kit data + rule checks + LLM + voice timing
// ─────────────────────────────────────────────────────────────────────────────
const FEATURES = 99;

class StudentModel {
  private frameBuffer: number[][] = [];
  private currentPose: PranayamaType = 'Anulom Vilom';
  private active = false;

  // Voice pacing
  private lastSpokenAt = 0;
  private lastSpokenText = '';
  private lastCorrectionKey: CorrectionKey | null = null;
  private lastCorrectionAt = 0;
  private consecutiveGoodFrames = 0;
  private consecutiveBadFrames = 0;
  private postureGood = true;
  private guidePaused = false;         // true only when we explicitly paused the guide
  private guidePausedAt = 0;           // when guide was paused (for auto-resume timeout)
  private lastEncouragementAt = 0;
  private sessionStartAt = 0;
  private correctionCount = 0;
  private lastCheckInAt = 0;
  private cameraAdjustFrames = 0;
  private lastCameraAdjustAt = 0;

  // Timings (ms)
  private readonly CORRECTION_COOLDOWN = 20000;   // wait 20s before repeating a correction
  private readonly BAD_FRAMES_BEFORE_CORRECT = 20; // ~2s of bad posture before intervening
  private readonly GOOD_FRAMES_TO_RESUME = 10;     // ~1s of good posture before resuming
  private readonly ENCOURAGEMENT_INTERVAL = 30000;
  private readonly GOOD_FRAMES_FOR_PRAISE = 20;
  private readonly CHECK_IN_INTERVAL = 30000;

  get bufferSize() { return this.frameBuffer.length; }

  async loadModel() {}

  setPose(pose: PranayamaType) {
    if (this.currentPose !== pose) {
      this.currentPose = pose;
      this.reset();
    }
  }

  flagCameraAdjust() {
    if (!this.active) return;
    this.cameraAdjustFrames++;
    const now = Date.now();
    // Only speak after 8 consecutive bad-visibility frames (~0.8s) and 15s cooldown
    if (this.cameraAdjustFrames >= 8 && now - this.lastCameraAdjustAt > 15000) {
      this.lastCameraAdjustAt = now;
      this.cameraAdjustFrames = 0;
      const text = pickRandom(PHRASES['adjust_camera']);
      console.log('[Coach] Camera adjust:', text);
      voice.say(text, 'correction');
    }
  }

  resetCameraAdjust() {
    this.cameraAdjustFrames = 0;
  }

  startSession() {
    this.reset();
    breathDetector.reset();
    voice.unmute();
    this.sessionStartAt = Date.now();
    this.active = true;
  }

  stopSession() {
    this.active = false;
    voice.stop();       // mute + stop speech immediately
    guidedSession.stop(); // clear timers + stop running flag
    this.reset();
  }

  pushKeypoints(frame: number[]) {
    const padded = frame.slice(0, FEATURES);
    while (padded.length < FEATURES) padded.push(0);
    this.frameBuffer.push(padded);
    if (this.frameBuffer.length > 30) this.frameBuffer.shift();

    // Feed shoulder midpoint y into breath detector
    const gY = (i: number) => padded[i * 3 + 1] ?? 0;
    const shoulderMidY = (gY(11) + gY(12)) / 2;
    if (shoulderMidY > 0) breathDetector.push(shoulderMidY);
  }

  async predict(): Promise<InferenceResult | null> {
    if (!this.active || this.frameBuffer.length < 5) return null;

    const pose = this.currentPose;
    const recentFrames = this.frameBuffer.slice(-10);
    const metrics = computeMetrics(recentFrames);
    const correctionKey = detectCorrection(pose, metrics);

    // Per-frame detection logging ran ~10x/sec and built a formatted string with
    // seven toFixed() calls each time — in a dev build every console.log is
    // serialised over the bridge, which showed up directly as UI-thread stalls.
    // Flip DEBUG_DETECT to true when tuning thresholds.
    if (DEBUG_DETECT && this.frameBuffer.length % 5 === 0) {
      console.log(`[Detect] pose=${pose} corr=${correctionKey} wM=${metrics.wristMotion.toFixed(4)} LwY=${metrics.leftWristY.toFixed(3)} RwY=${metrics.rightWristY.toFixed(3)} LsY=${metrics.leftShoulderY.toFixed(3)} RsY=${metrics.rightShoulderY.toFixed(3)} bad=${this.consecutiveBadFrames} good=${this.consecutiveGoodFrames}`);
    }
    const now = Date.now();
    const sessionAge = this.sessionStartAt ? now - this.sessionStartAt : 0;

    // ── 1. Halfway check-in only ──────────────────────────────────────────
    if (sessionAge > 60000 && now - this.lastSpokenAt > 3000 && now - this.lastCheckInAt >= this.CHECK_IN_INTERVAL) {
      this.lastCheckInAt = now;
      const pct = guidedSession.progress;
      if (pct >= 45 && pct <= 60) {
        const checkIn = this.postureGood
          ? "Halfway through. You're doing well. Keep going."
          : "Halfway there. Fix your posture and we'll finish strong.";
        this.lastSpokenAt = now;
        this.lastSpokenText = checkIn;
        voice.say(checkIn, 'encourage');
        return { posture: pose, confidence: 1, feedback: checkIn };
      }
    }

    // ── 2. Correction needed ───────────────────────────────────────────────
    if (correctionKey !== null) {
      this.consecutiveGoodFrames = 0;
      this.consecutiveBadFrames++;

      // Pause guide as soon as posture goes bad (before even speaking)
      if (this.postureGood) {
        this.postureGood = false;
        this.guidePaused = true;
        this.guidePausedAt = now;
        guidedSession.pause();
      }

      // Auto-resume after 8s even if posture is still imperfect
      if (this.guidePaused && now - this.guidePausedAt > 8000) {
        this.guidePaused = false;
        this.postureGood = true;
        guidedSession.resume();
      }

      // Only speak after BAD_FRAMES_BEFORE_CORRECT consecutive bad frames
      // AND cooldown has passed (or it's a new issue)
      const persistentBad = this.consecutiveBadFrames >= this.BAD_FRAMES_BEFORE_CORRECT;
      const cooldownOk = now - this.lastCorrectionAt > this.CORRECTION_COOLDOWN;
      const isDifferent = correctionKey !== this.lastCorrectionKey;
      const differentCooldownOk = isDifferent && now - this.lastCorrectionAt > 10000;

      if (persistentBad && (cooldownOk || differentCooldownOk)) {
        this.lastCorrectionAt = now;
        this.lastSpokenAt = now;
        this.lastCorrectionKey = correctionKey;
        this.correctionCount++;

        const ruleText = pickRandom(PHRASES[correctionKey]);

        console.log('[Coach] Rule [' + correctionKey + ']:', ruleText);
        this.lastSpokenText = ruleText;
        voice.say(ruleText, 'correction');
        return { posture: pose, confidence: 1, feedback: ruleText };
      }

      return { posture: pose, confidence: 1, feedback: this.lastSpokenText };
    }

    // ── 3. Form is good — track and maybe encourage ────────────────────────
    this.consecutiveBadFrames = 0;
    this.consecutiveGoodFrames++;

    // Resume guide only after GOOD_FRAMES_TO_RESUME consecutive clean frames
    if (!this.postureGood && this.consecutiveGoodFrames >= this.GOOD_FRAMES_TO_RESUME) {
      this.postureGood = true;
      if (this.guidePaused) {
        this.guidePaused = false;
        guidedSession.resume();
      }
    }
    const shouldEncourage = this.consecutiveGoodFrames >= this.GOOD_FRAMES_FOR_PRAISE
      && now - this.lastEncouragementAt > this.ENCOURAGEMENT_INTERVAL
      && now - this.lastSpokenAt > 8000;

    if (shouldEncourage) {
      this.lastEncouragementAt = now;
      this.lastSpokenAt = now;
      this.lastCorrectionKey = null;
      const praise = pickRandom(ENCOURAGEMENT[pose]);
      console.log('[Coach] Encourage:', praise);
      this.lastSpokenText = praise;
      voice.say(praise, 'encourage');
      return { posture: pose, confidence: 1, feedback: praise };
    }

    return { posture: pose, confidence: 1, feedback: '' };
  }

  reset() {
    this.frameBuffer = [];
    this.lastCorrectionAt = 0;
    this.lastCorrectionKey = null;
    this.lastEncouragementAt = 0;
    this.lastSpokenAt = 0;
    this.lastSpokenText = '';
    this.lastCheckInAt = 0;
    this.consecutiveGoodFrames = 0;
    this.consecutiveBadFrames = 0;
    this.postureGood = true;
    this.guidePaused = false;
    this.correctionCount = 0;
  }
}

export const studentModel = new StudentModel();

// ─────────────────────────────────────────────────────────────────────────────
// Guided Session — leads student through timed rounds like a real teacher
// Anulom Vilom: alternates left/right nostril with counted breath
// Kapalabhati:  counts pump rounds, rest between sets
// Bhastrika:    counts full breath cycles with arm movement cues
// ─────────────────────────────────────────────────────────────────────────────
export type GuidedPhase =
  | { type: 'inhale'; side?: 'left' | 'right'; count: number }
  | { type: 'hold';   duration: number }
  | { type: 'exhale'; side?: 'left' | 'right'; count: number }
  | { type: 'rest';   duration: number }
  | { type: 'pump';   round: number; total: number }
  | { type: 'done' };

class GuidedSessionManager {
  private timers: ReturnType<typeof setTimeout>[] = [];
  private running = false;
  private paused = false;
  public onPhase?: (phase: GuidedPhase) => void;
  public onProgress?: (pct: number) => void;

  private totalSteps = 0;
  private completedSteps = 0;

  get progress(): number {
    if (this.totalSteps === 0) return 0;
    return Math.round((this.completedSteps / this.totalSteps) * 100);
  }

  private step(n = 1) {
    this.completedSteps = Math.min(this.completedSteps + n, this.totalSteps);
    this.onProgress?.(this.progress);
  }

  // Speak and wait for speech to finish. If paused, waits until resumed first.
  // Speech IS the timing — no separate delays needed between cues.
  private async say(text: string): Promise<void> {
    if (!this.running) return;
    // If paused, hold here until resumed (posture fix) or stopped
    while (this.paused && this.running) {
      await new Promise(r => setTimeout(r, 200));
    }
    if (!this.running) return;
    await voice.say(text, 'guide');
    // Re-check after speech finishes — session may have been stopped during speech
    if (!this.running) { voice.stop(); return; }
  }

  // Silence gap — only used for actual rest periods (not between breath cues)
  private async rest(ms: number): Promise<void> {
    const chunk = 200;
    let elapsed = 0;
    while (elapsed < ms && this.running) {
      if (!this.paused) elapsed += chunk;
      await new Promise(r => setTimeout(r, chunk));
    }
  }

  pause()  { this.paused = true; }
  resume() { this.paused = false; }

  stop() {
    this.timers.forEach(t => clearTimeout(t));
    this.timers = [];
    this.running = false;
    this.paused = false;
    this.completedSteps = 0;
    this.totalSteps = 0;
    voice.stop();
  }

  // ── Anulom Vilom ──────────────────────────────────────────────────────────
  // Each spoken cue IS the breath timing. No silent gaps between phases.
  // "Inhale left… one… two… three… four…" ≈ 5s → next cue fires immediately after.
  async startAnulomVilom(rounds = 9) {
    this.running = true;
    this.completedSteps = 0;
    this.totalSteps = rounds * 6;

    await this.say("Sit comfortably with your spine tall. Place your left hand on your left knee, palm facing up, in Chin Mudra — thumb and index finger touching gently.");
    if (!this.running) return;
    await this.say("Raise your right hand to your nose. Form Nasagra Mudra — use your thumb to close the right nostril, and your ring finger to close the left. Index and middle fingers folded in.");
    if (!this.running) return;
    await this.say("Close your right nostril with your thumb. We begin with the left side.");
    if (!this.running) return;

    for (let r = 1; r <= rounds && this.running; r++) {
      this.onPhase?.({ type: 'inhale', side: 'left', count: 4 });
      await this.say("Inhale left… one… two… three… four…");
      if (!this.running) return;
      this.step();

      this.onPhase?.({ type: 'hold', duration: 4 });
      await this.say("Hold… one… two… three… four…");
      if (!this.running) return;
      this.step();

      this.onPhase?.({ type: 'exhale', side: 'right', count: 8 });
      await this.say("Release right… one… two… three… four… five… six… seven… eight…");
      if (!this.running) return;
      this.step();

      this.onPhase?.({ type: 'inhale', side: 'right', count: 4 });
      await this.say("Inhale right… one… two… three… four…");
      if (!this.running) return;
      this.step();

      this.onPhase?.({ type: 'hold', duration: 4 });
      await this.say("Hold… one… two… three… four…");
      if (!this.running) return;
      this.step();

      this.onPhase?.({ type: 'exhale', side: 'left', count: 8 });
      await this.say("Release left… one… two… three… four… five… six… seven… eight…");
      if (!this.running) return;
      this.step();

      if (r === 3) await this.say("Three cycles. Beautiful. Keep the breath long and smooth.");
      if (r === 6) await this.say("Six cycles. The mind is settling. Stay present.");
      if (r === rounds) {
        this.onPhase?.({ type: 'done' });
        await this.say("Practice complete. Gently release both hands. Sit quietly and feel the stillness.");
      }
    }
    this.running = false;
  }

  // ── Kapalabhati ───────────────────────────────────────────────────────────
  async startKapalabhati(sets = 3) {
    this.running = true;
    this.completedSteps = 0;
    this.totalSteps = sets * 6;

    await this.say("Sit tall in a comfortable cross-legged position. Spine straight, shoulders relaxed.");
    if (!this.running) return;
    await this.say("Place both hands on your knees in Gyan Mudra. Touch the tip of your index finger to the tip of your thumb. Other three fingers stay extended and relaxed.");
    if (!this.running) return;
    await this.say("Take a deep breath in. Now we begin with sharp, forceful exhales through the nose. The belly snaps inward with each exhale. Inhale is passive.");
    if (!this.running) return;

    for (let s = 1; s <= sets && this.running; s++) {
      this.onPhase?.({ type: 'pump', round: s, total: sets });
      await this.say(s === 1 ? "Set one. Go." : `Set ${s}. Begin.`);
      this.step();
      if (!this.running) return;

      await this.rest(5000);
      if (!this.running) return;
      await this.say("Ten. Keep the rhythm steady.");
      this.step();

      await this.rest(5000);
      if (!this.running) return;
      await this.say("Twenty. Shoulders still, only the belly moves.");
      this.step();

      await this.rest(5000);
      if (!this.running) return;
      await this.say("Thirty. Now take a deep breath in… hold…");
      this.step();

      this.onPhase?.({ type: 'hold', duration: 8 });
      await this.rest(6000);
      if (!this.running) return;
      await this.say("And slowly exhale. Let everything go.");
      this.step();

      this.onPhase?.({ type: 'rest', duration: 10 });
      if (s < sets) {
        await this.say("Rest and breathe normally. Feel the tingling in your face and skull.");
        await this.rest(8000);
        if (!this.running) return;
        await this.say("Bring your hands back to Gyan Mudra. Fingers relaxed.");
        this.step();
      } else {
        this.onPhase?.({ type: 'done' });
        await this.say("Three sets complete. Sit still. Feel the vibrance and clarity in the mind. Beautiful practice.");
      }
    }
    this.running = false;
  }

  // ── Bhastrika ─────────────────────────────────────────────────────────────
  // Arms + breath in sync. Each cue ("Inhale up", "Exhale down") guides one breath.
  async startBhastrika(rounds = 3, breathsPerRound = 10) {
    this.running = true;
    this.completedSteps = 0;
    this.totalSteps = rounds * (breathsPerRound * 2 + 2); // inhale+exhale per breath + intro + rest per round

    await this.say("Sit in a firm, upright position. Padmasana or Vajrasana if comfortable.");
    if (!this.running) return;
    await this.say("Place both hands on your knees in Chin Mudra — thumb and index finger lightly touching, palms facing upward. Shoulders relaxed.");
    if (!this.running) return;
    await this.say("In Bhastrika, both inhale and exhale are forceful and deep. Raise your arms overhead on each inhale, bring them down on each exhale. Let's begin.");
    if (!this.running) return;

    for (let r = 1; r <= rounds && this.running; r++) {
      this.onPhase?.({ type: 'pump', round: r, total: rounds });
      await this.say(r === 1 ? "Round one." : `Round ${r}.`);
      this.step();
      if (!this.running) return;

      const inhales = ["Inhale up.", "Up.", "Rise.", "Inhale.", "Arms up.", "Breathe in."];
      const exhales = ["Exhale down.", "Down.", "Release.", "Exhale.", "Arms down.", "Breathe out."];
      for (let b = 1; b <= breathsPerRound && this.running; b++) {
        this.onPhase?.({ type: 'inhale', count: 2 });
        await this.say(inhales[(b - 1) % inhales.length]);
        if (!this.running) return;
        this.step();

        this.onPhase?.({ type: 'exhale', count: 2 });
        await this.say(exhales[(b - 1) % exhales.length]);
        if (!this.running) return;
        this.step();

        if (b === 3) await this.say("Good rhythm. Keep the arms fully extended.");
        if (b === Math.floor(breathsPerRound / 2)) await this.say("Halfway. Stay powerful.");
        if (b === breathsPerRound - 1) await this.say("Last one coming up.");
      }

      this.onPhase?.({ type: 'rest', duration: 10 });
      await this.say("Inhale fully… hold… feel the prana… and release slowly.");
      this.step();
      if (!this.running) return;

      if (r < rounds) {
        await this.say(`Round ${r + 1} coming up.`);
        await this.rest(3000);
      } else {
        this.onPhase?.({ type: 'done' });
        await this.say("Three rounds complete. Sit still. Feel the aliveness in every cell.");
      }
    }
    this.running = false;
  }
}

export const guidedSession = new GuidedSessionManager();

// Posture-driven pause/resume is handled directly in StudentModel.predict()
