import type { CSSProperties } from 'react';
import { PLATFORM_MAP, type PlatformId } from '@/config/platforms';

// Variable CSS en línea: el color de cada plataforma lo pinta styles.css con --platform-color
export const platformColor = (color: string) => ({ '--platform-color': color }) as CSSProperties;

export function PlatformTags({ platforms }: { platforms: PlatformId[] | null | undefined }) {
  return (platforms || []).map(pid => {
    const p = PLATFORM_MAP[pid];
    return p ? <span key={pid} className="platform-tag" style={platformColor(p.color)}>{p.name}</span> : null;
  });
}
