import { useEffect, useMemo, useState, useCallback, useRef } from "react";
import { API } from "../api";
import { Link, useNavigate, useLocation } from "react-router-dom";
import { MemoReelCarousel as ReelCarousel } from "../components/ReelCarousel";
import HorizontalProductCarousel from "../components/HorizontalProductCarousel";
import Categories from "../components/Categories";
import { useRecentlyViewed } from "../context/RecentlyViewedContext";
import { useWishlist } from "../context/WishlistContext";
import { useCart } from "../context/CartContext";
import { useToast } from "../context/ToastContext";
import { shuffleArray } from "../utils/shuffle";
import {
  getPrimaryImage,
  getImageSrc,
  getImageSrcSet,
  parseImagesMeta,
} from "../utils/imageUrl";
import { categoryDisplayName, isHiddenShopCategory } from "../utils/categoryDisplayName";
import { isCustomizeYourOwnFrameProduct } from "../utils/customFrameProduct";

function landingPrimaryImage(p) {
  let images = [];
  if (Array.isArray(p?.images)) images = p.images;
  else if (p?.images) {
    try {
      images = JSON.parse(p.images);
    } catch {
      images = [];
    }
  }
  const meta = parseImagesMeta(p?.imagesMeta);
  return getPrimaryImage(meta, images);
}

function landingDisplayPrice(p) {
  if (p?.hasSinglePrice && p.singlePrice != null) return Number(p.singlePrice);
  if (Array.isArray(p?.sizes) && p.sizes.length > 0) {
    return Math.min(...p.sizes.map((s) => Number(s.price)));
  }
  return null;
}

export default function Home() {
  const navigate = useNavigate();
  const location = useLocation();
  const { addToCart } = useCart();
  const toast = useToast();
  const { recentIds } = useRecentlyViewed();
  const { wishlistItems, isInWishlist, toggleWishlist, togglingId } = useWishlist();
  const [products, setProducts] = useState([]);
  const [categories, setCategories] = useState([]);
  const [reels, setReels] = useState([]);
  const [topRatedProducts, setTopRatedProducts] = useState([]);
  const [activeCategoryId, setActiveCategoryId] = useState(null);
  const [categoryProducts, setCategoryProducts] = useState({});
  const [categorySwitchingTo, setCategorySwitchingTo] = useState(null);
  const [isCategorySwitching, setIsCategorySwitching] = useState(false);
  const categorySwitchTimeoutRef = useRef(null);
  const [loading, setLoading] = useState({
    categories: true,
    products: true,
    reels: true,
  });
  const trendingScrollRef = useRef(null);
  const [trendingCanLeft, setTrendingCanLeft] = useState(false);
  const [trendingCanRight, setTrendingCanRight] = useState(false);
  
  // Single request for homepage data (faster: 1 round-trip instead of 5)
  useEffect(() => {
    const ac = new AbortController();
    fetch(`${API}/home`, { signal: ac.signal })
      .then((res) => res.json())
      .then((data) => {
        if (!data || data.error) {
          setLoading((prev) => ({ ...prev, categories: false, products: false, reels: false }));
          return;
        }
        const cats = Array.isArray(data.categories) ? data.categories : [];
        setCategories(cats.filter((c) => !isHiddenShopCategory(c)));
        setCategoryProducts({});
        const list = shuffleArray(Array.isArray(data.products) ? data.products : []).filter(
          (p) => !isCustomizeYourOwnFrameProduct(p)
        );
        setProducts(list);
        setReels(Array.isArray(data.reels) ? data.reels : []);
        setLoading((prev) => ({ ...prev, categories: false, products: false, reels: false }));
      })
      .catch(() => {
        setLoading((prev) => ({ ...prev, categories: false, products: false, reels: false }));
      });
    return () => ac.abort();
  }, [location.key]);

  useEffect(() => {
    const ac = new AbortController();
    fetch(`${API}/products/top-rated?limit=10`, { signal: ac.signal })
      .then((res) => res.json())
      .then((data) => setTopRatedProducts(Array.isArray(data) ? data : []))
      .catch(() => setTopRatedProducts([]));
    return () => ac.abort();
  }, []);

  useEffect(() => {
    const el = trendingScrollRef.current;
    if (!el) return;

    const check = () => {
      const { scrollLeft, scrollWidth, clientWidth } = el;
      setTrendingCanLeft(scrollLeft > 0);
      setTrendingCanRight(scrollLeft < scrollWidth - clientWidth - 10);
    };

    check();
    el.addEventListener("scroll", check, { passive: true });
    window.addEventListener("resize", check);
    return () => {
      el.removeEventListener("scroll", check);
      window.removeEventListener("resize", check);
    };
  }, []);

  const scrollTrendingByCard = (direction) => {
    const el = trendingScrollRef.current;
    if (!el) return;
    const first = el.firstElementChild;
    const w = first?.getBoundingClientRect().width || 220;
    const styles = window.getComputedStyle(el);
    const gap = parseFloat(styles.columnGap || styles.gap || "0") || 0;
    const delta = Math.max(220, Math.round(w + gap));
    el.scrollBy({ left: direction === "left" ? -delta : delta, behavior: "smooth" });
  };

  const isInitialLoad = loading.categories || loading.products || loading.reels;

  useEffect(() => {
    if (!activeCategoryId) return;
    const activeCat = categories.find((c) => Number(c.id) === Number(activeCategoryId));
    if (!activeCat) return;

    if (categoryProducts[activeCat.slug]) return;

    const params = new URLSearchParams();
    params.set("category", activeCat.slug);
    if (activeCat.isAnimeCategory) params.set("isAnimeFrame", "true");

    fetch(`${API}/products?${params.toString()}`)
      .then((res) => res.json())
      .then((data) => {
        if (Array.isArray(data)) {
          setCategoryProducts((prev) => ({ ...prev, [activeCat.slug]: shuffleArray(data) }));
        }
      })
      .catch((err) => console.error("Error fetching category products:", err));
  }, [activeCategoryId, categories, categoryProducts]);

  const filteredProducts = useMemo(() => {
    if (!activeCategoryId) return products;
    const activeCat = categories.find((c) => Number(c.id) === Number(activeCategoryId));
    if (!activeCat) return products;

    if (categoryProducts[activeCat.slug]) {
      return categoryProducts[activeCat.slug];
    }

    return products.filter((p) => {
      const cats = p.categories || (p.category ? [p.category] : []);
      const directMatch = cats.some((c) => Number(c.id) === Number(activeCategoryId));
      if (directMatch) return true;

      if (activeCat.isAnimeCategory) {
        const target = (activeCat.slug || activeCat.name || "").toLowerCase().trim();
        const targetSlug = target.replace(/\s+/g, "-");
        const pName = (p.name || "").toLowerCase();
        const pDesc = (p.description || "").toLowerCase();
        const pKeywords = (Array.isArray(p.keywords) ? p.keywords.join(" ") : String(p.keywords || "")).toLowerCase();
        return (
          pName.includes(target) ||
          pName.includes(targetSlug) ||
          pDesc.includes(target) ||
          pDesc.includes(targetSlug) ||
          pKeywords.includes(target) ||
          pKeywords.includes(targetSlug)
        );
      }
      return false;
    });
  }, [products, activeCategoryId, categories, categoryProducts]);

  const galleryProducts = useMemo(() => filteredProducts.slice(0, 20), [filteredProducts]);
  const homeProductsCarousel = useMemo(() => products.slice(0, 10), [products]);

  const triggerCategorySwitchFeedback = useCallback((nextId) => {
    if (categorySwitchTimeoutRef.current) clearTimeout(categorySwitchTimeoutRef.current);
    setCategorySwitchingTo(nextId ?? null);
    setIsCategorySwitching(true);
    categorySwitchTimeoutRef.current = setTimeout(() => {
      setIsCategorySwitching(false);
      setCategorySwitchingTo(null);
    }, 320);
  }, []);

  useEffect(() => {
    return () => {
      if (categorySwitchTimeoutRef.current) clearTimeout(categorySwitchTimeoutRef.current);
    };
  }, []);

  const quickAddLanding = useCallback(
    async (product) => {
      if (!product?.id) return;
      if (product.hasSinglePrice && product.singlePrice != null) {
        const ok = await addToCart(
          product,
          {
            id: 0,
            label: "Standard",
            price: parseFloat(product.singlePrice),
            originalPrice:
              product.originalPrice != null && product.originalPrice !== ""
                ? parseFloat(product.originalPrice)
                : null,
          },
          1
        );
        if (ok) toast.success("Added to cart");
        return;
      }
      if (Array.isArray(product.sizes) && product.sizes.length > 0) {
        const chosen = product.sizes.reduce(
          (min, s) => {
            const sPrice = Number(s.price ?? Number.MAX_SAFE_INTEGER);
            const sStock = Number(s.stock ?? 0);
            if (sStock <= 0) return min;
            return sPrice < min.price ? { ...s, price: sPrice } : min;
          },
          { price: Number.MAX_SAFE_INTEGER }
        );
        if (chosen?.id != null && chosen.price !== Number.MAX_SAFE_INTEGER) {
          const ok = await addToCart(product, chosen, 1);
          if (ok) toast.success("Added to cart");
          return;
        }
        navigate(`/product/${product.id}`);
        return;
      }
      navigate(`/product/${product.id}`);
    },
    [addToCart, navigate, toast]
  );

  return (
    <div className="fade-in home-landing md:min-h-screen pb-0 md:pb-12">
      <>
        <main>
          {loading.categories || categories.length > 0 ? (
            <section className="px-6 sm:px-7 mb-3 overflow-x-auto hide-scrollbar-home min-h-[42px]" aria-label="Browse by category">
              <div className="flex gap-2 whitespace-nowrap pb-1">
                {loading.categories ? (
                  Array.from({ length: 4 }).map((_, i) => (
                    <span
                      key={`cat-pill-skel-${i}`}
                      className="h-9 w-20 shrink-0 rounded-full bg-[#e4e8f3] animate-pulse"
                      aria-hidden
                    />
                  ))
                ) : (
                <>
                <button
                  type="button"
                  onClick={() => {
                    triggerCategorySwitchFeedback(null);
                    setActiveCategoryId(null);
                  }}
                  className={[
                    "px-4 sm:px-5 py-2 rounded-full text-xs font-medium shrink-0",
                    "transition-all duration-200 ease-out shadow-sm",
                    "active:scale-[0.95]",
                    activeCategoryId == null
                      ? "bg-[#2c333d] text-white shadow-md scale-[1.02]"
                      : "bg-[#e4e8f3] text-[#595f6a] hover:shadow-md hover:scale-[1.01]",
                  ].join(" ")}
                >
                  <span className="inline-flex items-center gap-2">
                    {isCategorySwitching && categorySwitchingTo == null ? (
                      <span
                        className="inline-block h-3.5 w-3.5 animate-spin rounded-full border-2 border-white/70 border-t-transparent"
                        aria-hidden
                      />
                    ) : null}
                    All
                  </span>
                </button>
                {categories.map((cat) => {
                    const active = Number(activeCategoryId) === Number(cat.id);
                    const switchingThis = isCategorySwitching && Number(categorySwitchingTo) === Number(cat.id);
                    return (
                      <button
                        key={cat.id}
                        type="button"
                        onClick={() => {
                          triggerCategorySwitchFeedback(cat.id);
                          setActiveCategoryId(cat.id);
                        }}
                        className={[
                          "px-4 sm:px-5 py-2 rounded-full text-xs font-medium shrink-0 capitalize",
                          "transition-all duration-200 ease-out shadow-sm",
                          "active:scale-[0.95]",
                          active
                            ? "bg-[#2c333d] text-white shadow-md scale-[1.02]"
                            : "bg-[#e4e8f3] text-[#595f6a] hover:shadow-md hover:scale-[1.01]",
                        ].join(" ")}
                      >
                        <span className="inline-flex items-center gap-2">
                          {switchingThis ? (
                            <span
                              className="inline-block h-3.5 w-3.5 animate-spin rounded-full border-2 border-white/70 border-t-transparent"
                              aria-hidden
                            />
                          ) : null}
                          {categoryDisplayName(cat)}
                        </span>
                      </button>
                    );
                  })}
                </>
                )}
              </div>
            </section>
          ) : null}

          <section className="mb-14" aria-label="Featured products">
            <div className="px-6 sm:px-8 mb-6">
              <h2 className="home-headline text-2xl sm:text-3xl font-bold tracking-tight text-[#2c333d]">Trending</h2>
            </div>
            <div className="ss-slider-shell">
              {trendingCanLeft ? (
                <button
                  type="button"
                  className="ss-slider-arrow ss-slider-arrow--left"
                  aria-label="Scroll trending left"
                  onClick={() => scrollTrendingByCard("left")}
                >
                  <svg className="ss-slider-arrow__icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                    <polyline points="15 18 9 12 15 6"></polyline>
                  </svg>
                </button>
              ) : null}

              <div
                ref={trendingScrollRef}
                className="flex overflow-x-auto hide-scrollbar-home gap-1 sm:gap-1 px-2 sm:px-4 pb-2"
                style={{ WebkitOverflowScrolling: "touch" }}
              >
              {isInitialLoad
                ? Array.from({ length: 5 }).map((_, i) => (
                    <div
                      key={`home-skel-${i}`}
                      className="min-w-[200px] max-w-[200px] bg-white rounded-t-[45px] rounded-b-none p-2 shadow-[0_10px_40px_rgba(44,51,61,0.06)] border border-[#dce3f0]/40 animate-pulse"
                    >
                      <div className="aspect-[3/4] rounded-t-[45px] bg-[#f2f3fa] mb-6" />
                      <div className="h-3 bg-[#e4e8f3] rounded w-2/3 mb-2" />
                      <div className="h-3 bg-[#e4e8f3] rounded w-1/3" />
                    </div>
                  ))
                : isCategorySwitching
                  ? Array.from({ length: 6 }).map((_, i) => (
                      <div
                        key={`cat-switch-skel-${i}`}
                        className="min-w-[200px] max-w-[200px] bg-white rounded-t-[45px] rounded-b-none p-2 shadow-[0_10px_40px_rgba(44,51,61,0.06)] border border-[#dce3f0]/40 relative animate-pulse"
                      >
                        <div className="aspect-[3/4] rounded-t-[45px] overflow-hidden mb-6 bg-[#f2f3fa]" />
                        <div className="h-3 bg-[#e4e8f3] rounded w-2/3 mb-2" />
                        <div className="h-3 bg-[#e4e8f3] rounded w-1/3" />
                      </div>
                    ))
                  : galleryProducts.length === 0
                  ? (
                      <div className="min-w-full px-2 py-10 text-center">
                        <p className="text-[#595f6a] text-sm mb-4">Nothing here yet — try another category.</p>
                        <button
                          type="button"
                          onClick={() => {
                            triggerCategorySwitchFeedback(null);
                            setActiveCategoryId(null);
                          }}
                          className="text-sm font-semibold text-[#2c333d] underline underline-offset-4"
                        >
                          Show all products
                        </button>
                      </div>
                    )
                  : galleryProducts.map((p, idx) => {
                    const primary = landingPrimaryImage(p);
                    const img = primary ? getImageSrc(primary, idx < 2 ? "thumb" : "medium") : null;
                    const imgSrcSet = primary ? getImageSrcSet(primary) : undefined;
                    const price = landingDisplayPrice(p);
                    const productTitle = typeof p.name === "string" ? p.name : "Product";
                    const wishlisted = isInWishlist(p.id);
                    const toggling = togglingId === p.id;
                    return (
                      <article
                        key={p.id}
                        className={[
                          "min-w-[200px] max-w-[200px] bg-white rounded-t-[45px] rounded-b-none p-2 shadow-[0_10px_40px_rgba(44,51,61,0.06)] border border-[#dce3f0]/40 relative",
                          idx === 1 ? "opacity-95" : "",
                        ].join(" ")}
                      >
                        <Link to={`/product/${p.id}`} className="block">
                          <div className="aspect-[3/4] rounded-t-[45px] overflow-hidden mb-6 bg-[#f2f3fa]">
                            {img ? (
                              <img
                                src={img}
                                srcSet={imgSrcSet}
                                sizes={imgSrcSet ? "200px" : undefined}
                                alt={productTitle}
                                width={400}
                                height={533}
                                className="w-full h-full object-cover rounded-t-[45px]"
                                loading={idx < 2 ? "eager" : "lazy"}
                                fetchPriority={idx === 0 ? "high" : undefined}
                                decoding={idx === 0 ? "sync" : "async"}
                              />
                            ) : (
                              <div className="w-full h-full flex items-center justify-center">
                                <img src="/descko-logo.png" alt="Descko" className="h-10 w-auto object-contain opacity-40" />
                              </div>
                            )}
                          </div>
                        </Link>
                        <button
                          type="button"
                          onClick={() => toggleWishlist(p.id)}
                          disabled={toggling}
                          className="absolute top-8 right-8 w-10 h-10 rounded-full bg-white/80 backdrop-blur-md flex items-center justify-center text-[#c1000a] disabled:opacity-50"
                          aria-label={wishlisted ? "Remove from wishlist" : "Add to wishlist"}
                        >
                          <svg
                            className="w-5 h-5"
                            fill={wishlisted ? "currentColor" : "none"}
                            stroke="currentColor"
                            viewBox="0 0 24 24"
                          >
                            <path
                              strokeLinecap="round"
                              strokeLinejoin="round"
                              strokeWidth={2}
                              d="M4.318 6.318a4.5 4.5 0 000 6.364L12 20.364l7.682-7.682a4.5 4.5 0 00-6.364-6.364L12 7.636l-1.318-1.318a4.5 4.5 0 00-6.364 0z"
                            />
                          </svg>
                        </button>
                        <div className="flex justify-between items-end gap-3">
                          <div className="min-w-0">
                            <Link to={`/product/${p.id}`}>
                              <h3 className="home-headline font-bold text-sm text-[#2c333d] mb-1 truncate hover:underline">
                                {p.name}
                              </h3>
                            </Link>
                            <p className="text-[#5e5e5e] text-sm font-medium">
                              {price != null ? `₹${price.toLocaleString("en-IN")}` : "View options"}
                            </p>
                          </div>
                          <button
                            type="button"
                            onClick={() => quickAddLanding(p)}
                            className="w-6 h-6 shrink-0 rounded-full bg-[#2c333d] text-white flex items-center justify-center hover:scale-105 transition-transform active:scale-95"
                            aria-label={`Add ${p.name} to cart`}
                          >
                            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
                            </svg>
                          </button>
                        </div>
                      </article>
                    );
                  })}
              </div>

              {trendingCanRight ? (
                <button
                  type="button"
                  className="ss-slider-arrow ss-slider-arrow--right"
                  aria-label="Scroll trending right"
                  onClick={() => scrollTrendingByCard("right")}
                >
                  <svg className="ss-slider-arrow__icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                    <polyline points="9 18 15 12 9 6"></polyline>
                  </svg>
                </button>
              ) : null}
            </div>
          </section>

          {categories.length > 0 ? (
            <section className="px-4 sm:px-4 mb-6">
              <div className="flex justify-between items-center mb-8 gap-4">
                <h2 className="home-headline text-2xl sm:text-3xl font-bold tracking-tight text-[#2c333d]">
                  New collections
                </h2>
                <Link
                  to="/categories"
                  className="text-[#5e5e5e] text-sm font-semibold uppercase tracking-widest hover:opacity-70 transition-opacity shrink-0"
                >
                  View all
                </Link>
              </div>
              <Categories categories={categories} selectedCategoryId={activeCategoryId} />
            </section>
          ) : null}
        </main>

        {topRatedProducts.length > 0 && (
          <div className="py-4">
            <HorizontalProductCarousel
              title="Top rated"
              products={topRatedProducts}
              showCounter={false}
              showControls
              sectionClassName="mt-10 px-2"
              titleClassName="text-xl font-bold font-display mb-0"
              cardWrapperClassName="shrink-0 basis-[calc((100%-0.5rem)/2)] lg:basis-[calc((100%-2rem)/5)] overflow-hidden"
              skeletonCount={4}
              loadingSkeletonClassName="shrink-0 basis-[calc((100%-0.5rem)/2)] lg:basis-[calc((100%-2rem)/5)] rounded-xl animate-pulse"
              loadingTrackClassName="flex gap-1 overflow-x-auto scroll-smooth scrollbar-thin pb-2"
              renderTrackClassName="flex gap-1 overflow-x-auto scroll-smooth scrollbar-thin pb-2"
              hideScrollbar={false}
            />
          </div>
        )}

        {homeProductsCarousel.length > 0 && (
          <div className="py-4">
            <HorizontalProductCarousel
              title="Products"
              products={homeProductsCarousel}
              showCounter={false}
              showControls
              sectionClassName="mt-10 px-2"
              titleClassName="text-xl font-bold font-display mb-0"
              cardWrapperClassName="shrink-0 basis-[calc((100%-0.5rem)/2)] lg:basis-[calc((100%-2rem)/5)] overflow-hidden"
              skeletonCount={4}
              loadingSkeletonClassName="shrink-0 basis-[calc((100%-0.5rem)/2)] lg:basis-[calc((100%-2rem)/5)] rounded-xl animate-pulse"
              loadingTrackClassName="flex gap-1 overflow-x-auto scroll-smooth scrollbar-thin pb-2"
              renderTrackClassName="flex gap-1 overflow-x-auto scroll-smooth scrollbar-thin pb-2"
              hideScrollbar={false}
            />
          </div>
        )}
        {recentIds.length > 0 && (
          <div className="py-4">
            <HorizontalProductCarousel
              title="Recently viewed"
              productIds={recentIds}
              showCounter={false}
              showControls
              sectionClassName="mt-10 px-2"
              titleClassName="text-xl font-bold font-display mb-0"
              cardWrapperClassName="shrink-0 basis-[calc((100%-0.5rem)/2)] lg:basis-[calc((100%-2rem)/5)] overflow-hidden"
              skeletonCount={4}
              loadingSkeletonClassName="shrink-0 basis-[calc((100%-0.5rem)/2)] lg:basis-[calc((100%-2rem)/5)] rounded-xl animate-pulse"
              loadingTrackClassName="flex gap-1 overflow-x-auto scroll-smooth scrollbar-thin pb-2"
              renderTrackClassName="flex gap-1 overflow-x-auto scroll-smooth scrollbar-thin pb-2"
              hideScrollbar={false}
            />
          </div>
        )}


      
      {/* Personalized: From Your Wishlist */}
      {wishlistItems.length > 0 && (
        <div>
          <HorizontalProductCarousel
            title="From Your Wishlist"
            products={wishlistItems.map((item) => item.product).filter(Boolean)}
            showCounter={false}
            showControls
            sectionClassName="mt-10 px-2"
            titleClassName="text-xl font-bold font-display mb-0"
            cardWrapperClassName="shrink-0 basis-[calc((100%-0.5rem)/2)] lg:basis-[calc((100%-2rem)/5)] overflow-hidden"
            skeletonCount={4}
            loadingSkeletonClassName="shrink-0 basis-[calc((100%-0.5rem)/2)] lg:basis-[calc((100%-2rem)/5)] rounded-xl animate-pulse"
            loadingTrackClassName="flex gap-1 overflow-x-auto scroll-smooth scrollbar-thin pb-2"
            renderTrackClassName="flex gap-1 overflow-x-auto scroll-smooth scrollbar-thin pb-2"
            hideScrollbar={false}
          />
        </div>
      )}

      {/* Reels Section */}
      {reels.length > 0 && (
        <div className="px-6 sm:px-8 py-8">
          <h2 className="home-headline text-xl sm:text-2xl font-bold mb-8 text-center text-[#2c333d]">
            Follow us
          </h2>
          <ReelCarousel reels={reels} />
        </div>
      )}
      </>
    </div>
  );
}
