import { createContext, useContext, useEffect, useState, useCallback, useRef } from "react";
import { useToast } from "./ToastContext";
import { useUserAuth } from "./UserAuthContext";
import { API } from "../api";

const CartContext = createContext();
export const CART_SESSION_KEY = "descko_cart_session";

function getStoredSessionId() {
  try {
    return localStorage.getItem(CART_SESSION_KEY) || null;
  } catch {
    return null;
  }
}

function setStoredSessionId(sessionId) {
  try {
    if (sessionId) localStorage.setItem(CART_SESSION_KEY, sessionId);
    else localStorage.removeItem(CART_SESSION_KEY);
  } catch (e) {
    console.warn("Could not persist cart session:", e);
  }
}

function resolveVariantIdForCart(product, selectedSize) {
  if (selectedSize && selectedSize.id != null && selectedSize.id !== 0) {
    return selectedSize.id;
  }
  const variants = product?.variants;
  if (Array.isArray(variants) && variants.length > 0) {
    const inStock = variants.find((v) => Number(v.stock ?? 0) > 0);
    return (inStock || variants[0]).id;
  }
  const sizes = product?.sizes;
  if (Array.isArray(sizes) && sizes.length > 0) {
    const sized = sizes.find((s) => s?.id);
    if (sized?.id) return sized.id;
  }
  return null;
}

export function CartProvider({ children }) {
  const [cartItems, setCartItems] = useState([]);
  const [bundleInfo, setBundleInfo] = useState(null);
  const [financialBreakdown, setFinancialBreakdown] = useState(null);
  const [isLoaded, setIsLoaded] = useState(false);
  const toast = useToast();
  const { user, loading: authLoading } = useUserAuth();
  const lastSyncedUserId = useRef(undefined);

  const fetchCart = useCallback(async () => {
    const sessionId = getStoredSessionId();
    const headers = { "Content-Type": "application/json" };
    if (sessionId) headers["X-Cart-Session-Id"] = sessionId;

    const res = await fetch(`${API}/cart`, { headers, credentials: "include" });
    const data = await res.json();
    if (!res.ok) {
      console.error("Cart fetch failed:", data);
      return;
    }
    const newSessionId = res.headers.get("X-Cart-Session-Id") || data.sessionId;
    if (newSessionId) setStoredSessionId(newSessionId);
    setCartItems(Array.isArray(data.items) ? data.items : []);
    setBundleInfo(data.bundleInfo || null);
    setFinancialBreakdown(data.financialBreakdown || null);
  }, []);

  const mergeCart = useCallback(async () => {
    const guestSessionId = getStoredSessionId();
    const headers = { "Content-Type": "application/json" };
    if (guestSessionId) headers["X-Cart-Session-Id"] = guestSessionId;
    try {
      const res = await fetch(`${API}/cart/merge`, {
        method: "POST",
        headers,
        body: JSON.stringify({ guestSessionId: guestSessionId || undefined }),
        credentials: "include",
      });
      const data = await res.json();
      const newSessionId = res.headers.get("X-Cart-Session-Id") || data.sessionId;
      if (newSessionId) setStoredSessionId(newSessionId);
      setCartItems(Array.isArray(data.items) ? data.items : []);
    } catch (err) {
      console.error("Cart merge error:", err);
    }
  }, []);

  useEffect(() => {
    if (authLoading) return;
    const userId = user?.id ?? null;
    if (lastSyncedUserId.current === userId) return;

    let cancelled = false;
    setIsLoaded(false);
    (async () => {
      if (userId) {
        await mergeCart();
      }
      if (!cancelled) await fetchCart();
      if (!cancelled) {
        lastSyncedUserId.current = userId;
        setIsLoaded(true);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [user?.id, authLoading, mergeCart, fetchCart]);

  const addToCart = async (product, selectedSize, quantity = 1, customizationOrWeight = null, maybeCustomization = null) => {
    const variantId = resolveVariantIdForCart(product, selectedSize);
    if (!variantId) {
      toast.error("Please select a size");
      return false;
    }

    const sessionId = getStoredSessionId();
    const headers = { "Content-Type": "application/json" };
    if (sessionId) headers["X-Cart-Session-Id"] = sessionId;

    const productSizeId = variantId;
    const customization =
      maybeCustomization && typeof maybeCustomization === "object"
        ? maybeCustomization
        : (customizationOrWeight && typeof customizationOrWeight === "object" ? customizationOrWeight : null);
    const customizationImages = Array.isArray(customization?.customImageUrls)
      ? customization.customImageUrls.filter(Boolean)
      : Array.isArray(customization?.customImages)
        ? customization.customImages.filter(Boolean)
        : customization?.customImageUrl
          ? [customization.customImageUrl]
          : [];
    const body = JSON.stringify({
      productId: product.id,
      variantId,
      productSizeId,
      quantity,
      customName: customization?.customName || null,
      customMessage: customization?.customMessage || null,
      customImageUrl: customizationImages.length > 0 ? JSON.stringify(customizationImages) : null,
    });

    try {
      const res = await fetch(`${API}/cart/items`, {
        method: "POST",
        headers,
        body,
        credentials: "include",
      });
      const data = await res.json();
      const newSessionId = res.headers.get("X-Cart-Session-Id") || data.sessionId;
      if (newSessionId) setStoredSessionId(newSessionId);

      if (!res.ok) {
        toast.error(data.error || "Could not add to cart");
        return false;
      }
      await fetchCart();
      toast.success("Added to cart");
      return true;
    } catch (err) {
      console.error("Add to cart error:", err);
      toast.error("Could not add to cart");
      return false;
    }
  };

  const removeFromCart = async (itemId) => {
    const sessionId = getStoredSessionId();
    const headers = {};
    if (sessionId) headers["X-Cart-Session-Id"] = sessionId;

    try {
      const res = await fetch(`${API}/cart/items/${itemId}`, {
        method: "DELETE",
        headers,
        credentials: "include",
      });
      if (res.ok) await fetchCart();
    } catch (err) {
      console.error("Remove from cart error:", err);
      toast.error("Could not remove item");
    }
  };

  const updateQuantity = async (itemId, newQuantity) => {
    if (newQuantity <= 0) {
      removeFromCart(itemId);
      return;
    }

    const sessionId = getStoredSessionId();
    const headers = { "Content-Type": "application/json" };
    if (sessionId) headers["X-Cart-Session-Id"] = sessionId;

    try {
      const res = await fetch(`${API}/cart/items/${itemId}`, {
        method: "PATCH",
        headers,
        body: JSON.stringify({ quantity: newQuantity }),
        credentials: "include",
      });
      const data = await res.json();
      const newSessionId = res.headers.get("X-Cart-Session-Id") || data?.sessionId;
      if (newSessionId) setStoredSessionId(newSessionId);
      if (res.ok) {
        await fetchCart();
      } else {
        toast.error(data.error || "Could not update quantity");
      }
    } catch (err) {
      console.error("Update quantity error:", err);
      toast.error("Could not update quantity");
    }
  };

  const clearCart = async () => {
    const sessionId = getStoredSessionId();
    const headers = {};
    if (sessionId) headers["X-Cart-Session-Id"] = sessionId;
    if (!sessionId) {
      setCartItems([]);
      return;
    }
    try {
      await fetch(`${API}/cart`, { method: "DELETE", headers, credentials: "include" });
      setCartItems([]);
      setBundleInfo(null);
      setFinancialBreakdown(null);
    } catch (err) {
      console.error("Clear cart error:", err);
      setCartItems([]);
      setBundleInfo(null);
      setFinancialBreakdown(null);
    }
  };

  const getCartTotal = () => cartItems.reduce((sum, item) => sum + (item.subtotal || 0), 0);
  const getCartCount = () => cartItems.reduce((sum, item) => sum + (item.quantity || 0), 0);

  return (
    <CartContext.Provider
      value={{
        cartItems,
        bundleInfo,
        financialBreakdown,
        isLoaded,
        addToCart,
        removeFromCart,
        updateQuantity,
        clearCart,
        getCartTotal,
        getCartCount,
        refreshCart: fetchCart,
        mergeCart,
      }}
    >
      {children}
    </CartContext.Provider>
  );
}

export function useCart() {
  const context = useContext(CartContext);
  if (!context) {
    throw new Error("useCart must be used within CartProvider");
  }
  return context;
}
