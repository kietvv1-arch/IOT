const express = require("express");

module.exports = ({ controller }) => {
  const router = express.Router();

  router.get("/health", controller.health);
  router.get("/state", controller.getState);
  router.get("/history", controller.getHistory);
  router.post("/control", controller.sendCommand);

  return router;
};
