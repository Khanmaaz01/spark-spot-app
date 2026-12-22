export type PuzzleType = 'add' | 'move' | 'remove';

export type SlotState = 'active' | 'empty';

export type GameMode =
  | 'matchstick'
  | 'spark'
  | 'fireleap'
  | 'sparkjump'
  | 'sparkpattern'
  | 'sparkreflex';

export interface MatchstickSlot {
  id: string;
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  initialState: SlotState;
}

export interface StageConfig {
  id: number;
  level: number;
  instruction: string;
  type: PuzzleType;
  actionLimit: number;
  viewBox: {
    width: number;
    height: number;
  };
  slots: MatchstickSlot[];
  /**
   * Each inner array is a complete valid set of active slot IDs.
   * Supporting multiple arrays allows multiple valid solutions per puzzle.
   */
  solutions: string[][];
}

export type MainTabParamList = {
  Home: undefined;
  League: undefined;
  Shop: undefined;
  Profile: undefined;
};

export type RootStackParamList = {
  MainTabs: undefined;
  StageSelect: {
    mode?: GameMode;
    level: number;
    autoAdvance?: {
      fromStage: number;
      nextLevel: number;
      nextStage: number;
    };
  };
  Gameplay: { level: number; stageId: number };
  SparkPuzzle: { level?: number; stageId?: number } | undefined;
  FireLeapPuzzle: { level?: number; stageId?: number } | undefined;
  SparkJumpPuzzle: { level?: number; stageId?: number } | undefined;
  SparkPatternPuzzle: { level?: number; stageId?: number } | undefined;
  SparkReflexPuzzle: { level?: number; stageId?: number } | undefined;
  PrivacyPolicy: undefined;
  TermsOfUse: undefined;
  PrivacyChoices: undefined;
  About: undefined;
  Profile: { initialTab?: 'login' | 'register' } | undefined;
  Settings: undefined;
  LeagueDetail: { filter: 'all' | GameMode };
  ShopDetail: { category: 'avatars' | 'themes' | 'sparkpersons' | 'hints' | GameMode };
};
