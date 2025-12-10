# Index.tsx Refactoring Guide

## Components Created

These components have been extracted and are ready to use. Migrate incrementally by replacing inline code with component imports.

### 1. `components/ActiveDuelCard.tsx`
**Replaces:** `renderActiveDuel` function (lines 792-999)

```tsx
import ActiveDuelCard, { DuelWithCounts, CARD_HEIGHT } from '../../components/ActiveDuelCard';

// In FlatList:
<FlatList
  data={activeDuels}
  renderItem={({ item, index }) => (
    <ActiveDuelCard
      item={item}
      index={index}
      totalCount={activeDuels.length}
      userId={userId}
      onCheckIn={(duelId, e) => openCheckInModal(duelId, e)}
      onViewPhoto={(url) => {
        setViewingPhoto(url);
        setPhotoViewerVisible(true);
      }}
      onNudge={(item, e) => sendNudge(item, e)}
      canNudge={canNudge}
      getTimeUntilDeadline={getTimeUntilDeadline}
    />
  )}
  keyExtractor={item => item.id}
  // ... rest of props
/>
```

### 2. `components/CompletedDuelCard.tsx`
**Replaces:** `renderCompletedDuel` function (lines 1002-1065)

```tsx
import CompletedDuelCard from '../../components/CompletedDuelCard';

// Replace the map:
{completedDuels.map((duel) => (
  <CompletedDuelCard
    key={duel.id}
    item={duel}
    userId={userId}
    onDismiss={dismissDuel}
  />
))}
```

### 3. `components/PendingInviteCard.tsx`
**Replaces:** Inline invite card JSX (lines 1121-1146)

```tsx
import PendingInviteCard from '../../components/PendingInviteCard';

// Replace the map:
{pendingInvites.map((invite) => (
  <PendingInviteCard
    key={invite.id}
    invite={invite}
    onAccept={acceptInvite}
    onDecline={declineInvite}
  />
))}
```

### 4. `components/HomeCheckInModal.tsx`
**Replaces:** The check-in modal (lines 1285-1481)

```tsx
import HomeCheckInModal from '../../components/HomeCheckInModal';

// Replace the Modal:
<HomeCheckInModal
  visible={checkInModalVisible}
  selectedPhoto={selectedPhoto}
  caption={checkInCaption}
  isUploading={isUploading}
  uploadProgress={uploadProgress}
  onClose={() => {
    setCheckInModalVisible(false);
    setSelectedPhoto(null);
    setCheckInCaption('');
  }}
  onPhotoSelected={setSelectedPhoto}
  onCaptionChange={setCheckInCaption}
  onSubmit={async () => {
    if (!selectedPhoto || isUploading) return;
    await handleCheckIn(selectedPhoto, checkInCaption);
    setSelectedPhoto(null);
    setCheckInCaption('');
  }}
  onRetake={() => setSelectedPhoto(null)}
/>
```

### 5. `lib/useDuelsData.ts` (Custom Hook)
**Replaces:** Data fetching and state management logic

```tsx
import { useDuelsData } from '../../lib/useDuelsData';

function HomeScreen() {
  const {
    userId,
    activeDuels,
    completedDuels,
    pendingInvites,
    loading,
    fetchDuels,
    acceptInvite,
    declineInvite,
    dismissDuel,
    clearAllCompleted,
    canNudge,
    sendNudge,
  } = useDuelsData();
  
  // Remove duplicate state and functions
  // ... rest of component
}
```

## Other New Files

### `lib/debug.ts`
Replace `console.log` with `debugLog` for production-safe logging:
```tsx
import { debugLog } from '../lib/debug';

// Instead of:
console.log('Some debug info');

// Use:
debugLog('Some debug info');
```

### `lib/imageUtils.ts`
Unified image compression utilities:
```tsx
import { compressImage, IMAGE_CONFIG } from '../lib/imageUtils';

// Instead of manual ImageManipulator calls:
const compressed = await compressImage(photoUri);
```

## Migration Order

1. **Low risk:** Import `PendingInviteCard` and `CompletedDuelCard` first (simple replacements)
2. **Medium risk:** Import `HomeCheckInModal` (self-contained modal)
3. **Higher risk:** Import `ActiveDuelCard` (needs careful prop passing)
4. **Final step:** Use `useDuelsData` hook (largest change)

## Estimated Line Reduction

After full migration:
- Current: ~2,064 lines
- Estimated: ~600-800 lines

## Files Changed in This Audit

### Created:
- `components/BouncingDots.tsx` - Extracted loading animation
- `components/ActiveDuelCard.tsx` - Main duel card
- `components/CompletedDuelCard.tsx` - Completed duel card
- `components/PendingInviteCard.tsx` - Invite card
- `components/HomeCheckInModal.tsx` - Check-in modal
- `lib/debug.ts` - Production-safe logging
- `lib/imageUtils.ts` - Unified image compression
- `lib/useDuelsData.ts` - Data fetching hook

### Modified:
- Error boundaries added to 8 screens
- Supabase credentials moved to app.json
- TypeScript strict mode enabled
- Memory leak fixed in realtime.ts
- Debug log removed from tabs layout
