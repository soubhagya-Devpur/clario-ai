import { Link } from 'react-router-dom';

export default function DemoUpgradeCard() {
  return (
    <section className="demo-upgrade-card" aria-labelledby="demo-upgrade-title">
      <p className="demo-upgrade-eyebrow">INSTANT DEMO LIMIT REACHED</p>
      <h2 id="demo-upgrade-title">Continue learning with a free account.</h2>
      <p className="demo-upgrade-description">
        Create a free account for continued access and your own saved history. AI provider limits may apply.
      </p>
      <div className="demo-upgrade-actions">
        <Link to="/register" className="demo-upgrade-primary">Create a Free Account</Link>
        <Link to="/login" className="demo-upgrade-secondary">Log In</Link>
      </div>
    </section>
  );
}
