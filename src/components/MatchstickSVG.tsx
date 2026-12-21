import React from 'react';
import Svg, { Circle, Ellipse, G, Line, Rect } from 'react-native-svg';
import { useGame } from '../context/GameContext';
import { COLORS } from '../theme';
import { getMatchstickTheme } from '../utils/playBilling';

interface MatchstickSegmentProps {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  active: boolean;
  selected?: boolean;
  hinted?: boolean;
  thickness?: number;
}

/**
 * Renders a matchstick or empty ghost slot inside an SVG coordinate space.
 * Includes a subtle darker shadow edge (#B5843D), warm wood shaft (#D4A359),
 * and rounded red phosphorus head (#D93829).
 */
export const MatchstickSegment: React.FC<MatchstickSegmentProps> = ({
  x1,
  y1,
  x2,
  y2,
  active,
  selected = false,
  hinted = false,
  thickness = 7,
}) => {
  const { activeThemeId } = useGame();
  const stickTheme = getMatchstickTheme(activeThemeId);
  const dx = x2 - x1;
  const dy = y2 - y1;
  const length = Math.hypot(dx, dy);
  if (length === 0) return null;

  const angleDeg = (Math.atan2(dy, dx) * 180) / Math.PI;
  const inset = 5;
  const shaftLength = Math.max(8, length - inset * 2);
  const halfT = thickness / 2;

  if (!active) {
    return (
      <G transform={`translate(${x1}, ${y1}) rotate(${angleDeg})`}>
        {hinted && (
          <Rect
            x={inset - 3}
            y={-halfT - 4}
            width={shaftLength + 6}
            height={thickness + 8}
            rx={(thickness + 8) / 2}
            fill={COLORS.hintYellow}
            opacity={0.45}
          />
        )}
        <Rect
          x={inset}
          y={-halfT + 0.5}
          width={shaftLength}
          height={thickness - 1}
          rx={(thickness - 1) / 2}
          fill={hinted ? COLORS.hintYellow : COLORS.ghostSlot}
          stroke={hinted ? COLORS.hintYellowDark : COLORS.ghostSlotStroke}
          strokeWidth={1.2}
          strokeDasharray={hinted ? undefined : '4,3'}
          opacity={hinted ? 0.85 : 0.75}
        />
        <Circle
          cx={inset + 2}
          cy={0}
          r={halfT + 0.8}
          fill={hinted ? COLORS.hintYellow : COLORS.ghostSlot}
          opacity={hinted ? 0.9 : 0.75}
        />
      </G>
    );
  }

  return (
    <G transform={`translate(${x1}, ${y1}) rotate(${angleDeg})`}>
      {/* Selection or hint glow */}
      {(selected || hinted) && (
        <Rect
          x={inset - 4}
          y={-halfT - 4}
          width={shaftLength + 8}
          height={thickness + 8}
          rx={(thickness + 8) / 2}
          fill={COLORS.hintYellow}
          opacity={0.55}
        />
      )}

      {/* Subtle shadow edge underneath shaft */}
      <Rect
        x={inset + 3}
        y={-halfT + 1.8}
        width={shaftLength - 3}
        height={thickness}
        rx={halfT}
        fill={stickTheme.woodShadow}
      />

      {/* Main wooden shaft */}
      <Rect
        x={inset + 3}
        y={-halfT}
        width={shaftLength - 3}
        height={thickness - 1.2}
        rx={(thickness - 1.2) / 2}
        fill={stickTheme.wood}
      />

      {/* Rounded phosphorus head */}
      <Ellipse
        cx={inset + 4.5}
        cy={0}
        rx={halfT + 2.2}
        ry={halfT + 1.3}
        fill={stickTheme.tip}
      />
      {/* Subtle highlight on match head */}
      <Circle cx={inset + 3.5} cy={-1.2} r={1.4} fill={stickTheme.tipHighlight} />
    </G>
  );
};

interface InventoryMatchstickProps {
  used?: boolean;
  height?: number;
}

/**
 * Vertical matchstick icon for the bottom-left inventory dock.
 */
export const InventoryMatchstick: React.FC<InventoryMatchstickProps> = ({
  used = false,
  height = 46,
}) => {
  const { activeThemeId } = useGame();
  const stickTheme = getMatchstickTheme(activeThemeId);
  return (
    <Svg width={16} height={height} viewBox="0 0 16 46">
      {used ? (
        <G>
          <Line
            x1={8}
            y1={10}
            x2={8}
            y2={43}
            stroke={COLORS.ghostSlot}
            strokeWidth={5}
            strokeLinecap="round"
          />
          <Circle cx={8} cy={7} r={4.2} fill={COLORS.ghostSlot} />
        </G>
      ) : (
        <G>
          <Rect x={6.2} y={9} width={5} height={34} rx={2.5} fill={stickTheme.woodShadow} />
          <Rect x={5.5} y={8} width={4.6} height={34} rx={2.3} fill={stickTheme.wood} />
          <Ellipse cx={7.8} cy={6.5} rx={4} ry={5} fill={stickTheme.tip} />
          <Circle cx={6.8} cy={4.8} r={1.2} fill={stickTheme.tipHighlight} />
        </G>
      )}
    </Svg>
  );
};
