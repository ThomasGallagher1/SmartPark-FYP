// constants.js – every fixed number and name the rules use, in one place.
// Change a value here and the website, backend and tests all follow.

// Time units in milliseconds, because JavaScript times are counted in milliseconds.
const MINUTE = 60 * 1000;
const HOUR = 60 * MINUTE;
export const TIME = {
  MINUTE,
  HOUR
};

// The four parking spaces in the demo car park, in order along the footpath.
export const SPACES = [
    {id: 'S1', position: '0'},
    {id: 'S2', position: '1'},
    {id: 'S3', position: '2'},
    {id: 'S4', position: '3'},
];

// Just the IDs ('S1'...'S4'), for when the rest of the space info isn't needed.
export const SPACE_IDS = SPACES.map(space => space.id);

// Opening hours: slots start from 08:00, and the last one ends at 19:00. Each slot is one hour.
export const OPEN_HOUR = 8;
export const CLOSE_HOUR = 19;
export const SLOT_MS = HOUR;

// Booking timings:
// HOLD_MS – how long a space is held while the student confirms (3 min)
// NO_SHOW_MS – how long after the start a booked car has to arrive before the space is released (15 min)
// TOLERANCE_MS – the unadvertised grace period around a booking, e.g. to leave after it ends (10 min)
export const HOLD_MS = 3 * MINUTE;
export const NO_SHOW_MS = 15 * MINUTE;
export const TOLERANCE_MS = 10 * MINUTE;

// Allowed plate length, after spaces and dashes are removed (Irish plates fit in 10).
export const PLATE_MIN_LENGTH = 1;
export const PLATE_MAX_LENGTH = 10;

// Below either value a camera read is too unsure to trust, so the space is flagged for review.
// Confidence is 0 to 1 from the plate reader; lux is the light level. Placeholders until the bench tests.
export const MIN_PLATE_CONFIDENCE = 0.6;
export const MIN_LUX = 20;

// The states a booking can be in.
export const BOOKING_STATUS = {
  HELD: 'held',
  CONFIRMED: 'confirmed',
  CANCELLED: 'cancelled'
};

// The seven states a space can show on the admin map.
export const MAP_STATE = {
  AVAILABLE: 'available',
  RESERVED: 'reserved',
  OCCUPIED: 'occupied',
  LEAVING: 'leaving',
  UNAUTHORIZED: 'unauthorized',
  FLAGGED: 'flagged',
  FAULT: 'fault',
};

// When a space could be in two states at once, the one earlier in this list wins.
// A fault comes first: if the camera can't be trusted, nothing else about the space can be.
export const MAP_STATE_PRIORITY = [
    MAP_STATE.FAULT,
    MAP_STATE.FLAGGED,
    MAP_STATE.UNAUTHORIZED,
    MAP_STATE.LEAVING,
    MAP_STATE.OCCUPIED,
    MAP_STATE.RESERVED,
    MAP_STATE.AVAILABLE
];