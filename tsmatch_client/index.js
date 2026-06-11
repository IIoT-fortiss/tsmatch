/**
 * @format
 */
import 'react-native-gesture-handler';
import {AppRegistry, ViewPropTypes as RNViewPropTypes} from 'react-native';

if (!RNViewPropTypes) {
  const {ViewPropTypes} = require('deprecated-react-native-prop-types');
  require('react-native').ViewPropTypes = ViewPropTypes;
}

const {name: appName} = require('./app.json');
const App = require('./src/config/app').default;

AppRegistry.registerComponent(appName, () => App);
