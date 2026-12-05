import { describe, expect, it } from 'vitest';

import {
  DEFAULT_GAIN_DB,
  GAIN_MAX_DB,
  GAIN_MIN_DB,
  clampGainDb,
  levelDbToPercent,
  nextLevelPercent,
} from './audio';

describe('audio', () => {
  it('keeps gains inside the supported range', () => {
    expect(clampGainDb(GAIN_MIN_DB)).toBe(-6);
    expect(clampGainDb(GAIN_MAX_DB)).toBe(24);
    expect(clampGainDb(DEFAULT_GAIN_DB)).toBe(0);
    expect(clampGainDb(-100)).toBe(-6);
    expect(clampGainDb(100)).toBe(24);
  });

  it('maps dBFS levels to percentages', () => {
    expect(levelDbToPercent(-60)).toBe(0);
    expect(levelDbToPercent(0)).toBe(100);
    expect(levelDbToPercent(-30)).toBe(50);
    expect(levelDbToPercent(-45)).toBe(25);
    expect(levelDbToPercent(-15)).toBe(75);
  });

  it('clamps dBFS levels outside the meter range', () => {
    expect(levelDbToPercent(-120)).toBe(0);
    expect(levelDbToPercent(10)).toBe(100);
    expect(levelDbToPercent(-59.9)).toBe(0);
  });

  it('rounds percentages to integers', () => {
    expect(levelDbToPercent(-30.05)).toBe(50);
    expect(levelDbToPercent(-10.1)).toBe(83);
  });

  it('rises the meter immediately but falls gradually', () => {
    expect(nextLevelPercent(0, 80)).toBe(80);
    expect(nextLevelPercent(80, 80)).toBe(80);
    expect(nextLevelPercent(80, 20)).toBe(70);
    expect(nextLevelPercent(70, 20)).toBe(60);
    expect(nextLevelPercent(80, 79)).toBe(79);
    expect(nextLevelPercent(10, 5)).toBe(5);
  });
});
