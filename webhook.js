const express = require('express');
const Stripe = require('stripe');
const { User, Subscription } = require('./models');

const router = express.Router();
const stripe = new Stripe(process.env.STRIPE_SECRET_KEY);

router.post('/webhook', express.raw({ type: 'application/json' }), async (req, res) => {
  const sig = req.headers['stripe-signature'];
  let event;
  try {
    event = stripe.webhooks.constructEvent(req.body, sig, process.env.STRIPE_WEBHOOK_SECRET);
  } catch (err) {
    console.error(err);
    return res.status(400).send(`Webhook Error: ${err.message}`);
  }

  switch (event.type) {
    case 'checkout.session.completed': {
      const session = event.data.object;
      const user = await User.findOne({ where: { email: session.customer_email } });
      if (user) {
        await Subscription.update({
          stripeCustomerId: session.customer,
          stripeSubId: session.subscription,
          status: 'active',
          plan: 'pro',
          monitorsLimit: 25,
          checkIntervalSec: 300
        }, { where: { UserId: user.id } });
      }
      break;
    }
    case 'customer.subscription.deleted': {
      const sub = event.data.object;
      const s = await Subscription.findOne({ where: { stripeSubId: sub.id } });
      if (s) await s.update({ status: 'canceled', plan: 'free', monitorsLimit: 1, checkIntervalSec: 3600 });
      break;
    }
  }

  res.json({ received: true });
});

module.exports = router;
