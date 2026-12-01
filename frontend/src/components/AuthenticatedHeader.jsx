import { Link } from 'react-router-dom';
import CFrameMark from './CFrameMark';

export default function AuthenticatedHeader({ user, onLogout }) {
  return (
    <header className="authenticated-header">
      <Link to="/app" className="authenticated-brand" aria-label="Clario app home">
        <CFrameMark className="authenticated-brand-mark" />
        <span>clario</span>
      </Link>
      <div className="authenticated-header-actions">
        <Link to="/profile" className="profile-pill">
          <span className="profile-avatar">
            {user.name?.charAt(0).toUpperCase() || 'U'}
          </span>
          <span>{user.name || 'User'}</span>
        </Link>
        {onLogout && (
          <button type="button" onClick={onLogout} className="header-logout">
            Log out
          </button>
        )}
      </div>
    </header>
  );
}
