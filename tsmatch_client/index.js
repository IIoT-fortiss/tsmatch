/**
 * @format
 */
import 'react-native-gesture-handler';
import { AppRegistry } from 'react-native';
import App from './src/config/app';
import { name as appName } from './app.json';
import EStyleSheet from 'react-native-extended-stylesheet';
import COLORS from './src/theme/colors';

// Initialise EStyleSheet variables
EStyleSheet.build({
  $rem: 1,

  // Primary (fortiss blues)
  $primary: COLORS.primary,
  $primary80: COLORS.primary80,
  $primary60: COLORS.primary60,
  $primary40: COLORS.primary40,
  $primary20: COLORS.primary20,

  // Secondary
  $secondaryDark: COLORS.secondaryDark,
  $secondaryLight: COLORS.secondaryLight,

  // Highlight
  $highlightYellow: COLORS.highlightYellow,

  // UI mappings
  $buttonBackground: COLORS.buttonBackground,
  $buttonText: COLORS.buttonText,
  $linkColor: COLORS.linkColor,
  $headerBackground: COLORS.headerBackground,
  $statusBar: COLORS.statusBar,

  // Neutral
  $white: COLORS.white,
  $black: COLORS.black,
  $gray57: COLORS.gray57,

  // Legacy (if you use them in older code)
  $blue: COLORS.blue,
  $blue_80: COLORS.blue_80,
  $blue_60: COLORS.blue_60,
  $blue_40: COLORS.blue_40,
  $blue_20: COLORS.blue_20,
  $light_blue: COLORS.light_blue,
  $red: COLORS.red,
  $green: COLORS.green,
  $orange: COLORS.orange,
});

AppRegistry.registerComponent(appName, () => App);
