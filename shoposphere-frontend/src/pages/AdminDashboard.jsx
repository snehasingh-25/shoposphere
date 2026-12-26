import { useState, useEffect, useRef } from "react";
import { createProductSaveHandler } from "../utils/adminOptimisticProductSave";
import { Link, useSearchParams } from "react-router-dom";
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

const DASHBOARD_TABS = ["products", "categories", "announcements", "reels", "messages"];

function buildDashboardSearchParams(searchParams, patch = {}) {
  const next = new URLSearchParams(searchParams);
  Object.entries(patch).forEach(([key, value]) => {
    if (value == null || value === "") next.delete(key);
    else next.set(key, String(value));
  });
  next.delete("catalog");
  return next;
}

export default function AdminDashboard() {
  const { logout } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();
  const toast = useToast();
  const tabFromUrl = searchParams.get("tab") || "products";
  const editIdParam = searchParams.get("edit");
  const [activeTab, setActiveTab] = useState(DASHBOARD_TABS.includes(tabFromUrl) ? tabFromUrl : "products");

  useEffect(() => {
    const t = searchParams.get("tab") || "products";
    if (DASHBOARD_TABS.includes(t)) {
      setActiveTab(t);
      return;
    }
    setActiveTab("products");
    setSearchParams(buildDashboardSearchParams(searchParams), { replace: true });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchParams]);

  useEffect(() => {
    if (searchParams.get("catalog")) {
      setSearchParams(buildDashboardSearchParams(searchParams), { replace: true });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const [products, setProducts] = useState([]);
  const [categories, setCategories] = useState([]);
  const [animeCategories, setAnimeCategories] = useState([]);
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
  const openedEditFromUrlRef = useRef(null);
  const optimisticSnapshotsRef = useRef(new Map());

  useEffect(() => {
    loadData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeTab]);

  const loadData = async () => {
    setLoading(true);
    try {
      if (activeTab === "products") {
        const [productsRes, categoriesRes, animeCatsRes] = await Promise.all([
          fetch(`${API}/products?all=true`, { credentials: "include" }),
          fetch(`${API}/categories?includeAnime=true`),
          fetch(`${API}/anime-categories/all`, { credentials: "include" }).catch(() => null),
        ]);

        if (!productsRes.ok) {
          const errorData = await productsRes.json().catch(() => ({}));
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

        let loadedAnimeCats = [];
        if (animeCatsRes && animeCatsRes.ok) {
          const catData = await animeCatsRes.json();
          if (Array.isArray(catData)) loadedAnimeCats = catData;
        } else {
          const pubCatRes = await fetch(`${API}/anime-categories`).catch(() => null);
          if (pubCatRes && pubCatRes.ok) {
            const pubCatData = await pubCatRes.json();
            if (Array.isArray(pubCatData)) loadedAnimeCats = pubCatData;
          }
        }
        setAnimeCategories(loadedAnimeCats);
      } else if (activeTab === "categories") {
        const res = await fetch(`${API}/categories?includeAnime=false`);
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

  useEffect(() => {
    if (activeTab !== "products" || !editIdParam) return;
    const id = parseInt(editIdParam, 10);
    if (!Number.isFinite(id)) return;
    if (openedEditFromUrlRef.current === id && editingProduct?.id === id) return;

    let cancelled = false;
    (async () => {
      try {
        const res = await fetch(`${API}/products/${id}`, { credentials: "include" });
        if (!res.ok) {
          if (!cancelled) toast.error("Could not load product for editing");
          return;
        }
        const data = await res.json();
        if (!cancelled) {
          openedEditFromUrlRef.current = id;
          setEditingProduct(data);
        }
      } catch {
        if (!cancelled) toast.error("Could not load product for editing");
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [activeTab, editIdParam, editingProduct?.id, toast]);

  const clearProductEditQuery = () => {
    if (!searchParams.get("edit") && !searchParams.get("kind")) return;
    setSearchParams(buildDashboardSearchParams(searchParams, { edit: null, kind: null }), { replace: true });
  };

  const handleProductSave = createProductSaveHandler({
    setProducts,
    snapshotsRef: optimisticSnapshotsRef,
    toast,
    onCloseEdit: () => {
      setEditingProduct(null);
      openedEditFromUrlRef.current = null;
      clearProductEditQuery();
      window.scrollTo({ top: 0, behavior: "smooth" });
    },
    loadData,
  });

  const handleProductCancel = () => {
    setEditingProduct(null);
    openedEditFromUrlRef.current = null;
    clearProductEditQuery();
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
    openedEditFromUrlRef.current = null;
    setEditingCategory(null);
    setEditingReel(null);
    setEditingBanner(null);
    setEditingAnnouncement(null);
    if (DASHBOARD_TABS.includes(tabId)) {
      setSearchParams(
        tabId === "products" ? buildDashboardSearchParams(searchParams, { edit: null, kind: null }) : { tab: tabId },
        { replace: true }
      );
    }
  };

  const handleAdminSearchProductSelect = (product) => {
    setTab("products");
    setEditingCategory(null);
    setEditingReel(null);
    setEditingBanner(null);
    setEditingAnnouncement(null);
    setSearchParams(buildDashboardSearchParams(searchParams, { edit: String(product.id), kind: null }), { replace: true });
    setEditingProduct(product);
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

      <div className="px-2 sm:px-4 lg:px-6 py-4 sm:py-5">
        <div className="mb-5">
          <AdminSearchBar onSelectProduct={handleAdminSearchProductSelect} onSelectCategory={handleAdminSearchCategorySelect} />
        </div>
        {loading ? (
          <div
            className="rounded-lg shadow p-12 text-center"
            style={{ backgroundColor: "var(--background)", border: "1px solid var(--border)" }}
          >
            <div className="animate-spin rounded-full h-12 w-12 border-b-2 mx-auto mb-4" style={{ borderColor: "var(--primary)" }} />
            <p style={{ color: "var(--foreground)" }}>Loading...</p>
          </div>
        ) : (
          <>
            {activeTab === "products" && (
              <div>
                <ProductForm
                  key={editingProduct?.id ?? "create"}
                  product={editingProduct}
                  categories={categories}
                  animeCategories={animeCategories}
                  onSave={handleProductSave}
                  onCancel={handleProductCancel}
                />
                <ProductList
                  products={products}
                  onEdit={async (p) => {
                    if (p?.id == null) {
                      setEditingProduct(p);
                      window.scrollTo({ top: 0, behavior: "smooth" });
                      return;
                    }
                    try {
                      const res = await fetch(`${API}/products/${p.id}`, { credentials: "include" });
                      if (res.ok) {
                        setEditingProduct(await res.json());
                      } else {
                        setEditingProduct(p);
                        toast.error("Could not refresh product; showing list data");
                      }
                    } catch {
                      setEditingProduct(p);
                      toast.error("Could not refresh product; showing list data");
                    }
                    openedEditFromUrlRef.current = p.id;
                    setSearchParams(buildDashboardSearchParams(searchParams, { edit: String(p.id), kind: null }), {
                      replace: true,
                    });
                    window.scrollTo({ top: 0, behavior: "smooth" });
                  }}
                  onDelete={loadData}
                  onRefresh={loadData}
                />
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
                    setSearchParams(buildDashboardSearchParams(searchParams, { tab: "products", edit: String(product.id) }), {
                      replace: true,
                    });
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
                <AnnouncementForm announcement={editingAnnouncement} onSave={handleAnnouncementSave} onCancel={() => setEditingAnnouncement(null)} />
                <AnnouncementList announcements={announcements} onEdit={setEditingAnnouncement} onDelete={loadData} />
              </div>
            )}

            {activeTab === "reels" && (
              <div>
                <ReelForm reel={editingReel} onSave={handleReelSave} onCancel={() => setEditingReel(null)} />
                <ReelList reels={reels} onEdit={setEditingReel} onDelete={loadData} />
              </div>
            )}

            {activeTab === "messages" && <MessageList messages={messages} onUpdate={loadData} />}
          </>
        )}
      </div>
    </>
  );
}