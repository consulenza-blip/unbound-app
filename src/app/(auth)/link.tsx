import { Redirect } from 'expo-router';

/** Sul telefono si entra con email e password: il codice QR serve solo all'app web per computer */
export default function Link() {
  return <Redirect href="/welcome" />;
}
