import { useEffect } from 'react'
import { Route, Routes, useLocation } from 'react-router-dom'
import Landing from './pages/Landing.jsx'
import Login from './pages/Login.jsx'
import Register from './pages/Register.jsx'
import Scan from './pages/Scan.jsx'
import History from './pages/History.jsx'
import { Privacy, Terms } from './pages/Legal.jsx'
import NotFound from './pages/NotFound.jsx'

const TITLES = {
  '/': 'Food Label Scanner',
  '/login': 'Sign in · Food Label Scanner',
  '/register': 'Create account · Food Label Scanner',
  '/scan': 'Scan a label · Food Label Scanner',
  '/history': 'Your scans · Food Label Scanner',
  '/privacy': 'Privacy · Food Label Scanner',
  '/terms': 'Terms · Food Label Scanner',
}

export default function App() {
  const { pathname } = useLocation()
  useEffect(() => {
    document.title = TITLES[pathname] || 'Page not found · Food Label Scanner'
    window.scrollTo?.(0, 0)
  }, [pathname])

  return (
    <>
      <a className="skip-link" href="#main">
        Skip to content
      </a>
      <Routes>
        <Route path="/" element={<Landing />} />
        <Route path="/login" element={<Login />} />
        <Route path="/register" element={<Register />} />
        <Route path="/scan" element={<Scan />} />
        <Route path="/history" element={<History />} />
        <Route path="/privacy" element={<Privacy />} />
        <Route path="/terms" element={<Terms />} />
        <Route path="*" element={<NotFound />} />
      </Routes>
    </>
  )
}
