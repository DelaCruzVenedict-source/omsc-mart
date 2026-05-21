function requireLogin(req, res, next) {
  if (!req.session.user) return res.redirect('/login');
  next();
}

function requireAdmin(req, res, next) {
  if (!req.session.user) return res.redirect('/login');
  if (req.session.user.user_type !== 'marketing') return res.status(403).send('Access denied');
  next();
}

function requireOfficerOrAdmin(req, res, next) {
  if (!req.session.user) return res.redirect('/login');
  const t = req.session.user.user_type;
  if (t !== 'marketing' && t !== 'student_officer') return res.status(403).send('Access denied');
  next();
}

module.exports = { requireLogin, requireAdmin, requireOfficerOrAdmin };
