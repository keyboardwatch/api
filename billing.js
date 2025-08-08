const express = require('express');
const Stripe = require('stripe');
const { authMiddleware } = require('./util');

const router = express.Router();
const stripe = new Stripe(process.env.STRIPE_SECRET_KEY);

router.post('/create-checkout-session', authMiddleware, async (req, res) => {
  const session = await stripe.checkout.sessions.create({
    mode: 'subscription',
    line_items: [{ price: process.env.STRIPE_PRICE_ID, quantity: 1 }],
    success_url: `${process.env.SITE_URL}/?sub=success`,
    cancel_url: `${process.env.SITE_URL}/?sub=cancel`,
    customer_email: req.user.email
  });
  res.json({ url: session.url });
});

module.exports = router;
