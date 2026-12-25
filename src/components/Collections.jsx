import React, { useState, useEffect } from 'react';
import { Sparkles, ArrowUpRight, ShoppingBag, Check, X, Tag } from 'lucide-react';
import { api, getAccessToken } from '../api';
import { addToGuestCart } from '../utils/cartManager';
import { defaultProducts, devinoireProducts } from '../products';
import {
  addBuildCombo,
  reconcileBuildCombos,
  removeBuildCombo,
} from '../utils/comboManager';

const BUILD_COMBO_PRODUCTS = [...defaultProducts, ...devinoireProducts].filter(
  (product) => !['combo', 'upcoming'].includes(product.category),
);

export default function Collections({ user, onRequireAuth, onCartUpdated, onOpenCart }) {
  const [activeCategory, setActiveCategory] = useState('all');
  const [backendProducts, setBackendProducts] = useState([]);
  const [addingId, setAddingId] = useState(null);
  const [justAddedId, setJustAddedId] = useState(null);
  const [isComboBuilderOpen, setIsComboBuilderOpen] = useState(false);
  const [comboSelectionIds, setComboSelectionIds] = useState(['', '']);
  const [isAddingCombo, setIsAddingCombo] = useState(false);

  // Fetch backend products to get exact DB IDs
  useEffect(() => {
    api.listProducts('active')
      .then((data) => {
        if (Array.isArray(data) && data.length > 0) {
          setBackendProducts(data);
        }
      })
      .catch(() => {
        // use local defaults if backend products fetch fails
      });
  }, []);

  const findBackendProduct = (product) => {
    const productName = (product.name || '').trim().toLowerCase();
    return backendProducts.find(
      (backendProduct) => backendProduct.product_name?.trim().toLowerCase() === productName
    );
  };

  const getProductId = (product) => {
    return findBackendProduct(product)?.id || product.id || 1;
  };

  const getProductPrices = (product) => {
    const backendProduct = findBackendProduct(product);
    const databasePrice = Number(backendProduct?.price);
    const databaseSellingPrice = Number(backendProduct?.selling_price);
    return {
      price: Number.isFinite(databasePrice) ? databasePrice : product.price,
      sellingPrice: Number.isFinite(databaseSellingPrice)
        ? databaseSellingPrice
        : product.sellingPrice ?? product.price,
    };
  };

  const handleAddToCart = async (product) => {
    setAddingId(product.id || product.name);
    try {
      const dbId = getProductId(product);
      const { sellingPrice } = getProductPrices(product);

      let updatedCart;
      if (!getAccessToken()) {
        // Not logged in: store in session variable
        updatedCart = addToGuestCart({
          id: dbId,
          product_id: dbId,
          name: product.name,
          price: sellingPrice,
          image: product.image || '/products/belle_poster.jpeg',
        }, 1);
      } else {
        // Logged in: store in database
        updatedCart = await api.addToCart(dbId, 1);
      }

      onCartUpdated?.(updatedCart);

      setJustAddedId(product.id || product.name);
      setTimeout(() => setJustAddedId(null), 1800);

      // Open cart drawer
      onOpenCart?.();
    } catch (err) {
      alert(err.message || 'Could not add to cart.');
    } finally {
      setAddingId(null);
    }
  };

  const selectedComboProducts = comboSelectionIds.map(
    (productId) => BUILD_COMBO_PRODUCTS.find((product) => String(product.id) === productId),
  );
  const selectedComboPrices = selectedComboProducts.map(
    (product) => product ? getProductPrices(product).sellingPrice : 0,
  );
  const comboSubtotal = selectedComboPrices.reduce((sum, price) => sum + price, 0);
  const comboTotal = selectedComboPrices.reduce(
    (sum, price) => sum + Math.round(price * 0.95 * 100) / 100,
    0,
  );
  const comboSavings = Math.round((comboSubtotal - comboTotal) * 100) / 100;

  const handleAddBuiltCombo = async () => {
    if (selectedComboProducts.some((product) => !product)) return;
    setIsAddingCombo(true);
    let savedCombo;
    try {
      const productIds = selectedComboProducts.map((product) => getProductId(product));
      savedCombo = addBuildCombo(productIds);

      let updatedCart;
      if (getAccessToken()) {
        updatedCart = await api.addComboToCart(productIds);
      } else {
        updatedCart = null;
        selectedComboProducts.forEach((product, index) => {
          const productId = productIds[index];
          const { sellingPrice } = getProductPrices(product);
          updatedCart = addToGuestCart({
            id: productId,
            product_id: productId,
            name: product.name,
            price: sellingPrice,
            image: product.image,
          }, 1);
        });
      }

      reconcileBuildCombos(updatedCart);
      onCartUpdated?.(updatedCart);
      setIsComboBuilderOpen(false);
      setComboSelectionIds(['', '']);
      onOpenCart?.();
    } catch (error) {
      if (savedCombo) removeBuildCombo(savedCombo.id);
      alert(error.message || 'Could not add your combo to the cart.');
    } finally {
      setIsAddingCombo(false);
    }
  };

  const visibleProducts = defaultProducts.filter((product) => product.slug !== 'mohera-luna');
  const filteredProducts = activeCategory === 'all'
    ? visibleProducts
    : visibleProducts.filter((product) => product.category === activeCategory);
  const filteredDevinoireProducts = ['male', 'female'].includes(activeCategory)
    ? devinoireProducts.filter((product) => product.category === activeCategory)
    : devinoireProducts;

  return (
    <>
      <section id="collections-section" className="collections-section">
        <div className="section-header">
          <div className="section-eyebrow font-royal">
            <Sparkles size={14} className="gold-icon" />
            <span>Premium Fragrances | Eau de Parfum | For Him & Her</span>
          </div>
          <h2 className="section-title font-royal">
            Explore Our <span className="gold-gradient-text">Collection</span>
          </h2>
          <p className="section-subtitle font-poetic">
            Discover the art of personal fragrance with MOHERA — a collection created to celebrate individuality, elegance and confidence.
          </p>
        </div>

        {/* Filter Tabs */}
        <div className="collection-filter-tabs">
          <button
            onClick={() => setActiveCategory('all')}
            className={`filter-tab-btn ${activeCategory === 'all' ? 'active' : ''}`}
          >
            All Fragrances
          </button>
          <button
            onClick={() => setActiveCategory('female')}
            className={`filter-tab-btn ${activeCategory === 'female' ? 'active' : ''}`}
          >
            Female Collection
          </button>
          <button
            onClick={() => setActiveCategory('male')}
            className={`filter-tab-btn ${activeCategory === 'male' ? 'active' : ''}`}
          >
            Male Collection
          </button>
          <button
            onClick={() => setActiveCategory('combo')}
            className={`filter-tab-btn ${activeCategory === 'combo' ? 'active' : ''}`}
          >
            Combos
          </button>
          {visibleProducts.some((product) => product.category === 'upcoming') && (
            <button
              onClick={() => setActiveCategory('upcoming')}
              className={`filter-tab-btn ${activeCategory === 'upcoming' ? 'active' : ''}`}
            >
              Upcoming
            </button>
          )}
        </div>

        <button
          type="button"
          className="build-combo-trigger btn-gold font-royal"
          onClick={() => setIsComboBuilderOpen(true)}
        >
          <Tag size={16} />
          <span>Build Your Combo — Save 5% on Any 2</span>
        </button>

        {/* Products Grid */}
        <div className={`products-grid ${activeCategory === 'all' ? 'all-fragrances-grid' : ''}`}>
          {filteredProducts.map((product) => {
            const isAdding = addingId === (product.id || product.name);
            const isJustAdded = justAddedId === (product.id || product.name);
            const isAvailable = product.category !== 'upcoming';
            const { price, sellingPrice } = getProductPrices(product);

            return (
              <div key={product.id} className="product-card luxury-glass">
                {/* Bottle Image */}
                <button
                  type="button"
                  className="product-img-wrapper product-image-link"
                  onClick={() => { window.location.hash = `#/product/${product.slug}`; }}
                  aria-label={`View ${product.name} details`}
                >
                  <img
                    src={product.image}
                    alt={product.name}
                    className="product-img"
                    loading="lazy"
                  />
                  <div className="product-tag font-royal">
                    {product.collection}
                  </div>

                  {price && (
                    <div className="product-price-badge font-royal">
                      {price > sellingPrice && (
                        <del className="product-original-price">
                          ₹{price.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                        </del>
                      )}
                      <span className="product-selling-price">
                        ₹{sellingPrice.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                      </span>
                    </div>
                  )}
                </button>

                {/* Product Content */}
                <div className="product-info">
                  <div className="product-title-row">
                    <button
                      type="button"
                      className="product-name-link"
                      onClick={() => { window.location.hash = `#/product/${product.slug}`; }}
                    >
                    <h3 className="product-name font-royal gold-gradient-text">
                      {product.name}
                    </h3>
                    </button>
                  </div>

                  <p className="product-punchline font-poetic">
                    {product.punchline}
                  </p>
                  <p className="product-description">
                    {product.description}
                  </p>

                  <div className="product-footer">
                    <span className="product-status-pill font-royal">
                      {product.status || 'Available Now'}
                    </span>

                    {isAvailable && (
                      <div className="product-actions-group">
                        <button
                          type="button"
                          onClick={() => { window.location.hash = `#/product/${product.slug}`; }}
                          className="product-details-link font-royal"
                        >
                          View Details
                          <ArrowUpRight size={13} />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleAddToCart(product)}
                          disabled={isAdding}
                          className={`btn-gold product-add-cart-btn font-royal ${isJustAdded ? 'just-added' : ''}`}
                          title="Add to shopping bag"
                        >
                          {isJustAdded ? (
                            <>
                              <Check size={14} />
                              <span>Added</span>
                            </>
                          ) : (
                            <>
                              <ShoppingBag size={14} />
                              <span>{isAdding ? 'Adding...' : 'Add to Bag'}</span>
                            </>
                          )}
                        </button>

                        <button
                          type="button"
                          onClick={() => {
                            window.dispatchEvent(
                              new CustomEvent('mohera-prefill-enquiry', {
                                detail: { productName: product.name }
                              })
                            );
                            const el = document.getElementById('enquiry-section');
                            if (el) el.scrollIntoView({ behavior: 'smooth' });
                          }}
                          className="product-enquire-link font-royal"
                        >
                          <span>Enquire</span>
                          <ArrowUpRight size={13} />
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {isComboBuilderOpen && (
        <div
          className="build-combo-overlay"
          onClick={() => !isAddingCombo && setIsComboBuilderOpen(false)}
          role="presentation"
        >
          <div
            className="build-combo-modal luxury-glass"
            role="dialog"
            aria-modal="true"
            aria-labelledby="build-combo-title"
            onClick={(event) => event.stopPropagation()}
          >
            <button
              type="button"
              className="build-combo-close"
              onClick={() => setIsComboBuilderOpen(false)}
              disabled={isAddingCombo}
              aria-label="Close combo builder"
            >
              <X size={20} />
            </button>
            <div className="section-eyebrow font-royal">
              <Tag size={14} className="gold-icon" />
              <span>Two fragrances, 5% off</span>
            </div>
            <h2 id="build-combo-title" className="build-combo-title font-royal">
              Build Your Combo
            </h2>
            <p className="build-combo-copy font-poetic">
              Choose any two fragrances. You can select the same fragrance twice.
            </p>

            <div className="build-combo-selectors">
              {comboSelectionIds.map((selectedId, index) => (
                <label key={index} className="build-combo-field font-royal">
                  Fragrance {index + 1}
                  <select
                    value={selectedId}
                    disabled={isAddingCombo}
                    onChange={(event) => {
                      const nextSelections = [...comboSelectionIds];
                      nextSelections[index] = event.target.value;
                      setComboSelectionIds(nextSelections);
                    }}
                  >
                    <option value="">Choose a fragrance</option>
                    {BUILD_COMBO_PRODUCTS.map((product) => {
                      const { sellingPrice } = getProductPrices(product);
                      return (
                        <option key={product.id} value={product.id}>
                          {product.name} — ₹{sellingPrice.toLocaleString('en-IN')}
                        </option>
                      );
                    })}
                  </select>
                </label>
              ))}
            </div>

            {selectedComboProducts.every(Boolean) && (
              <div className="build-combo-price font-royal">
                <span>Regular price</span>
                <span>₹{comboSubtotal.toLocaleString('en-IN', { minimumFractionDigits: 2 })}</span>
                <span className="build-combo-saving">Combo discount (5%)</span>
                <span className="build-combo-saving">−₹{comboSavings.toLocaleString('en-IN', { minimumFractionDigits: 2 })}</span>
                <strong>Combo total</strong>
                <strong>₹{comboTotal.toLocaleString('en-IN', { minimumFractionDigits: 2 })}</strong>
              </div>
            )}

            <button
              type="button"
              className="btn-gold build-combo-add font-royal"
              onClick={handleAddBuiltCombo}
              disabled={isAddingCombo || selectedComboProducts.some((product) => !product)}
            >
              <ShoppingBag size={15} />
              <span>{isAddingCombo ? 'Adding Combo...' : 'Add Combo to Bag'}</span>
            </button>
          </div>
        </div>
      )}

      {/* Devinoire Fragrance House Section */}
      <section className="devinoire-section" aria-labelledby="devinoire-title">
        <div className="section-header">
          <div className="section-eyebrow font-royal">
            <Sparkles size={14} className="gold-icon" />
            <span>A new fragrance house</span>
          </div>
          <h2 id="devinoire-title" className="section-title font-royal">
            <span className="gold-gradient-text">Devinoire</span> Collection
          </h2>
          <p className="section-subtitle font-poetic">
            Discover eight distinctive fragrances, each with its story and notes featured in its artwork.
          </p>
        </div>

        <div className="collection-filter-tabs" aria-label="Filter Devinoire fragrances by gender">
          <button
            type="button"
            onClick={() => setActiveCategory('all')}
            className={`filter-tab-btn ${activeCategory !== 'male' && activeCategory !== 'female' ? 'active' : ''}`}
          >
            All Devinoire
          </button>
          <button
            type="button"
            onClick={() => setActiveCategory('female')}
            className={`filter-tab-btn ${activeCategory === 'female' ? 'active' : ''}`}
          >
            Female
          </button>
          <button
            type="button"
            onClick={() => setActiveCategory('male')}
            className={`filter-tab-btn ${activeCategory === 'male' ? 'active' : ''}`}
          >
            Male
          </button>
        </div>

        <div className="devinoire-products-grid">
          {filteredDevinoireProducts.map((p) => {
            const isAdding = addingId === (p.id || p.name);
            const isJustAdded = justAddedId === (p.id || p.name);
            const { price, sellingPrice } = getProductPrices(p);

            return (
              <article key={p.name} className="product-card luxury-glass">
                <button
                  type="button"
                  className="product-img-wrapper product-image-link"
                  onClick={() => { window.location.hash = `#/product/${p.slug}`; }}
                  aria-label={`View ${p.name} details`}
                >
                  <img
                    src={p.image}
                    alt={`${p.name} fragrance artwork`}
                    className="product-img"
                    loading="lazy"
                  />
                  <div className="product-tag font-royal">{p.collection}</div>
                  <div className="product-price-badge font-royal">
                    {price > sellingPrice && (
                      <del className="product-original-price">
                        ₹{price.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                      </del>
                    )}
                    <span className="product-selling-price">
                      ₹{sellingPrice.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                    </span>
                  </div>
                </button>

                <div className="product-info">
                  <div className="product-title-row">
                    <button
                      type="button"
                      className="product-name-link"
                      onClick={() => { window.location.hash = `#/product/${p.slug}`; }}
                    >
                      <h3 className="product-name font-royal gold-gradient-text">{p.name}</h3>
                    </button>
                  </div>
                  <p className="product-punchline font-poetic">{p.punchline}</p>
                  <p className="product-description">{p.description}</p>
                  <p className="devinoire-note-preview">
                    <strong>Fragrance notes:</strong>{' '}
                    {p.fragranceNotes.map(({ name }) => name).join(' · ')}
                  </p>

                  <div className="product-footer">
                    <span className="product-status-pill font-royal">
                      {p.status || 'Available Now'}
                    </span>
                    <div className="product-actions-group">
                      <button
                        type="button"
                        onClick={() => { window.location.hash = `#/product/${p.slug}`; }}
                        className="product-details-link font-royal"
                      >
                        View Details
                        <ArrowUpRight size={13} />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleAddToCart(p)}
                        disabled={isAdding}
                        className={`btn-gold product-add-cart-btn font-royal ${isJustAdded ? 'just-added' : ''}`}
                        title="Add to shopping bag"
                      >
                        {isJustAdded ? (
                          <>
                            <Check size={14} />
                            <span>Added</span>
                          </>
                        ) : (
                          <>
                            <ShoppingBag size={14} />
                            <span>{isAdding ? 'Adding...' : 'Add to Bag'}</span>
                          </>
                        )}
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          window.dispatchEvent(
                            new CustomEvent('mohera-prefill-enquiry', {
                              detail: { productName: p.name },
                            }),
                          );
                          const enquirySection = document.getElementById('enquiry-section');
                          if (enquirySection) enquirySection.scrollIntoView({ behavior: 'smooth' });
                        }}
                        className="product-enquire-link font-royal"
                      >
                        <span>Enquire</span>
                        <ArrowUpRight size={13} />
                      </button>
                    </div>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      </section>
    </>
  );
}
