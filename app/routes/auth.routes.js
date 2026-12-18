const { authJwt, verifySignUp, verifyClient } = require("../middleware");
const controller = require("../controllers/auth.controller");

module.exports = function (app) {
  app.post(
    "/api/auth/signup",
    [verifySignUp.validateSignUp, verifySignUp.checkDuplicateUsernameOrEmail],
    controller.signup
  );

  app.post("/api/auth/signin", [verifyClient.requireUserAgent], controller.signin);

  app.post("/api/auth/refresh", [verifyClient.requireUserAgent], controller.refresh);

  app.post("/api/auth/logout", [authJwt.verifyToken], controller.logout);
};
