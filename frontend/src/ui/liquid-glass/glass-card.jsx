import React from 'react';
import GlassSurface from './GlassSurface';
import SpotlightCard from './SpotlightCard';
import { useTheme } from '../../theme';
import './glass-card.css';

// Home liquid-glass card shell (owner request 2026-12-14: "glassy cards" with React Bits and a subtle hover animation).
// - React Bits Glass Surface: decorative refraction layer behind the card, used ONLY in its SVG backdrop-filter mode.
//   Browsers without SVG backdrop filters (Safari, Firefox) get refraction={false}, i.e. its plain frosted mode, so the
//   heavy page-mirroring renderer never runs. The card's own CSS glass stays underneath as the readable surface.
// - React Bits Spotlight Card: a soft pointer/focus light, no ambient loop, no press flare; hidden under reduced motion (CSS).
// The card content (headings, values, actions) is untouched and stays fully readable and keyboard reachable.
let svgBackdrop = null;
function supportsSvgBackdrop() {
  if (svgBackdrop !== null) return svgBackdrop;
  const agent = navigator.userAgent;
  const webkit = /AppleWebKit/.test(agent) && !/Chrome|Chromium|Edg\//.test(agent);
  if (webkit || /Firefox\//.test(agent)) return (svgBackdrop = false);
  const probe = document.createElement('div');
  probe.style.backdropFilter = 'url(#probe)';
  return (svgBackdrop = probe.style.backdropFilter !== '');
}

export function GlassCard({ children, className = '' }) {
  const dark = useTheme() === 'dark';
  return <SpotlightCard className={`home-glass ${className}`.trim()} theme={dark ? 'dark' : 'light'}
    style={dark ? undefined : {
      '--spotlight-card-surface': 'var(--home-card-surface)',
      '--spotlight-card-border': 'var(--home-card-border)',
      '--spotlight-card-shadow': 'var(--home-card-shadow)',
    }}
    spotlightColor={dark ? 'rgba(150, 200, 255, 1)' : 'rgba(255, 255, 255, 1)'} intensity={dark ? 0.1 : 0.55}
    spotlightSize={280} softness={0.85} borderGlow={0.45} proximity={0} smoothing={0.35} ambient={false} flare={false} grain={0}>
    <GlassSurface className="home-glass-surface" width="100%" height="100%" borderRadius={26} refraction={supportsSvgBackdrop()}
      backgroundOpacity={0} saturation={1.15} blur={10} displace={0.2} distortionScale={-38} brightness={dark ? 40 : 55} opacity={0.92}
      redOffset={0} greenOffset={0} blueOffset={0} mixBlendMode="normal"/>
    {children}
  </SpotlightCard>;
}
