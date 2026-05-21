const express = require('express');
const router  = express.Router();
const { query, queryOne } = require('../db/database');
const { requireLogin } = require('../middleware/auth');
const layout  = require('../views/layout');

async function getCartCount(userId) {
  if (!userId) return 0;
  const r = await queryOne('SELECT COALESCE(SUM(quantity),0) as cnt FROM cart WHERE user_id=?', [userId]);
  return r ? Number(r.cnt) : 0;
}

// ── HOME ─────────────────────────────────────────────────────
router.get('/', async (req, res) => {
  const user = req.session.user || null;
  const featured = await query(
    `SELECT i.*, d.department_name FROM items i
     LEFT JOIN department d ON i.department_id = d.department_id
     ORDER BY i.item_id DESC LIMIT 6`
  );
  const cartCount = await getCartCount(user?.user_id);

  res.send(layout(`
    <div class="hero">
      <div class="hero-bg"></div>
      <div class="hero-overlay"></div>
      <div class="hero-content">
        <h2>WELCOME TO OMSC DIGITAL MARKETPLACE!</h2>
        <p>Your one-stop shop for official OMSC merchandise and school supplies</p>
        <a href="/market" class="btn-browse">BROWSE NOW!</a>
        <div class="hero-products">
          <div class="hero-product-img">
            <img src="/images/1779324642355.png" alt="Shirt" onerror="this.parentElement.innerHTML='<div style=color:rgba(255,255,255,.5);font-size:3rem>👕</div>'"/>
          </div>
          <div class="hero-product-img">
            <img src="/images/1779324716366.png" alt="ID Lace" onerror="this.parentElement.innerHTML='<div style=color:rgba(255,255,255,.5);font-size:3rem>🪪</div>'"/>
          </div>
        </div>
      </div>
    </div>
    <div class="container section">
      <div class="section-title">Featured Products</div>
      ${featured.length === 0
        ? `<div class="empty-state"><div class="icon">🛍️</div><h3>No products yet</h3></div>`
        : `<div class="products-grid">${featured.map(i => productCard(i, user)).join('')}</div>`}
      <div style="text-align:center;margin-top:32px;">
        <a href="/market" class="btn btn-primary" style="padding:14px 40px;">View All Products</a>
      </div>
    </div>
  `, { user, cartCount, activePage: 'home' }));
});

// ── MARKET ───────────────────────────────────────────────────
router.get('/market', async (req, res) => {
  const user = req.session.user || null;
  const cartCount = await getCartCount(user?.user_id);
  const { dept, type, q } = req.query;

  let sql = `SELECT i.*, d.department_name FROM items i
             LEFT JOIN department d ON i.department_id = d.department_id
             WHERE i.stock > 0`;
  const params = [];
  if (dept) { sql += ' AND i.department_id = ?'; params.push(dept); }
  if (type) { sql += ' AND i.item_type = ?';     params.push(type); }
  if (q)    { sql += ' AND i.item_name LIKE ?';  params.push(`%${q}%`); }
  sql += ' ORDER BY i.item_id DESC';

  const items       = await query(sql, params);
  const departments = await query('SELECT * FROM department');

  res.send(layout(`
    <div class="container section">
      <div class="section-title">Marketplace</div>
      <form method="GET" action="/market" style="margin-bottom:20px;display:flex;gap:10px;flex-wrap:wrap;">
        <input type="text" name="q" value="${q||''}" placeholder="Search products..."
          style="flex:1;min-width:200px;padding:9px 14px;border:2px solid #c0c6d8;border-radius:7px;font-size:.9rem;"/>
        <button type="submit" class="btn btn-primary">Search</button>
        ${q ? `<a href="/market" class="btn btn-outline">Clear</a>` : ''}
      </form>
      <div class="filter-bar">
        <a href="/market"            class="filter-chip ${!dept&&!type?'active':''}">All</a>
        <a href="/market?type=shirt"   class="filter-chip ${type==='shirt'&&!dept?'active':''}">👕 Shirts</a>
        <a href="/market?type=id_lace" class="filter-chip ${type==='id_lace'&&!dept?'active':''}">🪪 ID Laces</a>
        ${departments.map(d =>
          `<a href="/market?dept=${d.department_id}" class="filter-chip ${dept==d.department_id?'active':''}">${d.department_name}</a>`
        ).join('')}
      </div>
      ${items.length === 0
        ? `<div class="empty-state"><div class="icon">🔍</div><h3>No products found</h3></div>`
        : `<div class="products-grid">${items.map(i => productCard(i, user)).join('')}</div>`}
    </div>
  `, { user, cartCount, activePage: 'market' }));
});

// ── PROFILE ──────────────────────────────────────────────────
router.get('/profile', requireLogin, async (req, res) => {
  const user      = req.session.user;
  const cartCount = await getCartCount(user.user_id);
  const fresh     = await queryOne('SELECT * FROM user WHERE user_id = ?', [user.user_id]);
  const dept      = fresh.department_id
    ? await queryOne('SELECT * FROM department WHERE department_id = ?', [fresh.department_id])
    : null;
  const history   = await query(
    `SELECT h.*, o.quantity, o.total_price, o.status, o.created_at, o.size,
            i.item_name, i.image_url
     FROM history h
     JOIN orders o ON h.order_id = o.order_id
     JOIN items  i ON o.item_id  = i.item_id
     WHERE h.user_id = ? ORDER BY h.date_time DESC LIMIT 10`,
    [user.user_id]
  );

  const initials   = (fresh.first_name[0] + fresh.last_name[0]).toUpperCase();
  const typeLabel  = { student:'Student', faculty:'Faculty', student_officer:'Student Officer', marketing:'Marketing / Admin' };

  res.send(layout(`
    <div class="container section">
      <div class="profile-card">
        <div class="profile-avatar">${initials}</div>
        <div class="profile-info" style="flex:1;">
          <h3>${fresh.first_name} ${fresh.last_name}</h3>
          <div style="background:var(--gold);color:var(--navy);display:inline-block;padding:3px 12px;border-radius:12px;font-family:Montserrat,sans-serif;font-weight:700;font-size:.75rem;margin-bottom:12px;">
            ${typeLabel[fresh.user_type]||fresh.user_type}
          </div>
          <div class="profile-meta">
            <div class="meta-item"><label>EMAIL</label><span>${fresh.email}</span></div>
            <div class="meta-item"><label>PHONE</label><span>${fresh.phone_number||'N/A'}</span></div>
            <div class="meta-item"><label>DEPARTMENT</label><span>${dept?dept.department_name:'N/A'}</span></div>
            <div class="meta-item"><label>AGE</label><span>${fresh.age||'N/A'}</span></div>
            <div class="meta-item"><label>GENDER</label><span>${fresh.gender||'N/A'}</span></div>
          </div>
        </div>
      </div>
      <div style="margin-top:32px;">
        <div class="section-title">Order History</div>
        ${history.length === 0
          ? `<div class="empty-state"><div class="icon">📦</div><h3>No orders yet</h3></div>`
          : `<table class="admin-table">
               <thead><tr><th>Item</th><th>Size</th><th>Qty</th><th>Total</th><th>Status</th><th>Date</th></tr></thead>
               <tbody>${history.map(h => `
                 <tr>
                   <td>${h.item_name}</td>
                   <td>${h.size||'-'}</td>
                   <td>${h.quantity}</td>
                   <td>₱${Number(h.total_price).toFixed(2)}</td>
                   <td><span class="badge badge-${h.status}">${h.status}</span></td>
                   <td>${new Date(h.date_time).toLocaleDateString()}</td>
                 </tr>`).join('')}
               </tbody>
             </table>`}
      </div>
    </div>
  `, { user: fresh, cartCount, activePage: 'profile' }));
});

function productCard(item, user) {
  const deptBadge = item.department_name
    ? `<div class="product-dept-badge">${item.department_name}</div>` : '';
  const emoji = item.item_type === 'shirt' ? '👕' : '🪪';
  return `
    <div class="product-card">
      <div class="product-card-img">
        ${deptBadge}
        <img src="${item.image_url||'/images/shirt.svg'}" alt="${item.item_name}"
          onerror="this.parentElement.innerHTML='${deptBadge}<div style=font-size:3rem>${emoji}</div>'"/>
      </div>
      <div class="product-card-body">
        <div class="product-card-name">${item.item_name}</div>
        <div class="product-card-price">₱${Number(item.price).toFixed(2)}</div>
        <div class="product-card-stock">Stock: ${item.stock} available</div>
        ${item.description ? `<div style="font-size:.78rem;color:#6b7280;margin-bottom:10px;">${item.description}</div>` : ''}
        <div class="product-card-actions">
          ${user
            ? `<button onclick="addToCart(${item.item_id},'${item.item_name}',${item.item_type==='shirt'})"
                 class="btn btn-outline btn-sm">Add to Cart</button>
               <button onclick="orderNow(${item.item_id},'${item.item_name}',${item.price},${item.item_type==='shirt'})"
                 class="btn btn-gold btn-sm">Order</button>`
            : `<a href="/login" class="btn btn-primary btn-sm">Login to Buy</a>`}
        </div>
      </div>
    </div>`;
}

module.exports = router;
module.exports.getCartCount = getCartCount;
