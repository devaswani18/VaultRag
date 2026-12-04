export type ThemeMode = 'light' | 'dim'

export interface ContrastPair {
  name: string
  fg: string
  bg: string
  minRatio: number
}

export const LIGHT_TOKENS = {
  bgPage: '#F4F8FF',
  bgSurface: '#FFFFFF',
  bgSurfaceMuted: '#EEF4FF',
  bgElevated: '#E4EEFF',
  borderSubtle: '#DCE5F5',
  borderStrong: '#BFD0EC',
  ink: '#14213D',
  inkSecondary: '#4A5A78',
  inkMuted: '#586886',
  // Blue: chat, primary actions, links
  blueTint: '#EDF2FE',
  blueBase: '#2A5FE8',
  blueDeep: '#1D4AD1',
  blueText: '#1A42B8',
  // Aqua: documents & information
  aquaTint: '#EAF9FC',
  aquaBase: '#14B8D4',
  aquaDeep: '#0C8CA4',
  aquaText: '#09697D',
  // Green: verified, safe, Trust Center
  greenTint: '#EAF8F2',
  greenBase: '#12A36F',
  greenDeep: '#0D8056',
  greenText: '#0B6B48',
  // Sunshine: highlights, caution, review
  sunshineTint: '#FFF7E5',
  sunshineBase: '#FFB423',
  sunshineDeep: '#B56E00',
  sunshineText: '#7A4C00',
  // Pink: people & identity highlights
  pinkTint: '#FDF0F6',
  pinkBase: '#E8478E',
  pinkDeep: '#BF2469',
  pinkText: '#9E1C56',
  // Coral: danger, leaks, destructive
  coralTint: '#FFEDED',
  coralBase: '#FF5C5C',
  coralDeep: '#C82828',
  coralText: '#A81F1F',
} as const

export const DIM_TOKENS = {
  bgPage: '#192338',
  bgSurface: '#1F2A44',
  bgSurfaceMuted: '#2A3756',
  bgElevated: '#334366',
  borderSubtle: '#35466B',
  borderStrong: '#4A5F8D',
  ink: '#F1F5FF',
  inkSecondary: '#C3D0E8',
  inkMuted: '#9FB1D1',
  blueTint: '#22325C',
  blueBase: '#4B7BFF',
  blueDeep: '#2A5FE8',
  blueText: '#A8C3FF',
  aquaTint: '#18384A',
  aquaBase: '#22CBE6',
  aquaDeep: '#149FB6',
  aquaText: '#7CE9FA',
  greenTint: '#163A34',
  greenBase: '#1CC488',
  greenDeep: '#0F8E61',
  greenText: '#76EBBF',
  sunshineTint: '#3D311E',
  sunshineBase: '#FFC34D',
  sunshineDeep: '#D48806',
  sunshineText: '#FCD679',
  pinkTint: '#3E223A',
  pinkBase: '#F264A3',
  pinkDeep: '#BF2469',
  pinkText: '#F9B1D2',
  coralTint: '#44242C',
  coralBase: '#FF7070',
  coralDeep: '#C82828',
  coralText: '#FFB0B0',
} as const

export function getContrastPairs(theme: ThemeMode): ContrastPair[] {
  const t = theme === 'light' ? LIGHT_TOKENS : DIM_TOKENS
  const onSolidWhite = '#FFFFFF'

  return [
    { name: `${theme}: ink on page`, fg: t.ink, bg: t.bgPage, minRatio: 4.5 },
    { name: `${theme}: ink on surface`, fg: t.ink, bg: t.bgSurface, minRatio: 4.5 },
    { name: `${theme}: secondary text on page`, fg: t.inkSecondary, bg: t.bgPage, minRatio: 4.5 },
    { name: `${theme}: secondary text on surface`, fg: t.inkSecondary, bg: t.bgSurface, minRatio: 4.5 },
    { name: `${theme}: muted text on surface`, fg: t.inkMuted, bg: t.bgSurface, minRatio: 4.5 },
    { name: `${theme}: white on blue primary CTA`, fg: onSolidWhite, bg: t.blueDeep, minRatio: 4.5 },
    ...(theme === 'light'
      ? [{ name: `${theme}: white on blueBase`, fg: onSolidWhite, bg: t.blueBase, minRatio: 4.5 }]
      : []),
    { name: `${theme}: blueText on blueTint`, fg: t.blueText, bg: t.blueTint, minRatio: 4.5 },
    { name: `${theme}: aquaText on aquaTint`, fg: t.aquaText, bg: t.aquaTint, minRatio: 4.5 },
    { name: `${theme}: greenText on greenTint`, fg: t.greenText, bg: t.greenTint, minRatio: 4.5 },
    { name: `${theme}: sunshineText on sunshineTint`, fg: t.sunshineText, bg: t.sunshineTint, minRatio: 4.5 },
    { name: `${theme}: pinkText on pinkTint`, fg: t.pinkText, bg: t.pinkTint, minRatio: 4.5 },
    { name: `${theme}: coralText on coralTint`, fg: t.coralText, bg: t.coralTint, minRatio: 4.5 },
    { name: `${theme}: white on coralDeep danger CTA`, fg: onSolidWhite, bg: t.coralDeep, minRatio: 4.5 },
    { name: `${theme}: blueBase UI focus ring on surface`, fg: t.blueBase, bg: t.bgSurface, minRatio: 3.0 },
  ]
}
