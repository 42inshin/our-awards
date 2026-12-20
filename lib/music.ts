type Cue = "roll" | "fanfare";
const buffers = new WeakMap<AudioContext, Map<Cue, Promise<AudioBuffer>>>();
function load(context: AudioContext, name: Cue) {
  let bank = buffers.get(context);
  if (!bank) {
    bank = new Map();
    buffers.set(context, bank);
  }
  let audio = bank.get(name);
  if (!audio) {
    audio = fetch("/audio/" + name + ".mp3")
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
}
export function cue(context: AudioContext, name: Cue) {
  let active = true;
  const source = context.createBufferSource(),
    gain = context.createGain();
  gain.gain.value = name === "roll" ? 0.69 : 0.78;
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
