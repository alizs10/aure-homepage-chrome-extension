---
description: Rules for scrollable containers using .glass / .glass-sm / .glass-overlay so content never overlaps the 1px glass rim border.
---

# Scrollable Glass Containers

The `@aure/ui` `.glass` and `.glass-sm` utilities render their 1px rim border via `::before` (`position: absolute; inset: 0; pointer-events: none;`) with no `z-index`. Any child with `z-*`, `position: sticky/relative`, or an opaque/translucent background (such as `bg-muted`, `hover:bg-muted`, or a sticky header gradient) will paint **on top of** the 1px glass rim if it reaches the container's outer edge.

## Required Pattern

Never put `glass` directly on a scroll container or flush against un-inset scrollable/sticky/hovered children. Instead, follow the `TabDetails` / `Suggestions` pattern:

1. **Outer shell**: `relative z-0 rounded-3xl flex flex-col overflow-hidden` (no `glass` on the shell itself).
2. **Dedicated glass backdrop layer** (first child):
   ```tsx
   <div
     aria-hidden="true"
     className="glass absolute inset-0 -z-10 rounded-[inherit] pointer-events-none"
   />
   ```
   (Add `glass-overlay` or use `glass-sm` as needed.)
3. **Inset scroll/content container**: give the scrollable child `m-[2px]` and a matching inner radius (`rounded-[calc(1.5rem-2px)]` for `rounded-3xl`, `rounded-[calc(1rem-2px)]` for `rounded-2xl`, etc.) along with `overflow-y-auto scrollbar-none`.
4. **Sticky headers inside the scroll container**: use the same matching inner top radius (e.g., `rounded-t-[calc(1.5rem-2px)]`), never `rounded-t-3xl`, so the scrolled header gradient stays strictly inside the 1px glass rim.

## Example

```tsx
<div className="relative z-0 rounded-3xl flex flex-col overflow-hidden">
  <div
    aria-hidden="true"
    className="glass glass-overlay absolute inset-0 -z-10 rounded-[inherit] pointer-events-none"
  />
  <div className="flex-1 min-h-0 m-[2px] flex flex-col overflow-y-auto scrollbar-none rounded-[calc(1.5rem-2px)]">
    <div className="sticky top-0 z-10 p-4 rounded-t-[calc(1.5rem-2px)]">
      ...
    </div>
    ...
  </div>
</div>
```
