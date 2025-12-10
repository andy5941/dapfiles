# App Store Launch Guide

## Pre-Launch Checklist

### ✅ Technical Requirements (Done)
- [x] Bundle identifier: `com.akimball.dap`
- [x] Version: 1.0.0
- [x] Hermes enabled (iOS & Android)
- [x] EAS Build configured
- [x] Push notifications configured
- [x] Apple Sign In enabled
- [x] Deep linking configured

### 📋 App Store Connect Setup

#### 1. Create App in App Store Connect
1. Go to [App Store Connect](https://appstoreconnect.apple.com)
2. Click "My Apps" → "+"" → "New App"
3. Fill in:
   - Platform: iOS
   - Name: **Dap - Habit Duels**
   - Primary Language: English (U.S.)
   - Bundle ID: `com.akimball.dap`
   - SKU: `dap-habit-duels-001`

#### 2. App Information
```
Category: Health & Fitness (Primary)
Secondary Category: Social Networking
Content Rights: Does not contain third-party content
Age Rating: 4+ (no objectionable content)
```

#### 3. Pricing
- Price: Free
- In-App Purchases: None (or add Premium if applicable)

---

## App Store Assets

### App Icon (Required)
| Size | Purpose | File |
|------|---------|------|
| 1024x1024 | App Store | `AppIcon.png` |

**Requirements:**
- PNG format
- No alpha/transparency
- No rounded corners (Apple adds these)
- sRGB color space

### Screenshots (Required)

#### iPhone Screenshots (6.7" Display - iPhone 15 Pro Max)
- Size: **1290 x 2796 pixels**
- Minimum: 3, Maximum: 10
- Format: PNG or JPEG

**Recommended Screenshots:**
1. Home screen with active duel
2. Check-in flow with photo
3. Victory/completion celebration
4. Friends/social view
5. Leaderboard
6. Create duel flow

#### iPhone Screenshots (6.5" Display - iPhone 14 Plus)
- Size: **1284 x 2778 pixels**
- Can reuse 6.7" if aspect ratio matches

#### iPad Screenshots (Optional but recommended)
- 12.9" iPad Pro: **2048 x 2732 pixels**

### App Preview Video (Optional)
- Duration: 15-30 seconds
- Resolution: Same as screenshots
- Format: H.264, 30fps

---

## App Store Listing Content

### App Name
```
Dap - Habit Duels
```
(30 characters max)

### Subtitle
```
Challenge Friends to Build Habits
```
(30 characters max)

### Promotional Text
```
🔥 Turn habit building into a friendly competition! Challenge your friends to daily duels, prove your progress with photos, and celebrate victories together.
```
(170 characters max, can be updated anytime)

### Description
```
Dap makes building habits fun by turning them into friendly competitions with your friends.

HOW IT WORKS
• Challenge a friend to a habit duel
• Both commit to the same habit for a set number of days
• Check in daily with photo proof
• Win by being more consistent than your opponent

WHY DAP WORKS
✓ Accountability: Your friends see when you check in (or don't)
✓ Stakes: Set real consequences for the loser
✓ Photo Proof: No cheating - show your work
✓ Social: Celebrate wins and encourage friends

FEATURES
• Create custom duels for any habit
• Choose from popular habit templates
• Photo check-ins with captions
• Real-time activity feed
• Friend leaderboards
• Victory celebrations
• Push notification reminders
• Streak tracking

PERFECT FOR
- Morning routines
- Workout challenges
- Reading goals
- Meditation practice
- Learning new skills
- Breaking bad habits
- Any daily commitment

Start your first duel today and make habit building a game you actually want to play! 🏆
```
(4000 characters max)

### Keywords
```
habits,challenge,friends,accountability,fitness,goals,tracker,duel,social,streak
```
(100 characters max, comma-separated)

### Support URL
```
https://yourdomain.com/support
```

### Privacy Policy URL
```
https://yourdomain.com/privacy
```
(Required)

### Marketing URL (Optional)
```
https://yourdomain.com
```

---

## Privacy Policy Requirements

Your privacy policy must disclose:

### Data Collected
| Data Type | Purpose | Linked to Identity |
|-----------|---------|-------------------|
| Email | Account creation | Yes |
| Photos | Check-in proof | Yes |
| Push Token | Notifications | Yes |
| Usage Data | Analytics | No |

### App Privacy Labels (App Store Connect)
Fill out the "App Privacy" section:

**Data Used to Track You:** None

**Data Linked to You:**
- Contact Info (Email)
- User Content (Photos)
- Identifiers (User ID)

**Data Not Linked to You:**
- Usage Data
- Diagnostics

See `PRIVACY_POLICY.md` for full policy template.

---

## TestFlight Setup

### 1. Build for TestFlight
```bash
# Build iOS production
eas build --platform ios --profile production

# Or preview build for internal testing
eas build --platform ios --profile preview
```

### 2. Submit to TestFlight
```bash
eas submit --platform ios
```

### 3. Configure TestFlight in App Store Connect
1. Go to TestFlight tab
2. Add test information:
   - Beta App Description
   - Feedback Email
   - What to Test

### 4. Internal Testing (Team)
- Up to 100 internal testers
- No review required
- Builds available immediately

### 5. External Testing (Beta)
- Up to 10,000 external testers
- Requires Beta App Review (1-2 days)
- Add tester groups and emails

### TestFlight Test Information Template
```
What to Test:
- Create a duel with a friend
- Complete a check-in with photo
- Test push notifications
- Try the social features

Known Issues:
- None currently

Feedback:
Please report any crashes or bugs via the feedback button.
```

---

## Google Play Store

### 1. Create App in Google Play Console
1. Go to [Google Play Console](https://play.google.com/console)
2. Create app → Enter details

### 2. Store Listing
Similar to App Store but with:
- Short description (80 chars)
- Full description (4000 chars)
- Feature graphic: **1024 x 500 pixels**
- Screenshots: Minimum 2 per device type

### 3. Content Rating
Complete the content rating questionnaire (IARC)

### 4. Build & Submit
```bash
# Build Android production
eas build --platform android --profile production

# Submit to Play Store
eas submit --platform android
```

---

## Launch Timeline

### Week -2: Preparation
- [ ] Finalize app icon and screenshots
- [ ] Write App Store description
- [ ] Create privacy policy page
- [ ] Set up support email/page

### Week -1: TestFlight
- [ ] Submit build to TestFlight
- [ ] Internal team testing
- [ ] Fix any critical bugs
- [ ] External beta (optional)

### Launch Day
- [ ] Submit for App Store Review
- [ ] Prepare launch announcement
- [ ] Monitor for issues

### Post-Launch
- [ ] Respond to reviews
- [ ] Monitor crash reports (Sentry)
- [ ] Plan first update

---

## App Store Review Tips

### Common Rejection Reasons to Avoid
1. **Incomplete information** - Fill out all metadata
2. **Bugs/crashes** - Test thoroughly
3. **Login issues** - Provide demo account if needed
4. **Missing privacy policy** - Must be accessible
5. **Placeholder content** - Remove all test data

### Demo Account (if needed)
If reviewers need to test social features:
```
Email: demo@yourdomain.com
Password: [provide in App Store Connect notes]
```

### Review Notes Template
```
Thank you for reviewing Dap!

To test the app:
1. Sign in with Apple or create an account
2. You can create a test duel with the demo friend "DapBot"
3. Check-in by tapping the orange button and taking a photo

No demo account is required - the app works with a fresh account.

For any questions: support@yourdomain.com
```

---

## Quick Commands Reference

```bash
# Development build
eas build --platform ios --profile development

# Preview/TestFlight build
eas build --platform ios --profile preview

# Production build
eas build --platform ios --profile production

# Submit to App Store
eas submit --platform ios

# Check build status
eas build:list

# View credentials
eas credentials
```
