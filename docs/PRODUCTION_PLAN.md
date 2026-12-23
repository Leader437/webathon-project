# WapsiLoad: production feature plan

_Written 2026-12-23, against `main` at `470be7e`. Branch: `feature/production-readiness`._

The booking core works: post a trip, search, request, accept, deliver with a code and photo, pay dues. This plan covers what a real carrier or shipper would hit in the first week and find missing.

## 1. What is missing today

| # | Gap found in the code | What the user experiences |
|---|---|---|
| G1 | Only code locks and dues reviews create an alert. Requests, accepts, rejections, cancellations, pickups and deliveries create none. | A carrier does not know a shipper is waiting. A shipper does not know the truck was cancelled. |
| G2 | No password recovery at all. | Forgetting the password means losing the account and its history. |
| G3 | The API can edit a profile and change a password, but there is no screen for either. | Typos in a name are permanent; a leaked password cannot be changed. |
| G4 | No ratings, reviews, profile page or identity check. | A shipper hands goods to a stranger with nothing to judge them by. |
| G5 | An empty search is a dead end. | On a new marketplace most searches are empty, so most shippers leave for good. Carriers never see that demand. |
| G6 | A carrier cannot drop one accepted booking, and nobody but an admin can cancel a direct booking. | The space stays blocked, or the whole trip has to be cancelled. |
| G7 | The API can edit a trip; the UI cannot. There is no way to repeat a trip. | A wrong rate means cancelling and retyping everything, every week. |
| G8 | Nothing closes trips and requests after the departure date. | Shippers wait forever on a truck that left days ago. |
| G9 | No record of whether freight was paid, and no document to print. | Payment arguments have no reference; drivers need a bilty on the road. |
| G10 | No way to report damage, theft or a dispute, or to reach a person. | Problems go to WhatsApp or nowhere. |
| G11 | Behind Vercel every visitor can share one IP, and rate limits are counted per IP. | A few dozen people online at once can lock everybody out with "too many requests". |
| G12 | Login has no per-account limit. | One number's password can be guessed at 60 tries a minute. |
| G13 | No terms, privacy notice or help page, no page titles, not installable, no CI. | It looks unfinished, and a broken push goes straight to production. |

## 2. What we build now

_Status 2026-12-23: all built and verified locally. The CI workflow first runs when pushed._

| Work | Closes | Notes |
|---|---|---|
| **P1 Lifecycle alerts** | G1 | Every status change tells the other side, with a link to the right screen. |
| **P2 Accounts** | G2, G3, G12 | Edit profile, change password. Recovery without paid SMS: the user asks, support sends a one-time link by WhatsApp to the registered number, so holding the phone is the proof. Wrong-password lock per number. |
| **P3 Trust** | G4 | Two-way reviews after delivery, average on every truck and request, public profile, "Verified carrier" badge after an admin checks CNIC and vehicle papers. |
| **P4 Route alerts and demand** | G5 | Shippers save a route and are told when a truck is posted. Carriers see the kilos waiting per route (no names) and post a trip from it. |
| **P5 Trip and booking control** | G6, G7, G9 | Carrier cancels one booking with a reason; edit trip; post again; mark freight received; printable bilty. |
| **P6 Housekeeping** | G8 | An hourly job expires dead requests, closes empty past trips and reminds carriers about unstarted ones. It also runs at start-up, because the free Render plan sleeps. |
| **P7 Support desk** | G10 | Report a problem from a shipment or the help page; admin queue with a reply. |
| **P8 Platform** | G11, G13 | Limits per signed-in user, legal and help pages, titles, web app manifest, security headers, CI workflow. |

All database changes are in one additive migration, so the running version keeps working during a deploy.

## 3. Not now, and why

| Item | Why it waits |
|---|---|
| Phone OTP, SMS and WhatsApp messages | Needs a paid provider and the owner's account. Recovery is manual until then. |
| Online payment and escrow | Needs a licensed gateway and merchant account. |
| Web push | Needs VAPID keys and testing on real phones. Alerts are in-app, polled every 30 s. |
| Urdu interface | The most valuable next step for drivers. It touches every screen, so it should be its own project. |
| Photos in object storage | Needed before the 0.5 GB database fills up; needs a storage account. |
| Continuous GPS | Needs a mobile app; browsers stop tracking in the background. |
| Blocking carriers with old unpaid dues | A business rule for the owner to set. |
| Review moderation screen | Reviews can only be written by a party to a delivered load. An admin removes one in the database until volume justifies a screen. |

## 4. Before a real launch (owner)

1. Set `PAYMENT_*` on Render so carriers can see where to send dues.
2. Have a lawyer read `/terms` and `/privacy`; they are a plain-language draft.
3. Move Render and Neon off the free plans: the API sleeps after 15 minutes and storage is 0.5 GB.
4. Decide who answers the support and password queues, and how fast.
