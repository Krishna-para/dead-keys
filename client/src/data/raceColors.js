// One colour per racer (by the slot the server gives each player in a room), used everywhere in races:
// player cards, the live track, the podium. Bright enough for both environments.
export const RACER_COLORS = ['#3FD0E8', '#FFB547', '#FF5EA8', '#8BE36B'];
export const racerColor = (slot) => RACER_COLORS[(slot ?? 0) % RACER_COLORS.length];
