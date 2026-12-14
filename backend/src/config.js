// config.js – backend settings for the demo.
 
// The node whose readings drive the map. For now the Pi watches all four spaces.
export const ACTIVE_NODE_ID = 'pi1';
 
// A node counts as offline when nothing has arrived for its promised check-in time
// (next_report_s) plus this many extra seconds, measured on the backend's clock.
export const NODE_OFFLINE_ALLOWANCE_S = 15;