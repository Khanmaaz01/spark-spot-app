import React from 'react';
import Svg, { Circle, Ellipse, Path, Rect } from 'react-native-svg';
import { getMatchstickTheme, MatchstickThemeDef, MatchstickThemeId } from '../utils/playBilling';

interface ThemedSparkPersonSvgProps {
  size: number;
  themeId?: MatchstickThemeId;
  theme?: MatchstickThemeDef;
  /** Override to force bright Red target look (used in Spark Focus highlight/found) */
  forceRedTarget?: boolean;
}

export const ThemedSparkPersonSvg: React.FC<ThemedSparkPersonSvgProps> = ({
  size,
  themeId = 'classic',
  theme,
  forceRedTarget = false,
}) => {
  const resolved = theme ?? getMatchstickTheme(themeId);
  const isClassic = resolved.id === 'classic';

  const palette = forceRedTarget
    ? {
        aura: '#EF4444',
        outerFlame: '#DC2626',
        midFlame: '#F97316',
        innerFlame: '#FDE047',
        head: '#EF4444',
        headStroke: '#991B1B',
        body: '#FCA5A5',
        bodyStroke: '#B91C1C',
        belly: '#FEF2F2',
        belt: '#991B1B',
        buckle: '#FACC15',
        shoes: '#DC2626',
      }
    : isClassic
    ? {
        aura: '#F59E0B',
        outerFlame: '#F97316',
        midFlame: '#FBBF24',
        innerFlame: '#FEF08A',
        head: '#F59E0B',
        headStroke: '#B45309',
        body: '#FDE68A',
        bodyStroke: '#D97706',
        belly: '#FFFBEB',
        belt: '#B45309',
        buckle: '#FEF08A',
        shoes: '#EA580C',
      }
    : {
        aura: resolved.tipHighlight,
        outerFlame: resolved.tip,
        midFlame: resolved.tipHighlight,
        innerFlame: '#FEF08A',
        head: resolved.tip,
        headStroke: resolved.woodShadow,
        body: resolved.wood,
        bodyStroke: resolved.woodShadow,
        belly: resolved.cardBorder,
        belt: resolved.accent,
        buckle: resolved.tipHighlight,
        shoes: resolved.tip,
      };

  return (
    <Svg width={size} height={Math.round(size * 1.18)} viewBox="0 0 84 100">
      <Circle
        cx={42}
        cy={30}
        r={24}
        fill={palette.aura}
        opacity={forceRedTarget ? 0.36 : 0.24}
      />
      <Path
        d="M42 3 C48 11, 56 14, 54 22 C58 20, 62 24, 59 32 C57 39, 50 43, 42 43 C34 43, 27 39, 25 32 C22 24, 26 20, 30 22 C28 14, 36 11, 42 3 Z"
        fill={palette.outerFlame}
      />
      <Path
        d="M42 10 C47 17, 53 21, 51 29 C50 36, 46 39, 42 39 C38 39, 34 36, 33 29 C31 21, 37 17, 42 10 Z"
        fill={palette.midFlame}
      />
      <Path
        d="M42 17 C45 22, 48 26, 47 32 C46 36, 44 37, 42 37 C40 37, 38 36, 37 32 C36 26, 39 22, 42 17 Z"
        fill={palette.innerFlame}
      />
      <Ellipse
        cx={42}
        cy={41}
        rx={15.5}
        ry={14}
        fill={palette.head}
        stroke={palette.headStroke}
        strokeWidth={2}
      />
      <Circle cx={35.5} cy={40} r={4} fill="#FFFFFF" />
      <Circle cx={48.5} cy={40} r={4} fill="#FFFFFF" />
      <Circle cx={36.2} cy={40.2} r={2.2} fill="#1E1B18" />
      <Circle cx={49.2} cy={40.2} r={2.2} fill="#1E1B18" />
      <Path d="M36.5 46 Q42 52 47.5 46 Z" fill="#7A0E07" stroke="#FFFFFF" strokeWidth={1.2} />
      <Rect
        x={27}
        y={53}
        width={30}
        height={27}
        rx={13}
        fill={palette.body}
        stroke={palette.bodyStroke}
        strokeWidth={2}
      />
      <Ellipse cx={42} cy={65} rx={9.5} ry={9} fill={palette.belly} />
      <Rect x={27.5} y={69} width={29} height={5.5} rx={2.5} fill={palette.belt} />
      <Circle cx={42} cy={71.8} r={3.5} fill={palette.buckle} />
      <Path
        d="M28 60 Q18 55 15 47"
        stroke={palette.body}
        strokeWidth={6}
        strokeLinecap="round"
        fill="none"
      />
      <Path
        d="M56 60 Q66 55 69 47"
        stroke={palette.body}
        strokeWidth={6}
        strokeLinecap="round"
        fill="none"
      />
      <Rect x={22} y={87} width={14} height={7.5} rx={3.8} fill={palette.shoes} />
      <Rect x={48} y={87} width={14} height={7.5} rx={3.8} fill={palette.shoes} />
    </Svg>
  );
};
