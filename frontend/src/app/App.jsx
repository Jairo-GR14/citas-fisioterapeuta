import { AuthProvider } from '../features/auth/AuthProvider.jsx';
import { AppRoutes } from '../features/navigation/AppRoutes.jsx';

export function App() {
  return <AuthProvider><AppRoutes /></AuthProvider>;
}
