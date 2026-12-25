import React, { useEffect, useState } from 'react';
import { ArrowLeft, Check, ChevronLeft, ChevronRight, ShoppingBag } from 'lucide-react';
import { api, getAccessToken } from '../api';
import { addToGuestCart } from '../utils/cartManager';

export default function ProductPage({ product, onCartUpdated, onOpenCart }) {
  const [backendProducts, setBackendProducts] = useState([]);
  const [adding, setAdding] = useState(false);
  const [added, setAdded] = useState(false);
  const [selectedImageIndex, setSelectedImageIndex] = useState(0);
  const [isImageZoomed, setIsImageZoomed] = useState(false);
  const [zoomOrigin, setZoomOrigin] = useState('50% 50%');

  useEffect(() => {
    api.listProducts('active')
      .then((data) => setBackendProducts(Array.isArray(data) ? data : []))
      .catch(() => {});
  }, []);

  if (!product) {
    return (
      <main className="product-page">
        <div className="product-not-found">
          <h1>Fragrance not found</h1>
          <button className="btn-gold" onClick={() => { window.location.hash = '#/'; }}>Back to Collection</button>
        </div>
      </main>
    );
  }

  const galleryImages = product.gallery || [{ label: 'Product', src: product.image }];
  const selectedImage = galleryImages[selectedImageIndex] || galleryImages[0];
  const changeImage = (offset) => {
    setSelectedImageIndex((currentIndex) => (
      (currentIndex + offset + galleryImages.length) % galleryImages.length
    ));
  };

  const backendProduct = backendProducts.find(
    (item) => item.product_name?.trim().toLowerCase() === product.name.trim().toLowerCase()
  );
  const dbId = backendProduct?.id || product.id || 1;
  const backendPrice = Number(backendProduct?.price);
  const backendSellingPrice = Number(backendProduct?.selling_price);
  const price = Number.isFinite(backendPrice) ? backendPrice : product.price;
  const sellingPrice = Number.isFinite(backendSellingPrice)
    ? backendSellingPrice
    : product.sellingPrice ?? product.price;
  const isAvailable = product.category !== 'upcoming';
  const isComboProduct = product.category === 'combo';

  const handleAddToCart = async () => {
    setAdding(true);
    try {
      const updatedCart = getAccessToken()
        ? await api.addToCart(dbId, 1)
        : addToGuestCart({
            id: dbId,
            product_id: dbId,
            name: product.name,
            price: sellingPrice,
            image: product.image,
          }, 1);
      onCartUpdated?.(updatedCart);
      setAdded(true);
      onOpenCart?.();
      window.setTimeout(() => setAdded(false), 1800);
    } catch (err) {
      alert(err.message || 'Could not add to cart.');
    } finally {
      setAdding(false);
    }
  };

  return (
    <main className="product-page">
      <button className="product-back-btn font-royal" onClick={() => { window.location.hash = '#/'; }}>
        <ArrowLeft size={16} />
        Back to Collection
      </button>

      <article className="product-detail-card luxury-glass">
        <div className="product-detail-media">
          <div className="product-gallery-thumbnails" aria-label={`${product.name} images`}>
            {galleryImages.map((image, index) => (
              <button
                type="button"
                key={image.src}
                className={`product-gallery-thumbnail ${index === selectedImageIndex ? 'active' : ''}`}
                onClick={() => setSelectedImageIndex(index)}
                aria-label={`Show ${image.label} image`}
                aria-pressed={index === selectedImageIndex}
              >
                <img src={image.src} alt="" />
              </button>
            ))}
          </div>
          <div className="product-gallery-stage">
            <img
              key={selectedImage.src}
              src={selectedImage.src}
              alt={`${product.name} ${selectedImage.label.toLowerCase()}`}
              className={`product-detail-image ${isImageZoomed ? 'is-zoomed' : ''}`}
              style={{ transformOrigin: zoomOrigin }}
              onMouseEnter={() => setIsImageZoomed(true)}
              onMouseMove={(event) => {
                const bounds = event.currentTarget.getBoundingClientRect();
                const x = ((event.clientX - bounds.left) / bounds.width) * 100;
                const y = ((event.clientY - bounds.top) / bounds.height) * 100;
                setZoomOrigin(`${x}% ${y}%`);
              }}
              onMouseLeave={() => {
                setIsImageZoomed(false);
                setZoomOrigin('50% 50%');
              }}
            />
            {galleryImages.length > 1 && (
              <>
                <button
                  type="button"
                  className="product-gallery-arrow previous"
                  onClick={() => changeImage(-1)}
                  aria-label="Previous product image"
                >
                  <ChevronLeft size={22} />
                </button>
                <button
                  type="button"
                  className="product-gallery-arrow next"
                  onClick={() => changeImage(1)}
                  aria-label="Next product image"
                >
                  <ChevronRight size={22} />
                </button>
              </>
            )}
          </div>
          <span className="product-detail-tag font-royal">{product.collection}</span>
        </div>

        <div className="product-detail-content">
          <p className="product-detail-eyebrow font-royal">{product.brand || 'MOHERA'} Fragrance House</p>
          <h1 className="product-detail-name font-royal gold-gradient-text">
            {isComboProduct ? 'Mohera Discovery Combo' : product.name}
            {isComboProduct && <span className="product-detail-format">4 × 8 ml discovery set</span>}
          </h1>
          <p className="product-detail-punchline font-poetic">{product.punchline}</p>
          <p className="product-detail-description">{product.description}</p>

          <div className="product-detail-divider" />

          <div className="product-detail-price font-royal">
            {price > sellingPrice && (
              <del className="product-original-price">
                ₹{price.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
              </del>
            )}
            <span className="product-selling-price">
              ₹{sellingPrice.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
            </span>
            <span className="product-detail-tax-note">Inclusive of all taxes</span>
          </div>

          {isAvailable ? (
            <button
              type="button"
              className={`btn-gold product-detail-cart-btn font-royal ${added ? 'just-added' : ''}`}
              onClick={handleAddToCart}
              disabled={adding}
            >
              {added ? <><Check size={17} /><span>Added to Bag</span></> : <><ShoppingBag size={17} /><span>{adding ? 'Adding...' : 'Add to Bag'}</span></>}
            </button>
          ) : (
            <button type="button" className="product-detail-unavailable font-royal" disabled>
              Coming Soon
            </button>
          )}
        </div>
      </article>

      {product.productDetails && (
        <section className="product-extra-details" aria-label={`${product.name} information`}>
          <article className="product-extra-card">
            <p className="product-extra-eyebrow font-royal">At a glance</p>
            <h2 className="product-extra-title font-royal">Product Details</h2>
            <dl className="product-spec-list">
              {product.productDetails.specifications.map(({ label, value }) => (
                <div className="product-spec-item" key={label}>
                  <dt>{label}</dt>
                  <dd>{value}</dd>
                </div>
              ))}
            </dl>
          </article>

          <article className="product-extra-card product-about-card">
            <p className="product-extra-eyebrow font-royal">The fragrance</p>
            <h2 className="product-extra-title font-royal">About This Item</h2>
            <ul className="product-about-list">
              {product.productDetails.aboutThisItem.map((detail) => (
                <li key={detail}>{detail}</li>
              ))}
            </ul>
          </article>
        </section>
      )}
    </main>
  );
}
