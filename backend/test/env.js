// Test-only secrets, loaded before any module that reads them at require time.
process.env.JWT_SECRET ||= "test-access-secret-0123456789abcdef0123";
process.env.JWT_REFRESH_SECRET ||= "test-refresh-secret-0123456789abcdef012";
