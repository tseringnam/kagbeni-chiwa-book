# Kagbeni Chiwa Book on AWS Amplify Gen 3

This project uses Amplify Gen 3 for Vite hosting, managed email sign-in, PostgreSQL, and its Data API. It has no Gen 2 deployment dependency. The build receives `AMPLIFY_BACKEND_URL` and `AMPLIFY_BACKEND_PUBLISHABLE_KEY` from Amplify. You do not need to set `AMPLIFY_APP_ID` or `AMPLIFY_BRANCH`.

## Features

- Keep a year-specific event with start and end dates, location, and event details.
- Upload party photos and browse the gallery by event day, up to four days. The app stores compressed JPEG copies in PostgreSQL.
- Record income and expenses, then calculate the net cost per active adult member.
- Maintain a community member roster and calculate ages on the first event day.
- Assign one or more Chiwas (event organizers) each year.
- Plan event activities and mark checklist items complete.
- Approved members can view shared records. Administrators can manage records and photos through the app.

## How the adult share works

The app subtracts total income from total expenses and divides any remaining cost evenly among active members aged 18 or older on the event start date. When no event date is set, it uses December 31 of the selected year. A member without a date of birth is excluded from the calculation. A surplus, a zero balance, or an empty pool of eligible adults yields a displayed share of $0.

The app estimates an equal share. Individual payments and collections are outside the app.

## Deploy to your existing Gen 3 app

1. Extract the ZIP and copy its project contents into the repository root, including `amplify.jsonc` and `migrations/`. Remove the obsolete `amplify/`, `amplify.yml` and `scripts/build-gen3.mjs` from the old hybrid source. If the old source had a package lock, regenerate it with Node.js 24 and `npm install` before committing. Keep any unrelated repository files.
2. Use a current AWS CLI with the `amplifygen3` commands, signed in to the account where you created the Gen 3 app. The following commands assume N. Virginia (`us-east-1`).
3. Check whether the app already has a Gen 3 backend.

   ```bash
   aws amplifygen3 app get --app kagbeni-chiwa-book --region us-east-1 --output json
   ```

4. If the result shows `"Backend": null`, turn off fork pull request deployments for any environment where they are enabled, then add the backend. A Git push alone cannot enable the backend on an existing app.

   ```bash
   aws amplifygen3 env edit --app kagbeni-chiwa-book --env preview --deploy-on-fork-pull-request disable --region us-east-1
   aws amplifygen3 app edit --app kagbeni-chiwa-book --backend add --region us-east-1
   ```

   Wait until `app get` shows the backend is ready. If a backend is already ready, skip this step.
5. Push the updated files to your connected branch, or trigger the branch deployment after the backend is ready. Confirm the build runs `npm run build`, publishes `dist`, and applies the SQL migration. For a separate preview, run `aws amplifygen3 deploy --app kagbeni-chiwa-book --env preview --region us-east-1` from the project root.

## Approve your first administrator

Open the deployed website, click **Sign in**, create your account, and verify your email. A new account sees an approval screen until you grant it access. Use the same environment in both commands, replacing the email with the one you signed up with.

```bash
aws amplifygen3 backend user get --app kagbeni-chiwa-book --env production --email you@example.com --query Id --output text --region us-east-1
```

Copy the user ID into the next command.

```bash
aws amplifygen3 db query "insert into public.community_access (user_id, role) values ('PASTE_USER_ID', 'admin') on conflict (user_id) do update set role = excluded.role" --app kagbeni-chiwa-book --env production --region us-east-1
```

Reload the site. Use the same process with the role `member` for an approved read-only account. Only IAM-authorized database operators can grant app roles. Preview and production have different accounts and role assignments.

## Photo storage and verification

The app saves compressed JPEG copies in PostgreSQL with their gallery records. It scales images to at most 1,600 pixels on the longest side, reduces the size further when needed, and caps each encoded image at 700,000 characters. This keeps the deployment self-contained. The original-resolution file is not archived and the photo contents count toward your database storage.

Before inviting the community, test that an unapproved account sees only the approval screen, a member can view records and photos, and an admin can add events, record transactions, update member status, assign Chiwas, complete activities, and upload and delete photos. Verify the cost split with a known set of expenses and active adults.

[AWS guide for adding a Gen 3 backend to an existing app](https://docs.aws.amazon.com/amplify/latest/userguide/backend-add-remove.html)
