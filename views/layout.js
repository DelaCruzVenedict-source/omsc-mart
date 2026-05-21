function layout(content, { title = 'OMSC Digital Marketplace', user = null, cartCount = 0, activePage = '' } = {}) {
  const isAdmin = user && user.user_type === 'marketing';
  const canPost = user && (user.user_type === 'marketing' || user.user_type === 'student_officer');

  const navLinks = user ? `
    <a href="/" class="${activePage === 'home' ? 'active' : ''}">Home</a>
    <a href="/profile" class="${activePage === 'profile' ? 'active' : ''}">Profile</a>
    <a href="/market" class="${activePage === 'market' ? 'active' : ''}">Market</a>
    <a href="/cart" class="${activePage === 'cart' ? 'active' : ''}">Cart <span class="cart-badge">${cartCount}</span></a>
    ${canPost ? `<a href="/post-item" class="${activePage === 'post' ? 'active' : ''}">Post Item</a>` : ''}
    ${isAdmin ? `<a href="/admin" class="${activePage === 'admin' ? 'active' : ''}">Admin</a>` : ''}
    <div class="nav-right">
      <a href="/orders" class="${activePage === 'orders' ? 'active' : ''}">My Orders</a>
      <a href="/logout" style="color:#f5c518;">Logout</a>
    </div>
  ` : `
    <a href="/" class="${activePage === 'home' ? 'active' : ''}">Home</a>
    <a href="/market" class="${activePage === 'market' ? 'active' : ''}">Market</a>
    <div class="nav-right">
      <a href="/login" class="btn-login">Login</a>
    </div>
  `;

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0"/>
  <title>${title} - OMSC Mart</title>
  <link rel="stylesheet" href="/css/style.css"/>
</head>
<body>
  <nav class="navbar">
    <div class="navbar-header">
      <img src="/images/logo.png" alt="OMSC Logo" class="logo" onerror="this.style.display='none'"/>
      <div class="school-info">
        <h1>OCCIDENTAL MINDORO STATE COLLEGE</h1>
        <p>Educate. Empower. Excel.</p>
      </div>
    </div>
    <div class="navbar-links">
      ${navLinks}
    </div>
  </nav>
  <main>
    ${content}
  </main>
  <script src="/js/main.js"></script>
</body>
</html>`;
}

module.exports = layout;
