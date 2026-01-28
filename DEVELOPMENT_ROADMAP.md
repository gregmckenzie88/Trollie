# TROLLIE DEVELOPMENT ROADMAP

## Overview

This roadmap outlines the sequential development phases for Trollie, with clear dependencies and decision points. The focus is on achieving a Minimum Viable Product (MVP) that delivers core value while allowing for iterative enhancement.

---

## PHASE 0: Foundation & Architecture (Weeks 1-3)

**Goal**: Make critical technology decisions and establish architectural foundation before writing production code.

### Week 1: Technology Selection & Proof of Concept

**Critical Decisions Required:**

1. **UI Framework Selection**
   - Decision: Choose between React + shadcn/ui, Tauri UI, or Photon
   - Action: Build 3 small prototypes (2 days each) with:
     - Basic window with dark/light mode toggle
     - Simple task list rendering
     - Timer display component
   - Success criteria: Performance, bundle size, developer experience
   - **Recommendation**: React + shadcn/ui (most active community, best documentation)

2. **Voice Recognition Model**
   - Decision: Choose local speech-to-text model
   - Options to evaluate:
     - Whisper.cpp (OpenAI Whisper optimized for CPU)
     - Vosk (lightweight, fast)
     - Coqui STT (Mozilla DeepSpeech successor)
   - Test criteria: Accuracy, latency (<500ms), bundle size, CPU usage
   - Build simple prototype: Record audio → transcribe → detect commands
   - **Recommendation**: Whisper.cpp tiny or base model (best accuracy/size tradeoff)

3. **Text-to-Speech Engine**
   - Decision: Choose voice synthesis approach
   - Options to evaluate:
     - Coqui TTS (high quality, larger models)
     - Piper (fast, smaller models)
     - Web Speech API (native, but requires internet)
   - Test criteria: Voice quality, generation speed, bundle size
   - **Recommendation**: Piper (good quality, small footprint, fast)

4. **Data Storage**
   - Decision: SQLite vs JSON file storage
   - Considerations: Query complexity, data relationships, portability
   - **Recommendation**: SQLite with better-sqlite3 (allows for future analytics)

**Deliverables:**
- Technology selection document with rationale
- Proof-of-concept demos for each critical component
- Performance benchmarks and bundle size estimates

### Week 2: Architecture Design

**System Architecture Definition:**

1. **Application Structure**
   ```
   trollie/
   ├── src/
   │   ├── main/              # Electron main process
   │   │   ├── index.js       # Main entry point
   │   │   ├── audio/         # Audio engine management
   │   │   ├── voice/         # Voice recognition service
   │   │   └── db/            # Database layer
   │   ├── renderer/          # Electron renderer process (UI)
   │   │   ├── components/    # React components
   │   │   ├── hooks/         # Custom React hooks
   │   │   ├── store/         # State management
   │   │   └── assets/        # Audio files, images
   │   └── shared/            # Shared types, constants
   ├── models/                # Bundled AI models
   └── resources/             # App icons, installers
   ```

2. **Core Module Design**
   - **Task Manager**: CRUD operations, time tracking, state persistence
   - **Audio Engine**: Sound mixing, volume control, crossfading
   - **Voice Controller**: Wake word detection, command parsing, execution
   - **Timer Service**: Countdown logic, notifications, state transitions
   - **Visual Effects**: Screen overlay rendering, color management
   - **Buffer Manager**: Transition orchestration between tasks

3. **Data Models**
   ```typescript
   interface Task {
     id: string;
     title: string;
     estimatedMinutes: number;
     soundscape: SoundscapeType;
     completed: boolean;
     actualMinutes?: number;
   }

   interface Track {
     id: string;
     name: string;
     tasks: Task[];
     bufferDuration: number; // seconds
     createdAt: Date;
   }

   interface Session {
     id: string;
     trackId: string;
     startTime: Date;
     endTime?: Date;
     tasksCompleted: number;
   }
   ```

4. **IPC Communication Design**
   - Main process ↔ Renderer process message contracts
   - Voice command event flow
   - Audio state synchronization
   - Timer tick updates

**Deliverables:**
- Architecture diagram (system components and data flow)
- Data model schema
- IPC communication specification
- Module responsibility matrix

### Week 3: Development Environment Setup

1. **Project Initialization**
   - Electron + React + TypeScript boilerplate
   - ESLint, Prettier configuration
   - Build tooling (Webpack/Vite)
   - Testing framework setup (Jest, React Testing Library)

2. **Model Integration Setup**
   - Download and test selected models
   - Create model loading utilities
   - Optimize model bundle size
   - Test cold-start performance

3. **Audio Asset Collection**
   - Source or create initial soundscapes (5 minimum):
     - Brown noise
     - Ocean waves
     - Rain
     - Crackling fire
     - Ambient electronic
   - Normalize audio levels
   - Optimize file formats (OGG/MP3)

4. **CI/CD Pipeline**
   - GitHub Actions for automated builds
   - Automated testing on commit
   - macOS notarization setup (for future distribution)

**Deliverables:**
- Fully configured development environment
- Empty project scaffold with all dependencies
- Bundled and tested AI models
- Audio asset library (5 soundscapes minimum)

---

## PHASE 1: MVP Development (Weeks 4-10)

### Minimum Viable Product Definition

**MVP Scope - Core Experience:**

The MVP must deliver the essential "focus track" experience with the minimum feature set that provides genuine value:

**INCLUDED in MVP:**
- ✅ Create a single track with 3-5 tasks
- ✅ Set task name and estimated duration
- ✅ Start/stop/pause track playback
- ✅ Voice reminders (task name + time remaining) every 5 minutes
- ✅ One soundscape per task (select from 5 options)
- ✅ Basic screen edge visual effect (single color glow)
- ✅ Simple buffer transitions (3-second fade between tasks)
- ✅ Voice commands: "next track", "pause", "resume", "add 5 minutes"
- ✅ Manual track completion
- ✅ Basic task completion statistics
- ✅ Dark mode UI only
- ✅ Keyboard shortcuts for core functions

**EXCLUDED from MVP (Post-MVP):**
- ❌ Multiple saved tracks (MVP = one active track)
- ❌ Task templates
- ❌ Historical session analytics
- ❌ Light mode UI
- ❌ Customizable visual effects
- ❌ Custom soundscape uploads
- ❌ Advanced voice commands ("give me 2 more minutes")
- ❌ Session export/sharing
- ❌ Integrations with other apps

### Week 4-5: Core UI Development

**Priority 1: Task Management Interface**
- Task list component with add/remove/reorder
- Task edit form (name, duration, soundscape selector)
- Track control panel (play/pause/stop buttons)
- Current task display with countdown timer
- Basic responsive layout

**Priority 2: Visual Design System**
- Implement dark mode design tokens
- Typography and spacing system
- Component library (buttons, inputs, cards)
- Icon set selection

**Deliverables:**
- Functional task creation and management UI
- Static track playback controls (wired up in next phase)
- Design system documentation

### Week 6-7: Timer & Audio Engine

**Priority 1: Timer Service**
- Countdown timer with millisecond precision
- Pause/resume functionality
- Time remaining calculations
- Task completion detection
- Next task transition logic

**Priority 2: Audio Playback System**
- Soundscape loading and playback
- Volume control
- Audio mixing (ambient + voice simultaneously)
- Crossfade transitions between soundscapes
- Stop/pause all audio

**Priority 3: Screen Visual Effects**
- Overlay window creation (transparent, always-on-top)
- Edge glow rendering (CSS/Canvas)
- Color and intensity controls
- Show/hide on track start/stop

**Deliverables:**
- Working timer synchronized with UI
- Audio playback with 5 soundscapes
- Basic screen edge visual effect
- Integration test: Timer triggers audio transitions

### Week 8-9: Voice Integration

**Priority 1: Voice Command Recognition**
- Continuous microphone listening
- Wake word detection ("Okay Trollie", "Hey Trollie")
- Speech-to-text conversion
- Command parsing logic:
  - "next track" → skip to next task
  - "pause" → pause current timer
  - "resume" → resume timer
  - "add 5 minutes" → extend current task

**Priority 2: Text-to-Speech Reminders**
- Generate reminder phrases:
  - "You're working on [task name]"
  - "[X] minutes remaining"
  - "Your task is complete. Would you like to continue?"
- Schedule reminders (every 5 minutes)
- Buffer transition announcements

**Priority 3: Voice Feedback**
- Audio confirmation beeps for commands
- Error handling for unrecognized commands
- Visual indication when listening

**Deliverables:**
- Hands-free voice control for core functions
- Automated voice reminders during tasks
- Voice-guided buffer transitions

### Week 10: Integration, Polish & Testing

**Priority 1: End-to-End Integration**
- Complete user flow: Create track → Start → Voice control → Complete
- State persistence (save/load track on app restart)
- Error handling and edge cases
- Memory leak testing and optimization

**Priority 2: User Experience Polish**
- Loading states and transitions
- Keyboard shortcuts (Space = play/pause, Cmd+N = new task, etc.)
- Notification sounds for task completion
- Settings panel (voice volume, reminder frequency, effect intensity)

**Priority 3: Testing & Bug Fixes**
- Unit tests for critical functions
- Integration tests for user flows
- Manual testing checklist
- Performance optimization (CPU/memory usage)
- Audio glitch testing

**Deliverables:**
- Fully functional MVP
- Test coverage report
- Known issues log
- User testing guide

---

## PHASE 2: Private Beta (Weeks 11-14)

### Week 11: Beta Preparation

**Technical Prep:**
- Create macOS installer (DMG)
- App signing and notarization
- Crash reporting integration (Sentry or similar)
- Basic analytics (optional, privacy-respecting)
- Beta feedback form integration

**Documentation:**
- Quick start guide
- Voice command reference card
- Troubleshooting FAQ
- Privacy policy

**Deliverables:**
- Signed, installable beta build
- Beta tester onboarding materials

### Week 12-14: Beta Testing & Iteration

**Beta Distribution:**
- Recruit 50-100 beta testers (productivity communities, Twitter, personal network)
- Distribute via private download link
- Create feedback channels (Discord, email, in-app form)

**Data Collection:**
- Voice command success/failure rates
- Most used features
- Common crash points
- Feature requests
- Audio quality feedback

**Rapid Iteration:**
- Weekly bug fix releases
- Address critical usability issues
- Refine voice recognition accuracy
- Tune audio mixing and timing

**Deliverables:**
- Beta feedback report
- Prioritized post-MVP roadmap
- Improved MVP with beta learnings

---

## PHASE 3: MVP Enhancement (Weeks 15-18)

Based on beta feedback, implement highest-value improvements:

### Week 15-16: Core Feature Expansion

**Likely Priorities:**
- Multiple saved tracks (track library)
- Light mode UI
- Customizable reminder frequency
- Additional voice commands
- Visual effect customization options
- Keyboard shortcut customization

### Week 17-18: Quality of Life

**Polish & Refinement:**
- Onboarding tutorial for first-time users
- Improved error messages
- Performance optimizations
- Additional soundscapes (expand to 10)
- Export session data (CSV)
- Mini-mode (compact always-on-top window)

**Deliverables:**
- Enhanced product ready for public launch
- Updated documentation
- Marketing materials

---

## PHASE 4: Public Launch (Week 19+)

### Pre-Launch Checklist
- [ ] Website with product demo video
- [ ] App Store submission (if applicable)
- [ ] Press kit preparation
- [ ] Pricing finalization
- [ ] Payment integration (if subscription model)
- [ ] Customer support system
- [ ] Launch marketing plan execution

---

## Critical Path & Dependencies

```
Week 1-3: Foundation (BLOCKING - nothing can proceed without this)
    ↓
Week 4-5: UI Development (parallel with Week 6-7)
Week 6-7: Audio/Timer (parallel with Week 4-5)
    ↓
Week 8-9: Voice Integration (depends on Audio/Timer + UI)
    ↓
Week 10: Integration & Testing (depends on all above)
    ↓
Week 11-14: Beta Testing
    ↓
Week 15-18: Enhancement
    ↓
Week 19+: Launch
```

---

## Resource Requirements

### Team Composition
- **Lead Developer** (full-time): Architecture, Electron, voice integration
- **Frontend Developer** (full-time): React UI, visual effects
- **Audio Engineer** (part-time, Weeks 1-3, 6-7): Sound design, mixing, asset preparation
- **Designer** (part-time, Weeks 1-5): UI/UX design, branding

### Estimated Timeline
- **MVP Completion**: 10 weeks (aggressive), 14 weeks (comfortable)
- **Beta Testing**: 4 weeks
- **Enhancement & Launch Prep**: 4-6 weeks
- **Total to Public Launch**: 18-24 weeks (4.5-6 months)

---

## Risk Mitigation

### Technical Risks

**Risk**: Voice recognition accuracy insufficient in noisy environments  
**Mitigation**: Test multiple models in Week 1; implement noise cancellation; allow fallback to keyboard commands

**Risk**: App bundle size too large (>500MB)  
**Mitigation**: Model quantization; separate model downloads; progressive loading

**Risk**: Audio glitches or performance issues  
**Mitigation**: Extensive testing in Week 7; use battle-tested audio libraries; optimize buffer sizes

**Risk**: macOS permissions (microphone, accessibility)  
**Mitigation**: Clear permission request flow; documentation; fallback modes

### Market Risks

**Risk**: Low user adoption  
**Mitigation**: Strong beta feedback loop; iterate based on real usage; target specific communities (ADHD, developers)

**Risk**: Privacy concerns with voice data  
**Mitigation**: Emphasize 100% local processing; open-source voice components; transparent privacy policy

---

## Success Criteria by Phase

### MVP Success (End of Week 10)
- [ ] Can create and complete a 3-task track start to finish
- [ ] Voice commands work with >80% accuracy in quiet room
- [ ] No critical bugs or crashes during 30-minute session
- [ ] Audio plays smoothly without glitches
- [ ] App uses <300MB RAM during active session

### Beta Success (End of Week 14)
- [ ] 50+ active beta testers
- [ ] Average session length >20 minutes
- [ ] 70%+ of testers complete at least 3 sessions
- [ ] <5 critical bugs reported
- [ ] Positive qualitative feedback on core experience

### Launch Readiness (End of Week 18)
- [ ] All beta blockers resolved
- [ ] Professional UI/UX polish
- [ ] Comprehensive documentation
- [ ] Stable performance across macOS 12-14
- [ ] Marketing materials ready

---

## Post-MVP Roadmap (Future Phases)

**Phase 5**: Mobile Companion App (iOS)  
**Phase 6**: Windows/Linux Support  
**Phase 7**: Team Features & Analytics  
**Phase 8**: Integration Ecosystem (Todoist, Notion, etc.)  
**Phase 9**: Premium Soundscape Marketplace

---

**Document Version**: 1.0  
**Last Updated**: January 2026  
**Next Review**: End of Phase 0