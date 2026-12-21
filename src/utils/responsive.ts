import { useWindowDimensions } from 'react-native';

export interface ResponsiveMetrics {
  width: number;
  height: number;
  /** Folded cover screens, iPhone SE, or very short viewports */
  isCoverOrCompact: boolean;
  /** Standard narrow phones (< 390px) */
  isNarrow: boolean;
  /** Tablets or unfolded foldables (>= 600px) */
  isTabletOrUnfolded: boolean;
  /** Max centered container width */
  maxContainerWidth: number;
  /** Recommended horizontal page padding */
  pagePadding: number;
}

export function useResponsive(): ResponsiveMetrics {
  const { width, height } = useWindowDimensions();
  const isCoverOrCompact = width < 360 || height < 660;
  const isNarrow = width < 390;
  const isTabletOrUnfolded = width >= 600;
  const maxContainerWidth = width >= 768 ? 720 : 620;
  const pagePadding = isCoverOrCompact ? 12 : isTabletOrUnfolded ? 22 : 16;

  return {
    width,
    height,
    isCoverOrCompact,
    isNarrow,
    isTabletOrUnfolded,
    maxContainerWidth,
    pagePadding,
  };
}
