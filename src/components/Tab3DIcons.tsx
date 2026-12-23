import React from 'react';
import Svg, {
  Circle,
  Defs,
  Ellipse,
  LinearGradient,
  Path,
  Polygon,
  Rect,
  Stop,
} from 'react-native-svg';

interface Tab3DIconProps {
  route: 'Home' | 'League' | 'Shop' | 'Profile';
  focused: boolean;
  darkMode: boolean;
}

export const Tab3DIcon: React.FC<Tab3DIconProps> = ({ route, focused, darkMode }) => {
  const mutedMain = darkMode ? '#A78BFA' : '#7C3AED';
  const mutedDark = darkMode ? '#5B21B6' : '#5B21B6';
  const mutedLight = darkMode ? '#DDD6FE' : '#C4B5FD';

  if (route === 'Home') {
    const roofTop = focused ? '#FDE047' : mutedLight;
    const roofBot = focused ? '#EA580C' : mutedMain;
    const wallTop = focused ? '#FBBF24' : mutedMain;
    const wallBot = focused ? '#B45309' : mutedDark;
    return (
      <Svg width={28} height={28} viewBox="0 0 32 32">
        <Defs>
          <LinearGradient id="homeRoof" x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor={roofTop} />
            <Stop offset="1" stopColor={roofBot} />
          </LinearGradient>
          <LinearGradient id="homeWall" x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor={wallTop} />
            <Stop offset="1" stopColor={wallBot} />
          </LinearGradient>
        </Defs>
        {/* 3D shadow base */}
        <Ellipse cx={16} cy={28.2} rx={9.5} ry={2.2} fill="rgba(0,0,0,0.28)" />
        {/* House 3D body */}
        <Rect x={7} y={13} width={18} height={14} rx={3.5} fill="url(#homeWall)" />
        {/* Side bevel */}
        <Rect x={20.5} y={14} width={3.5} height={12} rx={1.5} fill="rgba(0,0,0,0.16)" />
        {/* Glowing doorway */}
        <Rect x={13} y={18.5} width={6} height={8.5} rx={2.5} fill={focused ? '#FFFBEB' : '#EDE9FE'} />
        {/* 3D roof */}
        <Path
          d="M3.5 14.5 L16 3.5 L28.5 14.5 C29.2 15.2 28.7 16.5 27.6 16.5 L4.4 16.5 C3.3 16.5 2.8 15.2 3.5 14.5 Z"
          fill="url(#homeRoof)"
        />
        {/* Roof highlight */}
        <Path d="M7.5 13 L16 5.5 L24.5 13" stroke="rgba(255,255,255,0.55)" strokeWidth={1.5} fill="none" strokeLinecap="round" />
      </Svg>
    );
  }

  if (route === 'League') {
    const cupTop = focused ? '#C084FC' : mutedLight;
    const cupBot = focused ? '#6D28D9' : mutedDark;
    const rim = focused ? '#FACC15' : mutedMain;
    return (
      <Svg width={28} height={28} viewBox="0 0 32 32">
        <Defs>
          <LinearGradient id="cupBody" x1="0" y1="0" x2="1" y2="1">
            <Stop offset="0" stopColor={cupTop} />
            <Stop offset="1" stopColor={cupBot} />
          </LinearGradient>
        </Defs>
        <Ellipse cx={16} cy={28.5} rx={8.5} ry={2} fill="rgba(0,0,0,0.28)" />
        {/* Handles */}
        <Path d="M8.5 8.5 C5 8.5 4.5 14 8.5 15.5" stroke={rim} strokeWidth={2.5} fill="none" strokeLinecap="round" />
        <Path d="M23.5 8.5 C27 8.5 27.5 14 23.5 15.5" stroke={rim} strokeWidth={2.5} fill="none" strokeLinecap="round" />
        {/* Stem & Pedestal */}
        <Rect x={14} y={19} width={4} height={5} fill={cupBot} />
        <Rect x={10} y={23.5} width={12} height={4} rx={1.8} fill={rim} />
        {/* 3D Cup */}
        <Path d="M8 6.5 H24 V13 C24 17.5 20.5 20.5 16 20.5 C11.5 20.5 8 17.5 8 13 Z" fill="url(#cupBody)" />
        <Rect x={7.5} y={5} width={17} height={3} rx={1.5} fill={rim} />
        {/* Star emblem */}
        <Polygon
          points="16,9.5 17.2,12 20,12.3 17.9,14.1 18.5,16.8 16,15.3 13.5,16.8 14.1,14.1 12,12.3 14.8,12"
          fill={focused ? '#FDE047' : '#FFFFFF'}
        />
      </Svg>
    );
  }

  if (route === 'Shop') {
    const basketTop = focused ? '#F472B6' : mutedLight;
    const basketBot = focused ? '#9333EA' : mutedDark;
    const frame = focused ? '#E9D5FF' : mutedMain;
    return (
      <Svg width={28} height={28} viewBox="0 0 32 32">
        <Defs>
          <LinearGradient id="cartFill" x1="0" y1="0" x2="1" y2="1">
            <Stop offset="0" stopColor={basketTop} />
            <Stop offset="1" stopColor={basketBot} />
          </LinearGradient>
        </Defs>
        <Ellipse cx={16.5} cy={28.5} rx={9} ry={2} fill="rgba(0,0,0,0.28)" />
        {/* Handle */}
        <Path d="M4 6.5 H8 L10.5 19.5 H24" stroke={frame} strokeWidth={2.5} fill="none" strokeLinecap="round" strokeLinejoin="round" />
        {/* 3D Basket */}
        <Path d="M8.8 10 H26.5 L24 19.5 H10.5 Z" fill="url(#cartFill)" />
        {/* Gloss stripe */}
        <Path d="M11 12.2 H24" stroke="rgba(255,255,255,0.45)" strokeWidth={1.6} strokeLinecap="round" />
        {/* 3D Wheels */}
        <Circle cx={12.5} cy={24.2} r={2.6} fill={focused ? '#FACC15' : mutedMain} />
        <Circle cx={12.5} cy={24.2} r={1} fill="#FFFFFF" />
        <Circle cx={22} cy={24.2} r={2.6} fill={focused ? '#FACC15' : mutedMain} />
        <Circle cx={22} cy={24.2} r={1} fill="#FFFFFF" />
      </Svg>
    );
  }

  // Profile
  const headTop = focused ? '#38BDF8' : mutedLight;
  const headBot = focused ? '#6366F1' : mutedDark;
  return (
    <Svg width={28} height={28} viewBox="0 0 32 32">
      <Defs>
        <LinearGradient id="avatarGrad" x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor={headTop} />
          <Stop offset="1" stopColor={headBot} />
        </LinearGradient>
      </Defs>
      <Ellipse cx={16} cy={28.5} rx={9} ry={2} fill="rgba(0,0,0,0.28)" />
      {/* 3D Shoulders */}
      <Path
        d="M6.5 26.5 C6.5 20.8 10.7 17.5 16 17.5 C21.3 17.5 25.5 20.8 25.5 26.5 Z"
        fill="url(#avatarGrad)"
      />
      {/* 3D Head */}
      <Circle cx={16} cy={10.5} r={5.6} fill="url(#avatarGrad)" />
      {/* Gloss highlight */}
      <Circle cx={14.2} cy={8.6} r={1.8} fill="rgba(255,255,255,0.45)" />
    </Svg>
  );
};
