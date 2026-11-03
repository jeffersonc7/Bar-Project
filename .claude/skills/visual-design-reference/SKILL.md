---
name: visual-design-reference
description: Extract visual design systems, UI patterns, animations, and interaction styles from reference websites and adapt them to existing applications without copying their business logic or functionality.
---

# Visual Design Reference Skill

## 1. Purpose

This skill defines how to use external websites and applications as visual design references for existing projects.

The goal is to extract the visual identity, interface patterns, animations, transitions, and interaction details of a reference application and adapt them to the actual requirements of the target project.

Core principle:

- The reference application determines HOW the interface looks and feels.
- The target project determines WHAT the application does and WHAT information it displays.

Never confuse visual inspiration with functional requirements.

## 2. Primary Visual Reference

Use Solvik by Code and Chill as the primary design inspiration.

References:

- Live demo: https://demo.codeandchill.store/solvik/#/overview
- Template: https://codeandchill.store/templates/solvik

Inspect the reference interface whenever browser access is available.

Study the following elements:

### Layout and Structure

- Sidebar design and navigation hierarchy.
- Top navigation bar.
- Main content positioning.
- Page margins and spacing.
- Grid systems and component alignment.
- Responsive layouts.

### Visual Identity

- Color palette.
- Backgrounds and surface layering.
- Typography and font hierarchy.
- Borders and rounded corners.
- Shadows and depth.
- Glassmorphism and transparency.
- Iconography.

### Interactions and Animations

- Sidebar expansion and collapse.
- Navigation transitions.
- Hover effects.
- Dropdown animations.
- Card interactions.
- Page transitions.
- Loading states.
- Micro-interactions.
- Scroll behavior.

### Components

- Cards and panels.
- Buttons.
- Navigation items.
- Tables.
- Charts.
- Filters.
- Search fields.
- Modals and dropdowns.

Do not assume that an element behaves in a particular way without inspecting it.

If the reference cannot be accessed, use available screenshots and clearly distinguish observed characteristics from design recommendations.

## 3. Adaptation to the Target Project

Before implementing anything, inspect the existing project.

Understand:

- Its purpose.
- Its users.
- Its business logic.
- Its existing modules.
- Its data structures.
- Its navigation requirements.
- Its charts and visualizations.
- Its existing functionality.
- Its technical architecture.

Use this information to determine which visual patterns from the reference are appropriate.

For example:

| Reference element | Adaptation principle |
|---|---|
| Sidebar | Preserve the visual style, but use the target project's modules. |
| Topbar | Preserve its visual language, but show relevant project actions. |
| KPI cards | Reuse the visual treatment for the project's actual indicators. |
| Charts | Preserve the visual aesthetics, but represent the target project's data. |
| Tables | Adapt the styling to the project's actual records and columns. |
| Animations | Reproduce the interaction quality where appropriate. |

Never reproduce the reference application's business modules simply because they exist in the original design.

## 4. Visual Consistency

Create a cohesive design system based on the reference.

Maintain consistency across:

- Colors.
- Typography.
- Spacing.
- Component dimensions.
- Border radii.
- Shadows.
- Icon styles.
- Animations.
- Interaction states.

Define reusable design tokens and shared components whenever appropriate.

Avoid implementing isolated visual styles for individual pages.

## 5. Animation and Interaction Quality

Pay special attention to the motion design of the reference.

Animations should feel intentional and polished.

Prioritize:

- Smooth transitions.
- Natural easing.
- Consistent animation durations.
- Subtle hover feedback.
- Responsive navigation interactions.
- Clear active and focus states.

Do not add animations merely for decoration.

Avoid excessive motion and respect accessibility preferences, including reduced-motion settings.

## 6. Technical Implementation

The existing project architecture takes priority.

Before making changes:

1. Inspect the repository.
2. Identify the framework and libraries.
3. Understand existing components.
4. Identify the styling system.
5. Understand routing and navigation.
6. Identify existing functionality that must remain unchanged.

Implementation rules:

- Do not replace the existing framework unnecessarily.
- Do not rewrite business logic to achieve visual changes.
- Do not introduce unnecessary dependencies.
- Reuse existing components where appropriate.
- Keep components modular.
- Separate presentation from business logic.
- Preserve API contracts and data structures.
- Do not introduce fake data into production features.
- Avoid duplicating styles and components.

## 7. Implementation Workflow

Follow this process:

### Phase 1 — Reference Analysis

Inspect the reference application and document its visual characteristics.

Identify the layout, colors, typography, components, and animations.

### Phase 2 — Target Project Analysis

Inspect the existing application and understand its actual requirements.

Identify which pages, components, and features need visual adaptation.

### Phase 3 — Design Mapping

Create a mapping between the reference design and the target application's requirements.

Determine which elements can be reused visually, which need adaptation, and which are irrelevant.

### Phase 4 — Design System

Establish consistent design tokens, shared components, and interaction patterns.

### Phase 5 — Implementation

Apply the new visual design to the existing project while preserving its functionality.

### Phase 6 — Validation

Verify visual consistency, responsiveness, accessibility, and existing application behavior.

## 8. Creative Direction

Do not interpret the reference as a rigid template.

Use it as a design language.

You are encouraged to make design decisions that improve the target application, provided they remain consistent with the reference's visual identity.

If a particular reference component does not make sense for the target project, adapt it or omit it.

Do not sacrifice usability or analytical clarity for visual similarity.

## 9. Final Principle

The objective is not to recreate another developer's application.

The objective is to transfer the quality of its visual design into a completely different application.

Borrow the aesthetics. Preserve the project's identity. Adapt the experience.
