// OMSC Mart - Main JS

let pendingItemId = null;
let pendingItemName = null;
let pendingNeedsSize = false;
let pendingOrderMode = false;
let pendingPrice = 0;

// ===== CART FUNCTIONS =====
function addToCart(itemId, itemName, needsSize) {
  if (needsSize) {
    pendingItemId = itemId;
    pendingItemName = itemName;
    pendingNeedsSize = true;
    pendingOrderMode = false;
    document.getElementById('modalTitle').textContent = 'Select Size for ' + itemName;
    document.getElementById('selectedSize').value = '';
    document.querySelectorAll('.size-btn').forEach(b => b.classList.remove('selected'));
    openModal('sizeModal');
  } else {
    doAddToCart(itemId, null);
  }
}

function orderNow(itemId, itemName, price, needsSize) {
  if (!needsSize) {
    // Direct order without size
    doQuickOrder(itemId, null, price);
    return;
  }
  pendingItemId = itemId;
  pendingItemName = itemName;
  pendingNeedsSize = true;
  pendingOrderMode = true;
  pendingPrice = price;
  document.getElementById('modalTitle').textContent = 'Select Size - ' + itemName;
  document.getElementById('selectedSize').value = '';
  document.querySelectorAll('.size-btn').forEach(b => b.classList.remove('selected'));
  openModal('sizeModal');
}

function selectSize(size) {
  document.getElementById('selectedSize').value = size;
  document.querySelectorAll('.size-btn').forEach(b => {
    b.classList.toggle('selected', b.textContent === size);
  });
}

function confirmAddToCart() {
  const size = document.getElementById('selectedSize').value;
  if (pendingNeedsSize && !size) {
    alert('Please select a size!');
    return;
  }
  closeModal('sizeModal');
  if (pendingOrderMode) {
    doQuickOrder(pendingItemId, size, pendingPrice);
  } else {
    doAddToCart(pendingItemId, size);
  }
}

function doAddToCart(itemId, size) {
  fetch('/cart/add', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ item_id: itemId, quantity: 1, size })
  })
  .then(r => r.json())
  .then(d => {
    if (d.ok) {
      updateCartBadge(d.cartCount);
      showToast('Added to cart! 🛒');
    } else {
      alert(d.message || 'Could not add to cart.');
    }
  })
  .catch(() => alert('Error adding to cart.'));
}

function doQuickOrder(itemId, size, price) {
  if (!confirm('Place an order for this item?')) return;
  const today = new Date();
  today.setDate(today.getDate() + 3);
  const arrival = today.toISOString().split('T')[0];

  fetch('/orders/quick', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ item_id: itemId, quantity: 1, size, pay_method_id: 1, expected_arrival: arrival })
  })
  .then(r => r.json())
  .then(d => {
    if (d.ok) {
      showSuccessModal();
    } else {
      alert(d.message || 'Order failed.');
    }
  })
  .catch(() => alert('Error placing order.'));
}

function updateQty(cartId, qty) {
  fetch('/cart/update', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ cart_id: cartId, quantity: qty })
  })
  .then(r => r.json())
  .then(d => { if (d.ok) location.reload(); });
}

function removeFromCart(cartId) {
  if (!confirm('Remove item from cart?')) return;
  fetch('/cart/remove', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ cart_id: cartId })
  })
  .then(r => r.json())
  .then(d => { if (d.ok) location.reload(); });
}

// ===== MODAL =====
function openModal(id) {
  const el = document.getElementById(id);
  if (el) el.classList.add('active');
}

function closeModal(id) {
  const el = document.getElementById(id);
  if (el) el.classList.remove('active');
}

function showSuccessModal() {
  // Create temporary success modal
  const div = document.createElement('div');
  div.className = 'modal-overlay active';
  div.innerHTML = `
    <div class="modal">
      <div class="logo-circle"><span style="font-size:2rem;">✅</span></div>
      <h3>Order Placed!</h3>
      <p>Thank you for purchasing at OMSC Digital Marketplace!</p>
      <button onclick="this.closest('.modal-overlay').remove();window.location='/orders'" class="btn btn-gold" style="width:100%;">View Orders</button>
    </div>
  `;
  document.body.appendChild(div);
}

// ===== CART BADGE =====
function updateCartBadge(count) {
  document.querySelectorAll('.cart-badge').forEach(el => {
    el.textContent = count;
  });
}

// ===== TOAST =====
function showToast(msg) {
  const toast = document.createElement('div');
  toast.style.cssText = `
    position: fixed; bottom: 24px; right: 24px; z-index: 99999;
    background: var(--navy); color: white; padding: 12px 20px;
    border-radius: 8px; font-family: Montserrat, sans-serif; font-weight: 600;
    font-size: 0.9rem; box-shadow: 0 4px 20px rgba(0,0,0,0.3);
    border-left: 4px solid var(--gold); animation: slideIn 0.3s ease;
  `;
  toast.textContent = msg;
  document.body.appendChild(toast);
  setTimeout(() => toast.remove(), 3000);
}

// Close modals on overlay click
document.addEventListener('click', e => {
  if (e.target.classList.contains('modal-overlay')) {
    e.target.classList.remove('active');
  }
});

// Add CSS for toast animation
const style = document.createElement('style');
style.textContent = `@keyframes slideIn { from { transform: translateX(100%); opacity:0; } to { transform: translateX(0); opacity:1; } }`;
document.head.appendChild(style);
