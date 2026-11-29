const fs = require('node:fs');
const path = require('node:path');
const { withAndroidColors, withDangerousMod, AndroidConfig } = require('expo/config-plugins');

const NIGHT = '#05001F';
const channel = (i) => (parseInt(NIGHT.slice(i, i + 2), 16) / 255).toFixed(4);
const COLOR = `<color key="backgroundColor" red="${channel(1)}" green="${channel(3)}" blue="${channel(5)}" alpha="1" colorSpace="custom" customColorSpace="sRGB"/>`;

/** Arranque de noche con la moneda. El proyecto no usa expo-splash-screen: se ajusta la pantalla de la plantilla. */
const withIos = (config) =>
  withDangerousMod(config, [
    'ios',
    (c) => {
      const app = path.join(c.modRequest.platformProjectRoot, c.modRequest.projectName);
      const board = path.join(app, 'SplashScreen.storyboard');
      if (fs.existsSync(board)) fs.writeFileSync(board, fs.readFileSync(board, 'utf8').replace('<color key="backgroundColor" systemColor="systemBackgroundColor"/>', COLOR));
      const set = path.join(app, 'Images.xcassets', 'SplashScreen.imageset');
      fs.mkdirSync(set, { recursive: true });
      fs.copyFileSync(path.join(c.modRequest.projectRoot, 'assets', 'splash-icon.png'), path.join(set, 'splash.png'));
      fs.writeFileSync(path.join(set, 'Contents.json'), JSON.stringify({ images: [{ idiom: 'universal', filename: 'splash.png', scale: '3x' }], info: { author: 'expo', version: 1 } }, null, 2));
      return c;
    },
  ]);

const withAndroid = (config) =>
  withAndroidColors(config, (c) => {
    c.modResults = AndroidConfig.Colors.assignColorValue(c.modResults, { name: 'splashscreen_background', value: NIGHT });
    return c;
  });

module.exports = (config) => withAndroid(withIos(config));
