export type ThemeMode = 'light' | 'dim'

export interface ContrastPair {
  name: string
  fg: string
  bg: string
  minRatio: number
}

export const LIGHT_TOKENS = {
  bgPage: '#EEF3FB',
  bgSurface: '#FFFFFF',
  bgSurfaceMuted: '#F5F8FF',
  bgElevated: '#E5EDFC',
  borderSubtle: '#D6E0F2',
  borderStrong: '#B5C6E6',
  ink: '#14213D',
  inkSecondary: '#435370',
  inkMuted: '#546482',
  // Blue: chat, primary actions, links
  blueTint: '#EBF1FE',
  blueBase: '#2563EB',
  blueDeep: '#1D4ED8',
  blueText: '#1E40AF',
  // Aqua / Teal: documents & information
  aquaTint: '#E6F7FA',
  aquaBase: '#0891B2',
  aquaDeep: '#0E7490',
  aquaText: '#0B6078',
  // Green: verified, safe, Trust Center
  greenTint: '#E6F7F0',
  greenBase: '#059669',
  greenDeep: '#047857',
  greenText: '#065F46',
  // Sunshine: highlights, caution
  sunshineTint: '#FEF3D6',
  sunshineBase: '#F59E0B',
  sunshineDeep: '#B45309',
  sunshineText: '#78350F',
  // Pink: people & identity highlights
  pinkTint: '#FCECF4',
  pinkBase: '#DB2777',
  pinkDeep: '#BE185D',
  pinkText: '#9D174D',
  // Coral: danger, leaks, destructive
  coralTint: '#FEECEC',
  coralBase: '#EF4444',
  coralDeep: '#C82828',
  coralText: '#991B1B',
} as const

export const DIM_TOKENS = {
  bgPage: '#192338',
  bgSurface: '#1F2A44',
  bgSurfaceMuted: '#273452',
  bgElevated: '#314166',
  borderSubtle: '#35466B',
  borderStrong: '#4A5F8D',
  ink: '#F1F5FF',
  inkSecondary: '#C3D0E8',
  inkMuted: '#9FB1D1',
  blueTint: '#22325C',
  blueBase: '#4B7BFF',
  blueDeep: '#2563EB',
  blueText: '#A8C3FF',
  aquaTint: '#18384A',
  aquaBase: '#22CBE6',
  aquaDeep: '#0E7490',
  aquaText: '#7CE9FA',
  greenTint: '#163A34',
  greenBase: '#1CC488',
  greenDeep: '#047857',
  greenText: '#76EBBF',
  sunshineTint: '#3D311E',
  sunshineBase: '#FFC34D',
  sunshineDeep: '#B45309',
  sunshineText: '#FCD679',
  pinkTint: '#3E223A',
  pinkBase: '#F264A3',
  pinkDeep: '#BE185D',
  pinkText: '#F9B1D2',
  coralTint: '#44242C',
  coralBase: '#FF7070',
  coralDeep: '#C82828',
  coralText: '#FFB0B0',
} as const

export function getContrastPairs(theme: ThemeMode): ContrastPair[] {
  const t = theme === 'light' ? LIGHT_TOKENS : DIM_TOKENS
  const white = '#FFFFFF'

  return [
    { name: `${theme}: ink on page`, fg: t.ink, bg: t.bgPage, minRatio: 4.5 },
    { name: `${theme}: ink on surface`, fg: t.ink, bg: t.bgSurface, minRatio: 4.5 },
    { name: `${theme}: secondary text on page`, fg: t.inkSecondary, bg: t.bgPage, minRatio: 4.5 },
    { name: `${theme}: secondary text on surface`, fg: t.inkSecondary, bg: t.bgSurface, minRatio: 4.5 },
    { name: `${theme}: muted text on surface`, fg: t.inkMuted, bg: t.bgSurface, minRatio: 4.5 },
    { name: `${theme}: white on blueDeep CTA / icon tile`, fg: white, bg: t.blueDeep, minRatio: 4.5 },
    { name: `${theme}: white on aquaDeep icon tile`, fg: white, bg: t.aquaDeep, minRatio: 4.5 },
    { name: `${theme}: white on greenDeep icon tile`, fg: white, bg: t.greenDeep, minRatio: 4.5 },
    { name: `${theme}: white on sunshineDeep icon tile`, fg: white, bg: t.sunshineDeep, minRatio: 4.5 },
    { name: `${theme}: white on pinkDeep icon tile`, fg: white, bg: t.pinkDeep, minRatio: 4.5 },
    { name: `${theme}: white on coralDeep danger CTA`, fg: white, bg: t.coralDeep, minRatio: 4.5 },
    { name: `${theme}: blueText on blueTint`, fg: t.blueText, bg: t.blueTint, minRatio: 4.5 },
    { name: `${theme}: aquaText on aquaTint`, fg: t.aquaText, bg: t.aquaTint, minRatio: 4.5 },
    { name: `${theme}: greenText on greenTint`, fg: t.greenText, bg: t.greenTint, minRatio: 4.5 },
    { name: `${theme}: sunshineText on sunshineTint`, fg: t.sunshineText, bg: t.sunshineTint, minRatio: 4.5 },
    { name: `${theme}: pinkText on pinkTint`, fg: t.pinkText, bg: t.pinkTint, minRatio: 4.5 },
    { name: `${theme}: coralText on coralTint`, fg: t.coralText, bg: t.coralTint, minRatio: 4.5 },
    { name: `${theme}: blueBase UI focus ring on surface`, fg: t.blueBase, bg: t.bgSurface, minRatio: 3.0 },
  ]
}
