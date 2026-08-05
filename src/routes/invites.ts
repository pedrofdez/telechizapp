import { Router } from 'express';
import { requireLogin, currentUser, canManageTrip } from '../auth';
import { db } from '../db';
import { render } from '../template';
import * as google from '../services/google';
import {
  createInvite, getValidInvite, redeemInvite, revokeInvite, setPendingInvite,
} from '../services/invites';
import type { User } from '../auth';

const router = Router();

const isProd = () => process.env.NODE_ENV === 'production';

/**
 * Public invite landing page — the URL an admin shares.
 *
 * Already signed in: join straight away. Signed out: park the token in a cookie
 * and offer Google sign-in; whichever way they authenticate, the login handler
 * redeems the parked invite and drops them on the trip.
 */
router.get('/invite/:token', (req, res) => {
  const token = req.params.token;
  const invite = getValidInvite(token);

  if (!invite) {
    res.status(404).send(render('invite.html', {
      ...res.locals, valid: false, tripName: null, googleEnabled: google.isConfigured(),
    }));
    return;
  }

  const user = currentUser(req);
  if (user) {
    // Idempotent: re-opening the link when already a member just goes to the trip.
    const tripId = redeemInvite(token, user.id);
    res.redirect(tripId === null ? '/' : `/trip/${tripId}`);
    return;
  }

  setPendingInvite(res, token, isProd());
  res.send(render('invite.html', {
    ...res.locals,
    valid: true,
    tripName: invite.tripName,
    googleEnabled: google.isConfigured(),
  }));
});

router.post('/trip/:id/invite', requireLogin, (req, res) => {
  const user = req.user as User;
  const tripId = Number(req.params.id);

  const trip = db.prepare('SELECT id FROM trips WHERE id = ?').get(tripId) as { id: number } | undefined;
  if (!trip) { res.status(404).send('Trip not found'); return; }
  if (!canManageTrip(user, tripId)) { res.status(403).send('Access denied'); return; }

  createInvite(tripId, user.id);
  res.redirect(`/trip/${tripId}`);
});

router.post('/invite/:token/revoke', requireLogin, (req, res) => {
  const user = req.user as User;
  const token = req.params.token;
  // Look the trip up before revoking, both to authorize against it and to know
  // where to send the admin back to.
  const row = db.prepare('SELECT trip_id FROM trip_invites WHERE token = ?').get(token) as
    { trip_id: number } | undefined;
  if (!row) { res.redirect('/'); return; }
  if (!canManageTrip(user, row.trip_id)) { res.status(403).send('Access denied'); return; }

  revokeInvite(token);
  res.redirect(`/trip/${row.trip_id}`);
});

export default router;
