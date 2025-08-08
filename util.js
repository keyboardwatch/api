const jwt = require('jsonwebtoken');
const { User, Subscription } = require('./models');

async function authMiddleware(req, res, next) {
  const auth = req.headers.authorization || '';
  const token = auth.replace('Bearer ', '');
  if (!token) return res.status(401).json({ error: 'No token' });
  try {
    const { uid } = jwt.verify(token, process.env.JWT_SECRET);
    const user = await User.findByPk(uid, { include: [Subscription] });
    if (!user) return res.status(401).json({ error: 'Invalid user' });
    req.user = user;
    next();
  } catch (e) {
    return res.status(401).json({ error: 'Invalid token' });
  }
}

module.exports = { authMiddleware };
