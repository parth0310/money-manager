# Reset someone's password

Only the owner of the app can do this. It gives the person a new temporary password and signs them out everywhere. Their data is not changed.

1. Make sure it is really that person asking, for example by phone.
2. Open the [Supabase dashboard](https://supabase.com/dashboard), then the `money-manager` project.
3. Open **Project Settings**, then **API Keys**. Under **Secret keys**, copy the key that starts with `sb_secret_`.
4. Open a terminal in the project folder and run:

   ```bash
   npm run reset-password
   ```

5. Enter the person's email address, then paste the secret key. The key stays invisible while you paste it. Press Enter.
6. The terminal shows a temporary password once. Give it to the person privately.
7. They sign in with it, and the app asks them to choose a new password straight away.

**Keep the secret key secret.** It can read and change everyone's data. Never paste it into a chat, a file or this repository. If it was ever seen by someone else, delete it under **API Keys** and create a new one.

## If you forget your own password

Follow the same steps with your own email address. You only need access to your Supabase account.
