# Splitwise

Pfennig reads your expenses from Splitwise and imports only your own share. It never changes anything in Splitwise. Only the owner's account can use it.

## Create the key

1. Open https://secure.splitwise.com/apps and sign in.
2. Register an application. Name: `Pfennig`. Description: `Personal use`. Homepage: the address of the app.
3. Read the terms and accept them if you agree.
4. On the page of the new application, create an **API key** and copy it.

The key gives full access to your Splitwise account. Never put it in a chat, an email or a file of this project.

## Enter the key

1. Open the Supabase project `money-manager`, then **Edge Functions**, then **Secrets**.
2. Name: `SPLITWISE_API_KEY`. Value: the key.
3. Save.

## Remove the key

1. In Pfennig: **More**, **Splitwise**, **Disconnect Splitwise**.
2. Delete `SPLITWISE_API_KEY` on the same Supabase page.
3. In Splitwise, delete the application, or create a new key. That makes the old one useless.
