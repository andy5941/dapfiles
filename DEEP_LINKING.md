# Deep Linking Guide

## Overview

Dap supports deep linking via the `dap://` URL scheme and Universal Links (iOS) / App Links (Android).

## URL Scheme

```
dap://[path]
```

### Supported Routes

| URL | Screen | Description |
|-----|--------|-------------|
| `dap://` | Home | Opens home screen |
| `dap://duel/[id]` | Duel Detail | Opens specific duel |
| `dap://user/[username]` | User Profile | Opens user profile |
| `dap://create-duel` | Create Duel | Opens duel creation |
| `dap://notifications` | Notifications | Opens notifications |
| `dap://settings` | Settings | Opens settings |

### Examples

```
dap://duel/abc123
dap://user/johndoe
dap://create-duel
```

## Implementation

### Already Configured ✅

1. **URL Scheme** (`app.json`):
```json
{
  "expo": {
    "scheme": "dap"
  }
}
```

2. **iOS URL Types** (`app.json`):
```json
{
  "CFBundleURLTypes": [{
    "CFBundleURLSchemes": ["dap"]
  }]
}
```

### Handling Links in App

expo-router handles deep links automatically based on file structure:

```
app/
├── (tabs)/
│   └── index.tsx       → dap://
├── duel/
│   └── [id].tsx        → dap://duel/[id]
├── user/
│   └── [username].tsx  → dap://user/[username]
├── create-duel.tsx     → dap://create-duel
├── notifications.tsx   → dap://notifications
└── settings.tsx        → dap://settings
```

### Push Notification Deep Links

Already implemented in `_layout.tsx`:

```typescript
Notifications.addNotificationResponseReceivedListener(response => {
  const data = response.notification.request.content.data;
  if (data?.duel_id) {
    router.push(`/(tabs)/duel/${data.duel_id}`);
  }
});
```

## Universal Links (iOS)

### 1. Create Apple App Site Association File

Host at: `https://yourdomain.com/.well-known/apple-app-site-association`

```json
{
  "applinks": {
    "apps": [],
    "details": [{
      "appID": "TEAM_ID.com.akimball.dap",
      "paths": [
        "/duel/*",
        "/user/*",
        "/invite/*"
      ]
    }]
  }
}
```

### 2. Update app.json

```json
{
  "expo": {
    "ios": {
      "associatedDomains": [
        "applinks:yourdomain.com"
      ]
    }
  }
}
```

## App Links (Android)

### 1. Create Digital Asset Links File

Host at: `https://yourdomain.com/.well-known/assetlinks.json`

```json
[{
  "relation": ["delegate_permission/common.handle_all_urls"],
  "target": {
    "namespace": "android_app",
    "package_name": "com.akimball.dap",
    "sha256_cert_fingerprints": ["YOUR_SHA256_FINGERPRINT"]
  }
}]
```

### 2. Update app.json

```json
{
  "expo": {
    "android": {
      "intentFilters": [{
        "action": "VIEW",
        "autoVerify": true,
        "data": [{
          "scheme": "https",
          "host": "yourdomain.com",
          "pathPrefix": "/duel"
        }],
        "category": ["BROWSABLE", "DEFAULT"]
      }]
    }
  }
}
```

## Testing Deep Links

### iOS Simulator

```bash
xcrun simctl openurl booted "dap://duel/test123"
```

### Android Emulator

```bash
adb shell am start -W -a android.intent.action.VIEW -d "dap://duel/test123" com.akimball.dap
```

### Expo Go

```bash
npx uri-scheme open "dap://duel/test123" --ios
npx uri-scheme open "dap://duel/test123" --android
```

## Use Cases

### 1. Share a Duel

```typescript
import { Share } from 'react-native';

const shareDuel = async (duelId: string, habitName: string) => {
  await Share.share({
    message: `Challenge me to ${habitName}!`,
    url: `dap://duel/${duelId}`,
  });
};
```

### 2. Invite to Duel via Link

Generate shareable links:
```
https://yourdomain.com/invite/abc123
→ Redirects to dap://duel/abc123 if app installed
→ Redirects to App Store/Play Store if not
```

### 3. Email/SMS Marketing

```
dap://create-duel  → Direct to duel creation
dap://             → Open app home
```

## Deferred Deep Linking

For tracking installs from links, consider:
- Branch.io
- Firebase Dynamic Links
- Adjust

These allow attributing installs to specific links and passing data through the install flow.
