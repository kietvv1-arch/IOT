import DashboardPage from "./pages/DashboardPage";
import LoginPage from "./pages/LoginPage";
import useAuth from "./hooks/useAuth";

export default function App() {
  const { auth, setAuth, logout } = useAuth();

  if (!auth?.token || !auth?.user) {
    return <LoginPage onLogin={setAuth} />;
  }

  return <DashboardPage auth={auth} onLogout={logout} />;
}
