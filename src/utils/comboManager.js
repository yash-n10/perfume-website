const BUILD_COMBOS_KEY = 'mohera_build_your_combos';
const COMBO_DISCOUNT_RATE = 0.05;

function readBuildCombos() {
  try {
    const stored = JSON.parse(sessionStorage.getItem(BUILD_COMBOS_KEY) || '[]');
    return Array.isArray(stored)
      ? stored.filter((combo) =>
        combo &&
        typeof combo.id === 'string' &&
        Array.isArray(combo.product_ids) &&
        combo.product_ids.length === 2
      )
      : [];
  } catch {
    return [];
  }
}

function writeBuildCombos(combos) {
  try {
    sessionStorage.setItem(BUILD_COMBOS_KEY, JSON.stringify(combos));
    return true;
  } catch {
    return false;
  }
}

function roundMoney(value) {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

export function addBuildCombo(productIds) {
  const combo = {
    id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    product_ids: productIds.map(Number),
  };
  if (!writeBuildCombos([...readBuildCombos(), combo])) {
    throw new Error('Could not save your combo selection. Please enable session storage and try again.');
  }
  return combo;
}

export function removeBuildCombo(comboId) {
  writeBuildCombos(readBuildCombos().filter((combo) => combo.id !== comboId));
}

export function clearBuildCombos() {
  writeBuildCombos([]);
}

export function reconcileBuildCombos(cart) {
  const cartView = getCartWithBuildCombos(cart);
  writeBuildCombos(cartView.combos);
  return cart;
}

export function getCartWithBuildCombos(cart) {
  const items = Array.isArray(cart?.items) ? cart.items : [];
  const availableUnits = new Map();
  for (const item of items) {
    const productId = String(item.product_id);
    availableUnits.set(
      productId,
      (availableUnits.get(productId) || 0) + Math.max(0, Number(item.quantity) || 0),
    );
  }

  const activeCombos = [];
  const discountedUnits = new Map();
  for (const combo of readBuildCombos()) {
    const productIds = combo.product_ids.map(String);
    const unitsNeeded = new Map();
    const hasEnoughUnits = productIds.every((productId) => {
      const needed = (unitsNeeded.get(productId) || 0) + 1;
      unitsNeeded.set(productId, needed);
      return (availableUnits.get(productId) || 0) >= needed;
    });
    if (!hasEnoughUnits) {
      continue;
    }

    for (const productId of productIds) {
      availableUnits.set(productId, availableUnits.get(productId) - 1);
      discountedUnits.set(productId, (discountedUnits.get(productId) || 0) + 1);
    }
    activeCombos.push(combo);
  }

  let subtotal = 0;
  const displayItems = [];
  for (const [index, item] of items.entries()) {
    const quantity = Math.max(0, Number(item.quantity) || 0);
    const price = Math.max(0, Number(item.price) || 0);
    const productId = String(item.product_id);
    const comboQuantity = Math.min(quantity, discountedUnits.get(productId) || 0);
    const cartItemId = item.id ?? `cart-item-${index}`;
    const discountedPrice = roundMoney(price * (1 - COMBO_DISCOUNT_RATE));

    subtotal += price * quantity;
    const regularTotal = roundMoney(price * (quantity - comboQuantity));
    const comboTotal = roundMoney(discountedPrice * comboQuantity);
    displayItems.push({
      ...item,
      id: cartItemId,
      cartItemId,
      cartQuantity: quantity,
      subtotal: roundMoney(regularTotal + comboTotal),
      comboDiscounted: comboQuantity > 0,
      comboDiscountedQuantity: comboQuantity,
    });
  }

  subtotal = roundMoney(subtotal);
  const total = roundMoney(displayItems.reduce((sum, item) => sum + item.subtotal, 0));
  return {
    ...cart,
    items: displayItems,
    subtotal,
    discount: roundMoney(subtotal - total),
    total,
    count: cart?.count ?? items.reduce((sum, item) => sum + (Number(item.quantity) || 0), 0),
    combos: activeCombos,
  };
}
