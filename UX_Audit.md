# Trollie — UX Audit & Improvement Recommendations

**Date**: 2026-03-03
**Scope**: Main application UI, app icon/logo, and product design brief (v0.1.0)

---

## 1. First Impressions

**What works well:** The UI has a clean, dark aesthetic that feels appropriate for a focus tool. The layout is uncluttered, and the left sidebar clearly separates track management from the main task editing area. The "Start Track" button is visually prominent and correctly draws the eye as the primary call to action. Overall the interface communicates "simple tool, not a bloated dashboard," which aligns with Trollie's stated personality.

**Where it falls short:** The interface currently reads as a basic task list rather than an immersive focus companion. There is very little in the visual design that hints at the product's core differentiators — ambient soundscapes, voice guidance, or the screen-edge glow. A first-time user looking at this screen would have no reason to believe this is anything other than a minimal to-do app with a timer.

---

## 2. Usability Findings

### 2.1 The soundscape selector lacks context

Each task row has a dropdown currently set to "None." There is no label, tooltip, or icon to indicate that this dropdown controls the ambient soundscape for that task. A new user has to click it to discover what it does. Since per-task soundscapes are a flagship feature, this deserves more visibility — consider an audio icon or waveform glyph next to the dropdown and a label on first use (e.g., "Soundscape") that can collapse to an icon once the user is familiar.

### 2.2 Time input is ambiguous

The numeric fields show values like "5" and "7" with the label "min" beside them, which is clear enough. However, the input affordance is minimal — there are no stepper arrows, no slider, and no indication of valid ranges. Users who work in longer blocks (60–90 min) may wonder whether such values are supported or whether Trollie is designed only for short bursts. Adding subtle stepper controls or supporting natural-language input ("1h 30m") would reduce friction.

### 2.3 No onboarding or empty-state guidance

The UI shows an existing track ("Top Priorities") with tasks already populated, but there is no indication of what a brand-new user would see. For a product whose core loop is "build a track → press play → ride it," the empty state is a critical first impression. Recommendations:

- When no tracks exist, show a welcoming empty state with a brief explanation of the track metaphor and a single "Create your first track" button.
- When a track is empty (no tasks), offer a prompt like "Add your first task to start building your track."

### 2.4 Session stats bar is hard to parse

The stats line ("1 session · 0 completed / 1 abandoned · Avg actual — vs estimated 22m") packs several data points into a single dense string. The em dash between "actual" and "vs estimated" creates confusion — it reads as if the actual time is missing. Recommendations:

- Break stats into discrete, labeled chips or small cards (e.g., "Sessions: 1", "Completed: 0", "Abandoned: 1", "Avg actual vs. est: — / 22m").
- Use color or iconography to distinguish positive metrics (completions) from negative ones (abandonments).

### 2.5 Drag handles lack discoverability

The six-dot drag handles on each task row are visually subtle. Users accustomed to other task apps may not immediately realize tasks can be reordered. Consider adding a brief drag animation or tooltip on first interaction.

### 2.6 No visible delete or edit affordance per task

There is no visible way to delete a task or edit it beyond clicking directly into the text field. A hover-revealed delete icon (trash can or "×") on each row would reduce uncertainty and prevent users from having to guess whether right-clicking or swiping is required.

### 2.7 Voice status bar could be more informative

The bottom bar shows "Voice ready" with a microphone icon and "^Space" shortcut hint — which is good. However, during an active session, this bar could do much more: display the currently playing soundscape, show a mini progress indicator for the active task, or surface the voice command vocabulary. This is prime real estate for reinforcing the "focus companion" identity.

---

## 3. Visual Hierarchy & Layout

### 3.1 The main content area feels sparse

With only four tasks visible, the lower two-thirds of the screen is empty dark space. While minimalism is on-brand, the emptiness can feel unfinished rather than intentional. Suggestions:

- Introduce a subtle illustration or ambient visual in the empty space that reinforces the track metaphor (e.g., a faint railroad track fading into the distance).
- Alternatively, surface session history or a motivational stat ("You've focused for 3h 20m this week") in the lower area when no active session is running.

### 3.2 Sidebar needs hierarchy

The sidebar lists tracks as plain text items with no metadata. As a user accumulates tracks, this list will become hard to scan. Adding secondary information — last used date, number of tasks, total estimated time — would help users find and manage their tracks. Consider grouping (e.g., "Recent" / "All Tracks") as the list grows.

### 3.3 Title bar branding is understated

The app name "Trollie" appears centered in the macOS title bar in a standard system font. This is functional but misses an opportunity to reinforce brand identity. Consider using the Trollie wordmark or a small icon+text lockup in the title bar area.

### 3.4 "Start Track" button could communicate more

The button is well-placed and prominent, which is correct. However, it could better communicate what's about to happen. Once a user has configured their track, showing the total estimated session time on or near the button ("Start Track · 22 min") would set expectations and reinforce the commitment metaphor.

---

## 4. Consistency & Design System

### 4.1 Color palette is monotone

The current interface is almost entirely dark gray and white. There is no accent color to anchor interactive elements, highlight the active track in the sidebar, or differentiate primary from secondary actions. Introducing a single warm accent color (in line with the brand's "warmth" and "calm" personality) — perhaps a soft amber or warm teal — would create visual anchors without disrupting the minimal aesthetic.

### 4.2 Typography lacks variation

All text appears to be rendered at roughly the same weight and size, with the exception of the track title. Introducing more deliberate typographic scale — a slightly larger task name, a lighter weight for metadata, a distinct style for the stats bar — would improve scannability and create a clearer reading order.

### 4.3 Interactive states are unclear

From the static screenshot, there is no indication of hover, focus, or active states on task rows, the sidebar items, or the soundscape dropdowns. Ensure all interactive elements have distinct hover (subtle background shift), focus (visible outline for keyboard users), and active (pressed) states.

---

## 5. Accessibility Concerns

### 5.1 Contrast ratios need verification

The light gray text on dark gray backgrounds (particularly the stats bar and "min" labels) appears to have low contrast. WCAG 2.1 AA requires a minimum contrast ratio of 4.5:1 for normal text. Audit all text elements with a contrast checker and increase lightness where needed.

### 5.2 Screen reader experience is unknown

The product description focuses heavily on audio and visual channels but does not mention screen reader compatibility. Ensure that all task rows, the sidebar, the stats bar, and the voice status indicator are properly labeled with ARIA attributes. The drag-to-reorder functionality must have a keyboard-accessible alternative.

### 5.3 Edge glow and photosensitivity

The screen-edge glow feature, while central to the product, could be problematic for users with photosensitivity or epilepsy — particularly at the "vivid" intensity setting. Ensure the glow uses slow, steady transitions rather than pulsing or flashing, and consider adding a note in settings about photosensitivity.

### 5.4 Voice reliance and hearing-impaired users

The product leans heavily on audio channels (soundscapes and voice reminders). For deaf or hard-of-hearing users, ensure that all voice announcements have a visual equivalent — for instance, a toast notification or on-screen text overlay showing the current task name and remaining time when a voice reminder fires.

---

## 6. Icon & Logo Review

The Trollie icon combines a bold "T" letterform with railroad tracks converging in perspective beneath it, set against a dark background. This effectively communicates the "track" metaphor and creates a strong, memorable silhouette.

**Strengths:** The icon is simple, distinctive, and works well at large sizes. The railroad track visual directly supports the product's central metaphor. The bold geometry gives it a confident feel.

**Improvements to consider:**

- **Small-size legibility.** At macOS dock and menu bar sizes (16–32px), the track lines converging beneath the "T" will likely collapse into a muddy shape. Test the icon at small sizes and consider a simplified alternate for the dock/menu bar that drops the track detail and retains just the "T" letterform.
- **Warmth.** The icon is stark black and white, which reads as bold and industrial rather than warm and friendly. The briefing document calls for a personality that is "warm, calm, and encouraging." Introducing a subtle color accent — even just a warm highlight on the track lines or a soft gradient behind the "T" — would better match the intended brand personality.
- **Lack of connection to audio/focus.** The icon communicates "track" but not "focus" or "sound." While not every attribute needs to be in the icon, consider whether a subtle audio wave element or glow effect could hint at the multi-sensory nature of the product without overcomplicating the design.

---

## 7. Alignment with Product Vision

The briefing document positions Trollie as a "focus companion" that creates an immersive, multi-sensory environment. The current UI delivers on "simple" and "minimal" but does not yet deliver on "immersive" or "companion." Several specific gaps:

### 7.1 The "in-session" experience is invisible

The screenshot shows the track editor, but there is no indication of what the UI looks like during an active focus session. This is arguably the most important screen in the entire product — it's where users spend the majority of their time. If the in-session view is just the same list with a timer counting down, the product will feel like a task list with audio. Consider designing a dedicated session view that foregrounds the current task, shows progress along the track, and visually communicates the ambient, immersive state the user is in.

### 7.2 The "track" metaphor is under-expressed

The word "track" is used throughout the UI (sidebar header says "TRACKS," the button says "Start Track"), but the visual language doesn't reinforce the metaphor. There are no railroad imagery, no sense of forward motion, no visual "journey" from start to finish. A progress bar styled as a track, or a visual sequence showing tasks as stops along a route, would make the metaphor tangible and give users a sense of where they are in their session.

### 7.3 Soundscape preview is missing

Users assign a soundscape to each task but have no way to preview what that soundscape sounds like before starting the track. A small play/preview button next to the soundscape dropdown would let users make informed choices and would also serve as a delightful moment of discovery for new users.

---

## 8. Prioritized Recommendations Summary

The following ranks improvements by expected impact on user experience:

| Priority | Recommendation | Rationale |
|----------|---------------|-----------|
| **P0** | Design a dedicated in-session view | The active focus session is the core product experience and currently has no visible design |
| **P0** | Add soundscape labels and preview capability | Flagship feature is hidden behind an unlabeled "None" dropdown |
| **P1** | Introduce a warm accent color | The monochrome palette doesn't convey the product's warm, companion-like personality |
| **P1** | Create an onboarding empty state | New users need to understand the track metaphor before they can use the product |
| **P1** | Show total session time on the Start button | Sets expectations and reinforces the commitment aspect of "riding the track" |
| **P1** | Provide visual equivalents for all voice announcements | Accessibility requirement for hearing-impaired users |
| **P2** | Improve stats bar readability | Dense stat string is hard to scan; break into discrete labeled elements |
| **P2** | Add delete/edit affordances on task rows | Reduces guesswork about how to manage tasks |
| **P2** | Reinforce the track metaphor visually | Progress visualization styled as a track/journey would make the metaphor tangible |
| **P2** | Test icon legibility at small sizes | Dock and menu bar rendering needs a simplified variant |
| **P3** | Add typographic variation and interactive states | Polish items that improve scannability and keyboard navigation |
| **P3** | Enrich the sidebar with track metadata | Helps as the track list grows over time |
| **P3** | Surface richer info in the voice status bar during sessions | Missed opportunity to reinforce companion identity |

---

*This audit is based on the static UI screenshot, icon, and product briefing document provided. A fuller audit would benefit from reviewing the in-session experience, the settings/preferences UI, and the onboarding flow once those are available.*
