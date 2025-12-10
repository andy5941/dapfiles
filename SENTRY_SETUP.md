# Sentry Setup Guide

## Step 1: Install Sentry

```bash
npx expo install @sentry/react-native
```

## Step 2: Create Sentry Project

1. Go to [sentry.io](https://sentry.io) and create an account
2. Create a new React Native project
3. Copy your DSN (looks like: `https://xxx@xxx.ingest.sentry.io/xxx`)

## Step 3: Add DSN to app.json

Add to `app.json` extra config:

```json
{
  "expo": {
    "extra": {
      "supabaseUrl": "...",
      "supabaseAnonKey": "...",
      "sentryDsn": "https://YOUR_DSN_HERE@sentry.io/PROJECT_ID"
    }
  }
}
```

## Step 4: Configure Native Projects

Run the Sentry wizard:

```bash
npx @sentry/wizard@latest -i reactNative
```

This will:
- Add Sentry to Android build
- Add Sentry to iOS build
- Configure source maps

## Step 5: Rebuild the App

```bash
# For development
npx expo run:ios
npx expo run:android

# For production
eas build --platform all
```

## Step 6: Verify Integration

1. Open the app in production mode
2. Trigger an error (or add a test error)
3. Check your Sentry dashboard for the error

## What's Already Configured

The app already has:
- `lib/sentry.ts` - Sentry wrapper functions
- `lib/errorLogger.ts` - Uses Sentry in production
- `app/_layout.tsx` - Initializes Sentry on app start
- User tracking - Links errors to user IDs

## Features Enabled

- **Automatic Crash Reporting**: Unhandled errors are sent to Sentry
- **User Context**: Errors include user ID for debugging
- **Breadcrumbs**: Navigation and error context
- **Performance Monitoring**: 20% sample rate in production
- **Session Tracking**: Track user sessions

## Privacy Considerations

The integration already:
- Redacts Authorization headers
- Redacts passwords/tokens from breadcrumbs
- Doesn't include user email (only ID)
- Only sends in production (not dev)

## Dashboard Setup

In Sentry, recommended alerts:
1. **High Error Rate**: More than X errors in Y minutes
2. **New Issues**: Alert when new error types appear
3. **Critical Errors**: Fatal errors or crash loops

## Troubleshooting

### Errors not appearing?
1. Make sure you're in production mode (`npx expo start --no-dev`)
2. Check DSN is correct in app.json
3. Verify native rebuild was done

### Source maps not working?
Run the wizard again: `npx @sentry/wizard@latest -i reactNative`
