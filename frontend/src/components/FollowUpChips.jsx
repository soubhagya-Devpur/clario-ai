export default function FollowUpChips({ followUps = [], onSelect }) {
  const questions = (Array.isArray(followUps) ? followUps : [])
    .filter((question) => typeof question === 'string' && question.trim())
    .slice(0, 3);

  if (questions.length === 0) return null;

  return (
    <section className="follow-up-section" aria-label="Suggested follow-up questions">
      <p className="follow-up-label">Keep exploring</p>
      <div className="follow-up-chips">
        {questions.map((question, index) => (
          <button
            key={`${question}-${index}`}
            type="button"
            className="follow-up-chip"
            onClick={() => onSelect(question)}
          >
            {question}
          </button>
        ))}
      </div>
    </section>
  );
}
