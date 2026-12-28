/**
 * Verifica della persona: prove con la testa davanti alla fotocamera frontale.
 * Questo file contiene solo la logica (niente fotocamera): riceve i volti rilevati
 * dal telefono a ogni fotogramma e dice a che punto si è. Le immagini non escono mai dal telefono.
 *
 * Per girare la testa e alzare/abbassare lo sguardo non conta il verso esatto (i telefoni lo
 * misurano in modo diverso con la fotocamera frontale): conta che il movimento sia ampio e, se
 * le prove sono due (es. una parte e l'altra), che la seconda vada nel verso opposto alla prima.
 */

export type Step = 'left' | 'right' | 'up' | 'down' | 'smile' | 'blink';
export const ALL_STEPS: Step[] = ['left', 'right', 'up', 'down', 'smile', 'blink'];

export type FaceLike = {
  yawAngle: number;
  pitchAngle: number;
  smilingProbability?: number;
  leftEyeOpenProbability?: number;
  rightEyeOpenProbability?: number;
  trackingId?: number;
  bounds: { width: number; height: number };
  frameWidth: number;
  frameHeight: number;
};

export type Prompt =
  | 'lookStraight'
  | 'turnOneSide'
  | 'turnOtherSide'
  | 'lookUp'
  | 'lookDown'
  | 'smile'
  | 'closeEyes'
  | 'noFace'
  | 'oneFace'
  | 'closer'
  | 'done';

export type LivenessState = {
  prompt: Prompt;
  /** Prove superate */
  done: number;
  total: number;
  finished: boolean;
};

const TURN = 25; // gradi
const TILT = 15;
const NEUTRAL = 12;
const HOLD_FRAMES = 2;
const LOST_RESET_MS = 1500;
const MIN_FACE = 0.18; // lato del volto rispetto al lato corto dell'immagine

/** Tre prove diverse, in ordine casuale */
export function randomSteps(n = 3, rnd: () => number = Math.random): Step[] {
  const pool = [...ALL_STEPS];
  for (let i = pool.length - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1));
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }
  return pool.slice(0, n);
}

export class Liveness {
  private phase: 'center' | 'step' | 'return' | 'done' = 'center';
  private index = 0;
  private hold = 0;
  private trackingId: number | undefined;
  private lostSince: number | null = null;
  private turnSign = 0; // verso della prima rotazione fatta
  private tiltSign = 0; // verso del primo movimento su/giù
  private message: Prompt | null = null;

  constructor(readonly steps: Step[]) {}

  /** Da chiamare a ogni gruppo di volti rilevati; now in millisecondi */
  update(faces: FaceLike[], now: number): LivenessState {
    if (this.phase === 'done') return this.state();

    if (faces.length === 0) {
      if (this.lostSince === null) this.lostSince = now;
      if (now - this.lostSince > LOST_RESET_MS) this.reset();
      this.message = 'noFace';
      this.hold = 0;
      return this.state();
    }
    this.lostSince = null;
    if (faces.length > 1) {
      this.message = 'oneFace';
      this.hold = 0;
      return this.state();
    }
    const f = faces[0];
    const side = Math.max(f.bounds.width, f.bounds.height) / Math.max(1, Math.min(f.frameWidth, f.frameHeight));
    if (side < MIN_FACE) {
      this.message = 'closer';
      this.hold = 0;
      return this.state();
    }
    // Se il telefono segue il volto, deve restare lo stesso dall'inizio alla fine
    if (f.trackingId !== undefined && f.trackingId !== null) {
      if (this.trackingId === undefined) {
        this.trackingId = f.trackingId;
      } else if (this.trackingId !== f.trackingId) {
        this.reset();
        this.trackingId = f.trackingId;
      }
    }
    this.message = null;

    if (this.phase === 'center' || this.phase === 'return') {
      if (this.isNeutral(f)) {
        if (++this.hold >= HOLD_FRAMES + (this.phase === 'center' ? 1 : 0)) {
          this.phase = 'step';
          this.hold = 0;
        }
      } else {
        this.hold = 0;
      }
      return this.state();
    }

    // phase === 'step'
    if (this.stepMet(this.steps[this.index], f)) {
      if (++this.hold >= HOLD_FRAMES) {
        this.commit(this.steps[this.index], f);
        this.index++;
        this.hold = 0;
        this.phase = this.index >= this.steps.length ? 'done' : 'return';
      }
    } else {
      this.hold = 0;
    }
    return this.state();
  }

  private isNeutral(f: FaceLike): boolean {
    const eyesOpen =
      (f.leftEyeOpenProbability ?? 1) > 0.5 && (f.rightEyeOpenProbability ?? 1) > 0.5;
    return Math.abs(f.yawAngle) < NEUTRAL && Math.abs(f.pitchAngle) < NEUTRAL && eyesOpen;
  }

  private stepMet(step: Step, f: FaceLike): boolean {
    switch (step) {
      case 'left':
      case 'right':
        return Math.abs(f.yawAngle) > TURN && (this.turnSign === 0 || Math.sign(f.yawAngle) === -this.turnSign);
      case 'up':
      case 'down':
        return Math.abs(f.pitchAngle) > TILT && (this.tiltSign === 0 || Math.sign(f.pitchAngle) === -this.tiltSign);
      case 'smile':
        return (f.smilingProbability ?? 0) > 0.7;
      case 'blink':
        return f.leftEyeOpenProbability !== undefined && f.rightEyeOpenProbability !== undefined
          && f.leftEyeOpenProbability < 0.3 && f.rightEyeOpenProbability < 0.3;
    }
  }

  private commit(step: Step, f: FaceLike): void {
    if ((step === 'left' || step === 'right') && this.turnSign === 0) this.turnSign = Math.sign(f.yawAngle);
    if ((step === 'up' || step === 'down') && this.tiltSign === 0) this.tiltSign = Math.sign(f.pitchAngle);
  }

  private reset(): void {
    this.phase = 'center';
    this.index = 0;
    this.hold = 0;
    this.turnSign = 0;
    this.tiltSign = 0;
    this.trackingId = undefined;
  }

  private prompt(): Prompt {
    if (this.phase === 'done') return 'done';
    if (this.message) return this.message;
    if (this.phase !== 'step') return 'lookStraight';
    switch (this.steps[this.index]) {
      case 'left':
      case 'right':
        return this.turnSign === 0 ? 'turnOneSide' : 'turnOtherSide';
      case 'up':
        return 'lookUp';
      case 'down':
        return 'lookDown';
      case 'smile':
        return 'smile';
      case 'blink':
        return 'closeEyes';
    }
  }

  private state(): LivenessState {
    return { prompt: this.prompt(), done: this.index, total: this.steps.length, finished: this.phase === 'done' };
  }
}
