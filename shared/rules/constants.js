const MINUTE = 60 * 1000;
const HOUR = 60 * MINUTE;
export const TIME = {
  MINUTE,
  HOUR
};

export const SPACES = [
    {id: 'S1', position: '0'},
    {id: 'S2', position: '1'},
    {id: 'S3', position: '2'},
    {id: 'S4', position: '3'},
];

export const SPACE_IDS = SPACES.map(space => space.id);

export const OPEN_HOUR = 8;
export const CLOSE_HOUR = 19;
export const SLOT_MS = HOUR;

export const HOLD_MS = 3 * MINUTE;
export const NO_SHOW_MS = 15 * MINUTE;
export const TOLERANCE_MS = 10 * MINUTE;

export const PLATE_MIN_LENGTH = 1;
export const PLATE_MAX_LENGTH = 10;