# Rezen Browser Releases

## 0.3.0 Alpha

### Onboarding
- Added a multi-step feature onboarding flow covering web search, link previews, split view, and setting Rezen as the default browser.
- Added a smooth slide transition between the welcome screen and feature steps.
- Added Android system-back behavior: return to the welcome screen from the first step, or move to the previous step from later steps.
- Added smoothly changing footer tints, a denser decorative wave, and a compact footer with centered page indicators.
- Updated onboarding actions to use HeroUI Native buttons and added a Skip action on the final step.
- Kept Vollkorn for prominent brand and heading text while using the normal font for supporting copy and button labels.

### Browser appearance
- Added persistent System, Light, and Dark appearance options, with System selected by default.
- Updated browser chrome, tab overview, settings, and browser panels to follow the selected appearance.
- Kept the panel Blur option marked Experimental while extending blur styling to additional browser popovers.
- Made Settings edge-to-edge through the system navigation area, with a solid header in Normal mode and a blurred header in Blur mode.
- Added app version, About, and GitHub feedback links to Settings.

### New tab
- Extracted the long-press background editor into a dedicated component.
- Added a dotted, draggable color picker with one to three linked color points that control the mesh gradient; picker position is retained when reopening the editor, and mesh settings persist across sessions.
- Combined the reduced solid-color and mesh quick picks into one unlabeled row, with solid colors first, and retained adjustable Skia grain.
- Refined the recent tabs, new search, and Settings controls, including compact side buttons and a wider pill-shaped new-search button.

### Browser interactions
- Added an About Font sheet that shows available font styles immediately and dismisses text-selection handles while open.
- Added a Settings action for choosing Rezen as the default Android browser, with platform-specific guidance elsewhere.
- Changed the address bar to morph quickly between its full bar, domain capsule, and edge orb; the orb fades during page scrolling and returns when scrolling stops.
- Kept the configured native splash visible until startup storage, onboarding imagery, and the Vollkorn font are ready.

### Performance and appearance
- Restored full-resolution, high-quality tab preview captures while storing thumbnails as image files instead of base64 tab-state data.
- Scoped app theme tint and Skia grain to browser-owned backgrounds and controls, leaving webpage content and tab preview images unaffected.
- Reduced unnecessary Recent Tabs scroll updates and stabilized address-bar animation transitions.
