import { useEffect, useState } from "react"
import { syncAdminSession } from "./api/words"
import { BrowserRouter, Routes, Route, useLocation } from "react-router-dom"
import NavBar from "./components/NavBar"
import Footer from "./components/Footer"
import HomePage from "./pages/HomePage"
import AddWordPage from "./pages/AddWordPage"
import WordDetailPage from "./pages/WordDetailPage"
import AdminPage from "./pages/AdminPage"

// Start each new page at the top (but leave in-page #anchors alone).
function ScrollToTop() {
  const { pathname } = useLocation()
  useEffect(() => {
    window.scrollTo(0, 0)
  }, [pathname])
  return null
}

export default function App() {
  // Re-render once the admin session is checked, so Edit links reflect it.
  const [, setAdminChecked] = useState(false)
  useEffect(() => {
    syncAdminSession().finally(() => setAdminChecked(true))
  }, [])

  return (
    <BrowserRouter>
      <ScrollToTop />
      <NavBar />
      <main>
        <Routes>
          <Route path="/"          element={<HomePage />} />
          <Route path="/add"       element={<AddWordPage key="add" />} />
          <Route path="/words/:id" element={<WordDetailPage />} />
          <Route path="/words/:id/edit" element={<AddWordPage key="edit" />} />
          <Route path="/admin"     element={<AdminPage />} />
        </Routes>
      </main>
      <Footer />
    </BrowserRouter>
  )
}
