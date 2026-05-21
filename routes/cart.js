const express = require('express');
const router  = express.Router();
const { query, queryOne, run } = require('../db/database');
const { requireLogin } = require('../middleware/auth');
const layout  = require('../views/layout');
const { getCartCount } = require('./main');

// ── GET /cart ─────────────────────────────────────────────────
router.get('/cart', requireLogin, async (req, res) => {
  const user      = req.session.user;
  const cartCount = await getCartCount(user.user_id);
  const cartItems = await query(
    `SELECT c.*, i.item_name, i.price, i.image_url, i.item_type, i.stock
     FROM cart c JOIN items i ON c.item_id = i.item_id WHERE c.user_id = ?`,
    [user.user_id]
  );
  const total = cartItems.reduce((s, c) => s + Number(c.price) * c.quantity, 0);

  res.send(layout(`
    <div class="container section">
      <div class="section-title">Shopping Cart</div>
      ${cartItems.length === 0 ? `
        <div class="empty-state">
          <div class="icon">🛒</div><h3>Your cart is empty</h3>
          <a href="/market" class="btn btn-primary" style="margin-top:16px;">Browse Products</a>
        </div>` : `
        <table class="cart-table">
          <thead><tr><th>Item</th><th>Size</th><th>Quantity</th><th>Price</th><th>Subtotal</th><th>Action</th></tr></thead>
          <tbody>
            ${cartItems.map(c => `
              <tr>
                <td><div style="display:flex;align-items:center;gap:10px;">
                  <span style="font-size:1.5rem;">${c.item_type==='shirt'?'👕':'🪪'}</span>
                  <span style="font-weight:600;">${c.item_name}</span></div></td>
                <td>${c.size||'-'}</td>
                <td><div style="display:flex;align-items:center;gap:8px;">
                  <button onclick="updateQty(${c.cart_id},${c.quantity-1})" class="btn btn-outline btn-sm" style="padding:4px 10px;">-</button>
                  <span style="font-weight:700;">${c.quantity}</span>
                  <button onclick="updateQty(${c.cart_id},${c.quantity+1})" class="btn btn-outline btn-sm" style="padding:4px 10px;">+</button>
                </div></td>
                <td>₱${Number(c.price).toFixed(2)}</td>
                <td style="font-weight:700;">₱${(Number(c.price)*c.quantity).toFixed(2)}</td>
                <td><button onclick="removeFromCart(${c.cart_id})" class="btn btn-danger btn-sm">Remove</button></td>
              </tr>`).join('')}
          </tbody>
        </table>
        <div class="cart-summary">
          <div class="cart-summary-row"><span>Items (${cartItems.reduce((s,c)=>s+c.quantity,0)})</span><span>₱${total.toFixed(2)}</span></div>
          <div class="cart-summary-row total"><span>TOTAL</span><span>₱${total.toFixed(2)}</span></div>
          <div style="margin-top:16px;display:flex;gap:10px;flex-wrap:wrap;">
            <a href="/checkout" class="btn btn-gold" style="flex:1;justify-content:center;">Place Order</a>
            <a href="/market"   class="btn btn-outline" style="color:white;border-color:rgba(255,255,255,.4);">Continue Shopping</a>
          </div>
        </div>`}
    </div>
    <div class="modal-overlay" id="sizeModal">
      <div class="modal">
        <h3 id="modalTitle">Select Size</h3><p>Choose a size for your item</p>
        <div class="size-selector" style="justify-content:center;margin-bottom:20px;">
          ${['XS','S','M','L','XL','XXL'].map(s=>`<button class="size-btn" onclick="selectSize('${s}')">${s}</button>`).join('')}
        </div>
        <input type="hidden" id="selectedSize" value=""/>
        <div style="display:flex;gap:10px;">
          <button onclick="confirmAddToCart()" class="btn btn-gold" style="flex:1;">Confirm</button>
          <button onclick="closeModal('sizeModal')" class="btn btn-outline" style="flex:1;">Cancel</button>
        </div>
      </div>
    </div>
  `, { user, cartCount, activePage: 'cart' }));
});

// ── POST /cart/add ────────────────────────────────────────────
router.post('/cart/add', requireLogin, async (req, res) => {
  const { item_id, quantity = 1, size } = req.body;
  const user = req.session.user;
  const item = await queryOne('SELECT * FROM items WHERE item_id = ?', [item_id]);
  if (!item || item.stock < quantity) return res.json({ ok: false, message: 'Item not available' });

  const existing = await queryOne(
    'SELECT * FROM cart WHERE user_id=? AND item_id=? AND (size=? OR (size IS NULL AND ? IS NULL))',
    [user.user_id, item_id, size||null, size||null]
  );
  if (existing) {
    await run('UPDATE cart SET quantity=quantity+? WHERE cart_id=?', [quantity, existing.cart_id]);
  } else {
    await run('INSERT INTO cart (user_id,item_id,quantity,size) VALUES (?,?,?,?)',
      [user.user_id, item_id, quantity, size||null]);
  }
  res.json({ ok: true, cartCount: await getCartCount(user.user_id) });
});

// ── POST /cart/update ─────────────────────────────────────────
router.post('/cart/update', requireLogin, async (req, res) => {
  const { cart_id, quantity } = req.body;
  const user = req.session.user;
  if (quantity <= 0) {
    await run('DELETE FROM cart WHERE cart_id=? AND user_id=?', [cart_id, user.user_id]);
  } else {
    await run('UPDATE cart SET quantity=? WHERE cart_id=? AND user_id=?', [quantity, cart_id, user.user_id]);
  }
  res.json({ ok: true });
});

// ── POST /cart/remove ─────────────────────────────────────────
router.post('/cart/remove', requireLogin, async (req, res) => {
  const { cart_id } = req.body;
  await run('DELETE FROM cart WHERE cart_id=? AND user_id=?', [cart_id, req.session.user.user_id]);
  res.json({ ok: true });
});

// ── GET /checkout ─────────────────────────────────────────────
router.get('/checkout', requireLogin, async (req, res) => {
  const user      = req.session.user;
  const cartCount = await getCartCount(user.user_id);
  const cartItems = await query(
    `SELECT c.*, i.item_name, i.price, i.image_url, i.item_type
     FROM cart c JOIN items i ON c.item_id=i.item_id WHERE c.user_id=?`, [user.user_id]
  );
  if (cartItems.length === 0) return res.redirect('/cart');

  const payMethods = await query('SELECT * FROM payment_method');
  const total      = cartItems.reduce((s,c) => s + Number(c.price)*c.quantity, 0);
  const fresh      = await queryOne('SELECT * FROM user WHERE user_id=?', [user.user_id]);
  const dept       = fresh.department_id
    ? await queryOne('SELECT * FROM department WHERE department_id=?', [fresh.department_id]) : null;
  const tomorrow   = new Date(); tomorrow.setDate(tomorrow.getDate()+3);
  const defaultArr = tomorrow.toISOString().split('T')[0];

  res.send(layout(`
    <div class="container section">
      <div class="section-title">Checkout</div>
      <form method="POST" action="/checkout">
        <div class="checkout-grid">
          <div class="checkout-panel">
            <h3>ACCOUNT</h3>
            <div class="form-group"><label>NAME</label>
              <input type="text" value="${fresh.first_name} ${fresh.last_name}" readonly style="background:#f0f2f8;"/></div>
            <div class="form-group"><label>DEPARTMENT</label>
              <input type="text" value="${dept?dept.department_name:'N/A'}" readonly style="background:#f0f2f8;"/></div>
            <div class="form-group"><label>USER TYPE</label>
              <input type="text" value="${fresh.user_type}" readonly style="background:#f0f2f8;"/></div>
            <div class="form-group"><label>DATE</label>
              <input type="text" value="${new Date().toLocaleDateString()}" readonly style="background:#f0f2f8;"/></div>
            <div class="form-group"><label>EXPECTED ARRIVAL</label>
              <input type="date" name="expected_arrival" value="${defaultArr}" required/></div>
            <div class="form-group"><label>PAYMENT METHOD</label>
              <select name="pay_method_id" required>
                ${payMethods.map(p=>`<option value="${p.pay_method_id}">${p.payment_method}</option>`).join('')}
              </select></div>
          </div>
          <div class="checkout-panel">
            <h3>ORDER</h3>
            ${cartItems.map(c=>`
              <div class="order-item-row">
                <span style="font-size:2rem;">${c.item_type==='shirt'?'👕':'🪪'}</span>
                <div style="flex:1;">
                  <div style="font-weight:700;font-size:.9rem;">${c.item_name}</div>
                  <div style="font-size:.78rem;color:#6b7280;">Size: ${c.size||'-'} | Qty: ${c.quantity}</div>
                </div>
                <div style="font-weight:700;color:var(--gold-dark);">₱${(Number(c.price)*c.quantity).toFixed(2)}</div>
              </div>`).join('')}
            <div style="display:flex;justify-content:space-between;padding:12px 0;border-top:2px solid var(--navy);margin-top:8px;">
              <span style="font-family:Montserrat,sans-serif;font-weight:800;">TOTAL</span>
              <span style="font-family:Montserrat,sans-serif;font-weight:800;color:var(--gold-dark);">₱${total.toFixed(2)}</span>
            </div>
            <div style="display:flex;justify-content:space-between;padding:4px 0;">
              <span style="font-size:.85rem;color:#6b7280;">ITEMS</span>
              <span style="font-weight:700;">${cartItems.reduce((s,c)=>s+c.quantity,0)}</span>
            </div>
          </div>
        </div>
        <div style="display:flex;gap:12px;margin-top:20px;justify-content:flex-end;">
          <a href="/cart" class="btn btn-outline">← Back</a>
          <button type="submit" class="btn btn-gold" style="padding:12px 40px;">CHECK OUT</button>
        </div>
      </form>
    </div>
  `, { user, cartCount, activePage: 'cart' }));
});

// ── POST /checkout ────────────────────────────────────────────
router.post('/checkout', requireLogin, async (req, res) => {
  const user = req.session.user;
  const { pay_method_id, expected_arrival } = req.body;
  const cartItems = await query(
    `SELECT c.*, i.price FROM cart c JOIN items i ON c.item_id=i.item_id WHERE c.user_id=?`,
    [user.user_id]
  );
  if (cartItems.length === 0) return res.redirect('/cart');

  for (const c of cartItems) {
    const total  = Number(c.price) * c.quantity;
    const result = await run(
      `INSERT INTO orders (user_id,status,quantity,pay_method_id,item_id,size,total_price,expected_arrival)
       VALUES (?,  'pending',?,?,?,?,?,?)`,
      [user.user_id, c.quantity, pay_method_id, c.item_id, c.size||null, total, expected_arrival||null]
    );
    await run('INSERT INTO history (user_id,order_id) VALUES (?,?)', [user.user_id, result.lastInsertRowid]);
    await run('UPDATE items SET stock=stock-? WHERE item_id=?', [c.quantity, c.item_id]);
  }
  await run('DELETE FROM cart WHERE user_id=?', [user.user_id]);
  res.redirect('/orders?success=1');
});

// ── GET /orders ───────────────────────────────────────────────
router.get('/orders', requireLogin, async (req, res) => {
  const user      = req.session.user;
  const cartCount = await getCartCount(user.user_id);
  const success   = req.query.success === '1';
  const orders    = await query(
    `SELECT o.*, i.item_name, i.item_type, pm.payment_method
     FROM orders o
     JOIN items i ON o.item_id=i.item_id
     LEFT JOIN payment_method pm ON o.pay_method_id=pm.pay_method_id
     WHERE o.user_id=? ORDER BY o.created_at DESC`,
    [user.user_id]
  );

  res.send(layout(`
    <div class="container section">
      <div class="section-title">My Orders</div>
      ${orders.length === 0 ? `
        <div class="empty-state"><div class="icon">📦</div><h3>No orders yet</h3>
          <a href="/market" class="btn btn-primary" style="margin-top:16px;">Shop Now</a>
        </div>` : `
        <table class="admin-table">
          <thead><tr><th>#</th><th>Item</th><th>Size</th><th>Qty</th><th>Total</th><th>Payment</th><th>Arrival</th><th>Status</th></tr></thead>
          <tbody>${orders.map(o=>`
            <tr>
              <td>#${o.order_id}</td>
              <td><div style="display:flex;align-items:center;gap:8px;">
                <span>${o.item_type==='shirt'?'👕':'🪪'}</span>
                <span style="font-weight:600;">${o.item_name}</span></div></td>
              <td>${o.size||'-'}</td><td>${o.quantity}</td>
              <td style="font-weight:700;">₱${Number(o.total_price).toFixed(2)}</td>
              <td>${o.payment_method||'N/A'}</td>
              <td>${o.expected_arrival?new Date(o.expected_arrival).toLocaleDateString():'TBD'}</td>
              <td><span class="badge badge-${o.status}">${o.status}</span></td>
            </tr>`).join('')}
          </tbody>
        </table>`}
    </div>
    ${success ? `
      <div class="modal-overlay active" id="successModal">
        <div class="modal">
          <div class="logo-circle"><span style="font-size:2rem;">✅</span></div>
          <h3>Order Placed!</h3>
          <p>Thank you for purchasing at OMSC Digital Marketplace!</p>
          <button onclick="closeModal('successModal')" class="btn btn-gold" style="width:100%;">OK</button>
        </div>
      </div>` : ''}
  `, { user, cartCount, activePage: 'orders' }));
});

// ── POST /orders/quick ────────────────────────────────────────
router.post('/orders/quick', requireLogin, async (req, res) => {
  const user = req.session.user;
  const { item_id, quantity=1, size, pay_method_id=1, expected_arrival } = req.body;
  const item = await queryOne('SELECT * FROM items WHERE item_id=?', [item_id]);
  if (!item || item.stock < quantity) return res.json({ ok:false, message:'Item not available' });

  const total  = Number(item.price) * quantity;
  const result = await run(
    `INSERT INTO orders (user_id,status,quantity,pay_method_id,item_id,size,total_price,expected_arrival)
     VALUES (?,'pending',?,?,?,?,?,?)`,
    [user.user_id, quantity, pay_method_id, item_id, size||null, total, expected_arrival||null]
  );
  await run('INSERT INTO history (user_id,order_id) VALUES (?,?)', [user.user_id, result.lastInsertRowid]);
  await run('UPDATE items SET stock=stock-? WHERE item_id=?', [quantity, item_id]);
  res.json({ ok: true });
});

module.exports = router;
