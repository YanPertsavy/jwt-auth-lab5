exports.allAccess = (req, res) => {
  res.status(200).send({ message: "Public content" });
};

exports.userBoard = (req, res) => {
  res.status(200).send({
    message: "User content",
    user: { id: req.userId, username: req.username, roles: req.roles }
  });
};

exports.adminBoard = (req, res) => {
  res.status(200).send({ message: "Admin content" });
};
