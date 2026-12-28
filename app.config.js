// Configurazione aggiunta sopra app.json (che resta com'è, con il tuo projectId e il nome del pacchetto).
// - notifiche push: plugin expo-notifications con icona e colore UNBOUND
// - google-services.json (Firebase) viene usato solo se il file è presente nella cartella del progetto
// - expo-location: testo del permesso, se in app.json manca
// - Fase 3b: fotocamera e microfono (expo-camera, expo-audio, expo-video; expo-image-picker con fotocamera)
// - Versione da computer: lingua della pagina; il resto (pagina, robots.txt, .htaccess) sta nella cartella public/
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
  // Fase 3b: fotocamera e microfono per foto, vocali, video in chat e per la verifica della persona
  const CAMERA_TEXT =
    'UNBOUND usa la fotocamera per le foto e i video che invii in chat e per la verifica che sei una persona reale (le immagini della verifica restano sul telefono) / UNBOUND usa la cámara para las fotos y vídeos del chat y para verificar que eres una persona real (las imágenes de la verificación se quedan en el teléfono).';
  const MIC_TEXT = 'UNBOUND usa il microfono per i messaggi vocali e i video / UNBOUND usa el micrófono para los mensajes de voz y los vídeos.';
  for (let i = 0; i < plugins.length; i++) {
    const name = Array.isArray(plugins[i]) ? plugins[i][0] : plugins[i];
    if (name === 'expo-image-picker') {
      const opts = Array.isArray(plugins[i]) ? plugins[i][1] ?? {} : {};
      plugins[i] = ['expo-image-picker', { ...opts, cameraPermission: CAMERA_TEXT, microphonePermission: MIC_TEXT }];
    }
  }
  if (!hasPlugin(plugins, 'expo-camera')) {
    plugins.push(['expo-camera', { cameraPermission: CAMERA_TEXT, microphonePermission: MIC_TEXT, recordAudioAndroid: true }]);
  }
  if (!hasPlugin(plugins, 'expo-audio')) {
    plugins.push(['expo-audio', { microphonePermission: MIC_TEXT, enableBackgroundPlayback: false }]);
  }
  if (!hasPlugin(plugins, 'expo-video')) {
    plugins.push('expo-video');
  }
  const googleServices = path.join(__dirname, 'google-services.json');
  return {
    ...config,
    // Versione da computer: lingua della pagina (poi la cambia l'app secondo la lingua scelta)
    web: { ...config.web, lang: 'it' },
    android: {
      ...config.android,
      ...(fs.existsSync(googleServices) ? { googleServicesFile: './google-services.json' } : {}),
    },
    plugins,
  };
};
