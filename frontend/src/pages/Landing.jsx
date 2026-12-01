import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { loginDemo } from '../services/api';

function updateTilt(event) {
  const { currentTarget, clientX, clientY } = event;
  const bounds = currentTarget.getBoundingClientRect();
  if (!bounds.width || !bounds.height) return;

  const tiltX = (0.5 - (clientY - bounds.top) / bounds.height) * 8;
  const tiltY = ((clientX - bounds.left) / bounds.width - 0.5) * 8;
  currentTarget.style.setProperty('--tilt-x', `${tiltX.toFixed(2)}deg`);
  currentTarget.style.setProperty('--tilt-y', `${tiltY.toFixed(2)}deg`);
}

function resetTilt(event) {
  event.currentTarget.style.setProperty('--tilt-x', '0deg');
  event.currentTarget.style.setProperty('--tilt-y', '0deg');
}

function getStoredUser() {
  try {
    return Boolean(JSON.parse(localStorage.getItem('clario_user')));
  } catch {
    localStorage.removeItem('clario_user');
    return false;
  }
}

function LandingBrandMark() {
  return (
    <svg
      className="landing-brand-mark"
      width="28"
      height="28"
      viewBox="0 0 28 28"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
      focusable="false"
    >
      <rect x="6" y="2" width="16" height="6" rx="2.5" fill="#0A0A0A" />
      <rect x="2" y="8" width="6" height="12" rx="2.5" fill="#0A0A0A" />
      <rect x="6" y="20" width="16" height="6" rx="2.5" fill="#0A0A0A" />
    </svg>
  );
}

function ProductPreview() {
  return (
    <section
      className="product-preview"
      aria-label="Clario workspace preview"
      onMouseMove={updateTilt}
      onMouseLeave={resetTilt}
    >
      <div className="preview-topbar">
        <div className="preview-window-dots" aria-hidden="true">
          <span />
          <span />
          <span />
        </div>
        <div className="preview-breadcrumb">
          <strong>Clario</strong>
          <span>/</span>
          <span>Distributed Systems</span>
        </div>
        <span className="preview-status"><i /> Learning workspace</span>
      </div>

      <div className="preview-panels">
        <article className="preview-explain">
          <div className="preview-panel-meta">
            <span className="preview-mode"><i /> EXPLAIN</span>
            <span className="preview-slide-count">Slide 1 of 4</span>
          </div>
          <h2>What is Consensus?</h2>
          <p>
            Consensus is how independent computers agree on one shared answer, even when
            messages arrive late or a machine goes offline.
          </p>
          <ul>
            <li>Each node proposes what it believes is true.</li>
            <li>A decision is committed when enough nodes agree.</li>
            <li>Every healthy node ends up with the same result.</li>
          </ul>
          <div className="preview-slide-footer">
            <span className="preview-progress"><i /><i /><i /><i /></span>
            <span>01 <b>/</b> 04</span>
          </div>
        </article>

        <article className="preview-editor">
          <div className="preview-editor-bar">
            <span><i /> consensus.ts</span>
            <span className="preview-language">TypeScript</span>
          </div>
          <div className="preview-code" aria-label="Consensus code example">
            <div><span className="code-line-number">1</span><code><b>const</b> votes = [<em>"yes"</em>, <em>"yes"</em>, <em>"no"</em>];</code></div>
            <div><span className="code-line-number">2</span><code><b>const</b> quorum = Math.floor(votes.length / 2) + 1;</code></div>
            <div><span className="code-line-number">3</span><code>&nbsp;</code></div>
            <div><span className="code-line-number">4</span><code><b>const</b> agreed = votes.find((vote) =&gt;</code></div>
            <div><span className="code-line-number">5</span><code>&nbsp;&nbsp;votes.filter((v) =&gt; v === vote).length &gt;= quorum</code></div>
            <div><span className="code-line-number">6</span><code>);</code></div>
            <div><span className="code-line-number">7</span><code>console.log(agreed ?? <em>"retry"</em>);</code></div>
          </div>
          <div className="preview-output">
            <div><span>OUTPUT</span><span className="output-success">SUCCESS</span></div>
            <p><i aria-hidden="true">›</i> consensus reached: yes</p>
          </div>
        </article>
      </div>
      <div className="preview-bottom-bar">
        <span><i /> Ready to explore</span>
        <span>EXPLAIN <b>·</b> CODE <b>·</b> UNDERSTAND</span>
      </div>
    </section>
  );
}

export default function Landing() {
  const navigate = useNavigate();
  const landingPageRef = useRef(null);
  const [demoLoading, setDemoLoading] = useState(false);
  const [demoError, setDemoError] = useState('');
  const destination = getStoredUser() ? '/app' : '/register';

  useEffect(() => {
    const revealSections = landingPageRef.current?.querySelectorAll('.scroll-reveal');
    if (!revealSections?.length) return undefined;

    if (!('IntersectionObserver' in window)) {
      revealSections.forEach((section) => section.classList.add('is-visible'));
      return undefined;
    }

    const observer = new IntersectionObserver((entries, currentObserver) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          entry.target.classList.add('is-visible');
          currentObserver.unobserve(entry.target);
        }
      });
    }, { threshold: 0.12 });

    revealSections.forEach((section) => observer.observe(section));
    return () => observer.disconnect();
  }, []);

  const handleDemoLogin = async () => {
    setDemoError('');
    setDemoLoading(true);
    try {
      const user = await loginDemo();
      localStorage.setItem('clario_user', JSON.stringify(user));
      navigate('/app');
    } catch (error) {
      setDemoError(
        error.response?.data?.error || 'The demo could not be opened. Please try again.',
      );
    } finally {
      setDemoLoading(false);
    }
  };

  return (
    <main className="landing-page" ref={landingPageRef}>
      <header className="landing-nav">
        <Link to="/" className="landing-brand" aria-label="Clario home">
          <LandingBrandMark />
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
          <p className="landing-eyebrow hero-badge"><span /> A little more clarity, every day</p>
          <h1>Make room for understanding</h1>
          <p className="hero-description">
            An AI-powered assistant that turns complex questions into structured, navigable concept
            slides and code cards. Learn concepts deeply without the clutter.
          </p>
          <div className="hero-actions">
            <Link className="hero-primary" to="/register">Get started <span aria-hidden="true">↗</span></Link>
            <button
              className="hero-secondary"
              type="button"
              onClick={handleDemoLogin}
              disabled={demoLoading}
              aria-busy={demoLoading}
            >
              <span aria-hidden="true">▷</span>
              {demoLoading ? 'Opening demo…' : 'Try Instant Demo'}
            </button>
          </div>
          <p className="hero-caption">No sign-up required <span aria-hidden="true">•</span> Explore with sample history</p>
          {demoError && <p className="demo-error" role="alert">{demoError}</p>}
        </div>
        <ProductPreview />
      </section>

      <section className="landing-ribbon" aria-label="Clario capabilities">
        <span>CONCEPTS</span><i /> <span>CODE</span><i /> <span>CREATIVITY</span><i /> <span>CLARITY</span>
      </section>

      <section className="steps-section scroll-reveal" id="features">
        <div className="steps-heading">
          <p className="landing-eyebrow steps-badge"><span /> Three simple steps</p>
          <h2>From question to clarity in seconds.</h2>
        </div>
        <div className="steps-flow" id="how-it-works">
          <article className="step-card" onMouseMove={updateTilt} onMouseLeave={resetTilt}>
            <span className="step-number">01</span>
            <h3>Ask anything</h3>
            <p>Bring any tricky concept, from distributed computing to a line of code.</p>
            <div className="step-input-preview">
              <span>What is Consensus?</span>
              <span aria-hidden="true">↗</span>
            </div>
          </article>

          <svg className="step-connector" viewBox="0 0 64 40" fill="none" aria-hidden="true">
            <path d="M2 29C17 29 15 11 32 11S47 29 60 29" />
            <path d="m54 23 6 6-6 6" />
          </svg>

          <article className="step-card" onMouseMove={updateTilt} onMouseLeave={resetTilt}>
            <span className="step-number">02</span>
            <h3>Choose Explain or Code</h3>
            <p>Select a guided visual breakdown or an executable code-focused answer.</p>
            <div className="step-mode-preview">
              <span>✦ Explain</span>
              <span><b aria-hidden="true">&lt;/&gt;</b> Code</span>
            </div>
          </article>

          <svg className="step-connector" viewBox="0 0 64 40" fill="none" aria-hidden="true">
            <path d="M2 29C17 29 15 11 32 11S47 29 60 29" />
            <path d="m54 23 6 6-6 6" />
          </svg>

          <article className="step-card" onMouseMove={updateTilt} onMouseLeave={resetTilt}>
            <span className="step-number">03</span>
            <h3>Learn &amp; save to your vault</h3>
            <p>Navigate slides at your own pace, review outputs, and build your library.</p>
            <span className="step-bookmark" aria-label="Saved to your vault">
              <svg viewBox="0 0 20 20" fill="none" aria-hidden="true">
                <path d="M5.5 3.5h9v13l-4.5-3-4.5 3v-13Z" />
              </svg>
            </span>
          </article>
        </div>
      </section>

      <section className="start-cta scroll-reveal" aria-labelledby="start-today-heading">
        <div className="start-cta-card">
          <div className="cta-wireframe" aria-hidden="true">
            <div className="cta-wire-cube">
              <span className="cta-cube-face cta-cube-front" />
              <span className="cta-cube-face cta-cube-back" />
              <span className="cta-cube-face cta-cube-right" />
              <span className="cta-cube-face cta-cube-left" />
              <span className="cta-cube-face cta-cube-top" />
              <span className="cta-cube-face cta-cube-bottom" />
            </div>
            <span className="cta-orbit cta-orbit-one" />
            <span className="cta-orbit cta-orbit-two" />
            <span className="cta-orbit cta-orbit-three" />
          </div>
          <p className="cta-badge"><span /> Start today</p>
          <h2 id="start-today-heading">Stop reading walls of AI text. Start understanding.</h2>
          <div className="cta-actions">
            <Link className="cta-primary" to="/register">Get started <span aria-hidden="true">↗</span></Link>
            <button
              className="cta-demo"
              type="button"
              onClick={handleDemoLogin}
              disabled={demoLoading}
              aria-busy={demoLoading}
            >
              <span aria-hidden="true">▷</span>
              {demoLoading ? 'Opening demo…' : 'Try Instant Demo'}
            </button>
          </div>
          <p className="cta-subtext">No sign-up required <span aria-hidden="true">•</span> Pre-loaded with sample history</p>
          {demoError && <p className="cta-error" role="alert">{demoError}</p>}
        </div>
      </section>

      <footer className="landing-footer">
        <div className="footer-main">
          <div className="footer-brand-block">
            <Link to="/" className="landing-brand"><LandingBrandMark /><span>clario</span></Link>
            <p>Make room for understanding.</p>
          </div>
          <nav className="footer-links" aria-label="Footer navigation">
            <a href="#features">What you can do</a>
            <a href="#how-it-works">How it works</a>
            <Link to="/login">Log in</Link>
            <button type="button" onClick={handleDemoLogin} disabled={demoLoading}>
              {demoLoading ? 'Opening demo…' : 'Try Demo'}
            </button>
          </nav>
        </div>
        <div className="footer-bottom">
          <span>© 2026 Clario</span>
        </div>
      </footer>
    </main>
  );
}
