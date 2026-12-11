import { useLocation } from 'react-router-dom';
import ChatView from '../components/ChatView';

export default function SharedExplanation() {
  const { hash } = useLocation();
  let shared;

  try {
    const bytes = Uint8Array.from(atob(hash.slice(1)), (character) => character.charCodeAt(0));
    shared = JSON.parse(new TextDecoder().decode(bytes));
  } catch {
    shared = null;
  }

  if (!shared || typeof shared.question !== 'string' || !Array.isArray(shared.slides)) {
    return (
      <main className="shared-explanation-empty">
        <h1>This shared explanation is unavailable</h1>
        <p>Ask the sender for a fresh read-only link.</p>
        <a href="/">Go to Clario</a>
      </main>
    );
  }

  return (
    <main>
      <p className="shared-link-notice">Read-only explanation shared with Clario</p>
      <ChatView question={shared.question} slides={shared.slides} readOnly />
    </main>
  );
}
