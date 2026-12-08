export class RoomAudio {
  private context: AudioContext | undefined;
  private gain: GainNode | undefined;
  private sound: AudioBufferSourceNode | undefined;
  private level: number;

  constructor(volume: number) { this.level = volume; }
  get playing(): boolean { return this.sound !== undefined; }

  volume(level: number): void {
    this.level = level;
    if (this.context && this.gain) this.gain.gain.setTargetAtTime(level * 0.2, this.context.currentTime, 0.08);
  }

  async toggle(): Promise<void> {
    if (this.sound) {
      this.sound.stop();
      this.sound.disconnect();
      this.sound = undefined;
      return;
    }
    const audio = this.context ??= new AudioContext();
    await audio.resume();
    if (audio.state === 'closed' || this.sound) return;
    if (!this.gain) {
      this.gain = audio.createGain();
      this.gain.gain.value = this.level * 0.2;
      this.gain.connect(audio.destination);
    }
    const buffer = audio.createBuffer(1, audio.sampleRate * 4, audio.sampleRate);
    const samples = buffer.getChannelData(0);
    let history = 0;
    for (let i = 0; i < samples.length; i += 1) {
      history = (history + 0.028 * (Math.random() * 2 - 1)) / 1.028;
      samples[i] = history * 2.1;
    }
    const source = audio.createBufferSource();
    source.buffer = buffer;
    source.loop = true;
    source.connect(this.gain);
    source.start();
    this.sound = source;
  }

  dispose(): void {
    this.sound?.stop();
    this.sound?.disconnect();
    this.gain?.disconnect();
    if (this.context) void this.context.close().catch(() => {});
  }
}
