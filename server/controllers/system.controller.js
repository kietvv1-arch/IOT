const { getRoleSummary } = require("../config/permissions");
const { authenticate, getDemoAccounts } = require("../services/auth.service");

const createSystemController = ({ stateService, controlService, settingsTransport }) => ({
  health(req, res) {
    res.json({
      success: true,
      data: {
        service: "smart-tarp-server",
        uptimeSeconds: Math.round(process.uptime()),
        env: process.env.NODE_ENV || "development",
        timestamp: new Date().toISOString()
      }
    });
  },

  login(req, res, next) {
    try {
      const auth = authenticate(req.body.username, req.body.password);
      res.json({
        success: true,
        message: "Login successful",
        data: auth
      });
    } catch (error) {
      next(error);
    }
  },

  getPermissions(req, res) {
    res.json({
      success: true,
      data: {
        user: req.user,
        accounts: getDemoAccounts(),
        ...getRoleSummary(req.userRole)
      }
    });
  },

  getState(req, res) {
    res.json({
      success: true,
      data: stateService.getState()
    });
  },

  getHistory(req, res) {
    res.json({
      success: true,
      data: stateService.getHistory(req.query.limit)
    });
  },

  getSettings(req, res) {
    res.json({
      success: true,
      data: stateService.getState().settings
    });
  },

  async updateSettings(req, res, next) {
    try {
      const source = `${req.user.username}:${req.userRole}:rest-api`;
      const settings = stateService.updateSettings(req.body, source);
      const result = await settingsTransport.publishSettings(settings, source);

      res.json({
        success: true,
        message: result?.queued
          ? "Settings saved and queued until MQTT reconnects"
          : "Settings saved and sent to device",
        data: settings
      });
    } catch (error) {
      next(error);
    }
  },

  async sendCommand(req, res, next) {
    try {
      const command = await controlService.dispatch(req.body.command, `${req.user.username}:${req.userRole}:rest-api`);
      const lastCommand = stateService.getState().lastCommand;
      res.status(202).json({
        success: true,
        message: lastCommand?.status === "QUEUED"
          ? `Command ${command} queued until MQTT reconnects`
          : `Command ${command} accepted`,
        data: lastCommand
      });
    } catch (error) {
      next(error);
    }
  }
});

module.exports = createSystemController;
