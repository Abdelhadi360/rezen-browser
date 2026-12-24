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
- Added Wikipedia, Perplexity, ChatGPT, Startpage, Brave Search, Ecosia, and Yahoo as selectable default search engines in Settings.
- Added a dotted, draggable color picker with one to three linked color points that control the mesh gradient; picker position is retained when reopening the editor, and mesh settings persist across sessions.
- Combined the reduced solid-color and mesh quick picks into one unlabeled row, with solid colors first, and retained adjustable Skia grain.
- Refined the recent tabs, new search, and Settings controls, including compact side buttons and a wider pill-shaped new-search button.
- Centered the New Tab plus button and removed any remaining offset from the bottom-bar layout.

### Browser interactions
- Restored pinch-to-recent-tabs gestures on websites while keeping the new-tab page gesture-free.
- Reworked Recent Tabs into a cleaner card overview with smaller borderless previews, no tab titles or close-all control, and a smooth bottom fade for the remaining new-search button.
- Made the Recent Tabs plus button directly open the search bottom sheet and made that sheet keyboard-ready from both new-tab and overview surfaces.
- Fixed the Recent Tabs plus button response and ensured it is reliably touchable over the overview footer.
- Added the stacked recent-tabs button to the right side of the website address bar.
- Rebuilt the three-dots bottom sheet with the address and copy action, page zoom, desktop-site mode, default-browser opening, and navigation controls.
- Added a right-side nested Site Settings sheet for website appearance controls, with a dedicated back action and no forced close button.
- Removed the address-bar lens icon and replaced the address-bar tabs control with the compact stacked tabs button.
- Fixed address-bar loading state cleanup and matched address-bar colors to the themed app surface or current webpage surface.
- Added an About Font sheet that shows available font styles immediately and dismisses text-selection handles while open.
- Added a Settings action for choosing Rezen as the default Android browser, with platform-specific guidance elsewhere.
- Changed the address bar to morph quickly between its full bar, domain capsule, and edge orb; the orb fades during page scrolling and returns when scrolling stops.
- Kept the configured native splash visible until startup storage, onboarding imagery, and the Vollkorn font are ready.

### Performance and appearance
- Restored full-resolution, high-quality tab preview captures while storing thumbnails as image files instead of base64 tab-state data.
- Scoped app theme tint and Skia grain to browser-owned backgrounds and controls, leaving webpage content and tab preview images unaffected.
- Reduced unnecessary Recent Tabs scroll updates and stabilized address-bar animation transitions.

### Fixes
- Moved the onboarding and default-browser actions into the About table in Settings, removed the separate Getting Started section, and grouped the status-bar switch with Appearance options.
- Made the Recent Tabs search sheet open with an empty address field and open submitted searches in a new tab instead of changing the tab behind it.
- Fixed Recent Tabs card stacking so z-order remains tied to tab position, with smooth left-card spacing that stays stable while scrolling.
- Removed the Android monochrome launcher icon layer so themed-icon settings continue to show Rezen's regular app icon.
- Prevented page overscroll pull at the top and bottom, refined light-mode address-bar contrast, and removed the address bar's outline.
- Made the address-bar orb fully visible, draggable along screen edges, and persistent at its last position, with eased expansion and collapse.
- Extended blur behind bottom-sheet grabbers and added eased press-and-dim feedback to selection controls and About actions while preserving row corner shapes.
