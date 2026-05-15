const createSystemController = ({ stateService, controlService }) => ({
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

  async sendCommand(req, res, next) {
    try {
      const command = await controlService.dispatch(req.body.command, "rest-api");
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
