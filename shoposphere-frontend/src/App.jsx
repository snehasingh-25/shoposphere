import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import { AuthProvider } from "./context/AuthContext";
import { CartProvider } from "./context/CartContext";
import { ToastProvider } from "./context/ToastContext";
import { UserAuthProvider } from "./context/UserAuthContext";
import { WishlistProvider } from "./context/WishlistContext";
import { RecentlyViewedProvider } from "./context/RecentlyViewedContext";
import { CouponProvider } from "./context/CouponContext";
import Navbar from "./components/Navbar";
import BottomMenuBar from "./components/BottomMenuBar";
import Footer from "./components/Footer";
import FollowUsStrip from "./components/FollowUsStrip";
import GoogleReviewsSection from "./components/GoogleReviewsSection";
import AnimeFramesBottomWidget from "./components/AnimeFramesBottomWidget";
import ProtectedRoute from "./components/ProtectedRoute";
import ChatBot from "./components/ChatBot";
import WhatsAppFloatingButton from "./components/WhatsAppFloatingButton";
import ScrollToTop from "./components/ScrollToTop";
import AnnouncementBar from "./components/AnnouncementBar";
import ToastViewport from "./components/ToastViewport";

import Home from "./pages/Home";
import About from "./pages/About";
import Contact from "./pages/Contact";
import NewArrivals from "./pages/NewArrivals";
import CategoriesPage from "./pages/CategoriesPage";
import AnimeFrames from "./pages/AnimeFrames";
import CustomAnimeFramePage from "./pages/CustomAnimeFramePage";
import ProductDetail from "./pages/ProductDetail";
import Cart from "./pages/Cart";
import Checkout from "./pages/Checkout";
import OrderSuccess from "./pages/OrderSuccess";
import Search from "./pages/Search";
import AdminLogin from "./pages/AdminLogin";
import AdminLayout from "./components/AdminLayout";
import AdminDashboard from "./pages/AdminDashboard";
import AdminOrdersPage from "./pages/admin/AdminOrdersPage";
import AdminOrderDetailPage from "./pages/admin/AdminOrderDetailPage";
import AdminAnalyticsPage from "./pages/admin/AdminAnalyticsPage";
import AdminInventoryPage from "./pages/admin/AdminInventoryPage";
import AdminReviewsPage from "./pages/admin/AdminReviewsPage";
import AdminCouponsPage from "./pages/admin/AdminCouponsPage";
import AdminAnimeBundlesPage from "./pages/admin/AdminAnimeBundlesPage";
import AdminAnimeCategoriesPage from "./pages/admin/AdminAnimeCategoriesPage";
import AdminAnimeDesignsPage from "./pages/admin/AdminAnimeDesignsPage";
import AdminHangFrameVideoPage from "./pages/admin/AdminHangFrameVideoPage";
import AdminFramesBannersPage from "./pages/admin/AdminFramesBannersPage";
import AdminSearchResultsPage from "./pages/admin/AdminSearchResultsPage";
import Login from "./pages/Login";
import Signup from "./pages/Signup";
import OAuthCallback from "./pages/OAuthCallback";
import Profile from "./pages/Profile";
import ProfileAddresses from "./pages/ProfileAddresses";
import MyOrders from "./pages/MyOrders";
import OrderDetails from "./pages/OrderDetails";
import Wishlist from "./pages/Wishlist";
import { useUserAuth } from "./context/UserAuthContext";

function CheckoutRouteGuard() {
  const { isAuthenticated, loading } = useUserAuth();

  if (loading) {
    return null;
  }

  return isAuthenticated ? <Checkout /> : <Navigate to="/signup" replace />;
}

function PublicLayout() {
  return (
    <>
      <AnnouncementBar />
      <Navbar />
      <div>
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/shop" element={<Home />} />
          <Route path="/categories" element={<CategoriesPage />} />
          <Route path="/category/:slug" element={<CategoriesPage />} />
          <Route path="/anime-frames" element={<AnimeFrames />} />
          <Route path="/anime-frames/customize" element={<CustomAnimeFramePage />} />
          <Route path="/anime-frames/:categorySlug/:subSlug" element={<AnimeFrames />} />
          <Route path="/anime-frames/:categorySlug" element={<AnimeFrames />} />
          <Route path="/new" element={<NewArrivals />} />
          <Route path="/about" element={<About />} />
          <Route path="/contact" element={<Contact />} />
          <Route path="/product/:id" element={<ProductDetail />} />
          <Route path="/cart" element={<Cart />} />
          <Route path="/checkout" element={<CheckoutRouteGuard />} />
          <Route path="/order-success" element={<OrderSuccess />} />
          <Route path="/login" element={<Login />} />
          <Route path="/signup" element={<Signup />} />
          <Route path="/auth/callback" element={<OAuthCallback />} />
          <Route path="/profile" element={<Profile />} />
          <Route path="/profile/addresses" element={<ProfileAddresses />} />
          <Route path="/profile/orders" element={<MyOrders />} />
          <Route path="/profile/wishlist" element={<Wishlist />} />
          <Route path="/orders/:id" element={<OrderDetails />} />
          <Route path="/search" element={<Search />} />
        </Routes>
      </div>
      <AnimeFramesBottomWidget />
      <GoogleReviewsSection />
      <FollowUsStrip />
      <Footer />
      <div className="h-19 md:hidden" aria-hidden />
      <BottomMenuBar />
      {/* <ChatBot /> */}
    </>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <ToastProvider>
        <UserAuthProvider>
          <WishlistProvider>
          <RecentlyViewedProvider>
          <CartProvider>
          <CouponProvider>
          <BrowserRouter>
            <ScrollToTop />
            <ToastViewport />
            <WhatsAppFloatingButton />
            <Routes>
              {/* Admin: login has no layout; all other admin routes share sidebar + header via AdminLayout */}
              <Route path="/admin/login" element={<AdminLogin />} />
              <Route
                path="/admin"
                element={
                  <ProtectedRoute>
                    <AdminLayout />
                  </ProtectedRoute>
                }
              >
                <Route index element={<Navigate to="/admin/dashboard" replace />} />
                <Route path="dashboard" element={<AdminDashboard />} />
                <Route path="orders" element={<AdminOrdersPage />} />
                <Route path="orders/:id" element={<AdminOrderDetailPage />} />
                <Route path="analytics" element={<AdminAnalyticsPage />} />
                <Route path="inventory" element={<AdminInventoryPage />} />
                <Route path="reviews" element={<AdminReviewsPage />} />
                <Route path="coupons" element={<AdminCouponsPage />} />
                <Route path="anime-bundles" element={<AdminAnimeBundlesPage />} />
                <Route path="anime-categories" element={<AdminAnimeCategoriesPage />} />
                <Route path="anime-designs" element={<AdminAnimeDesignsPage />} />
                <Route path="anime-frames" element={<Navigate to="/admin/dashboard" replace />} />
                <Route path="hang-frame-video" element={<AdminHangFrameVideoPage />} />
                <Route path="frames-banners" element={<AdminFramesBannersPage />} />
                <Route path="search" element={<AdminSearchResultsPage />} />
              </Route>

              {/* Public Routes */}
              <Route path="/*" element={<PublicLayout />} />
            </Routes>
          </BrowserRouter>
          </CouponProvider>
          </CartProvider>
          </RecentlyViewedProvider>
          </WishlistProvider>
        </UserAuthProvider>
      </ToastProvider>
    </AuthProvider>
  );
}
