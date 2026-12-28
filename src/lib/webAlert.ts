import { Alert, Platform, type AlertButton } from 'react-native';

/**
 * Nel browser (app web per computer) gli avvisi di React Native non fanno niente:
 * qui diventano le finestre del browser (avviso, conferma, scelta numerata).
 */
function webAlert(title: string, message?: string, buttons?: AlertButton[]): void {
  const text = [title, message].filter(Boolean).join('\n\n');
  const actions = (buttons ?? []).filter((b) => b.style !== 'cancel');
  const cancel = (buttons ?? []).find((b) => b.style === 'cancel');
  if (actions.length <= 1 && !cancel) {
    window.alert(text);
    actions[0]?.onPress?.();
    return;
  }
  if (actions.length === 1) {
    if (window.confirm(text)) actions[0].onPress?.();
    else cancel?.onPress?.();
    return;
  }
  const list = actions.map((a, i) => `${i + 1}. ${a.text ?? ''}`).join('\n');
  const answer = window.prompt(`${text}\n\n${list}`, '');
  const n = Number(answer);
  if (Number.isInteger(n) && n >= 1 && n <= actions.length) actions[n - 1].onPress?.();
  else cancel?.onPress?.();
}

if (Platform.OS === 'web') {
  (Alert as unknown as { alert: typeof webAlert }).alert = webAlert;
}
