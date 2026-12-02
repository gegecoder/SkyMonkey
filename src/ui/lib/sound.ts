import type { SoundSetting } from '@/shared/types'

let audio: HTMLAudioElement | null = null

function playBuiltin(): void {
  try {
    const Ctor = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
    if (!Ctor) return
    const ctx = new Ctor()
    const now = ctx.currentTime

    // 咻：上扬的正弦滑音
    const osc = ctx.createOscillator()
    const gain = ctx.createGain()
    osc.type = 'sine'
    osc.frequency.setValueAtTime(320, now)
    osc.frequency.exponentialRampToValueAtTime(1020, now + 0.16)
    gain.gain.setValueAtTime(0.0001, now)
    gain.gain.exponentialRampToValueAtTime(0.12, now + 0.03)
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.2)
    osc.connect(gain).connect(ctx.destination)
    osc.start(now)
    osc.stop(now + 0.22)

    // 砰：短促噪声
    const duration = 0.22
    const buffer = ctx.createBuffer(1, Math.floor(ctx.sampleRate * duration), ctx.sampleRate)
    const data = buffer.getChannelData(0)
    for (let i = 0; i < data.length; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / data.length, 2.4)
    }
    const noise = ctx.createBufferSource()
    const noiseGain = ctx.createGain()
    const filter = ctx.createBiquadFilter()
    filter.type = 'lowpass'
    filter.frequency.setValueAtTime(1600, now)
    noise.buffer = buffer
    noiseGain.gain.value = 0.16
    noise.connect(filter).connect(noiseGain).connect(ctx.destination)
    noise.start(now + 0.2)

    window.setTimeout(() => {
      void ctx.close()
    }, 800)
  } catch {
    /* 音频不可用时静默 */
  }
}

/** 播放点火音效；默认静音 */
export function playIgniteSound(setting: SoundSetting | undefined): void {
  if (!setting || setting.kind === 'off') return
  if (setting.kind === 'custom' && setting.dataUrl) {
    try {
      if (!audio) audio = new Audio()
      audio.src = setting.dataUrl
      audio.currentTime = 0
      void audio.play().catch(() => {
        /* 自动播放受限时静默 */
      })
    } catch {
      /* 忽略 */
    }
    return
  }
  playBuiltin()
}
