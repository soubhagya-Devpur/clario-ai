import { useState } from 'react';
import { extractCodeBlock, splitOutputFromCode } from './markdownUtils';

function getSection(slides, title) {
  return slides.find((slide) => slide.title?.toLowerCase() === title.toLowerCase())?.content || '';
}

function getExpectedOutput(slides) {
  const section = getSection(slides, 'Code + Example');
  const block = section.match(/```[^\n]*\n[\s\S]*?```/);
  if (!block) return '';
  const { code } = extractCodeBlock(block[0]);
  return splitOutputFromCode(code).output || '';
}

export default function PracticePanel({ slides }) {
  const [active, setActive] = useState('');
  const [questionIndex, setQuestionIndex] = useState(0);
  const [revealed, setRevealed] = useState(false);
  const [prediction, setPrediction] = useState('');
  const [exerciseHint, setExerciseHint] = useState(0);
  const [solutionVisible, setSolutionVisible] = useState(false);
  const expectedOutput = getExpectedOutput(slides);
  const quiz = [
    { question: 'What is the central idea?', answer: getSection(slides, 'Core Concept') },
    { question: 'Which edge cases need attention?', answer: getSection(slides, 'Edge Cases') },
    { question: 'What is the main complexity or trade-off?', answer: getSection(slides, 'Complexity & Trade-offs') },
  ];
  const hints = [
    'Start with the Core Concept section.',
    'Use the Step-by-Step Trace to follow the state changes.',
    'Check empty input, a single element, duplicates, and out-of-range values.',
  ];

  const selectActivity = (activity) => {
    setActive(activity);
    setRevealed(false);
    setQuestionIndex(0);
    setPrediction('');
    setExerciseHint(0);
    setSolutionVisible(false);
  };

  return (
    <section className="practice-panel" aria-label="Practice this explanation">
      <h2>Practice</h2>
      <div className="practice-actions">
        <button type="button" onClick={() => selectActivity('quiz')}>Quiz me</button>
        <button
          type="button"
          onClick={() => selectActivity('predict')}
          disabled={!expectedOutput}
        >
          Predict the output
        </button>
        <button type="button" onClick={() => selectActivity('exercise')}>Try an exercise</button>
      </div>

      {active === 'quiz' && (
        <div className="practice-activity">
          <p><strong>Question {questionIndex + 1} of 3:</strong> {quiz[questionIndex].question}</p>
          {revealed ? <div className="practice-answer">{quiz[questionIndex].answer || 'Review the explanation above, then describe the answer in your own words.'}</div> : (
            <button type="button" onClick={() => setRevealed(true)}>Show answer</button>
          )}
          {questionIndex < quiz.length - 1 && (
            <button
              type="button"
              onClick={() => {
                setQuestionIndex((index) => index + 1);
                setRevealed(false);
              }}
            >
              Next question
            </button>
          )}
        </div>
      )}

      {active === 'predict' && (
        <div className="practice-activity">
          <p>Before running the example, what output do you expect?</p>
          <label htmlFor="output-prediction">Your predicted output</label>
          <input
            id="output-prediction"
            value={prediction}
            onChange={(event) => setPrediction(event.target.value)}
          />
          <button type="button" onClick={() => setRevealed(true)} disabled={!prediction.trim()}>
            Check prediction
          </button>
          {revealed && (
            <p role="status">
              {prediction.trim() === expectedOutput.trim() ? 'Correct.' : 'Not quite.'}
              {' '}Verified output: <code>{expectedOutput}</code>
            </p>
          )}
        </div>
      )}

      {active === 'exercise' && (
        <div className="practice-activity">
          <p>Explain the approach in your own words, then test it against an edge case.</p>
          {exerciseHint > 0 && <p role="status">Hint {exerciseHint}: {hints[exerciseHint - 1]}</p>}
          {exerciseHint < hints.length && (
            <button type="button" onClick={() => setExerciseHint((hint) => hint + 1)}>
              Show hint {exerciseHint + 1}
            </button>
          )}
          <button type="button" onClick={() => setSolutionVisible((visible) => !visible)}>
            {solutionVisible ? 'Hide suggested approach' : 'Show suggested approach'}
          </button>
          {solutionVisible && (
            <div className="practice-answer">
              {getSection(slides, 'Core Concept')}
              <p>{getSection(slides, 'Step-by-Step Trace')}</p>
            </div>
          )}
        </div>
      )}
    </section>
  );
}
