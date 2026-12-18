import { lazy, Suspense } from 'react';
import { BrowserRouter as Router, Routes, Route } from 'react-router-dom';
import { VortexWeb3Provider } from './context/VortexWeb3Context';
import { ProtectedRoute } from './components/ProtectedRoute';

const LandingPortal = lazy(() => import('./pages/LandingPortal').then((m) => ({ default: m.LandingPortal })));
const VortexAuth = lazy(() => import('./pages/VortexAuth').then((m) => ({ default: m.VortexAuth })));
const GigBoard = lazy(() => import('./pages/GigBoard').then((m) => ({ default: m.GigBoard })));
const PostGig = lazy(() => import('./pages/PostGig').then((m) => ({ default: m.PostGig })));
const ClientDashboard = lazy(() => import('./pages/ClientDashboard').then((m) => ({ default: m.ClientDashboard })));
const FreelancerDashboard = lazy(() => import('./pages/FreelancerDashboard').then((m) => ({ default: m.FreelancerDashboard })));
const AdminDashboard = lazy(() => import('./pages/AdminDashboard').then((m) => ({ default: m.AdminDashboard })));

const Spinner = () => (
  <div className="min-h-screen bg-[#0d1117] flex items-center justify-center" role="status" aria-label="Loading">
    <div className="w-10 h-10 rounded-full border-4 border-[#30363d] border-t-[#00f2fe] animate-spin"></div>
  </div>
);

function App() {
  return (
    <VortexWeb3Provider>
      <Router>
        <Suspense fallback={<Spinner />}>
          <Routes>
            <Route path="/" element={<LandingPortal />} />
            <Route path="/auth" element={<VortexAuth />} />
            <Route path="/gigs" element={<GigBoard />} />
            <Route path="/client/post-job" element={<ProtectedRoute role="client"><PostGig /></ProtectedRoute>} />
            <Route path="/portal/client" element={<ProtectedRoute role="client"><ClientDashboard /></ProtectedRoute>} />
            <Route path="/portal/freelancer" element={<ProtectedRoute role="freelancer"><FreelancerDashboard /></ProtectedRoute>} />
            <Route path="/portal/admin" element={<ProtectedRoute role="admin"><AdminDashboard /></ProtectedRoute>} />
          </Routes>
        </Suspense>
      </Router>
    </VortexWeb3Provider>
  );
}

export default App;
