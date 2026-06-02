const express = require("express");
const { PERMISSIONS, roleCan } = require("../config/permissions");
const { verifyToken } = require("../services/auth.service");

const getBearerToken = (req) => {
  const authorization = req.header("authorization") || "";
  const [scheme, token] = authorization.split(" ");
  return scheme?.toLowerCase() === "bearer" ? token : null;
};

const requireAuth = (req, res, next) => {
  try {
    req.user = verifyToken(getBearerToken(req));
    req.userRole = req.user.role;
    next();
  } catch (error) {
    res.status(error.statusCode || 401).json({
      success: false,
      message: error.message
    });
  }
};

const requirePermission = (permission) => (req, res, next) => {
  if (roleCan(req.userRole, permission)) {
    next();
    return;
  }

  res.status(403).json({
    success: false,
    message: "Role does not have permission for this action",
    data: {
      role: req.userRole,
      requiredPermission: permission
    }
  });
};

module.exports = ({ controller }) => {
  const router = express.Router();

  router.get("/health", controller.health);
  router.post("/auth/login", controller.login);
  router.use(requireAuth);
  router.get("/permissions", controller.getPermissions);
  router.get("/state", controller.getState);
  router.get("/history", controller.getHistory);
  router.get("/settings", controller.getSettings);
  router.put("/settings", requirePermission(PERMISSIONS.CONFIGURE_SYSTEM), controller.updateSettings);
  router.post("/control", requirePermission(PERMISSIONS.CONTROL_TARP), controller.sendCommand);

  return router;
};
