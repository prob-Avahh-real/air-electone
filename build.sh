#!/usr/bin/env bash
set -euo pipefail
ROOT="$(cd "$(dirname "$0")" && pwd)"
MOBILE="$ROOT/mobile"

export PATH="/usr/local/bin:/opt/homebrew/bin:$PATH"
if [[ -d /opt/homebrew/opt/openjdk@17/libexec/openjdk.jdk/Contents/Home ]]; then
  export JAVA_HOME="/opt/homebrew/opt/openjdk@17/libexec/openjdk.jdk/Contents/Home"
fi
export ANDROID_HOME="${ANDROID_HOME:-$HOME/Library/Android/sdk}"

cd "$MOBILE"
npm install
npm run build
npx cap sync android
cd android
./gradlew assembleDebug

echo ""
echo "APK → $MOBILE/android/app/build/outputs/apk/debug/app-debug.apk"
