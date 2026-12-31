import { lazy, Suspense } from "react";
import { BrowserRouter, Route, Routes } from "react-router-dom";
import MenuProvider from "./context/MenuProvider.jsx";
import AuthProvider from "./context/AuthProvider.jsx";
import NewYearProvider from "./context/NewYearProvider.jsx";
import StorefrontPage from "./pages/StorefrontPage.jsx";

// The merchant console and the invoice/receipt page are separate chunks: customers browsing the menu never download them.
const MerchantPage = lazy(() => import("./pages/MerchantPage.jsx"));
const LoginPage = lazy(() => import("./pages/LoginPage.jsx"));
const OAuthCallbackPage = lazy(() => import("./pages/OAuthCallbackPage.jsx"));
const InvoicePage = lazy(() => import("./pages/InvoicePage.jsx"));
const MockPaymentPage = lazy(() => import("./pages/MockPaymentPage.jsx"));
const NotFoundPage = lazy(() => import("./pages/NotFoundPage.jsx"));
const FeedbackPage = lazy(() => import("./pages/FeedbackPage.jsx"));

const basename = import.meta.env.BASE_URL.replace(/\/$/, "") || "/";

const Loading = () => <div className="flex min-h-svh items-center justify-center bg-oat-100" role="status" aria-label="Loading"><div className="h-8 w-8 animate-spin rounded-full border-2 border-leaf-200 border-t-leaf-700" /></div>;

export default function App() {
  return (
    <BrowserRouter basename={basename}>
      <MenuProvider>
        <AuthProvider>
          <NewYearProvider>
          <Suspense fallback={<Loading />}>
            <Routes>
              <Route path="/" element={<StorefrontPage />} />
              {/* /menu is kept for SEO continuity (it is in sitemap.xml); it renders the same page scrolled to the menu. */}
              <Route path="/menu" element={<StorefrontPage scrollToMenu />} />
              {/* Direct links to specific dishes that lead to the menu with the modal open */}
              <Route path="/dish/:id" element={<StorefrontPage scrollToMenu />} />
              <Route path="/item/:id" element={<StorefrontPage scrollToMenu />} />
              <Route path="/favorites" element={<StorefrontPage view="favorites" />} />
              <Route path="/profile" element={<StorefrontPage view="profile" />} />
            <Route path="/transactions" element={<StorefrontPage view="transactions" />} />
              <Route path="/login" element={<LoginPage />} />
              <Route path="/auth/callback" element={<OAuthCallbackPage />} />
              <Route path="/invoice/:id" element={<InvoicePage />} />
              {/* Demo payment page: stands in for Paystack until the account is connected (demo/live) */}
              <Route path="/pay/demo/:id" element={<MockPaymentPage />} />
              <Route path="/feedback" element={<FeedbackPage />} />
              <Route path="/merchant" element={<MerchantPage />} />
              <Route path="*" element={<NotFoundPage />} />
            </Routes>
          </Suspense>
          </NewYearProvider>
        </AuthProvider>
      </MenuProvider>
    </BrowserRouter>
  );
}