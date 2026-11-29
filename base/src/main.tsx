import { createRoot } from 'react-dom/client';
import './kit/kit.css';
import App from './App'; // nasce na etapa 5

createRoot(document.getElementById('raiz')!).render(<App />);
