import { useEffect, useState } from "react";
import { BrowserRouter, Route, Routes, useLocation } from "react-router-dom";
import { NotFound } from "./pages/NotFound";
import { ScrollManager } from "./components/ScrollManager";
import { Header, TabBar } from "./components/Header";
import { SchoolProvider } from "./lib/school";
import { Footer } from "./components/Footer";
import { CartDrawer } from "./components/CartDrawer";
import { CartProvider } from "./lib/cart";
import { MenuProvider, MenuSheet } from "./components/Menu";
import { Home } from "./pages/Home";
import { Schools } from "./pages/Schools";
import { SchoolPage } from "./pages/SchoolPage";
import { Collection } from "./pages/Collection";
import { ProductPage } from "./pages/ProductPage";
import { SizeGuide } from "./pages/SizeGuide";
import { About } from "./pages/About";
import { Delivery } from "./pages/Delivery";

/** Each address gets its own copy of its page, so a page always starts from its own data: Back lands on a
    finished page at the height it had, and its scroll position can be put back at once. */
function Pages() {
  const { pathname } = useLocation();
  // The first page of a visit is the prerendered page taken over as it stands: nothing moves. A page reached from
  // inside the site lets the first rows of its lists step in (`.page-in` in index.css).
  const [first] = useState(pathname);
  const [moved, setMoved] = useState(false);
  useEffect(() => { if (pathname !== first) setMoved(true); }, [pathname, first]);
  return (
    <div className={moved || pathname !== first ? "page-in" : undefined}>
    <Routes key={pathname}>
      <Route path="/" element={<Home />} />
      <Route path="/schools" element={<Schools />} />
      <Route path="/schools/:slug" element={<SchoolPage />} />
      <Route path="/collections/:handle" element={<Collection />} />
      <Route path="/products/:handle" element={<ProductPage />} />
      <Route path="/size-guide" element={<SizeGuide />} />
      <Route path="/about" element={<About />} />
      <Route path="/delivery" element={<Delivery />} />
      <Route path="*" element={<NotFound />} />
    </Routes>
    </div>
  );
}

export default function App() {
  return (
    <BrowserRouter basename={import.meta.env.BASE_URL}>
      <CartProvider>
      <SchoolProvider>
      <MenuProvider>
        <a href="#main" className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-2 focus:z-50 focus:rounded-ctl focus:bg-sun focus:px-4 focus:py-3 focus:font-semibold focus:text-ink">Skip to content</a>
        <ScrollManager />
        <Header />
        <main id="main">
          <Pages />
        </main>
        <Footer />
        <TabBar />
        <CartDrawer />
        <MenuSheet />
      </MenuProvider>
      </SchoolProvider>
      </CartProvider>
    </BrowserRouter>
  );
}
