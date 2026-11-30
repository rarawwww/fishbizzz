import { Navigate, Route, Routes } from 'react-router-dom';
import Layout from './components/Layout';
import Dashboard from './pages/Dashboard';
import Products from './pages/Products';
import SaleForm from './pages/SaleForm';
import History from './pages/History';
import Expenses from './pages/Expenses';
import Reports from './pages/Reports';
import Analysis from './pages/Analysis';
import SettingsPage from './pages/Settings';

export default function App() {
  return (
    <Layout>
      <Routes>
        <Route path="/" element={<Dashboard />} />
        <Route path="/barang" element={<Products />} />
        <Route path="/penjualan" element={<SaleForm key="baru" />} />
        <Route path="/penjualan/:id" element={<SaleForm key="edit" />} />
        <Route path="/riwayat" element={<History />} />
        <Route path="/pengeluaran" element={<Expenses />} />
        <Route path="/laporan" element={<Reports />} />
        <Route path="/analisis" element={<Analysis />} />
        <Route path="/pengaturan" element={<SettingsPage />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </Layout>
  );
}
