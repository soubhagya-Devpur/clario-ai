import { Link } from 'react-router-dom';

const CONTENT = {
  privacy: {
    title: 'Privacy & saved data',
    sections: [
      ['Account data', 'Account details and saved explanation questions, answers, and timestamps are stored by Clario so history works across sessions.'],
      ['On this device', 'Notes, bookmarks, learning progress, streaks, selected model/language/level, and product events are stored in this browser. Feedback ratings are kept only for the current page view. You can clear local data using your browser storage controls.'],
      ['Product events', 'Clario records event type (topic learned, model choice, follow-up click, error, drop-off, feedback, or wrong-answer report), broad topic category, model, level, language, and timestamp locally. Raw questions, names, email addresses, and IP addresses are not included in this event log.'],
      ['Sharing', 'A share link contains the explanation in its URL fragment. Anyone with the link can read it. The fragment is not sent to Clario’s server, but may be visible to anyone you share it with.'],
    ],
  },
  limits: {
    title: 'Usage limits',
    sections: [
      ['Instant Demo', 'The demo allows five generated questions per session. A question can contain up to 1,500 characters.'],
      ['Registered accounts', 'The app currently applies no Clario question-count cap to registered accounts. AI provider availability and provider rate limits still apply; errors are shown with a retry option.'],
      ['Verification', 'Python and JavaScript samples are executed in a browser sandbox before display. Other selected languages are not shown when Clario cannot verify them.'],
    ],
  },
  pricing: {
    title: 'Pricing',
    sections: [
      ['Current access', 'Clario currently offers a free account and a five-question Instant Demo. There are no paid tiers or subscription prices configured in this app.'],
      ['AI availability', 'Answers depend on the selected AI provider and its availability. Provider limits may temporarily prevent generation.'],
    ],
  },
};

export default function ProductInfo({ page }) {
  const content = CONTENT[page] || CONTENT.privacy;
  return (
    <main className="shared-explanation-empty">
      <Link to="/">Clario</Link>
      <h1>{content.title}</h1>
      {content.sections.map(([heading, body]) => (
        <section key={heading}>
          <h2>{heading}</h2>
          <p>{body}</p>
        </section>
      ))}
      <Link to="/">Back to Clario</Link>
    </main>
  );
}
