import { useState, useEffect } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { API } from "../api";
import { useToast } from "../context/ToastContext";
import ProductForm from "../components/admin/ProductForm";
import CategoryForm from "../components/admin/CategoryForm";
import ProductList from "../components/admin/ProductList";
import CategoryList from "../components/admin/CategoryList";
import MessageList from "../components/admin/MessageList";
import ReelForm from "../components/admin/ReelForm";
import ReelList from "../components/admin/ReelList";
import BannerForm from "../components/admin/BannerForm";
import BannerList from "../components/admin/BannerList";
import AnnouncementForm from "../components/admin/AnnouncementForm";
import AnnouncementList from "../components/admin/AnnouncementList";
import AdminSearchBar from "../components/admin/AdminSearchBar";
import AdminAnimeCategoriesPage from "./admin/AdminAnimeCategoriesPage";
import AdminAnimeFramesPage from "./admin/AdminAnimeFramesPage";

const DASHBOARD_TABS = ["products", "categories", "announcements", "reels", "messages"];

export default function AdminDashboard() {
  const { logout, user } = useAuth();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const toast = useToast();
  const tabFromUrl = searchParams.get("tab") || "products";
  const productCatalog = searchParams.get("catalog") === "frames" ? "frames" : "shop";
  const frameEditId = searchParams.get("edit") || null;
  const [activeTab, setActiveTab] = useState(DASHBOARD_TABS.includes(tabFromUrl) ? tabFromUrl : "products");

  useEffect(() => {
    const t = searchParams.get("tab") || "products";
    if (DASHBOARD_TABS.includes(t)) {
      setActiveTab(t);
      return;
    }
    setActiveTab("products");
    setSearchParams({}, { replace: true });
  }, [searchParams, setSearchParams]);
  const [products, setProducts] = useState([]);
  const [categories, setCategories] = useState([]);
  const [messages, setMessages] = useState([]);
  const [reels, setReels] = useState([]);
  const [banners, setBanners] = useState([]);
  const [loading, setLoading] = useState(true);
  const [editingProduct, setEditingProduct] = useState(null);
  const [editingCategory, setEditingCategory] = useState(null);
  const [newCategoryParentId, setNewCategoryParentId] = useState("");
  const [editingReel, setEditingReel] = useState(null);
  const [editingBanner, setEditingBanner] = useState(null);
  const [announcements, setAnnouncements] = useState([]);
  const [editingAnnouncement, setEditingAnnouncement] = useState(null);

  useEffect(() => {
    loadData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeTab, productCatalog]);

  const loadData = async () => {
    if (activeTab === "products" && productCatalog === "frames") {
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      if (activeTab === "products" && productCatalog === "shop") {
        const [productsRes, categoriesRes] = await Promise.all([
          fetch(`${API}/products?isAnimeFrame=false&all=true`),
          fetch(`${API}/categories?includeAnime=false`),
        ]);
        
        if (!productsRes.ok) {
          const errorData = await productsRes.json();
          console.error("Error fetching products:", errorData);
          toast.error(`Error loading products: ${errorData.error || productsRes.statusText}`);
          setProducts([]);
        } else {
          const productsData = await productsRes.json();
          setProducts(Array.isArray(productsData) ? productsData : []);
        }
        
        if (categoriesRes.ok) {
          const categoriesData = await categoriesRes.json();
          setCategories(Array.isArray(categoriesData) ? categoriesData : []);
        }
      } else if (activeTab === "categories") {
        const res = await fetch(`${API}/categories?includeAnime=false`); // Regular categories only for admin CRUD
        if (res.ok) {
          const data = await res.json();
          setCategories(data);
        }
      } else if (activeTab === "messages") {
        const res = await fetch(`${API}/contact`, { credentials: "include" });
        if (res.ok) {
          const data = await res.json();
          setMessages(data);
        } else if (res.status === 401) {
          toast.error("Session expired. Please login again.");
          logout();
        }
      } else if (activeTab === "reels") {
        const res = await fetch(`${API}/reels/all`, { credentials: "include" });
        if (res.ok) {
          const data = await res.json();
          setReels(data);
        } else if (res.status === 401) {
          toast.error("Session expired. Please login again.");
          logout();
        }
      } else if (activeTab === "banners") {
        const res = await fetch(`${API}/banners/all`, { credentials: "include" });
        if (res.ok) {
          const data = await res.json();
          setBanners(data);
        } else if (res.status === 401) {
          toast.error("Session expired. Please login again.");
          logout();
        }
      } else if (activeTab === "announcements") {
        const res = await fetch(`${API}/announcements/all`, { credentials: "include" });
        if (res.ok) {
          const data = await res.json();
          setAnnouncements(data);
        } else if (res.status === 401) {
          toast.error("Session expired. Please login again.");
          logout();
        }
      }
    } catch (error) {
      console.error("Error loading data:", error);
      toast.error("Error loading data. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  const handleProductSave = () => {
    setEditingProduct(null);
    loadData();
  };

  const handleCategorySave = () => {
    setEditingCategory(null);
    setNewCategoryParentId("");
    loadData();
  };

  const handleReelSave = () => {
    setEditingReel(null);
    loadData();
  };

  const handleBannerSave = () => {
    setEditingBanner(null);
    loadData();
  };

  const handleAnnouncementSave = () => {
    setEditingAnnouncement(null);
    loadData();
  };

  const tabs = [
    { id: "products", label: "Products", icon: null },
    { id: "categories", label: "Categories", icon: null },
    { id: "announcements", label: "Announcements", icon: null },
    { id: "reels", label: "Reels", icon: null },
    { id: "orders", label: "Orders", icon: null },
    { id: "analytics", label: "Analytics", icon: null },
    { id: "inventory", label: "Inventory", icon: null },
    { id: "reviews", label: "Reviews", icon: null },
    { id: "messages", label: "Messages", icon: null },
  ];

  const setTab = (tabId) => {
    setActiveTab(tabId);
    setEditingProduct(null);
    setEditingCategory(null);
    setEditingReel(null);
    setEditingBanner(null);
    setEditingAnnouncement(null);
    if (DASHBOARD_TABS.includes(tabId)) {
      setSearchParams(tabId === "products" ? {} : { tab: tabId });
    }
  };

  const setProductCatalog = (catalog) => {
    setEditingProduct(null);
    if (catalog === "frames") {
      setSearchParams({ catalog: "frames" });
    } else {
      const tab = searchParams.get("tab");
      setSearchParams(tab && tab !== "products" ? { tab } : {});
    }
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const handleAdminSearchProductSelect = (product) => {
    setTab("products");
    setEditingCategory(null);
    setEditingReel(null);
    setEditingBanner(null);
    setEditingAnnouncement(null);
    if (product?.isAnimeFrame) {
      setSearchParams({ catalog: "frames", edit: String(product.id) });
      setEditingProduct(null);
    } else {
      const tab = searchParams.get("tab");
      setSearchParams(tab && tab !== "products" ? { tab } : {});
      setEditingProduct(product);
    }
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const handleAdminSearchCategorySelect = (category) => {
    setTab("categories");
    setEditingCategory(category);
    setEditingProduct(null);
    setEditingReel(null);
    setEditingBanner(null);
    setEditingAnnouncement(null);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  return (
    <>
      {/* Mobile-only: horizontal tabs (desktop uses AdminLayout sidebar) */}
      <div className="lg:hidden px-2 sm:px-4 lg:px-6 pt-4">
        <div className="flex gap-2 overflow-x-auto pb-2">
          {tabs.map((tab) =>
            ["orders", "analytics", "inventory", "reviews"].includes(tab.id) ? (
              <Link
                key={tab.id}
                to={tab.id === "orders" ? "/admin/orders" : `/admin/${tab.id}`}
                className="shrink-0 px-4 py-2.5 rounded-full font-semibold transition-all"
                style={{ backgroundColor: "var(--secondary)", color: "var(--foreground)" }}
              >
                {tab.label}
              </Link>
            ) : (
              <button
                key={tab.id}
                type="button"
                onClick={() => setTab(tab.id)}
                className="shrink-0 px-4 py-2.5 rounded-full font-semibold transition-all"
                style={{
                  backgroundColor: activeTab === tab.id ? "var(--primary)" : "var(--secondary)",
                  color: activeTab === tab.id ? "var(--primary-foreground)" : "var(--foreground)",
                }}
              >
                {tab.label}
              </button>
            )
          )}
        </div>
      </div>

      <div className="px-2 sm:px-4 lg:px-6 py-6">
          <div className="mb-5">
            <AdminSearchBar
              onSelectProduct={handleAdminSearchProductSelect}
              onSelectCategory={handleAdminSearchCategorySelect}
            />
          </div>
          {/* Content */}
          {loading ? (
            <div className="rounded-lg shadow p-12 text-center" style={{ backgroundColor: "var(--background)", border: "1px solid var(--border)" }}>
              <div className="animate-spin rounded-full h-12 w-12 border-b-2 mx-auto mb-4" style={{ borderColor: "var(--primary)" }}></div>
              <p style={{ color: "var(--foreground)" }}>Loading...</p>
            </div>
          ) : (
            <>
            {activeTab === "products" && (
              <div>
                <div
                  className="flex flex-wrap gap-2 mb-6 p-1 rounded-xl border"
                  style={{ borderColor: "var(--border)", backgroundColor: "var(--secondary)" }}
                  role="tablist"
                  aria-label="Product catalog type"
                >
                  <button
                    type="button"
                    role="tab"
                    aria-selected={productCatalog === "shop"}
                    onClick={() => setProductCatalog("shop")}
                    className="px-4 py-2.5 rounded-lg text-sm font-bold transition-all"
                    style={{
                      backgroundColor: productCatalog === "shop" ? "var(--primary)" : "transparent",
                      color: productCatalog === "shop" ? "var(--primary-foreground)" : "var(--foreground)",
                    }}
                  >
                    Shop products
                  </button>
                  <button
                    type="button"
                    role="tab"
                    aria-selected={productCatalog === "frames"}
                    onClick={() => setProductCatalog("frames")}
                    className="px-4 py-2.5 rounded-lg text-sm font-bold transition-all"
                    style={{
                      backgroundColor: productCatalog === "frames" ? "var(--primary)" : "transparent",
                      color: productCatalog === "frames" ? "var(--primary-foreground)" : "var(--foreground)",
                    }}
                  >
                    Frames
                  </button>
                </div>

                {productCatalog === "shop" ? (
                  <>
                    <ProductForm
                      product={editingProduct}
                      categories={categories}
                      onSave={handleProductSave}
                      onCancel={() => setEditingProduct(null)}
                    />
                    <ProductList
                      products={products}
                      onEdit={setEditingProduct}
                      onDelete={loadData}
                    />
                  </>
                ) : (
                  <AdminAnimeFramesPage embedded initialEditId={frameEditId} />
                )}
              </div>
            )}

            {activeTab === "categories" && (
              <div>
                <CategoryForm
                  category={editingCategory}
                  mainCategories={categories.filter((c) => !c.parentId)}
                  defaultParentId={newCategoryParentId}
                  onSave={handleCategorySave}
                  onCancel={() => {
                    setEditingCategory(null);
                    setNewCategoryParentId("");
                  }}
                />
                <CategoryList
                  categories={categories}
                  onEdit={(cat) => {
                    setNewCategoryParentId("");
                    setEditingCategory(cat);
                  }}
                  onAddSubcategory={(parent) => {
                    setEditingCategory(null);
                    setNewCategoryParentId(String(parent.id));
                    window.scrollTo({ top: 0, behavior: "smooth" });
                  }}
                  onDelete={loadData}
                  onEditProduct={(product) => {
                    setSearchParams({ tab: "products", catalog: "shop" });
                    setActiveTab("products");
                    setEditingProduct(product);
                    window.scrollTo({ top: 0, behavior: "smooth" });
                  }}
                />
                <div className="mt-12 pt-8 border-t" style={{ borderColor: "var(--border)" }}>
                  <AdminAnimeCategoriesPage embedded />
                </div>
              </div>
            )}

            {activeTab === "announcements" && (
              <div>
                <AnnouncementForm
                  announcement={editingAnnouncement}
                  onSave={handleAnnouncementSave}
                  onCancel={() => setEditingAnnouncement(null)}
                />
                <AnnouncementList
                  announcements={announcements}
                  onEdit={setEditingAnnouncement}
                  onDelete={loadData}
                />
              </div>
            )}

            {activeTab === "reels" && (
              <div>
                <ReelForm
                  reel={editingReel}
                  onSave={handleReelSave}
                  onCancel={() => setEditingReel(null)}
                />
                <ReelList
                  reels={reels}
                  onEdit={setEditingReel}
                  onDelete={loadData}
                />
              </div>
            )}

            {activeTab === "messages" && (
              <MessageList messages={messages} onUpdate={loadData} />
            )}
            </>
          )}
      </div>
    </>
  );
}
