const express = require('express');
const router  = express.Router();
const multer  = require('multer');
const path    = require('path');
const fs      = require('fs');
const { query, queryOne, run } = require('../db/database');
const { requireLogin, requireAdmin, requireOfficerOrAdmin } = require('../middleware/auth');
const layout  = require('../views/layout');
const { getCartCount } = require('./main');

// Upload config
const uploadsDir = path.join(__dirname, '../public/uploads');
if (!fs.existsSync(uploadsDir)) fs.mkdirSync(uploadsDir, { recursive: true });
const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, uploadsDir),
  filename:    (req, file, cb) => cb(null, Date.now() + path.extname(file.originalname))
});
const upload = multer({ storage, limits: { fileSize: 5*1024*1024 } });

// ── GET /post-item ────────────────────────────────────────────
router.get('/post-item', requireOfficerOrAdmin, async (req, res) => {
  const user      = req.session.user;
  const cartCount = await getCartCount(user.user_id);
  const msg       = req.session.flash || null;
  req.session.flash = null;
  const isAdmin   = user.user_type === 'marketing';
  const depts     = await query('SELECT * FROM department');
  const userDept  = user.department_id
    ? await queryOne('SELECT * FROM department WHERE department_id=?', [user.department_id]) : null;

  res.send(layout(`
    <div class="container section">
      <div class="post-item-card">
        <h2>${isAdmin ? '📦 Post New Item' : '📦 Post Department Item'}</h2>
        ${msg ? `<div class="flash flash-${msg.type}">${msg.text}</div>` : ''}
        ${!isAdmin && userDept ? `
          <div class="flash flash-info">
            As a Student Officer, you can only post items for <strong>${userDept.department_name}</strong>
            (shirts and ID laces only).
          </div>` : ''}
        <form method="POST" action="/post-item" enctype="multipart/form-data">
          <div class="form-group"><label>Item Name</label>
            <input type="text" name="item_name" placeholder="e.g. BSIT Department Shirt" required/></div>
          <div class="form-row">
            <div class="form-group"><label>Price (₱)</label>
              <input type="number" name="price" step="0.01" min="1" placeholder="350.00" required/></div>
            <div class="form-group"><label>Stock</label>
               <input type="number" name="stock" min="1" placeholder="50" required/></div>
          </div>
          <div class="form-group"><label>Item Type</label>
            <select name="item_type">
              <option value="shirt">Department Shirt</option>
              <option value="id_lace">ID Lace</option>
              ${isAdmin ? '<option value="general">General Item</option>' : ''}
            </select>
          </div>
          <div class="form-group"><label>Department</label>
            ${isAdmin ? `
              <select name="department_id">
                <option value="">-- General (All Departments) --</option>
                ${depts.map(d=>`<option value="${d.department_id}">${d.department_name}</option>`).join('')}
              </select>` : `
              <input type="text" value="${userDept?userDept.department_name:'N/A'}" readonly style="background:#f0f2f8;"/>
              <input type="hidden" name="department_id" value="${user.department_id||''}"/>`}
          </div>
          <div class="form-group"><label>Description</label>
            <textarea name="description" rows="3" placeholder="Describe the item..."></textarea></div>
          <div class="form-group"><label>Item Image</label>
            <input type="file" name="image" accept="image/*" onchange="previewImage(this)"/>
            <div class="upload-preview" id="preview">
              <div class="placeholder">📷<br/>Upload image<br/><small>Max 5MB</small></div>
            </div>
          </div>
          <div style="display:flex;gap:10px;margin-top:8px;">
            <button type="submit" class="btn btn-gold" style="flex:1;">Post Item</button>
            <a href="/market" class="btn btn-outline" style="flex:1;text-align:center;">Cancel</a>
          </div>
        </form>
      </div>
    </div>
    <script>
      function previewImage(input) {
        if (input.files && input.files[0]) {
          const r = new FileReader();
          r.onload = e => { document.getElementById('preview').innerHTML = '<img src="'+e.target.result+'" style="max-width:100%;max-height:100%;object-fit:contain;"/>'; };
          r.readAsDataURL(input.files[0]);
        }
      }
    </script>
  `, { user, cartCount, activePage: 'post' }));
});

// ── POST /post-item ───────────────────────────────────────────
router.post('/post-item', requireOfficerOrAdmin, upload.single('image'), async (req, res) => {
  const user = req.session.user;
  const { item_name, price, stock, item_type, department_id, description } = req.body;
  if (user.user_type === 'student_officer') {
    if (!['shirt','id_lace'].includes(item_type)) {
      req.session.flash = { type:'error', text:'Student officers can only post shirts and ID laces.' };
      return res.redirect('/post-item');
    }
    if (parseInt(department_id) !== user.department_id) {
      req.session.flash = { type:'error', text:'You can only post items for your own department.' };
      return res.redirect('/post-item');
    }
  }
  const imageUrl = req.file ? `/uploads/${req.file.filename}` : null;
  await run(
    `INSERT INTO items (item_name,price,stock,item_type,department_id,description,image_url,posted_by)
     VALUES (?,?,?,?,?,?,?,?)`,
    [item_name, price, stock, item_type, department_id||null, description||null, imageUrl, user.user_id]
  );
  req.session.flash = { type:'success', text:'Item posted successfully!' };
  res.redirect('/market');
});

// ── GET /admin ────────────────────────────────────────────────
router.get('/admin', requireAdmin, async (req, res) => {
  const user      = req.session.user;
  const cartCount = await getCartCount(user.user_id);
  const tab       = req.query.tab || 'orders';

  const [{ totalOrders }]   = await query("SELECT COUNT(*) as totalOrders FROM orders");
  const [{ pendingOrders }] = await query("SELECT COUNT(*) as pendingOrders FROM orders WHERE status='pending'");
  const [{ totalUsers }]    = await query("SELECT COUNT(*) as totalUsers FROM user");
  const [{ totalItems }]    = await query("SELECT COUNT(*) as totalItems FROM items");
  const [{ revenue }]       = await query("SELECT COALESCE(SUM(total_price),0) as revenue FROM orders WHERE status != 'cancelled'");

  let tabContent = '';

  if (tab === 'orders') {
    const orders = await query(`
      SELECT o.*, u.first_name, u.last_name, i.item_name, pm.payment_method
      FROM orders o
      JOIN user u ON o.user_id=u.user_id
      JOIN items i ON o.item_id=i.item_id
      LEFT JOIN payment_method pm ON o.pay_method_id=pm.pay_method_id
      ORDER BY o.created_at DESC`);
    tabContent = `
      <table class="admin-table">
        <thead><tr><th>#</th><th>Customer</th><th>Item</th><th>Qty</th><th>Size</th><th>Total</th><th>Payment</th><th>Arrival</th><th>Status</th><th>Update</th></tr></thead>
        <tbody>${orders.map(o=>`
          <tr>
            <td>#${o.order_id}</td>
            <td>${o.first_name} ${o.last_name}</td>
            <td>${o.item_name}</td>
            <td>${o.quantity}</td><td>${o.size||'-'}</td>
            <td>₱${Number(o.total_price).toFixed(2)}</td>
            <td>${o.payment_method||'N/A'}</td>
            <td>${o.expected_arrival?new Date(o.expected_arrival).toLocaleDateString():'TBD'}</td>
            <td><span class="badge badge-${o.status}">${o.status}</span></td>
            <td><select onchange="updateStatus(${o.order_id},this.value)" style="font-size:.75rem;padding:4px;border-radius:4px;border:1px solid #c0c6d8;">
              ${['pending','confirmed','completed','cancelled'].map(s=>`<option value="${s}" ${o.status===s?'selected':''}>${s}</option>`).join('')}
            </select></td>
          </tr>`).join('')}
        </tbody>
      </table>`;
  } else if (tab === 'items') {
    const items = await query(`
      SELECT i.*, d.department_name, u.first_name, u.last_name
      FROM items i
      LEFT JOIN department d ON i.department_id=d.department_id
      LEFT JOIN user u ON i.posted_by=u.user_id
      ORDER BY i.item_id DESC`);
    tabContent = `
      <div style="margin-bottom:16px;"><a href="/post-item" class="btn btn-gold">+ Post New Item</a></div>
      <table class="admin-table">
        <thead><tr><th>#</th><th>Name</th><th>Type</th><th>Dept</th><th>Price</th><th>Stock</th><th>Posted By</th><th>Action</th></tr></thead>
        <tbody>${items.map(i=>`
          <tr>
            <td>#${i.item_id}</td><td>${i.item_name}</td><td>${i.item_type}</td>
            <td>${i.department_name||'General'}</td>
            <td>₱${Number(i.price).toFixed(2)}</td><td>${i.stock}</td>
            <td>${i.first_name?`${i.first_name} ${i.last_name}`:'System'}</td>
            <td><button onclick="deleteItem(${i.item_id})" class="btn btn-danger btn-sm">Delete</button></td>
          </tr>`).join('')}
        </tbody>
      </table>`;
  } else if (tab === 'users') {
    const users = await query(`
      SELECT u.*, d.department_name FROM user u
      LEFT JOIN department d ON u.department_id=d.department_id
      ORDER BY u.user_id DESC`);
    tabContent = `
      <table class="admin-table">
        <thead><tr><th>#</th><th>Name</th><th>Email</th><th>Type</th><th>Dept</th><th>Phone</th></tr></thead>
        <tbody>${users.map(u=>`
          <tr>
            <td>#${u.user_id}</td>
            <td>${u.first_name} ${u.last_name}</td>
            <td>${u.email}</td>
            <td><span class="badge badge-${u.user_type==='marketing'?'confirmed':'pending'}">${u.user_type}</span></td>
            <td>${u.department_name||'N/A'}</td>
            <td>${u.phone_number||'N/A'}</td>
          </tr>`).join('')}
        </tbody>
      </table>`;
  } else if (tab === 'dept-orders') {
    const dOrders = await query(`
      SELECT o.*, u.first_name, u.last_name, i.item_name, i.item_type,
             d.department_name, pm.payment_method
      FROM orders o
      JOIN user u ON o.user_id=u.user_id
      JOIN items i ON o.item_id=i.item_id
      LEFT JOIN department d ON i.department_id=d.department_id
      LEFT JOIN payment_method pm ON o.pay_method_id=pm.pay_method_id
      WHERE i.department_id IS NOT NULL ORDER BY o.created_at DESC`);
    tabContent = `
      <table class="admin-table">
        <thead><tr><th>#</th><th>Customer</th><th>Dept</th><th>Item</th><th>Qty</th><th>Total</th><th>Status</th><th>Update</th></tr></thead>
        <tbody>${dOrders.map(o=>`
          <tr>
            <td>#${o.order_id}</td>
            <td>${o.first_name} ${o.last_name}</td>
            <td>${o.department_name||'N/A'}</td>
            <td>${o.item_name}</td><td>${o.quantity}</td>
            <td>₱${Number(o.total_price).toFixed(2)}</td>
            <td><span class="badge badge-${o.status}">${o.status}</span></td>
            <td><select onchange="updateStatus(${o.order_id},this.value)" style="font-size:.75rem;padding:4px;border-radius:4px;border:1px solid #c0c6d8;">
              ${['pending','confirmed','completed','cancelled'].map(s=>`<option value="${s}" ${o.status===s?'selected':''}>${s}</option>`).join('')}
            </select></td>
          </tr>`).join('')}
        </tbody>
      </table>`;
  }

  res.send(layout(`
    <div class="container section">
      <div class="section-title">Admin Dashboard</div>
      <div class="stats-grid">
        <div class="stat-card"><div class="stat-value">${totalOrders}</div><div class="stat-label">Total Orders</div></div>
        <div class="stat-card"><div class="stat-value">${pendingOrders}</div><div class="stat-label">Pending</div></div>
        <div class="stat-card"><div class="stat-value">${totalUsers}</div><div class="stat-label">Users</div></div>
        <div class="stat-card"><div class="stat-value">${totalItems}</div><div class="stat-label">Products</div></div>
      </div>
      <div class="admin-tabs">
        <a href="/admin?tab=orders"      class="admin-tab ${tab==='orders'?'active':''}">All Orders</a>
        <a href="/admin?tab=items"       class="admin-tab ${tab==='items'?'active':''}">Items</a>
        <a href="/admin?tab=users"       class="admin-tab ${tab==='users'?'active':''}">Users</a>
        <a href="/admin?tab=dept-orders" class="admin-tab ${tab==='dept-orders'?'active':''}">Dept Orders</a>
      </div>
      ${tabContent}
    </div>
    <script>
      function updateStatus(id, status) {
        fetch('/admin/order-status',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({order_id:id,status})});
      }
      function deleteItem(id) {
        if(!confirm('Delete this item?')) return;
        fetch('/admin/delete-item',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({item_id:id})})
          .then(r=>r.json()).then(d=>{ if(d.ok) location.reload(); else alert('Error: '+d.message); });
      }
    </script>
  `, { user, cartCount, activePage: 'admin' }));
});

// ── GET /officer-orders ───────────────────────────────────────
router.get('/officer-orders', requireLogin, async (req, res) => {
  const user = req.session.user;
  if (user.user_type !== 'student_officer') return res.redirect('/');
  const cartCount = await getCartCount(user.user_id);
  const orders    = await query(`
    SELECT o.*, u.first_name, u.last_name, i.item_name, i.item_type, pm.payment_method
    FROM orders o
    JOIN user u ON o.user_id=u.user_id
    JOIN items i ON o.item_id=i.item_id
    LEFT JOIN payment_method pm ON o.pay_method_id=pm.pay_method_id
    WHERE i.department_id=? ORDER BY o.created_at DESC`,
    [user.department_id]
  );
  res.send(layout(`
    <div class="container section">
      <div class="section-title">Department Orders</div>
      ${orders.length === 0
        ? `<div class="empty-state"><div class="icon">📋</div><h3>No department orders yet</h3></div>`
        : `<table class="admin-table">
             <thead><tr><th>#</th><th>Customer</th><th>Item</th><th>Qty</th><th>Size</th><th>Total</th><th>Payment</th><th>Status</th><th>Update</th></tr></thead>
             <tbody>${orders.map(o=>`
               <tr>
                 <td>#${o.order_id}</td>
                 <td>${o.first_name} ${o.last_name}</td>
                 <td>${o.item_name}</td><td>${o.quantity}</td><td>${o.size||'-'}</td>
                 <td>₱${Number(o.total_price).toFixed(2)}</td>
                 <td>${o.payment_method||'N/A'}</td>
                 <td><span class="badge badge-${o.status}">${o.status}</span></td>
                 <td><select onchange="updateStatus(${o.order_id},this.value)" style="font-size:.75rem;padding:4px;border-radius:4px;border:1px solid #c0c6d8;">
                   ${['pending','confirmed','completed','cancelled'].map(s=>`<option value="${s}" ${o.status===s?'selected':''}>${s}</option>`).join('')}
                 </select></td>
               </tr>`).join('')}
             </tbody>
           </table>`}
    </div>
    <script>
      function updateStatus(id,status){fetch('/admin/order-status',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({order_id:id,status})});}
    </script>
  `, { user, cartCount, activePage: 'orders' }));
});

// ── Admin API ─────────────────────────────────────────────────
router.post('/admin/order-status', requireLogin, async (req, res) => {
  const user = req.session.user;
  if (!['marketing','student_officer'].includes(user.user_type)) return res.json({ ok:false });
  const { order_id, status } = req.body;
  await run('UPDATE orders SET status=? WHERE order_id=?', [status, order_id]);
  res.json({ ok:true });
});

router.post('/admin/delete-item', requireAdmin, async (req, res) => {
  const { item_id } = req.body;
  try {
    await run('DELETE FROM cart   WHERE item_id=?', [item_id]);
    await run('DELETE FROM items  WHERE item_id=?', [item_id]);
    res.json({ ok:true });
  } catch(e) { res.json({ ok:false, message:e.message }); }
});

module.exports = router;
