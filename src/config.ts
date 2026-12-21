// Indirizzo delle API (senza barra finale). Staging già attivo su Hostinger.
export const API_URL = 'https://api-staging.onlinepeople.info/v1';

// Pagine legali (bozze in revisione), servite dallo stesso server delle API. La lingua si aggiunge con legalUrl().
export const SITE_URL = API_URL.replace(/\/v1$/, '');
export const TERMS_URL = `${SITE_URL}/legal/terms`;
export const PRIVACY_URL = `${SITE_URL}/legal/privacy`;

// Nelle build collegate allo staging i messaggi di errore mostrano anche il dettaglio tecnico.
export const SHOW_ERROR_DETAILS = API_URL.includes('staging');

export const MAX_PHOTOS = 6;
export const MAX_INTERESTS = 10;
