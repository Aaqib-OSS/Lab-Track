
/*
  Routing (from the preact-iso package)
  LocationProvider: lets any component ask "what's the current URL?"
  Router:           looks at the URL and shows the matching route
  Route:            one line of the route table, "this path shows this component"
*/
import { LocationProvider, Router, Route } from "preact-iso";

// Styles
import "./styles/global.css";

// Components
import { CurrentUserProvider } from "./lib/currentUser"; // Who's logged in? (and their role)
import { Layout } from "./components/Layout";            // The page layout (header, nav, main content)
import { RequireRole } from "./components/RequireRole";  // Only show this page if the user has the right role

// Pages
import { Home } from "./pages/Home";                      // The home page (redirects to login or inventory)
import Login from "./pages/Login";                        // The login page (anyone can see this)
import { AdminCatalog } from "./pages/AdminCatalog";      // Medicine & Vitamin Inventory
import { Categories } from "./pages/Categories";          // Browse by dosage category
import { LowStock } from "./pages/LowStock";              // Low / Out of stock alerts
import { StockAdjust } from "./pages/StockAdjust";        // Dispense & Restock (admin)
import { NotFound } from "./pages/NotFound";
import Landing from "./pages/Landing";

const signedIn = (Page) => (props) => (
  <RequireRole>
    <Page {...props} />
  </RequireRole>
);
const adminOnly = (Page) => (props) => (
  <RequireRole role="admin">
    <Page {...props} />
  </RequireRole>
);

const InventoryPage = signedIn(AdminCatalog);
const CategoriesPage = signedIn(Categories);
const LowStockPage = signedIn(LowStock);
const StockAdjustPage = adminOnly(StockAdjust);

export function App() {
  return (
    <CurrentUserProvider>
      <LocationProvider>
        <Layout>
          <Router>
            <Route path="/" component={Home} />
            <Route path="/login" component={Login} />
            <Route path="/landing" component={Landing} />

            <Route path="/inventory" component={InventoryPage} />
            <Route path="/admin/catalog" component={InventoryPage} />
            <Route path="/categories" component={CategoriesPage} />
            <Route path="/low-stock" component={LowStockPage} />
            <Route path="/stock" component={StockAdjustPage} />

            <Route default component={NotFound} />
          </Router>
        </Layout>
      </LocationProvider>
    </CurrentUserProvider>
  );
}