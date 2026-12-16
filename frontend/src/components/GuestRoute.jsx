import { Navigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

function GuestRoute({ children }) {
  const { user, initializing } = useAuth();

  if (initializing) {
    return (
      <div className="container">
        <main className="card auth-card" role="status">Checking your session...</main>
      </div>
    );
  }

  return user ? <Navigate to="/" replace /> : children;
}

export default GuestRoute;
