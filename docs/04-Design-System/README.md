# Design-system mapping

[Canonical library](https://www.figma.com/design/bnHMWyz1fUtDQ3hZLlS80w/Medlink-Final?node-id=9009-6733). The three MedLink foundation collections contain 40 primitives, 28 colors and 21 dimensions. Use named CSS properties for primitives and semantic aliases, select Light/Dark values at the theme root and expose semantic properties through Tailwind. Preserve aliases to support theme switching. Typography reference from brief: Inter. Verify per-frame bindings during implementation.

| Set | Variants |
|---|---|
| [MedLink / Button](https://www.figma.com/design/bnHMWyz1fUtDQ3hZLlS80w/Medlink-Final?node-id=9009-6734) | Style=Primary, State=Default, Style=Primary, State=Hover, Style=Primary, State=Pressed, Style=Primary, State=Disabled, Style=Secondary, State=Default, Style=Secondary, State=Hover, Style=Secondary, State=Pressed, Style=Secondary, State=Disabled, Style=Danger, State=Default, Style=Danger, State=Hover, Style=Danger, State=Pressed, Style=Danger, State=Disabled |
| [MedLink / Input](https://www.figma.com/design/bnHMWyz1fUtDQ3hZLlS80w/Medlink-Final?node-id=9009-6759) | State=Default, State=Focused, State=Filled, State=Error, State=Disabled |
| [MedLink / Status Badge](https://www.figma.com/design/bnHMWyz1fUtDQ3hZLlS80w/Medlink-Final?node-id=9009-6785) | Status=Low, Status=Medium, Status=High, Status=Info |
| [MedLink / Choice](https://www.figma.com/design/bnHMWyz1fUtDQ3hZLlS80w/Medlink-Final?node-id=9009-6794) | State=Default, State=Selected, State=Disabled |
| [MedLink / Step](https://www.figma.com/design/bnHMWyz1fUtDQ3hZLlS80w/Medlink-Final?node-id=9009-6801) | State=Upcoming, State=Current, State=Completed |
| [MedLink / Toggle](https://www.figma.com/design/bnHMWyz1fUtDQ3hZLlS80w/Medlink-Final?node-id=9009-6814) | State=Off, State=On |
| [MedLink / Progress](https://www.figma.com/design/bnHMWyz1fUtDQ3hZLlS80w/Medlink-Final?node-id=9009-6823) | Progress=0, Progress=25, Progress=50, Progress=75, Progress=100 |
| [MedLink / Alert](https://www.figma.com/design/bnHMWyz1fUtDQ3hZLlS80w/Medlink-Final?node-id=9009-6844) | Tone=Info, Tone=Success, Tone=Warning, Tone=Danger |
| [MedLink / Medical Card](https://www.figma.com/design/bnHMWyz1fUtDQ3hZLlS80w/Medlink-Final?node-id=9009-6857) | Type=Medical, Type=Emergency, Type=Assessment |
| [MedLink / Dialog](https://www.figma.com/design/bnHMWyz1fUtDQ3hZLlS80w/Medlink-Final?node-id=9009-6875) | State=Confirmation, State=Success, State=Error |
| [MedLink / Report Upload](https://www.figma.com/design/bnHMWyz1fUtDQ3hZLlS80w/Medlink-Final?node-id=9009-6900) | State=Empty, State=Uploaded, State=Error |

| Variable | Mode values or aliases |
|---|---|
| hex/EFF5FD | Value = #eff5fdff |
| hex/101B2C | Value = #101b2cff |
| color/bg/page | Light = hex/EFF5FD · Dark = hex/101B2C |
| hex/FFFFFF | Value = #ffffffff |
| hex/19283C | Value = #19283cff |
| color/bg/surface | Light = hex/FFFFFF · Dark = hex/19283C |
| hex/E7F0FD | Value = #e7f0fdff |
| hex/233D5B | Value = #233d5bff |
| color/bg/subtle | Light = hex/E7F0FD · Dark = hex/233D5B |
| hex/F8FAFE | Value = #f8fafeff |
| color/bg/input | Light = hex/F8FAFE · Dark = hex/19283C |
| hex/E4F0FF | Value = #e4f0ffff |
| color/bg/selected | Light = hex/E4F0FF · Dark = hex/233D5B |
| hex/132D50 | Value = #132d50ff |
| hex/EEF4FF | Value = #eef4ffff |
| color/text/primary | Light = hex/132D50 · Dark = hex/EEF4FF |
| hex/4E6688 | Value = #4e6688ff |
| hex/A9BBD1 | Value = #a9bbd1ff |
| color/text/secondary | Light = hex/4E6688 · Dark = hex/A9BBD1 |
| hex/0A62C6 | Value = #0a62c6ff |
| hex/78B5FF | Value = #78b5ffff |
| color/text/accent | Light = hex/0A62C6 · Dark = hex/78B5FF |
| color/text/on-primary | Light = hex/FFFFFF · Dark = hex/FFFFFF |
| hex/C8D8F2 | Value = #c8d8f2ff |
| hex/405772 | Value = #405772ff |
| color/border/default | Light = hex/C8D8F2 · Dark = hex/405772 |
| hex/0864DB | Value = #0864dbff |
| color/border/focus | Light = hex/0864DB · Dark = hex/78B5FF |
| hex/1260C8 | Value = #1260c8ff |
| color/action/primary | Light = hex/0A62C6 · Dark = hex/1260C8 |
| hex/0755BD | Value = #0755bdff |
| hex/175FCA | Value = #175fcaff |
| color/action/hover | Light = hex/0755BD · Dark = hex/175FCA |
| hex/0053A5 | Value = #0053a5ff |
| hex/174680 | Value = #174680ff |
| color/action/pressed | Light = hex/0053A5 · Dark = hex/174680 |
| hex/D7E6FB | Value = #d7e6fbff |
| hex/2C405A | Value = #2c405aff |
| color/action/disabled | Light = hex/D7E6FB · Dark = hex/2C405A |
| color/text/disabled | Light = hex/4E6688 · Dark = hex/A9BBD1 |
| hex/E5F5EC | Value = #e5f5ecff |
| hex/193C34 | Value = #193c34ff |
| color/status/success/bg | Light = hex/E5F5EC · Dark = hex/193C34 |
| hex/186A48 | Value = #186a48ff |
| hex/7CE1B1 | Value = #7ce1b1ff |
| color/status/success/text | Light = hex/186A48 · Dark = hex/7CE1B1 |
| hex/FFF3D9 | Value = #fff3d9ff |
| hex/403320 | Value = #403320ff |
| color/status/warning/bg | Light = hex/FFF3D9 · Dark = hex/403320 |
| hex/79520B | Value = #79520bff |
| hex/F8D181 | Value = #f8d181ff |
| color/status/warning/text | Light = hex/79520B · Dark = hex/F8D181 |
| hex/FDE9EC | Value = #fde9ecff |
| hex/402331 | Value = #402331ff |
| color/status/danger/bg | Light = hex/FDE9EC · Dark = hex/402331 |
| hex/B42330 | Value = #b42330ff |
| hex/FF9CAA | Value = #ff9caaff |
| color/status/danger/text | Light = hex/B42330 · Dark = hex/FF9CAA |
| color/status/info/bg | Light = hex/E4F0FF · Dark = hex/233D5B |
| color/status/info/text | Light = hex/0864DB · Dark = hex/78B5FF |
| hex/ACCAFF | Value = #accaffff |
| hex/354B66 | Value = #354b66ff |
| color/progress/track | Light = hex/ACCAFF · Dark = hex/354B66 |
| hex/0480D9 | Value = #0480d9ff |
| color/progress/fill | Light = hex/0480D9 · Dark = hex/1260C8 |
| color/brand/blue | Light = hex/0864DB · Dark = hex/0864DB |
| hex/279EEC | Value = #279eecff |
| color/brand/cyan | Light = hex/279EEC · Dark = hex/279EEC |
| spacing/0 | Value = 0 |
| spacing/4 | Value = 4 |
| spacing/8 | Value = 8 |
| spacing/10 | Value = 10 |
| spacing/12 | Value = 12 |
| spacing/16 | Value = 16 |
| spacing/20 | Value = 20 |
| spacing/24 | Value = 24 |
| spacing/32 | Value = 32 |
| spacing/40 | Value = 40 |
| spacing/48 | Value = 48 |
| radius/none | Value = 0 |
| radius/input | Value = 10 |
| radius/sm | Value = 12 |
| radius/md | Value = 16 |
| radius/lg | Value = 20 |
| radius/xl | Value = 24 |
| radius/pill | Value = 99999 |
| size/control | Value = 44 |
| size/touch | Value = 48 |
| size/icon | Value = 24 |

## Product design working rules · 2026-12-10

- Figma "Medlink-Final" is the foundation, not the ceiling. Improve layout, hierarchy, components and states when that is demonstrably better, and record significant deviations with rationale.
- Keep one cohesive design system: reuse tokens and components, and let the strongest existing pattern win. Avoid template-like UI, excessive cards, gradients, clutter and motion.
- Always distinguish private, unsaved, published, outdated and unavailable information.
- Never weaken security, privacy, consent, medical accuracy or accessibility.
- No changes to medical logic, AI behavior, backend contracts, auth or sharing permissions without approval.
- Mandatory visual QA before a phase is complete: real browser; widths 320, 402, 768, 1024 and 1440 px; reduced and normal motion; keyboard; contrast, including WCAG 1.4.11 non-text at 3:1 or higher; loading, empty, error, saving and success states; screenshots.
- Independent design and engineering review returns APPROVED, CHANGES REQUIRED or BLOCKED. Passing tests are not sufficient.
- Phase 2 emergency screens use design-system tokens: text #132d50 and #4e6688, action #0a62c6, subtle #e7f0fd, off-switch track #73869f. They keep the owner-chosen IBM Plex font.
