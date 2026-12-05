import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

import { describe, expect, it } from 'vitest';

const engineSource = readFileSync(
  fileURLToPath(
    new URL(
      '../../modules/loopback-audio/android/src/main/java/expo/modules/loopbackaudio/AudioLoopbackEngine.kt',
      import.meta.url,
    ),
  ),
  'utf8',
);

const moduleSource = readFileSync(
  fileURLToPath(
    new URL(
      '../../modules/loopback-audio/android/src/main/java/expo/modules/loopbackaudio/LoopbackAudioModule.kt',
      import.meta.url,
    ),
  ),
  'utf8',
);

const builderSection = (builder: string) =>
  engineSource.split(`${builder}.Builder()`).at(1)?.split('.setAudioFormat').at(0) ?? '';

describe('loopbackAudio native routing', () => {
  it('plays back through the media usage so A2DP speakers receive audio', () => {
    const playback = builderSection('AudioTrack');

    expect(playback).toContain('AudioAttributes.USAGE_MEDIA');
    expect(playback).not.toContain('USAGE_VOICE_COMMUNICATION');
  });

  it('captures from the plain mic source avoiding comm-mode attenuation', () => {
    const capture = builderSection('AudioRecord');

    expect(capture).toContain('AudioSource.MIC');
    expect(capture).not.toContain('AudioSource.VOICE_COMMUNICATION');
  });

  it('enable the echo canceler and noise suppression on', () => {
    expect(engineSource).toContain('AcousticEchoCanceler.create');
    expect(engineSource).toContain('NoiseSuppressor.create');
    const aecLine =
      engineSource.split('AcousticEchoCanceler.create').at(1)?.split('\n').at(0) ?? '';
    const nsLine = engineSource.split('NoiseSuppressor.create').at(1)?.split('\n').at(0) ?? '';
    expect(aecLine).toContain('setEnabled(true)');
    expect(nsLine).toContain('setEnabled(true)');
  });

  it('plays back at the capture rate so the stream never runs dry', () => {
    expect(engineSource).not.toContain('PLAYBACK_SAMPLE_RATE');
    expect(engineSource).toContain('setSampleRate(SAMPLE_RATE)');
  });

  it('keeps the playback queue shallow to bound end-to-end latency', () => {
    expect(engineSource).toContain('QUEUE_CAPACITY = 4');
  });

  it('stops with the error reason when a capture or playback call fails', () => {
    expect(engineSource).toContain('REASON_ERROR = "error"');
    expect(engineSource).toContain('stopForError()');
    expect(engineSource).toContain('stopForReason(REASON_ERROR)');
  });
});

describe('loopbackAudio native output monitoring', () => {
  it('reports the active bluetooth a2dp output with the speaker name', () => {
    expect(moduleSource).toContain('AsyncFunction("getAudioOutputInfo")');
    expect(moduleSource).toContain('AudioDeviceInfo.TYPE_BLUETOOTH_A2DP');
    expect(moduleSource).toContain('"speakerName"');
  });

  it('emits onAudioOutputChanged on device changes and becoming noisy', () => {
    expect(moduleSource).toContain('registerAudioDeviceCallback');
    expect(moduleSource).toContain('AudioManager.ACTION_AUDIO_BECOMING_NOISY');
    expect(moduleSource).toContain('"onAudioOutputChanged"');
  });

  it('auto-stops the running loop with the speaker disconnected reason on output loss', () => {
    expect(moduleSource).toContain(
      'stopForReason(AudioLoopbackEngine.REASON_SPEAKER_DISCONNECTED)',
    );
    expect(moduleSource).toContain('engine.isRunning');
    expect(engineSource).toContain('REASON_SPEAKER_DISCONNECTED = "speaker-disconnected"');
    expect(engineSource).toContain('fun stopForReason(reason: String)');
  });

  it('auto-stops only when a device is removed, not when one is added', () => {
    const addedSection =
      moduleSource
        .split('override fun onAudioDevicesAdded')
        .at(1)
        ?.split('override fun onAudioDevicesRemoved')
        .at(0) ?? '';

    expect(addedSection).not.toContain('stopForReason');
    expect(addedSection).not.toContain('onOutputChange');
  });
});
