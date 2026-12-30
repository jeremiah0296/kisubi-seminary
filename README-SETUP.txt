KISUBI MINOR SEMINARY — BACKEND STARTER
======================================

WHAT IS INCLUDED
- Your original HTML/CSS site files, placed in public/.
- Application.html updated to send applications to /api/applications.
- application-submit.js: browser submission handler.
- worker.js: Cloudflare Worker API and secure admin sessions.
- admin/login.html, admin/index.html, admin/applications.html: admin pages.
- migrations/0001_initial.sql: D1 database schema.
- wrangler.example.jsonc: example configuration only.

IMPORTANT BEFORE DEPLOYING
This package is a backend starter. It has not been connected to your live Cloudflare account and cannot receive submissions until you create/bind the D1 database and deploy the Worker code. Do not upload the example config unchanged over your current configuration. Preserve your existing Worker settings and merge the required assets/D1 bindings into them. The example assumes all website files are in public/.

DEPLOYMENT OVERVIEW
1. In Cloudflare Dashboard, open Workers & Pages > D1 SQL Database and create a database named kisubi-admissions.
2. Open the database's Console and execute the full SQL in migrations/0001_initial.sql.
3. In your existing GitHub repository, merge the contents of public/ into a public/ directory in your repository (or change the assets directory setting to match your actual static-site folder), and add worker.js and migrations/. Keep your current image folders and other assets inside the same public directory.
4. Update the existing Worker configuration so it uses worker.js as the entry point, serves the public/ folder as static assets with binding ASSETS, routes /api/* through the Worker, and binds the D1 database as DB. Use the actual D1 database ID from Cloudflare. Configuration details depend on your current repository layout/build settings.
5. In Worker Settings > Variables and Secrets, add two secrets:
   ADMIN_PASSWORD = a long, unique administrator password
   SESSION_SECRET = a separate random secret of at least 32 characters
   Never put either secret in GitHub or in browser JavaScript.
6. Deploy and test /api/health. Then visit /admin/login.html and sign in.
7. Submit a test application and confirm it appears in the Applications register.

SECURITY / DATA NOTES
- Public submissions cannot set the school's office-only application number, decision, interview result, or official comments. Those fields are deliberately not accepted from the public browser.
- The admin area uses an HttpOnly, Secure, SameSite=Strict session cookie signed by SESSION_SECRET.
- Use HTTPS on the live site. Do not use real student personal data until the school has authorised the system, privacy notice, access controls, retention rules and backups.
- This starter currently manages applications only. Student/staff records, contact enquiries, file uploads, email notifications, exports, audit logs and password-reset workflows are not yet implemented.
- The admin dashboard currently shows up to 300 most recent applications.

LOCAL DEVELOPMENT
The Cloudflare Worker API is not a PHP/XAMPP backend. For local testing use Wrangler and a local D1 database after installing Node.js and Wrangler; follow Cloudflare's current Workers and D1 documentation.
