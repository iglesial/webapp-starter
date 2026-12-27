import { Outlet } from 'react-router-dom';
import { PageErrorBoundary } from '../errors/PageErrorBoundary';
import { Navbar } from './Navbar';
import { Footer } from './Footer';
import './AppShell.css';

export function AppShell() {
  return (
    <div className="app-shell">
      <Navbar />
      {/* Inside the shell, so a page that fails keeps its navbar and footer. */}
      <PageErrorBoundary>
        <Outlet />
      </PageErrorBoundary>
      <Footer />
    </div>
  );
}
