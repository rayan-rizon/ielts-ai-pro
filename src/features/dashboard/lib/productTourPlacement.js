const GAP = 14;
const EDGE = 12;
const CARD_WIDTH = 330;

const clamp = (value, min, max) => Math.max(min, Math.min(value, max));

export const tourCardWidth = (viewportWidth) => Math.min(CARD_WIDTH, viewportWidth - EDGE * 2);

/**
 * Puts the card beside the highlighted element, on the first side where it
 * fits without covering it. When no side fits (a tall target on a short
 * screen), it goes to whichever end of the screen has more room.
 */
export function placeTourCard(rect, card, viewport) {
  const maxLeft = viewport.width - card.width - EDGE;
  const maxTop = viewport.height - card.height - EDGE;
  if (!rect) {
    return {
      left: clamp((viewport.width - card.width) / 2, EDGE, maxLeft),
      top: clamp((viewport.height - card.height) / 2, EDGE, maxTop),
    };
  }

  const besideTop = clamp(rect.top, EDGE, maxTop);
  const centredLeft = clamp(rect.left + rect.width / 2 - card.width / 2, EDGE, maxLeft);
  const options = [
    { left: rect.right + GAP, top: besideTop },
    { left: centredLeft, top: rect.bottom + GAP },
    { left: centredLeft, top: rect.top - GAP - card.height },
    { left: rect.left - GAP - card.width, top: besideTop },
  ];
  const fits = ({ left, top }) => left >= EDGE && left <= maxLeft && top >= EDGE && top <= maxTop;
  const roomBelow = viewport.height - rect.bottom;
  return options.find(fits) ?? { left: centredLeft, top: roomBelow >= rect.top ? maxTop : EDGE };
}
