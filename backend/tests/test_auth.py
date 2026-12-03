import os
from collections import Counter
from types import SimpleNamespace
import unittest
from unittest.mock import Mock, patch

import httpx
from fastapi import Request
from fastapi.routing import APIRoute
from fastapi.testclient import TestClient
from supabase_auth.errors import AuthApiError

os.environ.update(
    SUPABASE_URL="https://example.invalid",
    SUPABASE_PUBLISHABLE_KEY="offline-publishable",
    SUPABASE_SECRET_KEY="offline-secret",
    AUTH_FRONTEND_URL="https://trips.example.invalid",
    AUTH_COOKIE_SECURE="true",
)

from app.main import app
from app.api.provider_verification import require_approved_provider
from app.core import security


ACCOUNT = {
    "email": "test@example.invalid",
    "full_name": "Test Traveler",
    "phone": "+94771234567",
    "password": "correct horse",
    "confirm_password": "correct horse",
    "role": "traveler",
}
HEADERS = {"X-TripMate-Auth": "1"}
SESSION = {
    "access_token": "offline-access",
    "refresh_token": "offline-refresh",
    "user": {"email_confirmed_at": "2026-01-01T00:00:00Z"},
}


class AuthTests(unittest.TestCase):
    def setUp(self):
        self.client = TestClient(app, base_url="https://api.example.invalid")
        request = patch("app.api.auth.supabase_request")
        self.upstream = request.start()
        self.addCleanup(request.stop)
        self.addCleanup(self.client.close)
        self.addCleanup(app.dependency_overrides.clear)

    def resolved_profile(self, role):
        auth_user = SimpleNamespace(
            id="trusted-id", email=ACCOUNT["email"], email_confirmed_at="confirmed",
            user_metadata={"role": "admin"},  # Must never grant access.
        )
        client = SimpleNamespace(auth=SimpleNamespace(get_user=lambda _: SimpleNamespace(user=auth_user)))
        profile = httpx.Response(
            200, json=[{"id": auth_user.id, "role": role}],
            request=httpx.Request("GET", "https://example.invalid"),
        )
        for target, value in [
            ("app.core.security.get_public_supabase", client),
            ("app.core.security.httpx.get", profile),
        ]:
            fixture = patch(target, return_value=value)
            fixture.start()
            self.addCleanup(fixture.stop)

    def test_signup_prepares_profile_and_passes_only_nonce_to_auth(self):
        self.upstream.side_effect = [httpx.Response(204), httpx.Response(200, json={})]
        response = self.client.post("/auth/register", json={**ACCOUNT, "role": "driver"})
        self.assertEqual(response.status_code, 202)
        intent, signup = (call.kwargs for call in self.upstream.call_args_list)
        self.assertTrue(intent["service"])
        self.assertEqual(intent["payload"]["p_role"], "driver")
        self.assertEqual(signup["payload"]["data"], {"tripmate_registration": intent["payload"]["p_nonce"]})
        self.assertNotIn("set-cookie", response.headers)

    def test_provider_application_derives_identity_and_rejects_duplicates(self):
        self.resolved_profile("restaurant_owner")
        headers = {"Authorization": "Bearer offline-token"}
        with patch("app.api.provider_verification.rest", side_effect=[
            httpx.Response(201, json=[{"status": "pending", "provider_type": "restaurant"}]),
            httpx.Response(409),
        ]) as database:
            forged = self.client.post("/provider/verification", headers=headers, json={"status": "approved"})
            self.assertEqual(forged.status_code, 422)
            database.assert_not_called()
            result = self.client.post("/provider/verification", headers=headers, json={})
            self.assertEqual(result.status_code, 201)
            self.assertEqual(database.call_args.kwargs["json"], {
                "user_id": "trusted-id", "provider_type": "restaurant", "status": "pending",
            })
            duplicate = self.client.post("/provider/verification", headers=headers, json={})
            self.assertEqual(duplicate.status_code, 409)

    def test_pending_provider_cannot_access_operational_list(self):
        self.resolved_profile("accommodation_owner")
        with patch("app.api.provider_verification.rest", return_value=httpx.Response(200, json=[{"status": "pending"}])):
            result = self.client.get("/provider/accommodations/", headers={"Authorization": "Bearer offline-token"})
        self.assertEqual(result.status_code, 403)

    def test_provider_review_changes_availability_of_owned_operations(self):
        provider_id = "726cf673-ec5e-4b51-b7cd-44f3e87d3805"
        provider_headers = {"Authorization": "Bearer fixture-provider"}
        admin_headers = {"Authorization": "Bearer fixture-admin"}
        application = {"id": 1, "provider_type": "accommodation"}

        def account(request: Request):
            if request.headers["Authorization"] == "Bearer fixture-admin":
                return security.CurrentUser(id="fixture-admin", role="admin")
            return security.CurrentUser(id=provider_id, role="accommodation_owner")

        def application_table(method, table, token, **options):
            self.assertEqual(table, "provider_verifications")
            self.assertEqual(token, "fixture-provider")
            if method == "POST":
                self.assertEqual(options["json"]["user_id"], provider_id)
                application["status"] = "pending"
            else:
                self.assertEqual(options["params"]["user_id"], f"eq.{provider_id}")
            return httpx.Response(200, json=[application])

        def review(url, *, headers, json, timeout):
            self.assertTrue(url.endswith("/rpc/review_provider_verification"))
            self.assertEqual(headers["Authorization"], "Bearer fixture-admin")
            self.assertEqual(json["p_user_id"], provider_id)
            application.update(status=json["p_decision"], review_notes=json["p_notes"])
            return httpx.Response(200, json=application)

        app.dependency_overrides[security.get_current_user] = account
        review_path = f"/admin/verifications/providers/{provider_id}/accommodation/review"
        with (
            patch("app.api.provider_verification.rest", side_effect=application_table),
            patch("app.api.admin.httpx.post", side_effect=review) as review_rpc,
            patch("app.api.accommodation_owner.httpx.get", return_value=httpx.Response(200, json=[
                {"id": 7, "name": "Staging guesthouse"},
            ])) as listings,
        ):
            self.assertEqual(self.client.post("/provider/verification", headers=provider_headers, json={}).status_code, 201)
            self.assertEqual(self.client.get("/provider/accommodations/", headers=provider_headers).status_code, 403)
            listings.assert_not_called()
            for decision in ("rejected", "approved"):
                payload = {"decision": decision, "notes": f"Fixture {decision}"}
                forbidden = self.client.post(review_path, headers=provider_headers, json=payload)
                self.assertEqual(forbidden.status_code, 403)
                self.assertEqual(self.client.post(review_path, headers=admin_headers, json=payload).status_code, 200)
                status = self.client.get("/provider/verification", headers=provider_headers).json()["application"]
                self.assertEqual((status["status"], status["review_notes"]), (decision, payload["notes"]))
                if decision == "rejected":
                    self.assertEqual(self.client.get("/provider/accommodations/", headers=provider_headers).status_code, 403)
            self.assertEqual(review_rpc.call_count, 2)
            available = self.client.get("/provider/accommodations/", headers=provider_headers)
            self.assertEqual(available.status_code, 200)
            self.assertEqual(available.json()["accommodations"][0]["id"], 7)
            self.assertEqual(listings.call_args.kwargs["params"]["owner_id"], f"eq.{provider_id}")

    def test_registered_api_routes_are_unique_and_driver_operations_are_gated(self):
        registered = [
            ((method, route.path_format), route)
            for route in app.routes if isinstance(route, APIRoute)
            for method in route.methods
        ]
        counts = Counter(key for key, _ in registered)
        self.assertEqual({key: count for key, count in counts.items() if count > 1}, {})
        routes = dict(registered)
        for key in (
            ("GET", "/driver/transport-requests/open"),
            ("POST", "/driver/transport-requests/{request_id}/bids"),
        ):
            self.assertEqual(counts[key], 1)
            self.assertIn(require_approved_provider, [dep.call for dep in routes[key].dependant.dependencies])

    def test_unapproved_driver_cannot_browse_or_submit_new_bids(self):
        self.resolved_profile("driver")
        headers = {"Authorization": "Bearer offline-token"}
        for state in (None, "pending", "rejected", "suspended"):
            with (
                self.subTest(state=state),
                patch("app.api.provider_verification.rest", return_value=httpx.Response(
                    200, json=[] if state is None else [{"status": state}],
                )),
                patch("app.api.transport.user_headers") as operation,
            ):
                self.assertEqual(self.client.get("/driver/transport-requests/open", headers=headers).status_code, 403)
                self.assertEqual(self.client.post("/driver/transport-requests/1/bids", headers=headers, json={
                    "vehicle_id": 1, "bid_amount": 100, "currency": "LKR",
                }).status_code, 403)
                operation.assert_not_called()

    def test_driver_operations_forward_caller_identity_and_preserve_database_denials(self):
        headers = {"Authorization": "Bearer offline-token"}
        account = security.CurrentUser(id="trusted-id", role="restaurant_owner")
        app.dependency_overrides[security.get_current_user] = lambda: account
        payload = {"vehicle_id": 7, "bid_amount": 100, "currency": "LKR", "driver_id": "forged"}
        requests_path = "/driver/transport-requests/open"
        bids_path = "/driver/transport-requests/1/bids"
        with (
            patch("app.api.provider_verification.rest", return_value=httpx.Response(
                200, json=[{"status": "approved"}],
            )) as verification,
            patch("app.api.transport.httpx.get", return_value=httpx.Response(200, json=[{"id": 1}])) as requests,
            patch("app.api.transport.httpx.post", side_effect=[
                httpx.Response(403), httpx.Response(400), httpx.Response(201, json=[{"id": 3}]),
            ]) as bids,
        ):
            self.assertEqual(self.client.get(requests_path, headers=headers).status_code, 403)
            self.assertEqual(self.client.post(bids_path, headers=headers, json=payload).status_code, 403)
            requests.assert_not_called()
            bids.assert_not_called()

            account = security.CurrentUser(id="trusted-id", role="driver")
            result = self.client.get(requests_path, headers=headers)
            self.assertEqual(result.status_code, 200)
            self.assertEqual(result.json(), [{"id": 1}])
            self.assertTrue(requests.call_args.args[0].endswith("/transport_requests?status=eq.open"))
            self.assertEqual(requests.call_args.kwargs["headers"]["Authorization"], headers["Authorization"])
            self.assertEqual(verification.call_args.kwargs["params"]["user_id"], "eq.trusted-id")
            self.assertEqual(verification.call_args.kwargs["params"]["provider_type"], "eq.driver")

            for expected_status in (403, 400, 200):
                result = self.client.post(bids_path, headers=headers, json=payload)
                self.assertEqual(result.status_code, expected_status)
                self.assertEqual(bids.call_args.kwargs["headers"]["Authorization"], headers["Authorization"])
                data = bids.call_args.kwargs["json"]
                self.assertEqual((data["driver_id"], data["vehicle_id"], data["transport_request_id"], data["status"]),
                                 ("trusted-id", 7, 1, "pending"))

    def test_invalid_identity_format_never_reaches_private_storage(self):
        self.resolved_profile("driver")
        with patch("app.api.driver_evidence.storage") as store:
            result = self.client.post("/driver/verification/identity/passport", content=b"not a PDF", headers={
                "Authorization": "Bearer offline-token", "Content-Type": "application/pdf",
            })
        self.assertEqual(result.status_code, 415)
        store.assert_not_called()

    def test_signup_rejects_invalid_payload_without_echoing_password(self):
        for update in (
            {"role": "admin"}, {"email": "invalid"},
            {"confirm_password": "different"}, {"password": "short"},
            {"password": "🧭" * 19, "confirm_password": "🧭" * 19},
        ):
            with self.subTest(update=list(update)):
                response = self.client.post("/auth/register", json={**ACCOUNT, **update})
                self.assertEqual(response.status_code, 422)
                self.assertNotIn(ACCOUNT["password"], response.text)
        self.upstream.assert_not_called()

    def test_duplicate_signup_and_email_requests_use_generic_responses(self):
        self.upstream.side_effect = [
            httpx.Response(204), httpx.Response(422, json={"error_code": "user_already_exists"}),
            httpx.Response(404), httpx.Response(429),
        ]
        signup = self.client.post("/auth/register", json=ACCOUNT)
        forgot = self.client.post("/auth/forgot-password", json={"email": ACCOUNT["email"]})
        resend = self.client.post("/auth/resend-verification", json={"email": ACCOUNT["email"]})
        for response in [signup, forgot, resend]:
            self.assertEqual(response.status_code, 202)
            self.assertEqual(response.json(), signup.json())

    def test_login_uses_profile_role_and_rotates_cookie(self):
        self.resolved_profile("restaurant_owner")
        self.upstream.side_effect = [
            httpx.Response(200, json=SESSION),
            httpx.Response(200, json={**SESSION, "refresh_token": "rotated"}),
        ]
        login = self.client.post("/auth/login", headers=HEADERS, json=ACCOUNT)
        self.assertEqual(login.status_code, 200)
        self.assertEqual(login.json()["user"]["role"], "restaurant_owner")
        self.assertNotIn("refresh_token", login.json())
        for attribute in ("HttpOnly", "Secure", "SameSite=lax", "Path=/auth"):
            self.assertIn(attribute, login.headers["set-cookie"])
        refreshed = self.client.post("/auth/refresh", headers=HEADERS)
        self.assertEqual(refreshed.status_code, 200)
        self.assertIn("tripmate_refresh=rotated", refreshed.headers["set-cookie"])

    def test_unverified_login_and_invalid_password(self):
        self.upstream.side_effect = [
            httpx.Response(400, json={"error_code": "email_not_confirmed"}),
            httpx.Response(400, json={"error_code": "invalid_credentials"}),
        ]
        unverified = self.client.post("/auth/login", headers=HEADERS, json=ACCOUNT)
        self.assertEqual(unverified.status_code, 403)
        self.assertEqual(unverified.json()["detail"]["code"], "email_not_confirmed")
        invalid = self.client.post("/auth/login", headers=HEADERS, json=ACCOUNT)
        self.assertEqual(invalid.status_code, 401)
        self.assertEqual(invalid.headers["cache-control"], "no-store")

    def test_unsupported_profile_role_is_forbidden(self):
        for role in (None, "unsupported"):
            with self.subTest(role=role):
                self.resolved_profile(role)
                response = self.client.get("/auth/me", headers={"Authorization": "Bearer offline-token"})
                self.assertEqual(response.status_code, 403)

    def test_auth_outage_keeps_rotated_refresh_cookie(self):
        client = SimpleNamespace(auth=SimpleNamespace(get_user=Mock(
            side_effect=AuthApiError("offline outage", 503, None)
        )))
        self.client.cookies.set("tripmate_refresh", "previous")
        self.upstream.return_value = httpx.Response(200, json=SESSION)
        with patch("app.core.security.get_public_supabase", return_value=client):
            response = self.client.post("/auth/refresh", headers=HEADERS)
        self.assertEqual(response.status_code, 503)
        self.assertIn("tripmate_refresh=offline-refresh", response.headers["set-cookie"])
        self.assertEqual(response.headers["cache-control"], "no-store")

    def test_trip_details_are_scoped_to_authenticated_owner(self):
        self.resolved_profile("traveler")
        with patch("app.api.traveler.httpx.get", side_effect=[
            httpx.Response(200, json=[{"id": "trusted-id", "role": "traveler"}],
                           request=httpx.Request("GET", "https://example.invalid")),
            httpx.Response(200, json=[]),
        ]) as database:
            response = self.client.get("/traveler/trips/1", headers={"Authorization": "Bearer offline-token"})
        self.assertEqual(response.status_code, 404)
        self.assertEqual(database.call_args.kwargs["params"]["traveler_id"], "eq.trusted-id")
        self.assertEqual(database.call_args.kwargs["headers"]["Authorization"], "Bearer offline-token")

    def test_preference_update_preserves_fields_omitted_by_traveler(self):
        self.resolved_profile("traveler")
        profile = httpx.Response(200, json=[{"id": "trusted-id", "role": "traveler"}],
                                 request=httpx.Request("GET", "https://example.invalid"))
        saved = {"interests": ["hiking"], "accommodation_preferences": {"style": "boutique"}}
        headers = {"Authorization": "Bearer offline-token"}
        with patch("app.api.traveler.httpx.get", side_effect=[
            profile, httpx.Response(200, json=[{"id": 7}]), httpx.Response(200, json=[{"id": 9}]),
            profile, httpx.Response(200, json=[saved]),
        ]), patch("app.api.traveler.httpx.patch", return_value=httpx.Response(200, json=[saved])) as update:
            response = self.client.put("/traveler/trips/7/preferences", headers=headers,
                                       json={"interests": ["hiking"]})
            read_back = self.client.get("/traveler/trips/7/preferences", headers=headers)

        self.assertEqual(response.status_code, 200)
        self.assertEqual(update.call_args.kwargs["json"], {"trip_id": 7, "interests": ["hiking"]})
        self.assertEqual(update.call_args.kwargs["params"], {"trip_id": "eq.7"})
        self.assertEqual(read_back.json(), saved)

    def test_checkout_delegates_all_service_combinations_to_atomic_rpc(self):
        self.resolved_profile("traveler")
        profile = httpx.Response(200, json=[{"id": "trusted-id", "role": "traveler"}],
                                 request=httpx.Request("GET", "https://example.invalid"))
        cases = (
            ("room", 200, {"id": 1, "total_amount": 7500}, 200),
            ("transport only", 200, {"id": 2, "total_amount": 5000}, 200),
            ("mixed", 200, {"id": 3, "total_amount": 12500}, 200),
            ("empty", 400, {"message": "Trip cart is empty and no transport has been selected"}, 400),
        )
        for label, upstream_status, booking, expected in cases:
            with self.subTest(label=label), patch("app.api.traveler.httpx.get", side_effect=[
                profile, httpx.Response(200, json=[{"id": 7}]),
            ]) as database, patch("app.api.traveler.httpx.post",
                                  return_value=httpx.Response(upstream_status, json=booking)) as checkout:
                response = self.client.post("/traveler/trips/7/checkout",
                                            headers={"Authorization": "Bearer offline-token"})
                self.assertEqual(response.status_code, expected)
                self.assertEqual(database.call_args.kwargs["params"]["traveler_id"], "eq.trusted-id")
                self.assertTrue(checkout.call_args.args[0].endswith("/rpc/checkout_trip"))
                self.assertEqual(checkout.call_args.kwargs["json"], {"p_trip_id": 7})
                if expected == 200:
                    self.assertEqual(response.json()["booking"], booking)

    def test_traveler_profile_only_updates_own_personal_fields(self):
        self.resolved_profile("traveler")
        headers = {"Authorization": "Bearer offline-token"}
        with patch("app.api.traveler.httpx.patch", return_value=httpx.Response(
            200, json=[{"id": "trusted-id", "full_name": "Updated", "phone": None}],
        )) as database:
            invalid = self.client.patch("/traveler/profile", headers=headers,
                                        json={"full_name": "Updated", "role": "admin"})
            self.assertEqual(invalid.status_code, 422)
            database.assert_not_called()
            result = self.client.patch("/traveler/profile", headers=headers,
                                       json={"full_name": " Updated ", "phone": None})
            self.assertEqual(result.status_code, 200)
            self.assertEqual(result.json()["user"]["role"], "traveler")
            self.assertEqual(database.call_args.kwargs["params"]["id"], "eq.trusted-id")
            self.assertEqual(database.call_args.kwargs["json"], {"full_name": "Updated", "phone": None})

    def test_driver_bid_history_is_scoped_to_the_signed_in_driver(self):
        self.resolved_profile("driver")
        profile = httpx.Response(200, json=[{"id": "trusted-id", "role": "driver"}],
                                 request=httpx.Request("GET", "https://example.invalid"))
        with patch("app.api.driver.httpx.get", side_effect=[
            profile, httpx.Response(200, json=[{"id": 1, "status": "accepted"}]),
        ]) as database:
            result = self.client.get("/driver/bids", headers={"Authorization": "Bearer offline-token"})
        self.assertEqual(result.status_code, 200)
        self.assertEqual(database.call_args.kwargs["params"]["driver_id"], "eq.trusted-id")

    def test_token_hash_verification_and_recovery(self):
        self.upstream.side_effect = [
            httpx.Response(200, json=SESSION), httpx.Response(204),
            httpx.Response(400), httpx.Response(200, json=SESSION),
            httpx.Response(200, json={}), httpx.Response(204),
        ]
        self.assertEqual(self.client.post("/auth/verify", json={"token_hash": "verify"}).status_code, 200)
        payload = {"token_hash": "recovery", "password": "new password", "confirm_password": "new password"}
        self.assertEqual(self.client.post("/auth/reset-password", json=payload).status_code, 400)
        reset = self.client.post("/auth/reset-password", json=payload)
        self.assertEqual(reset.status_code, 200)
        self.assertNotIn("set-cookie", reset.headers)
        self.assertEqual(self.upstream.call_args_list[3].kwargs["payload"]["type"], "recovery")
        self.assertEqual(self.upstream.call_args_list[4].kwargs["token"], SESSION["access_token"])

    def test_expired_cookie_and_logout(self):
        self.client.cookies.set("tripmate_refresh", "expired")
        self.upstream.side_effect = [httpx.Response(400), httpx.Response(200, json=SESSION), httpx.Response(204)]
        self.assertEqual(self.client.post("/auth/refresh").status_code, 422)
        expired = self.client.post("/auth/refresh", headers=HEADERS)
        self.assertEqual(expired.status_code, 401)
        self.assertIn("Max-Age=0", expired.headers["set-cookie"])
        self.client.cookies.set("tripmate_refresh", "valid")
        logout = self.client.post("/auth/logout", headers=HEADERS)
        self.assertEqual(logout.status_code, 200)
        self.assertIn("Max-Age=0", logout.headers["set-cookie"])
        self.assertEqual(self.upstream.call_args.kwargs["params"], {"scope": "local"})

    def test_anonymous_and_wrong_role(self):
        paths = [
            "/auth/me", "/traveler/trips", "/provider/accommodations/",
            "/provider/restaurants/", "/driver/me", "/admin/verifications/providers",
        ]
        for path in paths:
            self.assertEqual(self.client.get(path).status_code, 401, path)
        self.resolved_profile("traveler")
        for path in paths[2:]:
            result = self.client.get(path, headers={"Authorization": "Bearer offline-token"})
            self.assertEqual(result.status_code, 403, path)
        self.assertEqual(self.client.post(
            "/admin/verifications/vehicles/1/review", json={"decision": "approved"},
            headers={"Authorization": "Bearer offline-token"},
        ).status_code, 403)
