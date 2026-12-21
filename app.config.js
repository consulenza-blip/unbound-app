// Configurazione aggiunta sopra app.json (che resta com'è, con il tuo projectId e il nome del pacchetto).
// - notifiche push: plugin expo-notifications con icona e colore UNBOUND
// - google-services.json (Firebase) viene usato solo se il file è presente nella cartella del progetto
// - expo-location: testo del permesso, se in app.json manca
const fs = require('fs');
const path = require('path');

const hasPlugin = (plugins, name) => plugins.some((p) => (Array.isArray(p) ? p[0] : p) === name);

module.exports = ({ config }) => {
  const plugins = [...(config.plugins ?? [])];
  if (!hasPlugin(plugins, 'expo-notifications')) {
    plugins.push([
      'expo-notifications',
      { icon: './assets/notification-icon.png', color: '#E040FB', defaultChannel: 'default' },
    ]);
  }
  if (!hasPlugin(plugins, 'expo-location')) {
    plugins.push([
      'expo-location',
      {
        locationWhenInUsePermission:
          'UNBOUND usa una posizione approssimativa solo per mostrare la distanza / UNBOUND usa una ubicación aproximada solo para mostrar la distancia.',
      },
    ]);
  }
  const googleServices = path.join(__dirname, 'google-services.json');
  return {
    ...config,
    android: {
      ...config.android,
      ...(fs.existsSync(googleServices) ? { googleServicesFile: './google-services.json' } : {}),
    },
    plugins,
  };
};
