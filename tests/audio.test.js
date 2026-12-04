import { describe, expect, it } from 'vitest';
import { pickBestVoice, scoreVoice } from '../src/utils/audio.js';

describe('audio voice selection (B2)', () => {
  it('prefers Natural/Online neural English voices over legacy SAPI5 Zira/David', () => {
    const voices = [
      { name: 'Microsoft David - English (United States)', lang: 'en-US' },
      { name: 'Microsoft Zira - English (United States)', lang: 'en-US' },
      { name: 'Microsoft Aria Online (Natural) - English (United States)', lang: 'en-US' },
    ];
    expect(pickBestVoice(voices, 'en')?.name).toContain('Aria');
    expect(scoreVoice(voices[2], 'en')).toBeGreaterThan(scoreVoice(voices[1], 'en'));
  });

  it('prefers Chrome Google US English or macOS Samantha over legacy SAPI5 voices', () => {
    const winChrome = [
      { name: 'Microsoft Zira Desktop - English (United States)', lang: 'en-US' },
      { name: 'Google US English', lang: 'en-US' },
    ];
    expect(pickBestVoice(winChrome, 'en')?.name).toBe('Google US English');

    const mac = [
      { name: 'Microsoft David - English (United States)', lang: 'en-US' },
      { name: 'Samantha', lang: 'en-US' },
    ];
    expect(pickBestVoice(mac, 'en')?.name).toBe('Samantha');
  });

  it('falls back to Zira/David only if no better English voice exists', () => {
    const onlyLegacy = [
      { name: 'Microsoft David - English (United States)', lang: 'en-US' },
      { name: 'Google 國語（臺灣）', lang: 'zh-TW' },
    ];
    expect(pickBestVoice(onlyLegacy, 'en')?.name).toContain('David');
  });

  it('prefers zh-TW natural voices (HsiaoChen) over zh-CN voices', () => {
    const voices = [
      { name: 'Microsoft Huihui - Chinese (Simplified, PRC)', lang: 'zh-CN' },
      { name: 'Microsoft Xiaoxiao Online (Natural) - Chinese (Mainland)', lang: 'zh-CN' },
      { name: 'Microsoft HsiaoChen Online (Natural) - Chinese (Taiwan)', lang: 'zh-TW' },
    ];
    expect(pickBestVoice(voices, 'zh')?.name).toContain('HsiaoChen');
  });

  it('returns null when no matching language voice is available', () => {
    const voices = [{ name: 'Google 日本語', lang: 'ja-JP' }];
    expect(pickBestVoice(voices, 'en')).toBeNull();
    expect(pickBestVoice([], 'zh')).toBeNull();
  });
});
