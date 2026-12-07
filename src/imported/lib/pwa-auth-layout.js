// In a standalone phone window Chrome can retain a desktop layout viewport
// after a provider redirect. Do not use visualViewport.scale (pinch zoom).
export function authViewportScale({ standalone, touch, screenWidth, layoutWidth }) {
  return standalone && touch && screenWidth >= 280 && screenWidth <= 600
    && layoutWidth > screenWidth * 1.35 && layoutWidth <= screenWidth * 4
    ? layoutWidth / screenWidth : 1;
}
