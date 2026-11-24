# 空气电子琴 Air Electone

用空中手势弹电子琴：智能戒指选键/换八度，智能手杖按住发声。Capacitor 打包为手机 App，并适配手表小屏。

与「空气键盘」不同：电子琴是**持续音**——手杖挥动按住出声，力度控制表情；敲击或松手才止音。

## 功能

- **音色**：风琴 / 长笛 / 弦乐 / 电钢
- **音阶**：大调 / 五声 / 蓝调 / 半音
- **Web Audio 合成**：持续谐波 + 颤音 / 滤波表情
- **可穿戴输入**
  - 戒指：左右切换琴键 · 上下切换八度 · 甩动静音
  - 手杖：挥动按住发声（力度=表情） · 敲击松键
- **触控兜底**：点按琴键 · 按住「按住」按钮
- **手表适配**：`max-width: 280px` 或 `max-height: 300px` 紧凑布局
- **眼镜适配**：窄 FOV 布局

## 项目结构

```
air-electone/
├── protocol/air-electone.json   # 手势与音色协议
└── mobile/
    ├── index.html
    ├── capacitor.config.json
    ├── package.json
    ├── scripts/build-web.js
    ├── src/
    │   ├── app.js              # UI 与手势路由
    │   ├── audio-engine.js     # Web Audio 电子琴
    │   ├── voices.js           # 音色 / 音阶 / MIDI
    │   └── wearable-input.js   # 戒指 / 手杖
    └── test/
```

## 快速开始

```bash
cd mobile
npm install
npm run build          # → www/
npm test
```

浏览器预览：

```bash
npx serve www
```

## 打包 Android / iOS

```bash
cd mobile
npm install
npx cap add android    # 或 ios
npm run mobile:android
# 或 npm run mobile:ios
```

日常：改 `src/` 或 `index.html` → `npm run build` → `npx cap sync android` → 真机运行。

APK（需 JDK 17，本机可用 Homebrew `openjdk@17`）：

```bash
chmod +x build.sh && ./build.sh
```

或手动：

```bash
cd mobile
npm run build && npx cap sync android
cd android && ./gradlew assembleDebug
# → android/app/build/outputs/apk/debug/app-debug.apk
```

## 手势对照

| 设备 | 动作 | 效果 |
|------|------|------|
| 戒指 | 左右倾 > 5° | 上一/下一琴键 |
| 戒指 | 上下倾 > 5° | 八度 ±1 |
| 戒指 | 甩动 > 20° | 静音开关 |
| 手杖 | 挥动 > 3 | 按住发声（力度跟随） |
| 手杖 | 加速度尖峰 > 8 | 松键止音 |

桌面调试：`←` `→` 选键，`↑` `↓` 八度，空格按住，松空格止音，`[` `]` 切音色，`M` 静音，`Esc` 止音。
