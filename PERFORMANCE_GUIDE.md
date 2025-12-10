# Performance Optimization Guide

## Applied Optimizations ✅

### 1. FlatList Optimizations
Added to all major lists:
```tsx
removeClippedSubviews={true}  // Unmount off-screen items
maxToRenderPerBatch={10}      // Limit items per render
windowSize={10}               // Render 10 screens worth
initialNumToRender={10}       // Initial batch size
```

Applied to:
- `feed.tsx` - Activity feed
- `index.tsx` - Duel carousel  
- `notifications.tsx` - Notification list
- `social.tsx` - Activity & leaderboard tabs

### 2. Image Optimizations
Using expo-image with:
- `cachePolicy="memory-disk"` - Dual-layer caching
- `transition={200}` - Smooth loading
- `recyclingKey={id}` - Better list recycling

### 3. Component Memoization
`React.memo()` applied to:
- `ActiveDuelCard`
- `CompletedDuelCard`
- `PendingInviteCard`
- `FeedItem`

### 4. Screen Transitions
```tsx
animation: 'fade',
animationDuration: 100  // Fast transitions
```

### 5. Bundle Analysis
```bash
npm run analyze  # Run bundle visualizer
```

## Performance Checklist

### ✅ Already Implemented
- [x] expo-image instead of React Native Image
- [x] Memory + disk caching for images
- [x] FlatList virtualization props
- [x] React.memo for list items
- [x] Fast screen transitions (100ms)
- [x] InteractionManager for deferred work
- [x] Skeleton loaders for perceived speed
- [x] Optimized Supabase query batching (RPC)

### 🔄 Monitor These
- [ ] Bundle size (run `npm run analyze`)
- [ ] Memory usage in long sessions
- [ ] Network waterfall in React DevTools

## Measuring Performance

### 1. React DevTools Profiler
```bash
npx react-devtools
```
Look for:
- Components re-rendering unnecessarily
- Slow render times (>16ms)
- Deep component trees

### 2. Expo Performance Monitor
In development:
1. Shake device → "Performance Monitor"
2. Watch FPS counter
3. Target: 60 FPS

### 3. Bundle Size
```bash
npm run analyze
```
Target: < 5MB JavaScript bundle

## Quick Wins If Needed

### If lists are slow:
```tsx
// Add getItemLayout for fixed-height items
getItemLayout={(data, index) => ({
  length: ITEM_HEIGHT,
  offset: ITEM_HEIGHT * index,
  index,
})}
```

### If images are slow:
```tsx
// Add placeholder for instant feedback
<Image
  placeholder={require('./placeholder.png')}
  placeholderContentFit="cover"
/>
```

### If startup is slow:
1. Defer non-critical initialization
2. Use `InteractionManager.runAfterInteractions()`
3. Lazy load heavy screens

## Bundle Size Targets

| Category | Target | Action if exceeded |
|----------|--------|-------------------|
| JavaScript | < 5MB | Code split, lazy load |
| Images | < 2MB | Compress, use WebP |
| Fonts | < 500KB | Subset fonts |
| Total | < 10MB | Review dependencies |

## Dependencies Review

Current dependencies are reasonable. Heavy ones to watch:
- `@supabase/supabase-js` - Required, tree-shakes well
- `date-fns` - Only import needed functions
- `lodash` - Import specific functions only

### Lodash Best Practice
```tsx
// ❌ Bad - imports entire library
import _ from 'lodash';

// ✅ Good - imports only what's needed
import debounce from 'lodash/debounce';
```

