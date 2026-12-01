// Pure rules of this screen, kept out of the components so they can be read and tested on their own.
// Simplified limits for the demo, not engineering advice (the screen says so).
/** Insulation resistance: at least 1 MΩ. */
export const insulationOk = (megaOhm: number) => megaOhm >= 1;
/** Loop impedance: Zs ≤ 230 V / (5 × In). */
export const loopOk = (zsOhm: number, ratedAmp: number) => zsOhm <= 230 / (5 * ratedAmp);
/** RCD trip time: above 0 ms (0 is an impossible reading) and at most 300 ms. */
export const rcdOk = (ms: number) => ms > 0 && ms <= 300;
