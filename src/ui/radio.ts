// Fase 37: radio de la cabina con música generada (sin archivos ni derechos). `radioSong` compone sin Web Audio (para
// probarlo): una canción de 8 compases con bajo, acordes y una melodía sobre una progresión, distinta con cada semilla;
// `RadioPlayer` la toca en bucle (cada vuelta, otra canción) con osciladores, programando las notas un poco por delante.

export interface Note { /** tiempo (pulsos desde el principio de la canción) */ t: number; dur: number; midi: number; voice: 'bass' | 'pad' | 'lead'; vel: number }
export interface Song { bpm: number; beats: number; notes: Note[] }

/** mulberry32 (como el decorado): mismos números con la misma semilla */
function rng(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let x = Math.imul(a ^ (a >>> 15), 1 | a);
    x = (x + Math.imul(x ^ (x >>> 7), 61 | x)) ^ x;
    return ((x ^ (x >>> 14)) >>> 0) / 4294967296;
  };
}

/** Progresiones (grados de la escala mayor, 0 = I) */
const PROGS = [[0, 4, 5, 3], [0, 5, 3, 4], [5, 3, 0, 4], [0, 3, 4, 4], [0, 5, 1, 4]];
const MAJOR = [0, 2, 4, 5, 7, 9, 11];
/** Nota de la escala (grado, puede pasar de 7) sobre la tónica */
const deg = (root: number, d: number) => root + 12 * Math.floor(d / 7) + MAJOR[((d % 7) + 7) % 7];

/** Una canción a partir de su semilla: 8 compases de 4 pulsos */
export function radioSong(seed: number): Song {
  const r = rng(seed), root = 52 + Math.floor(r() * 7), bpm = 84 + Math.floor(r() * 24);
  const prog = PROGS[Math.floor(r() * PROGS.length)], notes: Note[] = [];
  for (let bar = 0; bar < 8; bar++) {
    const c = prog[bar % 4], t0 = bar * 4;
    // bajo: tónica del acorde en el 1 y el 3, a veces la quinta
    notes.push({ t: t0, dur: 1.8, midi: deg(root - 12, c), voice: 'bass', vel: 0.9 });
    notes.push({ t: t0 + 2, dur: 1.8, midi: deg(root - 12, c + (r() < 0.4 ? 4 : 0)), voice: 'bass', vel: 0.8 });
    // acorde: tres notas todo el compás
    for (const k of [0, 2, 4]) notes.push({ t: t0, dur: 3.9, midi: deg(root, c + k), voice: 'pad', vel: 0.5 });
    // melodía: corcheas sobre las notas del acorde con pasos de la escala; silencios a veces
    let d = c + 7 + [0, 2, 4][Math.floor(r() * 3)];
    for (let e = 0; e < 8; e++) {
      if (r() < 0.3) continue;
      notes.push({ t: t0 + e * 0.5, dur: r() < 0.3 ? 0.9 : 0.45, midi: deg(root, d), voice: 'lead', vel: 0.6 + 0.3 * r() });
      d += [-2, -1, -1, 0, 1, 1, 2][Math.floor(r() * 7)];
      d = Math.max(c + 4, Math.min(c + 14, d));
    }
  }
  return { bpm, beats: 32, notes };
}

const hz = (midi: number) => 440 * 2 ** ((midi - 69) / 12);
/** Segundos que se programan por delante */
const AHEAD = 0.4;

/** Toca canciones en bucle en `out` (la salida de la radio: volumen y filtro los pone quien la usa) */
export class RadioPlayer {
  private song: Song;
  private seed: number;
  /** Hora (del AudioContext) del pulso 0 de la canción que suena y siguiente nota por programar */
  private t0 = -1;
  private next = 0;

  constructor(private ac: AudioContext, private out: AudioNode, seed = Date.now() % 100000) {
    this.seed = seed;
    this.song = radioSong(seed);
  }

  /** Cada cuadro mientras suena: programa lo que falta de los próximos AHEAD s */
  tick() {
    const now = this.ac.currentTime;
    if (this.t0 < 0 || this.t0 > now + 1) { this.t0 = now + 0.05; this.next = 0; }
    for (;;) {
      const spb = 60 / this.song.bpm, notes = this.song.notes;
      if (this.next >= notes.length) {
        // la siguiente canción empieza cuando acaba esta
        const end = this.t0 + this.song.beats * spb;
        if (end > now + AHEAD) return;
        this.song = radioSong(++this.seed);
        this.t0 = end;
        this.next = 0;
        continue;
      }
      const n = notes[this.next], at = this.t0 + n.t * spb;
      if (at > now + AHEAD) return;
      this.next++;
      if (at < now - 0.05) continue; // atrasada (pestaña en segundo plano): se salta
      this.play(n, at, n.dur * spb);
    }
  }

  /** Para de golpe: lo programado sigue sonando como mucho AHEAD s; la próxima vez empieza otra canción */
  stop() { this.t0 = -1; this.song = radioSong(++this.seed); }

  private play(n: Note, at: number, dur: number) {
    const ac = this.ac, g = ac.createGain(), f = hz(n.midi);
    const peak = n.vel * (n.voice === 'bass' ? 0.22 : n.voice === 'pad' ? 0.06 : 0.09);
    g.gain.setValueAtTime(0, at);
    g.gain.linearRampToValueAtTime(peak, at + (n.voice === 'pad' ? 0.15 : 0.015));
    g.gain.setTargetAtTime(0, at + dur * 0.8, n.voice === 'pad' ? 0.25 : 0.06);
    g.connect(this.out);
    const oscs: OscillatorNode[] = [];
    const add = (type: OscillatorType, freq: number, detune = 0) => {
      const o = ac.createOscillator();
      o.type = type;
      o.frequency.value = freq;
      o.detune.value = detune;
      o.connect(g);
      oscs.push(o);
    };
    if (n.voice === 'bass') add('sine', f);
    else if (n.voice === 'pad') { add('triangle', f, -6); add('triangle', f, 6); }
    else add('square', f);
    const stop = at + dur + 1.2;
    for (const o of oscs) { o.start(at); o.stop(stop); }
    oscs[0].onended = () => g.disconnect();
  }
}
