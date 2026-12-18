import { useEffect } from 'react';
import { Navigate } from 'react-router-dom';
import { useVortexWeb3 } from '../context/VortexWeb3Context';
import { isTokenValid, clearSession, homeForRole } from '../utils/session';

export const ProtectedRoute = ({ role, children }) => {
  const { resetWallet } = useVortexWeb3();
  const valid = isTokenValid(localStorage.getItem('vortex_token'));

  if (!valid) clearSession();

  useEffect(() => {
    if (!valid) resetWallet();
  }, [valid, resetWallet]);

  if (!valid) return <Navigate to="/auth" replace />;

  const userRole = localStorage.getItem('vortex_role');
  if (role && userRole !== role) {
    return <Navigate to={homeForRole(userRole)} replace />;
  }
  return children;
};
