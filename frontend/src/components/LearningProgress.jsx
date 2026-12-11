export default function LearningProgress({ progress }) {
  const dueItems = progress.topics
    .map((item) => {
      const nextReview = item.reviewSchedule?.find((date) => new Date(date).getTime() >= Date.now());
      return nextReview ? { topic: item.topic, nextReview } : null;
    })
    .filter(Boolean)
    .slice(0, 3);

  return (
    <section className="learning-progress" aria-label="Learning progress">
      <p><strong>{progress.topics.length}</strong> topics learned</p>
      <p><strong>{progress.streak}</strong> day learning streak</p>
      {dueItems.length > 0 && (
        <div>
          <h2>Review schedule</h2>
          <ul>
            {dueItems.map((item) => (
              <li key={`${item.topic}-${item.nextReview}`}>
                {item.topic} <time dateTime={item.nextReview}>{new Date(item.nextReview).toLocaleDateString()}</time>
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
}
