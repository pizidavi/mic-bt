import { NativeModule, requireNativeModule } from 'expo';

export type AudioOutputInfo = {
  btActive: boolean;
  speakerName: string | null;
};

export type LoopbackAudioEvents = {
  onStateChanged: (event: { state: string }) => void;
  onLevel: (event: { levelDb: number }) => void;
  onAudioOutputChanged: (event: AudioOutputInfo) => void;
};

declare class LoopbackAudioModule extends NativeModule<LoopbackAudioEvents> {
  start(): Promise<boolean>;
  stop(): Promise<boolean>;
  setGain(value: number): Promise<number>;
  setMuted(muted: boolean): Promise<boolean>;
  getAudioOutputInfo(): Promise<AudioOutputInfo>;
}

export default requireNativeModule<LoopbackAudioModule>('LoopbackAudio');
