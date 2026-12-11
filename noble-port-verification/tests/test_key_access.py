import unittest
from types import SimpleNamespace
from unittest.mock import AsyncMock, MagicMock

from fastapi import HTTPException
from app.security.auth import current_user, hash_api_key, optional_user, require_role


class AccessTests(unittest.IsolatedAsyncioTestCase):
    def setUp(self):
        self.db = MagicMock()
        self.db.fetchrow = AsyncMock(return_value=None)
        pool = MagicMock()
        pool.acquire.return_value.__aenter__.return_value = self.db
        self.request = SimpleNamespace(app=SimpleNamespace(state=SimpleNamespace(pg=pool)))

    async def test_only_absent_key_is_anonymous(self):
        self.assertIsNone(await optional_user(self.request, None))
        self.db.fetchrow.assert_not_called()
        for key in ("", "unknown"):
            with self.assertRaises(HTTPException) as ctx:
                await optional_user(self.request, key)
            self.assertEqual(ctx.exception.status_code, 401)

    async def test_required(self):
        with self.assertRaises(HTTPException) as ctx:
            await current_user(self.request, None)
        self.assertEqual(ctx.exception.status_code, 401)

    async def test_lookup_and_role(self):
        self.db.fetchrow.return_value = {"id": 1, "email": "test@example.org", "role": "viewer"}
        user = await optional_user(self.request, "fixture")
        sql, digest = self.db.fetchrow.await_args.args
        self.assertEqual(digest, hash_api_key("fixture"))
        self.assertIn("revoked_at IS NULL", sql)
        self.assertEqual(user["id"], "1")
        self.assertIs(await require_role("viewer")(user), user)
        with self.assertRaises(HTTPException) as ctx:
            await require_role("admin")(user)
        self.assertEqual(ctx.exception.status_code, 403)
