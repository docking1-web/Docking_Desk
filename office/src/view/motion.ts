export interface MotionPreference {
  reducedMotion: boolean;
  userPaused: boolean;
}

/** Looping scene motion runs only when the user has not paused and reduced motion is off. */
export function sceneMotionPaused(pref: MotionPreference): boolean {
  return pref.reducedMotion || pref.userPaused;
}

export function initialUserPaused(reducedMotion: boolean): boolean {
  return reducedMotion;
}

export function toggleUserPaused(userPaused: boolean): boolean {
  return !userPaused;
}

/** Reduced motion never starts loops, even if the person presses Resume. */
export function resumeAllowed(reducedMotion: boolean): boolean {
  return !reducedMotion;
}
