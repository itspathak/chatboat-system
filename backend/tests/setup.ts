process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'test-access-secret-at-least-32-characters-long';
process.env.JWT_REFRESH_SECRET = 'test-refresh-secret-at-least-32-characters-long';
process.env.RAZORPAY_WEBHOOK_SECRET = 'test-webhook-secret';
process.env.RAZORPAY_KEY_SECRET = 'test-key-secret';
process.env.DATABASE_URL = 'mysql://chatbot:chatbot@localhost:3306/chatbot_saas';
process.env.MAIL_PROVIDER = 'console';
