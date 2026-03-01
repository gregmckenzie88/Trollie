# TROLLIE PRODUCT BRIEF

## Executive Summary

Trollie is a macOS-native desktop application designed to combat digital distraction through immersive, audio-guided focus sessions. By combining time-boxed task management with ambient soundscapes, voice interaction, and subtle visual cues, Trollie creates a "track" that keeps users anchored to their commitments throughout the workday.

## Problem Statement

Modern knowledge workers face an epidemic of distraction. Internet-connected devices offer infinite rabbit holes—inflammatory content, social media notifications, stock tickers, messaging apps—that fragment attention and derail productivity. Even well-intentioned individuals find themselves off-task within minutes of starting focused work. Current productivity tools focus on task lists and timers but fail to create an immersive environment that actively prevents distraction drift.

## Solution Overview

Trollie reimagines productivity software as an audio-visual focus companion. Users create a "trolley" of sequential tasks with estimated durations, then "ride the track" through their workday. The application provides:

- **Persistent audio presence**: A pleasant voice periodically reminds users of their current task and remaining time
- **Ambient soundscapes**: Customizable background audio (brown noise, rain, waves, fire, electronic music) associated with each task
- **Visual anchoring**: Subtle screen edge effects that serve as a constant peripheral reminder of focus mode
- **Voice control**: Hands-free interaction to advance tracks, request time extensions, or pause without breaking flow
- **Intelligent transitions**: "Buffer" periods between tasks with wind-down audio that facilitates mental context switching

## Core Features

### Task Chain Management

- Create sequential task lists with time estimates
- Flexible track manipulation (reorder, add, remove)
- Task templates for recurring workflows

### Audio-Guided Focus

- Soft voice reminders at configurable intervals
- Time remaining announcements
- Completion prompts with extension options
- Early completion handling

### Ambient Sound Engine

- Per-task soundscape customization
- Library includes: brown noise, rain, ocean waves, crackling fire, ambient electronic music
- Volume and mixing controls

### Voice Command Interface

- "Okay Trollie, next track"
- "Okay Trollie, give me [X] more minutes"
- "Hey Trollie, pause the track"
- "Okay Trollie, resume"

### Visual Focus Mode

- Configurable screen edge effects (glow, color tint, gradient)
- Non-intrusive but persistent visual reminder
- Customizable intensity and style

### Buffer Transitions

- Automated wind-down periods between tasks
- Gradual audio fade-out/fade-in
- Next task preview announcement
- Configurable buffer duration (30 seconds - 5 minutes)

## Technology Stack

### Application Framework

- **Electron** - Cross-platform desktop framework (initial macOS focus, future Windows/Linux support)
- Native macOS integration for system-level features

### AI/ML Components

- **Hugging Face Models** (bundled locally):
  - Speech recognition for voice commands (Whisper or wav2vec 2.0)
  - Text-to-speech for voice reminders (Coqui TTS or similar)
- Fully offline operation - no cloud dependencies

### UI Framework

- **Open-source UI library** with dark/light mode support (candidates):
  - React + shadcn/ui
  - Tauri UI components
  - Photon (Electron-optimized)

### Audio Processing

- Web Audio API for sound mixing and effects
- Local audio file management for soundscapes

### Data Storage

- Local JSON/SQLite for task persistence
- No cloud sync in v1.0 (privacy-first approach)

### Voice Recognition

- Local speech-to-text processing
- Wake word detection for "Okay Trollie" / "Hey Trollie"

## Target Markets

### Primary Market Segments

**1. Knowledge Workers & Remote Professionals**

- Software developers, writers, designers, analysts
- Pain point: Context-switching and deep work maintenance
- Willingness to pay: Moderate to high

**2. Students & Academics**

- University students, graduate researchers, online learners
- Pain point: Procrastination and distraction during study sessions
- Willingness to pay: Low to moderate (consider educational pricing)

**3. Creative Professionals**

- Musicians, artists, content creators, video editors
- Pain point: Maintaining creative flow states
- Willingness to pay: Moderate

**4. ADHD/Neurodivergent Community**

- Individuals seeking executive function support
- Pain point: Task initiation and sustained attention
- Willingness to pay: Moderate (potential therapeutic value)

### Secondary Markets

**5. Freelancers & Consultants**

- Billable hour tracking with focus maintenance
- Time estimation improvement through historical data

**6. Corporate Teams** (Future B2B opportunity)

- Focus culture implementation
- Aggregated productivity insights (privacy-respecting)

## Rollout Strategy

### Phase 1: Private Beta (Months 1-2)

- Limited release to 50-100 early adopters
- Focus on macOS 12+ users
- Collect feedback on core voice interaction and audio experience
- Iterate on wake word reliability and soundscape quality

### Phase 2: Public Beta (Months 3-4)

- Expand to 1,000+ users via Product Hunt, Hacker News, Reddit (r/productivity)
- Implement analytics for feature usage (privacy-respecting)
- Build community feedback loop via Discord or dedicated forum
- Refine voice command accuracy based on diverse accents/environments

### Phase 3: V1.0 Launch (Month 5)

- Full public release on dedicated website
- Pricing model: $29 one-time purchase or $5/month subscription
- Marketing push: productivity YouTube channels, podcast sponsorships
- Press outreach to productivity and tech publications

### Phase 4: Expansion (Months 6-12)

- Windows and Linux support (leverage Electron's cross-platform nature)
- Mobile companion app (iOS) for task list sync
- Integration partnerships (Todoist, Notion, Linear)
- Premium soundscape packs from artists
- Team/organizational licensing

### Distribution Channels

- Direct download from website (primary)
- Mac App Store (future consideration - review guidelines for background audio)
- Homebrew cask for developer audience

## Success Metrics

- **Adoption**: 10,000 active users within 6 months of launch
- **Engagement**: Average 4+ focus sessions per user per week
- **Retention**: 60%+ monthly active user retention
- **Task completion**: 70%+ of started tracks completed
- **Voice command success rate**: 90%+ accurate recognition

## Competitive Differentiation

Unlike traditional Pomodoro timers or task managers, Trollie creates an **immersive focus environment** through multi-sensory engagement. The combination of voice interaction, ambient audio, and visual anchoring creates a unique "flow tunnel" that actively prevents distraction drift rather than simply tracking time.

---

**Status**: Concept Phase  
**Target Launch**: Q3 2026  
**Team Requirements**: 2-3 developers, 1 audio designer, 1 UI/UX designer
