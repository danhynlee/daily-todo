import '@fontsource-variable/inter-tight';
import '@fontsource-variable/jetbrains-mono';
import './styles/tokens.css';
import './styles/global.css';

import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App, AppShellLoading } from './App';
import { AuthProvider } from './state/AuthProvider';
import { DataProvider } from './state/DataProvider';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <AuthProvider>
      <DataProvider fallback={<AppShellLoading />}>
        <App />
      </DataProvider>
    </AuthProvider>
  </StrictMode>,
);
