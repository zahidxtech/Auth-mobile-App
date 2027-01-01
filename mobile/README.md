# Mobile app (React Native + Expo)

1. Pehle updated server deploy karo (same DATABASE_URL).
2. `cd mobile && npm install`
3. `.env.example` ko `.env` naam se copy karo aur apni website ka HTTPS URL daalo (server ke APP_ORIGIN jaisa exact).
4. Test APK: `npx eas-cli build -p android --profile preview` (Expo account chahiye).

Google login custom scheme use karta hai, isliye APK/development build mein test karo, Expo Go mein nahi.
