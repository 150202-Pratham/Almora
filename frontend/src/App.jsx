import { BrowserRouter as Router, Routes, Route } from 'react-router-dom';
import { Toaster, toast } from 'react-hot-toast';
import { ThemeProvider } from './context/ThemeContext';
import { AuthProvider } from './context/AuthContext';
import { CartProvider } from './context/CartContext';

// Shell
import Navbar from './components/Navbar';
import Footer from './components/Footer';
import ProtectedRoute from './components/ProtectedRoute';
import AdminRoute from './components/AdminRoute';
import AdminLayout from './pages/AdminLayout';
import AdminDashboard from './pages/AdminDashboard';
import AdminProducts from './pages/AdminProducts';
import AdminOrders from './pages/AdminOrders';
import AdminReviews from './pages/AdminReviews';
import AdminUsers from './pages/AdminUsers';

// Pages
import Home from './pages/Home';
import ProductListing from './pages/ProductListing';
import ProductDetails from './pages/ProductDetails';
import Cart from './pages/Cart';
import Checkout from './pages/Checkout';
import Login from './pages/Login';
import Register from './pages/Register';
import Orders from './pages/Orders';
import OrderDetail from './pages/OrderDetail';
import ProfileSettings from './pages/ProfileSettings';
import EmailConfirmation from './pages/EmailConfirmation';
import NewArrivals from './pages/NewArrivals';
import AboutUs from './pages/AboutUs';
import ContactUs from './pages/ContactUs';

// Existing pages call showToast(message, type); map that onto react-hot-toast.
const showToast = (message, type = 'success') => {
  if (!message) return;

  if (type === 'error') {
    toast.error(message);
  } else if (type === 'warning') {
    toast(message, { icon: '⚠' });
  } else {
    toast.success(message);
  }
};

function App() {
  return (
    <Router>
      <ThemeProvider>
        <AuthProvider>
          <CartProvider>
            <div className="flex min-h-screen flex-col bg-canvas">
              <Navbar />

              <main className="flex-grow">
                <Routes>
                  <Route path="/" element={<Home showToast={showToast} />} />
                  <Route path="/products" element={<ProductListing showToast={showToast} />} />
                  <Route path="/products/:id" element={<ProductDetails showToast={showToast} />} />
                  <Route path="/cart" element={<Cart showToast={showToast} />} />
                  <Route path="/new-arrivals" element={<NewArrivals />} />
                  <Route path="/about-us" element={<AboutUs />} />
                  <Route path="/contact-us" element={<ContactUs />} />
                  <Route
                    path="/checkout"
                    element={
                      <ProtectedRoute>
                        <Checkout showToast={showToast} />
                      </ProtectedRoute>
                    }
                  />
                  <Route path="/login" element={<Login showToast={showToast} />} />
                  <Route path="/register" element={<Register showToast={showToast} />} />
                  <Route
                    path="/orders"
                    element={
                      <ProtectedRoute>
                        <Orders showToast={showToast} />
                      </ProtectedRoute>
                    }
                  />
                  <Route
                    path="/orders/:id"
                    element={
                      <ProtectedRoute>
                        <OrderDetail showToast={showToast} />
                      </ProtectedRoute>
                    }
                  />
                  <Route
                    path="/profile-settings"
                    element={
                      <ProtectedRoute>
                        <ProfileSettings />
                      </ProtectedRoute>
                    }
                  />
                  <Route path="/email-confirmation" element={<EmailConfirmation showToast={showToast} />} />
                  <Route
                    path="/admin"
                    element={
                      <AdminRoute>
                        <AdminLayout />
                      </AdminRoute>
                    }
                  >
                    <Route index element={<AdminDashboard />} />
                    <Route path="products" element={<AdminProducts />} />
                    <Route path="orders" element={<AdminOrders />} />
                    <Route path="reviews" element={<AdminReviews />} />
                    <Route path="users" element={<AdminUsers />} />
                  </Route>
                </Routes>
              </main>

              <Footer />
            </div>

            <Toaster
              position="bottom-right"
              gutter={12}
              containerStyle={{ zIndex: 120 }}
              toastOptions={{
                duration: 3500,
                style: {
                  background: 'rgb(var(--surface))',
                  color: 'rgb(var(--ink))',
                  border: '1px solid rgb(var(--line))',
                  borderRadius: '14px',
                  fontSize: '13px',
                  fontWeight: 500,
                  boxShadow: '0 24px 48px -28px rgb(17 16 15 / 0.5)',
                },
                success: {
                  iconTheme: { primary: 'rgb(var(--accent))', secondary: 'rgb(var(--accent-ink))' },
                },
                error: {
                  iconTheme: { primary: 'rgb(var(--danger))', secondary: 'rgb(var(--surface))' },
                },
              }}
            />
          </CartProvider>
        </AuthProvider>
      </ThemeProvider>
    </Router>
  );
}

export default App;
