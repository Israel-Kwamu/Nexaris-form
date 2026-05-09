import { Routes, Route } from 'react-router-dom';
import LeadForm from './pages/LeadForm';
import AdminDashboard from './pages/AdminDashboard';
import AdminLogin from './pages/AdminLogin';

export default function App() {
  return (
    <Routes>
      <Route path="/" element={<LeadForm />} />
      <Route path="/admin/login" element={<AdminLogin />} />
      <Route path="/admin" element={<AdminDashboard />} />
    </Routes>
  );
}
