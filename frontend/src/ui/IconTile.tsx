import React from 'react'
import { LucideIcon } from 'lucide-react'

export type HueName = 'blue' | 'aqua' | 'green' | 'sunshine' | 'pink' | 'coral'

interface IconTileProps {
  icon: LucideIcon
  hue: HueName
  size?: number
  boxSize?: number
  className?: string
}

export const IconTile: React.FC<IconTileProps> = ({
  icon: Icon,
  hue,
  size = 18,
  boxSize = 36,
  className = '',
}) => {
  return (
    <span
      className={`icon-tile hue-${hue} ${className}`.trim()}
      style={{ width: boxSize, height: boxSize }}
      aria-hidden="true"
    >
      <Icon size={size} strokeWidth={2.1} />
    </span>
  )
}
