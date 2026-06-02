export const ROLES = Object.freeze({
  ADMIN: "admin",
  USER: "user",
  VIEWER: "viewer"
});

export const PERMISSIONS = Object.freeze({
  VIEW_DASHBOARD: "view_dashboard",
  VIEW_HISTORY: "view_history",
  CONTROL_TARP: "control_tarp",
  CONFIGURE_SYSTEM: "configure_system",
  MANAGE_USERS: "manage_users",
  MANAGE_DEVICE: "manage_device"
});

export const ROLE_OPTIONS = Object.freeze([
  {
    value: ROLES.ADMIN,
    label: "Admin",
    description: "Full access"
  },
  {
    value: ROLES.USER,
    label: "User",
    description: "Can monitor and control tarp"
  },
  {
    value: ROLES.VIEWER,
    label: "Viewer",
    description: "Read-only monitoring"
  }
]);

export const ROLE_PERMISSIONS = Object.freeze({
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

export const resolveRole = (role) => {
  const normalized = String(role || "").trim().toLowerCase();
  return Object.values(ROLES).includes(normalized) ? normalized : ROLES.VIEWER;
};

export const getRoleLabel = (role) => {
  const resolvedRole = resolveRole(role);
  return ROLE_OPTIONS.find((option) => option.value === resolvedRole)?.label || "Viewer";
};

export const hasPermission = (role, permission) => {
  const resolvedRole = resolveRole(role);
  return ROLE_PERMISSIONS[resolvedRole].includes(permission);
};
