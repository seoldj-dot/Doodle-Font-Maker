export interface Point {
  x: number;
  y: number;
}

export interface Stroke {
  points: Point[];
  w: number; // width
  tool: 'pen' | 'eraser';
}

export interface CharData {
  strokes: Stroke[];
  previewUrl?: string; // base64 image of the character
}

export type FontData = Record<string, CharData>;

export interface FontMeta {
  fontFamily: string;
  fileName: string;
}

export const CHARACTERS = [
  'A', 'B', 'C', 'D', 'E', 'F', 'G', 'H', 'I', 'J', 'K', 'L', 'M',
  'N', 'O', 'P', 'Q', 'R', 'S', 'T', 'U', 'V', 'W', 'X', 'Y', 'Z',
  '0', '1', '2', '3', '4', '5', '6', '7', '8', '9',
  '!', '@', '#', '$', '%', '^', '&', '*', '(', ')', '-', '_', '=', '+',
  '<', '>', ':', ';', '"', "'", '?', '/', '.', ',',
];

// Constants for Font Generation (from original logic)
export const CANVAS_SIZE = 300;
export const PADDING = 30;
export const EM = 1000;
export const UP_EM = 800;
export const DOWN_EM = -200;
export const MAX_FILE_STEP = 5.0;
export const CONTINUITY_FACTOR = 0.3;
