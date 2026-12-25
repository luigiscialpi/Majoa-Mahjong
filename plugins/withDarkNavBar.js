const { withAndroidStyles, AndroidConfig } = require('expo/config-plugins');

/**
 * Disattiva lo scrim chiaro automatico di Android 15+ (edge-to-edge) sulla barra di navigazione
 * e imposta le icone chiare, così il fondo smeraldo scuro dell'app arriva fino al bordo inferiore.
 */
module.exports = function withDarkNavBar(config) {
  return withAndroidStyles(config, (cfg) => {
    cfg.modResults = AndroidConfig.Styles.assignStylesValue(cfg.modResults, {
      add: true,
      parent: AndroidConfig.Styles.getAppThemeGroup(),
      name: 'android:enforceNavigationBarContrast',
      value: 'false',
      targetApi: '29',
    });
    cfg.modResults = AndroidConfig.Styles.assignStylesValue(cfg.modResults, {
      add: true,
      parent: AndroidConfig.Styles.getAppThemeGroup(),
      name: 'android:windowLightNavigationBar',
      value: 'false',
      targetApi: '27',
    });
    cfg.modResults = AndroidConfig.Styles.assignStylesValue(cfg.modResults, {
      add: true,
      parent: AndroidConfig.Styles.getAppThemeGroup(),
      name: 'android:windowBackground',
      value: '#134536',
    });
    return cfg;
  });
};
