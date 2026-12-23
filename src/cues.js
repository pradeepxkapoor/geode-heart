// GEODE HEART: the one clock shared by picture and score (seconds)
export const DUR = 38.5;
export const C = {
  first: 1.05,                       // first beat, macro
  frontB: 4.0, frontBend: 7.6,       // needles sweep over the quartz
  crack: 8.7,                        // lightning opens the seams
  unlock: 10.3,                      // plates lift
  slam: 16.2, shut: 17.0,            // plates return, clamp
  shatter: 17.75,
  hang: 19.2, soloBeat: 20.9, flash: 21.15,  // naked heart beats once, the shards answer
  stream: 22.9, ground: 23.6,
  bloom: 26.6,                       // climax
  rain: 27.9, rainEnd: 32.4,
  fold: 31.0, healed: 33.6,          // petals close, the crystals go home and heal into a heart inside its halo,
  dusk: 29.4, night: 32.4,
  last: 34.1, last2: 36.2, spires: 34.45, moon: 32.5, rise: 35.15,
};
// every heartbeat: [lub time, strength, dub delay]
export const BEATS = [
  [C.first, 1.0, .30], [2.55, .85, .29], [C.frontB, 1.1, .29], [5.55, .7, .28], [7.1, .8, .28], [C.crack, 1.25, .27],
  [C.unlock, 1.0, .26], [11.75, .9, .25], [13.1, 1.15, .25], [14.4, 1.05, .24], [15.5, 1.1, .22], [C.shut, 1.1, 0],
  [C.soloBeat, .8, .3], [C.bloom, 1.5, .3], [28.5, .8, .32], [30.2, .9, .33], [32.0, .7, .33], [C.last, 1.25, .34], [35.2, .72, .33], [C.last2, 1.2, .36],
];
