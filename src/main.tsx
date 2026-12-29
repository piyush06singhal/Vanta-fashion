import {createRoot} from 'react-dom/client';
import {AuthProvider} from './contexts/AuthContext';
import {StoreProvider} from './contexts/StoreContext';
import {ErrorBoundary} from './components/ErrorBoundary';
import App from './App.tsx';
import './index.css';

createRoot(document.getElementById('root')!).render(
  <ErrorBoundary>
    <AuthProvider>
      <StoreProvider>
        <App />
      </StoreProvider>
    </AuthProvider>
  </ErrorBoundary>
);
