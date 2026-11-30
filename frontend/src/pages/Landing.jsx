import { Link } from 'react-router-dom';

const features = [
  {
    number: '01',
    title: 'Ask without limits',
    description: 'Bring the questions you have been sitting with, from a tricky concept to a line of code.',
  },
  {
    number: '02',
    title: 'Understand the why',
    description: 'Get clear, structured explanations that make complicated ideas feel approachable.',
  },
  {
    number: '03',
    title: 'Pick up where you left off',
    description: 'Your explanations stay in your history, ready whenever you want to revisit them.',
  },
];

function getStoredUser() {
  try {
    return Boolean(JSON.parse(localStorage.getItem('clario_user')));
  } catch {
    localStorage.removeItem('clario_user');
    return false;
  }
}

export default function Landing() {
  const destination = getStoredUser() ? '/app' : '/register';

  return (
    <main className="landing-page">
      <header className="landing-nav">
        <Link to="/" className="landing-brand" aria-label="Clario home">
          <span className="brand-mark">c</span>
          <span>clario</span>
        </Link>
        <nav className="landing-links" aria-label="Main navigation">
          <a href="#features">What you can do</a>
          <a href="#how-it-works">How it works</a>
        </nav>
        <div className="landing-nav-actions">
          <Link className="landing-login" to="/login">Log in</Link>
          <Link className="landing-nav-cta" to={destination}>Get started <span aria-hidden="true">↗</span></Link>
        </div>
      </header>

      <section className="landing-hero">
        <div className="hero-copy">
          <p className="landing-eyebrow"><span /> A little more clarity, every day</p>
          <h1>Make room<br />for <em>understanding.</em></h1>
          <p className="hero-description">
            Big questions deserve thoughtful answers. Clario turns your doubts into clear explanations
            and useful code, one idea at a time.
          </p>
          <div className="hero-actions">
            <Link className="hero-primary" to={destination}>Start learning <span aria-hidden="true">↗</span></Link>
            <a className="hero-secondary" href="#how-it-works">See how it works <span aria-hidden="true">↓</span></a>
          </div>
          <div className="hero-footnote">
            <div className="avatar-stack" aria-hidden="true"><span>C</span><span>+</span><span>↗</span></div>
            <p>A calm space for curious minds.</p>
          </div>
        </div>

        <div className="hero-art" aria-label="Abstract animated glass sculpture">
          <div className="art-grid" />
          <div className="art-orbit orbit-one" />
          <div className="art-orbit orbit-two" />
          <div className="art-orbit orbit-three" />
          <div className="art-sphere">
            <div className="sphere-highlight" />
            <div className="sphere-shadow" />
            <div className="sphere-cut" />
          </div>
          <div className="art-spark spark-one" />
          <div className="art-spark spark-two" />
          <div className="art-note note-top"><span className="note-kicker">A QUESTION</span><strong>“Why does it work?”</strong></div>
          <div className="art-note note-bottom"><span className="note-index">01 / 03</span><strong>Start with curiosity.</strong><span className="note-line" /></div>
          <div className="art-caption">THOUGHT, MADE CLEAR <span>— CLARIO</span></div>
        </div>
      </section>

      <section className="landing-ribbon" aria-label="Clario capabilities">
        <span>CONCEPTS</span><i /> <span>CODE</span><i /> <span>CREATIVITY</span><i /> <span>CLARITY</span>
      </section>

      <section className="features-section" id="features">
        <div className="section-heading">
          <p className="landing-eyebrow"><span /> A better way to get unstuck</p>
          <h2>Curiosity, meet clarity.</h2>
          <p>Less searching in circles. More moments when it finally clicks.</p>
        </div>
        <div className="feature-grid">
          {features.map((feature) => (
            <article className="feature-card" key={feature.number}>
              <span className="feature-number">{feature.number}</span>
              <span className="feature-mark" aria-hidden="true">↗</span>
              <h3>{feature.title}</h3>
              <p>{feature.description}</p>
            </article>
          ))}
        </div>
      </section>

      <section className="how-section" id="how-it-works">
        <div className="how-stamp" aria-hidden="true">ASK<br />LEARN<br />GROW<span>✳</span></div>
        <div>
          <p className="landing-eyebrow"><span /> Simple by design</p>
          <h2>One question<br />can change everything.</h2>
          <p>Tell Clario what you are trying to understand. Choose a guided explanation or a code-focused answer, then explore at your own pace.</p>
          <Link className="how-link" to={destination}>Find your clarity <span aria-hidden="true">↗</span></Link>
        </div>
        <div className="how-steps">
          <div><span>01</span><p>Ask what is on your mind</p></div>
          <div><span>02</span><p>Choose explain or code</p></div>
          <div><span>03</span><p>Learn it your way</p></div>
        </div>
      </section>

      <footer className="landing-footer">
        <Link to="/" className="landing-brand"><span className="brand-mark">c</span><span>clario</span></Link>
        <p>Stay curious. Keep becoming.</p>
        <span className="footer-note">MADE FOR THE MOMENT IT CLICKS <i>✳</i></span>
      </footer>
    </main>
  );
}
