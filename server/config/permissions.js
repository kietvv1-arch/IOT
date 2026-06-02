const ROLES = Object.freeze({
  ADMIN: "admin",
  USER: "user",
  VIEWER: "viewer"
});

const PERMISSIONS = Object.freeze({
  VIEW_DASHBOARD: "view_dashboard",
  VIEW_HISTORY: "view_history",
  CONTROL_TARP: "control_tarp",
  CONFIGURE_SYSTEM: "configure_system",
  MANAGE_USERS: "manage_users",
  MANAGE_DEVICE: "manage_device"
});

const ROLE_LABELS = Object.freeze({
  [ROLES.ADMIN]: "Admin",
  [ROLES.USER]: "User",
  [ROLES.VIEWER]: "Viewer"
});

const ROLE_PERMISSIONS = Object.freeze({
  [ROLES.ADMIN]: Object.freeze([
    PERMISSIONS.VIEW_DASHBOARD,
    PERMISSIONS.VIEW_HISTORY,
    PERMISSIONS.CONTROL_TARP,
    PERMISSIONS.CONFIGURE_SYSTEM,
    PERMISSIONS.MANAGE_USERS,
    PERMISSIONS.MANAGE_DEVICE
  ]),
  [ROLES.USER]: Object.freeze([
    PERMISSIONS.VIEW_DASHBOARD,
    PERMISSIONS.VIEW_HISTORY,
    PERMISSIONS.CONTROL_TARP
  ]),
  [ROLES.VIEWER]: Object.freeze([
    PERMISSIONS.VIEW_DASHBOARD,
    PERMISSIONS.VIEW_HISTORY
  ])
});

const resolveRole = (role) => {
  const normalized = String(role || "").trim().toLowerCase();
  return Object.values(ROLES).includes(normalized) ? normalized : ROLES.VIEWER;
};

const roleCan = (role, permission) => {
  const resolvedRole = resolveRole(role);
  return ROLE_PERMISSIONS[resolvedRole].includes(permission);
};

const getRoleSummary = (role) => {
  const resolvedRole = resolveRole(role);
  return {
    role: resolvedRole,
    label: ROLE_LABELS[resolvedRole],
    permissions: ROLE_PERMISSIONS[resolvedRole]
  };
};

module.exports = {
  ROLES,
  PERMISSIONS,
  ROLE_LABELS,
  ROLE_PERMISSIONS,
  resolveRole,
  roleCan,
  getRoleSummary
};
