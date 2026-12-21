export type PuzzleType = 'add' | 'move' | 'remove';

export type SlotState = 'active' | 'empty';

export type GameMode =
  | 'matchstick'
  | 'math'
  | 'riddle'
  | 'block'
  | 'memory'
  | 'word'
  | 'crush'
  | 'jigsaw'
  | 'spark'
  | 'fireleap';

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
  MathPuzzle: { level?: number; stageId?: number } | undefined;
  RiddlePuzzle: { level?: number; stageId?: number } | undefined;
  BlockPuzzle: { level?: number; stageId?: number } | undefined;
  MemoryPuzzle: { level?: number; stageId?: number } | undefined;
  WordPuzzle: { level?: number; stageId?: number } | undefined;
  CrushPuzzle: { level?: number; stageId?: number } | undefined;
  JigsawPuzzle: { level?: number; stageId?: number } | undefined;
  SparkPuzzle: { level?: number; stageId?: number } | undefined;
  FireLeapPuzzle: { level?: number; stageId?: number } | undefined;
  PrivacyPolicy: undefined;
  TermsOfUse: undefined;
  PrivacyChoices: undefined;
  About: undefined;
  Profile: { initialTab?: 'login' | 'register' } | undefined;
  Settings: undefined;
  LeagueDetail: { filter: 'all' | GameMode };
  ShopDetail: { category: 'avatars' | 'themes' | 'sparkpersons' | 'hints' | GameMode };
};
