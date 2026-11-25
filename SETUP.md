# Set up your property inquiry form

This site uses a free static website host and a Supabase project to save inquiries. The public page can submit inquiries, while only a Supabase admin account can read them on `admin.html`.

## 1. Create the private database

1. Create a Supabase account and a new project at [supabase.com](https://supabase.com/). Choose a strong database password and keep it private.
2. In your project, open **SQL Editor**, create a new query, paste all the contents of `supabase-schema.sql`, and run it.
3. In **Authentication** settings, turn off public sign-ups. Do not let visitors create accounts.
4. In **Authentication → Users**, add your own admin user with an email and a strong password. Confirm the user if the dashboard asks you to.
5. In **Project Settings → API** (or **Data API**), copy your **Project URL** and the **publishable/anon key**. Never use or publish the `service_role` or secret key.

The public browser key is intentionally used by the form. Row-level security in the SQL above permits anonymous submissions, but does not permit anonymous users to read the inquiry table. The dashboard reads it only after sign-in.

## 2. Connect this website

Open `supabase-config.js` and replace the two placeholder values:

```js
export const SUPABASE_URL = "YOUR_PROJECT_URL";
export const SUPABASE_ANON_KEY = "YOUR_SUPABASE_PUBLISHABLE_OR_ANON_KEY";
```

Use the Project URL for `SUPABASE_URL`, and the publishable key (or legacy anon key) for `SUPABASE_ANON_KEY`. These are public client values. Do not put a database password or `service_role`/secret key in this file.

## 3. Test before sharing

1. Run the website from a local web server (not by double-clicking the HTML file). For example, in this folder run `python -m http.server 5500`, then open `http://localhost:5500`.
2. Submit a test inquiry at the public form.
3. Open `http://localhost:5500/admin.html`, sign in with the admin user, and make sure the test inquiry appears.
4. If the site shows an error, the admin page displays the Supabase error code/message. Check that the SQL ran successfully in the same project as the URL in `supabase-config.js`, and confirm `property_inquiries` exists under **Table Editor → public**. Do not make the inquiry table public to fix a permissions error.
5. Delete test information from the Supabase table before sharing the form.

If the form fails only after you have signed in to the admin page in the same browser, run the contents of `supabase-fix-authenticated-insert.sql` once in the same project's SQL Editor. The browser keeps an admin session, so form submissions from that browser use the authenticated role. The fix allows signed-in users to insert with consent; it does not allow them to read inquiries.

To enable the admin dashboard's **Delete inquiry** button on a database that is already set up, run the contents of `supabase-enable-inquiry-delete.sql` once in the same project's SQL Editor. Deletion is restricted to signed-in users and asks for confirmation; deleted inquiries cannot be restored from this page.

The inquiry now asks for a preferred visit date and time instead of preferred location and availability. On an existing project, run the contents of `supabase-add-visit-schedule.sql` once in that project's SQL Editor before using the updated form. This keeps old inquiry records and their previous location/availability values; new submissions will use the visit schedule fields.

## 4. Publish with GitHub Pages

1. In the GitHub repository, open **Settings → Pages** and set **Build and deployment → Source** to **GitHub Actions**.
2. Push this folder's files, including `.github/workflows/pages.yml`, to the `main` branch. The workflow publishes the site automatically; you can also run it from **Actions → Deploy static site to GitHub Pages → Run workflow**.
3. Wait for the workflow to finish successfully, then open the URL shown in its deployment summary. For this repository, the expected URL is `https://markasoy505.github.io/Google-form/`.

The admin page is at the published URL followed by `/admin.html`; protect the login credentials and sign out on shared devices. If GitHub Pages is unavailable for this repository or account, publish the contents of this folder to another static host, such as Netlify, and use that host's assigned URL.

Free-plan terms and limits can change. If you collect real customer contact information, tell people how you will use it, only collect what you need, and keep the admin password private.
