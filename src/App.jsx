import { Navigate, Route, Routes } from 'react-router-dom'
import { AuthProvider, useAuth } from './auth.jsx'
import Layout from './components/Layout.jsx'
import Login from './pages/Login.jsx'
import Inputs from './pages/Inputs.jsx'
import Project from './pages/Project.jsx'
import ProjectList from './pages/ProjectList.jsx'
import Run from './pages/Run.jsx'
import Fetch from './pages/Fetch.jsx'
import Report from './pages/Report.jsx'
import Token from './pages/Token.jsx'

function Protected({ children }) {
  const { user, ready } = useAuth()
  if (!ready) return <div className="grid min-h-screen place-items-center text-slate-500">Loading…</div>
  return user ? children : <Navigate to="/login" replace />
}

export default function App() {
  return (
    <AuthProvider>
      <Routes>
        <Route path="/login" element={<Login />} />
        <Route element={<Protected><Layout /></Protected>}>
          <Route index element={<Navigate to="/project" replace />} />
          <Route path="/inputs" element={<Inputs />} />
          <Route path="/project" element={<ProjectList />} />
          <Route path="/project/:id" element={<Project />} />
          <Route path="/run" element={<Run />} />
          <Route path="/fetch" element={<Fetch />} />
          <Route path="/report" element={<Report />} />
          <Route path="/token" element={<Token />} />
        </Route>
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </AuthProvider>
  )
}
