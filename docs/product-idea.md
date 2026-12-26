> **An idea that was not built.** This plan describes an app that scans a real cube with the
> camera and explains the solution. Nothing of the camera part exists. It is kept as a
> starting point for anybody who wants to try.

# Rubik's Cube Solver App - Product Requirements Document

## Executive Summary

An interactive mobile/web application that helps users solve their physical Rubik's Cube by:
1. Scanning the cube's current state via camera
2. Generating step-by-step solving instructions
3. Guiding users through each move with visual feedback

**Target Users**: Beginners, kids, casual solvers who want to learn or solve their cube
**Core Value**: Turn frustration into achievement by making cube solving accessible to everyone

---

## User Stories

### Epic 1: Cube State Capture

#### US-1.1: Take Photo of Cube
**As a** user  
**I want to** take a photo of my Rubik's Cube  
**So that** the app can detect its current state

**Acceptance Criteria:**
- User can access device camera from the app
- App displays camera viewfinder with cube outline overlay
- User can capture photo with a button tap
- Photo is saved temporarily for processing
- Clear instructions shown: "Hold cube with white face up, green face forward"

**Technical Notes:**
- Support both front and back cameras
- Minimum resolution: 1280x720
- Image format: JPEG/PNG

---

#### US-1.2: Guide User Through 6 Faces
**As a** user  
**I want to** be guided to photograph all 6 faces of the cube  
**So that** the app captures the complete state

**Acceptance Criteria:**
- App shows which face to photograph next (e.g., "Now show the top face")
- Visual indicator shows which faces are captured (6 checkboxes)
- User can retake any face if needed
- Progress indicator: "Face 3 of 6"
- Clear rotation instructions between faces

**Technical Notes:**
- Face order: Front, Right, Back, Left, Top, Bottom
- Store 6 images temporarily

---

#### US-1.3: Detect Colors from Images
**As a** system  
**I want to** detect the color of each sticker from the photos  
**So that** I can reconstruct the cube state

**Acceptance Criteria:**
- Extract 9 sticker colors from each face image
- Handle varying lighting conditions
- Detect 6 colors: White, Yellow, Red, Orange, Blue, Green
- Show detected state to user for confirmation
- Accuracy: >95% color detection

**Technical Notes:**
- Use computer vision (OpenCV or similar)
- Color clustering algorithm
- Handle shadows and reflections

---

#### US-1.4: Validate Cube State
**As a** system  
**I want to** validate the detected cube state  
**So that** I ensure it's a valid, solvable configuration

**Acceptance Criteria:**
- Check that each color appears exactly 9 times
- Verify cube is physically possible (valid permutation)
- Show error if invalid: "This cube configuration is impossible. Please rescan."
- Allow user to manually correct misdetected colors

**Technical Notes:**
- Validate center pieces are fixed
- Check edge/corner piece validity
- Detect if cube is already solved

---

#### US-1.5: Manual State Entry (Alternative)
**As a** user  
**I want to** manually enter my cube state  
**So that** I can use the app without camera access

**Acceptance Criteria:**
- Interactive 3D cube visualization
- User can tap each sticker to change color
- Color picker with 6 colors
- Visual feedback for selected sticker
- Validate state before proceeding

**Technical Notes:**
- Fallback for camera issues
- Useful for testing
- 3D rendering library (Three.js for web)

---

### Epic 2: Solution Generation

#### US-2.1: Generate Solving Steps
**As a** system  
**I want to** generate step-by-step solving instructions  
**So that** users can solve their cube

**Acceptance Criteria:**
- Use heuristic solver to generate solution
- Solution completes in <1 second
- Generate 50-100 moves (typical for beginner method)
- Break solution into phases (white cross, white corners, etc.)
- Store solution for user session

**Technical Notes:**
- Use existing `solver_heuristic.py`
- Layer-by-layer (CFOP beginner method)
- Return move sequence: ["U", "R'", "F", ...]

---

#### US-2.2: Explain Solving Phases
**As a** user  
**I want to** understand what phase I'm working on  
**So that** I learn the solving method

**Acceptance Criteria:**
- Show current phase name: "Step 1: White Cross"
- Brief description: "Position white edge pieces to form a cross"
- Progress indicator: "Step 2 of 7"
- Estimated moves remaining in phase

**Technical Notes:**
- 7 phases: White cross, white corners, middle layer, yellow cross, yellow edges, yellow corners, final positioning
- Map moves to phases

---

### Epic 3: Interactive Guidance

#### US-3.1: Show Next Move
**As a** user  
**I want to** see the next move I need to make  
**So that** I can follow along step-by-step

**Acceptance Criteria:**
- Display move notation: "R" (Right clockwise)
- Show move description: "Turn right face clockwise"
- Animated 3D visualization of the move
- Highlight which face to turn
- Show arrow indicating rotation direction

**Technical Notes:**
- 3D cube visualization
- Animation duration: 0.5-1 second
- Standard notation: U, D, L, R, F, B (+ prime for counter-clockwise)

---

#### US-3.2: Confirm Move Completion
**As a** user  
**I want to** confirm when I've completed a move  
**So that** the app shows me the next move

**Acceptance Criteria:**
- "Done" button to advance to next move
- "Undo" button to go back one move
- Move counter: "Move 15 of 87"
- Option to replay move animation

**Technical Notes:**
- Track current move index
- Allow forward/backward navigation
- Persist progress in session

---

#### US-3.3: Visual Cube State Tracking
**As a** user  
**I want to** see a virtual cube that updates with each move  
**So that** I can verify I'm following correctly

**Acceptance Criteria:**
- 3D cube visualization shows current expected state
- Updates automatically when user confirms move
- User can rotate view to see all faces
- Matches physical cube if user follows correctly

**Technical Notes:**
- Real-time 3D rendering
- Smooth transitions between states
- Touch/mouse controls for rotation

---

#### US-3.4: Pause and Resume
**As a** user  
**I want to** pause and resume solving later  
**So that** I can take breaks

**Acceptance Criteria:**
- "Pause" button saves current progress
- User can close app and return later
- Resume shows current move and cube state
- Option to restart from beginning

**Technical Notes:**
- Save state to local storage
- Include: cube state, current move index, solution sequence

---

### Epic 4: Learning Features

#### US-4.1: Slow Mode with Explanations
**As a** beginner  
**I want to** see detailed explanations for each move  
**So that** I understand why I'm making it

**Acceptance Criteria:**
- Toggle "Learning Mode" on/off
- Shows purpose of current move: "This positions the white-red edge"
- Highlights affected pieces
- Slower animations (2-3 seconds)

**Technical Notes:**
- Pre-written explanations for common patterns
- Context-aware based on phase

---

#### US-4.2: Algorithm Patterns
**As a** user  
**I want to** see when I'm executing a common algorithm  
**So that** I can learn to recognize patterns

**Acceptance Criteria:**
- Detect algorithm sequences (e.g., "Sexy Move: R U R' U'")
- Show algorithm name and purpose
- Option to practice algorithm in isolation
- Save favorite algorithms

**Technical Notes:**
- Pattern matching on move sequences
- Library of common algorithms

---

#### US-4.3: Practice Mode
**As a** user  
**I want to** practice specific phases  
**So that** I can improve my skills

**Acceptance Criteria:**
- Select phase to practice (e.g., "White Cross")
- App generates random scrambles for that phase
- Timed practice with statistics
- Track improvement over time

**Technical Notes:**
- Generate partial scrambles
- Timer integration
- Local statistics storage

---

### Epic 5: User Experience

#### US-5.1: Onboarding Tutorial
**As a** first-time user  
**I want to** see a quick tutorial  
**So that** I understand how to use the app

**Acceptance Criteria:**
- 3-4 screen tutorial on first launch
- Explains: scanning, following moves, navigation
- Skip option available
- Can replay tutorial from settings

**Technical Notes:**
- Show once per install
- Animated screenshots/GIFs

---

#### US-5.2: Cube Notation Guide
**As a** user  
**I want to** access a notation reference  
**So that** I understand move symbols

**Acceptance Criteria:**
- Help button shows notation guide
- Explains: U, D, L, R, F, B
- Shows prime (') and double (2) notation
- Visual examples for each move

**Technical Notes:**
- Modal/overlay with reference
- Accessible from any screen

---

#### US-5.3: Error Recovery
**As a** user  
**I want to** recover if I make a wrong move  
**So that** I can continue solving

**Acceptance Criteria:**
- "I made a mistake" button
- Options: Undo last move, Rescan cube, Start over
- Clear instructions for each option
- No data loss

**Technical Notes:**
- Move history stack
- Rescan re-validates state

---

#### US-5.4: Accessibility
**As a** user with accessibility needs  
**I want to** use the app with assistive technologies  
**So that** I can solve my cube independently

**Acceptance Criteria:**
- Screen reader support for all buttons
- High contrast mode option
- Text-to-speech for move instructions
- Adjustable text size

**Technical Notes:**
- WCAG 2.1 AA compliance
- Semantic HTML/native controls
- Voice output option

---

### Epic 6: Social & Gamification

#### US-6.1: Share Solution
**As a** user  
**I want to** share my solving achievement  
**So that** I can celebrate with friends

**Acceptance Criteria:**
- "Share" button after solving
- Generate shareable image/video
- Include: solve time, move count, difficulty
- Share to social media or messaging apps

**Technical Notes:**
- Image generation with stats overlay
- Deep linking support

---

#### US-6.2: Solve Statistics
**As a** user  
**I want to** track my solving statistics  
**So that** I can see my progress

**Acceptance Criteria:**
- Total cubes solved
- Average solve time
- Best solve time
- Total moves made
- Graphs showing improvement

**Technical Notes:**
- Local database (SQLite/IndexedDB)
- Data visualization library

---

#### US-6.3: Achievements
**As a** user  
**I want to** earn achievements  
**So that** I stay motivated

**Acceptance Criteria:**
- Badges for milestones: "First Solve", "Speed Demon", "100 Solves"
- Visual badge collection
- Push notifications for new achievements
- Shareable badges

**Technical Notes:**
- Achievement system with triggers
- Badge artwork/icons

---

## Technical Architecture

### Frontend
- **Web**: React/Vue.js + Three.js (3D)
- **Mobile**: React Native or Flutter
- **Camera**: Native camera APIs or WebRTC

### Backend (Optional - can be fully client-side)
- **API**: REST or GraphQL
- **Database**: PostgreSQL (user accounts, stats)
- **Storage**: S3 for user images (if stored)

### Computer Vision
- **Library**: OpenCV.js (web) or OpenCV (mobile)
- **Processing**: Client-side or cloud (AWS Rekognition)

### Core Solver
- **Engine**: Python `solver_heuristic.py`
- **Integration**: 
  - Web: Compile to WebAssembly or REST API
  - Mobile: Native bridge or embedded Python

---

## MVP (Minimum Viable Product)

**Phase 1 - Core Functionality:**
1. US-1.1, 1.2, 1.3, 1.4: Cube scanning
2. US-2.1: Solution generation
3. US-3.1, 3.2, 3.3: Step-by-step guidance
4. US-5.1: Basic onboarding

**Phase 2 - Enhanced UX:**
5. US-3.4: Pause/resume
6. US-5.2: Notation guide
7. US-5.3: Error recovery
8. US-1.5: Manual entry

**Phase 3 - Learning & Social:**
9. US-4.1, 4.2: Learning features
10. US-6.1, 6.2: Sharing and stats

---

## Success Metrics

- **Engagement**: 70%+ users complete first solve
- **Accuracy**: 95%+ successful cube scans
- **Performance**: <1s solution generation
- **Retention**: 40%+ users return for 2nd solve
- **Satisfaction**: 4.5+ star rating

---

## Competitive Analysis

**Existing Apps:**
- ASolver: Good scanning, basic UI
- CubeX: Advanced features, complex for beginners
- Rubik's Official: Limited guidance

**Our Differentiator:**
- Best-in-class scanning accuracy
- Beginner-friendly step-by-step guidance
- Learning mode with explanations
- Clean, modern UI

---

## Future Enhancements

- AR overlay (point camera at cube, see moves overlaid)
- Multiplayer races
- Custom cube patterns/art
- Speed-solving timer and algorithms
- Support for other cube sizes (2x2, 4x4, etc.)
- Offline mode
- Multi-language support

---

## Development Roadmap

**Month 1-2**: MVP Phase 1 (scanning + solving)
**Month 3**: MVP Phase 2 (UX improvements)
**Month 4**: MVP Phase 3 (learning features)
**Month 5**: Beta testing and refinement
**Month 6**: Launch v1.0

---

## Appendix: Technical Specifications

### Image Processing Requirements
- Input: 6 images, 1280x720 minimum
- Output: 54 color values (6 faces × 9 stickers)
- Processing time: <2 seconds total
- Accuracy target: 95%+

### Solver Integration
- Input: 54-element state array
- Output: Move sequence (array of strings)
- Processing time: <1 second
- Solution length: 50-150 moves

### 3D Visualization
- Framework: Three.js (web) or SceneKit/ARKit (iOS) or Filament (Android)
- Rendering: 60 FPS minimum
- Interactions: Rotate, zoom, pan
- Animations: Smooth move transitions

---

**Document Version**: 1.0  
**Last Updated**: 2024  
**Status**: Ready for Development
