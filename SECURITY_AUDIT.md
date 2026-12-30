# Security Summary

**Reviewed Files**: 14 core files (`server.ts`, `firestore.rules`, `src/lib/firebase.ts`, `src/lib/customerStore.ts`, `src/lib/growthStore.ts`, `src/App.tsx`, `src/components/ErrorBoundary.tsx`, `src/components/CheckoutPage.tsx`, `src/components/Footer.tsx`, `src/components/Header.tsx`, `src/components/EditorialImage.tsx`, `src/utils/seo.ts`, `vite.config.ts`, `package.json`) + `bun audit` (444 packages, 0 vulnerabilities)
**Issues Resolved**: 7

### Issues Resolved
| Area | File | Line | What Was Happening | Impact | Status | How It Was Fixed |
|---|---|---|---|---|---|---|
| Missing Security Headers & Origin Guard | `server.ts` | 380–425 | Server lacked `X-Content-Type-Options`, `Referrer-Policy`, `Permissions-Policy`, `Cross-Origin-Opener-Policy`, `x-powered-by` suppression, and same-origin verification on `POST`/`PUT`/`PATCH`/`DELETE` `/api/*` routes. | Medium | Fixed | Added baseline security headers (iframe-safe), disabled `x-powered-by`, added `X-Robots-Tag: noindex, nofollow` on `/api/*`, and added `enforceSameOriginOnMutations`. |
| Unbounded Non-AI Endpoints | `server.ts` | 760–895 | `/api/cart/recover-token`, `/api/cart/recover-verify`, and `/api/notifications/email` had no per-IP rate limiting or outbound fetch timeout, and email errors forwarded raw upstream text. | Medium | Fixed | Added dedicated rate limiters (`recoveryRateLimit`, `emailRateLimit`, `errorLogRateLimit`), 10-second `AbortController` timeout on email dispatch, and sanitized error messages. |
| Malformed JSON / Error Leakage | `server.ts` | 900+ | No global Express error handler caught `entity.parse.failed` or `entity.too.large`, which could emit default HTML error output. | Low | Fixed | Added safe JSON error middleware returning HTTP `400`/`413`/`500` without stack traces. |
| PII in Thrown Error Messages | `src/lib/firebase.ts` | 42–67 | `handleFirestoreError` serialized user email, UID, and raw Firestore paths into the thrown `Error.message` rendered by UI forms. | High | Fixed | Stripped PII from logs and mapped thrown errors to safe user-facing messages (`quota`, `permission-denied`, `unavailable`, generic fallback). |
| Order Total Tampering Risk | `firestore.rules` | 191–215 | `isValidOrder` checked non-negative numbers but did not enforce `totalInr == subtotalInr - discountInr + shippingInr`, `discountInr <= subtotalInr`, or active `campaignStatus` on applied promos. | High | Fixed | Enforced exact monetary arithmetic consistency and active promo status check in `firestore.rules`. |
| Non-Idempotent Order Write | `src/lib/customerStore.ts` | 534–565 | `createCustomerOrder` used `setDoc` directly, which could overwrite an order doc if an identical `orderRef` were retried. | Medium | Fixed | Wrapped order creation in `runTransaction` with an existence check so duplicate retries cannot overwrite existing order records. |
| Missing Secret Persistence in Prod | `.env` / Hosting | — | Local `.env` is gitignored and only applies to this workspace; production deploys require configuring `CART_RECOVERY_SECRET` and `RESEND_API_KEY` in Secrets. | Medium | Needs Follow-Up | Generated a 64-char random `CART_RECOVERY_SECRET` locally in `.env` (`0600`) and documented required hosting Secrets in `PRODUCTION_READINESS.md`. |

### Safeguards Verified
| Area | File | How It's Protected |
|---|---|---|
| API Keys & Secrets | `server.ts`, `.env.example` | `GEMINI_API_KEY`, `RESEND_API_KEY`, and `CART_RECOVERY_SECRET` stay strictly server-side in `process.env`; `grep` confirms none leak into `src/`. |
| Unsafe HTML / Code Sinks | `src/`, `server.ts` | Zero occurrences of `dangerouslySetInnerHTML`, `innerHTML`, `outerHTML`, `document.write`, `eval`, `new Function`, or shell execution. |
| Access Control & PII Isolation | `firestore.rules` | Default-deny root rule, strict verified-owner scoping on profiles/addresses/wishlists/orders/notifications, deterministic review and referral IDs, and verified admin gating. |
| Cart Recovery Signatures | `server.ts` | HMAC-SHA256 tokens signed with persistent secret and verified via `crypto.timingSafeEqual` with 7-day expiry check. |
| Dependencies | `bun.lock` | `bun audit` checked 444 packages and reported **0 vulnerabilities**. |

## PoC Verification

### Order Total Arithmetic Enforcement & Idempotent Create
#### Summary
| Field | Value |
|---|---|
| Issue Type | Order Monetary Integrity & Duplicate Write |
| Impact | High |
| Affected File | `firestore.rules:194-197`, `src/lib/customerStore.ts:539-572` |
| Test Scenario | Submitting an order with `subtotalInr: 10000`, `discountInr: 0`, `shippingInr: 0`, `totalInr: 100` (tampered total), or retrying the same `orderRef`. |

#### How It Was Fixed
`createCustomerOrder` recomputes `totalInr` and wraps the write in a Firestore transaction that exits early if the document already exists. `firestore.rules` independently rejects any write where `discountInr > subtotalInr` or `totalInr != (subtotalInr - discountInr + shippingInr)`.

#### Step-by-Step Trace
| Step | What Happens in the Code | Outcome |
|---|---|---|
| 1 | Order payload reaches `createCustomerOrder` (`src/lib/customerStore.ts:534`) | Totals are normalized and checked inside `runTransaction` |
| 2 | Direct client write bypasses helper with tampered `totalInr: 100` | Hits `firestore.rules:197` (`data.totalInr == data.subtotalInr - data.discountInr + data.shippingInr`) |
| 3 | Final result | **Rejected / Handled Safely** |

#### Conclusion
**Fix Verified** - Tampered order totals and duplicate `orderRef` overwrites are blocked at both the client transaction layer and Firestore rules.

### Cross-Origin Mutation Guard & Malformed JSON Handling
#### Summary
| Field | Value |
|---|---|
| Issue Type | Cross-Origin Abuse & Error Disclosure |
| Impact | Medium |
| Affected File | `server.ts` (`enforceSameOriginOnMutations`, JSON error middleware) |
| Test Scenario | Sending `POST /api/cart/recover-token` with `Origin: https://untrusted.example` or malformed JSON body `{bad`. |

#### How It Was Fixed
Every state-changing `/api/*` route validates any browser `Origin` header against the request host, `X-Forwarded-Host`, and `APP_URL`, and the global error handler turns parse failures into clean JSON `400` responses.

#### Step-by-Step Trace
| Step | What Happens in the Code | Outcome |
|---|---|---|
| 1 | Request enters `/api` middleware chain | Security headers and `X-Request-Id` attached |
| 2 | `enforceSameOriginOnMutations` compares `originHost` against allowed hosts | Unmatched origins return HTTP `403` JSON |
| 3 | Malformed JSON triggers `entity.parse.failed` in JSON error handler | Returns HTTP `400` `{ code: "INVALID_JSON" }` with no stack trace |

#### Conclusion
**Fix Verified** - Verified via live `curl` smoke tests against the restarted server.
