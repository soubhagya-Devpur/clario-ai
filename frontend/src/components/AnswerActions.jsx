import { useState } from 'react';
import { getTopicCategory, logLearningEvent } from '../utils/analytics';

function getSavedList(key) {
  try {
    const stored = JSON.parse(localStorage.getItem(key) || '[]');
    return Array.isArray(stored) ? stored : [];
  } catch {
    return [];
  }
}

function toMarkdown(question, slides) {
  return `# ${question}\n\n${slides.map((slide) => (
    `## ${slide.title || 'Answer'}\n\n${slide.content || ''}`
  )).join('\n\n')}\n`;
}

export default function AnswerActions({ question, slides }) {
  const [message, setMessage] = useState('');
  const [rating, setRating] = useState(null);
  const [saved, setSaved] = useState(false);
  const [bookmarked, setBookmarked] = useState(false);

  const saveItem = (key, label) => {
    const items = getSavedList(key);
    items.unshift({ question, slides, savedAt: new Date().toISOString() });
    localStorage.setItem(key, JSON.stringify(items.slice(0, 100)));
    setMessage(`${label} saved on this device.`);
  };

  const exportMarkdown = () => {
    const blob = new Blob([toMarkdown(question, slides)], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `${question.slice(0, 48).replace(/[^\w-]+/g, '-') || 'clario-answer'}.md`;
    link.click();
    URL.revokeObjectURL(url);
  };

  const exportPdf = () => {
    const printWindow = window.open('', '_blank');
    if (!printWindow) {
      setMessage('Allow pop-ups to export this explanation as a PDF.');
      return;
    }

    const document = printWindow.document;
    document.title = `${question} - Clario`;
    const style = document.createElement('style');
    style.textContent = 'body{font:15px/1.6 system-ui,sans-serif;max-width:850px;margin:40px auto;padding:0 24px;color:#18181b}pre{white-space:pre-wrap;overflow-wrap:anywhere;font:inherit}section{page-break-inside:avoid;margin:28px 0}h1{font-size:26px}h2{font-size:19px;border-bottom:1px solid #d4d4d8;padding-bottom:8px}';
    const main = document.createElement('main');
    const heading = document.createElement('h1');
    heading.textContent = question;
    main.append(heading);
    slides.forEach((slide) => {
      const section = document.createElement('section');
      const title = document.createElement('h2');
      const content = document.createElement('pre');
      title.textContent = slide.title || 'Answer';
      content.textContent = slide.content || '';
      section.append(title, content);
      main.append(section);
    });
    document.head.replaceChildren(style);
    document.body.replaceChildren(main);
    printWindow.focus();
    window.setTimeout(() => printWindow.print(), 100);
  };

  const share = async () => {
    const payload = JSON.stringify({ question, slides });
    if (payload.length > 30000) {
      setMessage('This explanation is too large to share as a link.');
      return;
    }
    const encoded = btoa(unescape(encodeURIComponent(payload)));
    const link = `${window.location.origin}/share#${encoded}`;
    try {
      await navigator.clipboard.writeText(link);
      setMessage('Read-only share link copied. Anyone with the link can view this explanation.');
    } catch (error) {
      console.error('Could not copy share link:', error);
      setMessage(link);
    }
  };

  return (
    <div className="answer-actions" aria-label="Answer actions">
      <button type="button" onClick={() => { saveItem('clario_notes', 'Note'); setSaved(true); }}>
        {saved ? 'Note saved' : 'Save as note'}
      </button>
      <button type="button" onClick={() => { saveItem('clario_bookmarks', 'Bookmark'); setBookmarked(true); }}>
        {bookmarked ? 'Bookmarked' : 'Bookmark'}
      </button>
      <button type="button" onClick={exportMarkdown}>Export Markdown</button>
      <button type="button" onClick={exportPdf}>Export PDF</button>
      <button type="button" onClick={share}>Share read-only link</button>
      <span className="answer-feedback-label">Helpful?</span>
      <button
        type="button"
        aria-pressed={rating === 'up'}
        aria-label="This answer was helpful"
        onClick={() => {
          setRating('up');
          logLearningEvent('feedback_up', { category: getTopicCategory(question) });
        }}
      >
        👍
      </button>
      <button
        type="button"
        aria-pressed={rating === 'down'}
        aria-label="This answer was not helpful"
        onClick={() => {
          setRating('down');
          logLearningEvent('feedback_down', { category: getTopicCategory(question) });
        }}
      >
        👎
      </button>
      <button
        type="button"
        onClick={() => {
          logLearningEvent('wrong_answer_reported', { category: getTopicCategory(question) });
          setMessage('Wrong-answer report recorded on this device. No question text or personal data was sent.');
        }}
      >
        Report a wrong answer
      </button>
      {message && <p className="answer-actions-message" role="status">{message}</p>}
    </div>
  );
}
