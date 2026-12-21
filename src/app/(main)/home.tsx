import React from 'react';
import { Redirect } from 'expo-router';

/** Indirizzo della Fase 1: ora la schermata principale è Scopri */
export default function Home() {
  return <Redirect href="/discover" />;
}
