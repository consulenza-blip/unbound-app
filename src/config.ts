// Indirizzo delle API (senza barra finale). Staging già attivo su Hostinger.
export const API_URL = 'https://api-staging.onlinepeople.info/v1';

// Pagine legali: da pubblicare prima dei test con altre persone (TUODOMINIO = dominio definitivo dell'app).
export const TERMS_URL = 'https://TUODOMINIO/termini';
export const PRIVACY_URL = 'https://TUODOMINIO/privacy';

// Nelle build collegate allo staging i messaggi di errore mostrano anche il dettaglio tecnico.
export const SHOW_ERROR_DETAILS = API_URL.includes('staging');

export const MAX_PHOTOS = 6;
export const MAX_INTERESTS = 10;
