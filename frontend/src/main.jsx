import React from 'react';
import ReactDOM from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import App from './App';
import { CalculationProvider } from './context/CalculationContext';
import { AuthProvider } from './context/AuthContext';
import './index.css';

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <BrowserRouter>
      <AuthProvider>
        <CalculationProvider>
          <App />
        </CalculationProvider>
      </AuthProvider>
    </BrowserRouter>
  </React.StrictMode>
);
