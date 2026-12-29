export type Cue = "roll" | "fanfare" | "grand" | "finale";
const files: Record<Cue, string> = {
  roll: "/audio/roll.mp3",
  fanfare: "/audio/fanfare.mp3",
  grand: "/audio/grand.m4a",
  finale: "/audio/finale.m4a",
};
const volumes: Record<Cue, number> = {
  roll: 0.69,
  fanfare: 0.78,
  grand: 0.85,
  finale: 0.78,
};
const buffers = new WeakMap<AudioContext, Map<Cue, Promise<AudioBuffer>>>();
function load(context: AudioContext, name: Cue) {
  let bank = buffers.get(context);
  if (!bank) {
    bank = new Map();
    buffers.set(context, bank);
  }
  let audio = bank.get(name);
  if (!audio) {
    audio = fetch(files[name])
      .then((response) => response.arrayBuffer())
      .then((bytes) => context.decodeAudioData(bytes));
    bank.set(name, audio);
    audio.catch(() => bank.delete(name));
  }
  return audio;
}
export function warmup(context: AudioContext) {
  void load(context, "roll");
  void load(context, "fanfare");
  void load(context, "grand");
  void load(context, "finale");
}
export function cue(context: AudioContext, name: Cue) {
  let active = true;
  const source = context.createBufferSource(),
    gain = context.createGain();
  gain.gain.value = volumes[name];
  source.connect(gain).connect(context.destination);
  source.onended = () => {
    source.disconnect();
    gain.disconnect();
  };
  load(context, name)
    .then((buffer) => {
      if (!active || context.state === "closed") return;
      source.buffer = buffer;
      source.start();
    })
    .catch(() => console.warn("음향을 불러오지 못했습니다."));
  return () => {
    active = false;
    if (!source.buffer || context.state === "closed") return;
    gain.gain.setTargetAtTime(0, context.currentTime, 0.055);
    source.stop(context.currentTime + 0.3);
  };
}
