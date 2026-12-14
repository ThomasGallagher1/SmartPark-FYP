// main.jsx – the starting point Vite created: it puts the App into the page's #root element.
// StrictMode runs extra checks while developing; it does nothing in the built site.
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.jsx'
 
createRoot(document.getElementById('root')).render(
  <StrictMode>
    <App />
  </StrictMode>,
)