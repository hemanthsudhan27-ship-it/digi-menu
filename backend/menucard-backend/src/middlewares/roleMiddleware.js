/**
 * Role-based access control middleware.
 * Usage: authorize('admin') or authorize('admin', 'kitchen', 'server')
 */
const authorize = (...allowedRoles) => {
  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({
        success: false,
        message: 'Authentication required',
      });
    }

    if (!allowedRoles.includes(req.user.role)) {
      return res.status(403).json({
        success: false,
        message: `Access denied for role "${req.user.role}". Required: ${allowedRoles.join(' or ')}`,
      });
    }

    next();
  };
};

module.exports = { authorize };
