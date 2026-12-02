# Community Chiwa Book

A shared event archive built with React, AWS Amplify Gen 2, Amazon Cognito, AWS AppSync/DynamoDB, and Amazon S3.

## Features

- Keep a year-specific event with start/end dates, location, and event details.
- Upload party photos to S3 and sort the gallery by event day (up to four days).
- Record income and expenses, then calculate the net cost per active adult member.
- Maintain a community member roster and calculate ages on the first event day.
- Assign one or more Chiwas (event organizers) each year.
- Plan event activities and mark checklist items complete.
- Authenticated community members can view the shared records. Members in the `CommunityAdmins` Cognito group can add, update, and remove records and photos.

## Start with AWS

1. Install Node.js 20 or newer and configure the AWS CLI with an AWS account/profile that can create Amplify, Cognito, AppSync, DynamoDB, and S3 resources.
2. From this directory, install packages: `npm install`.
3. Start the Amplify Gen 2 development backend: `npx ampx sandbox`.
   - This provisions a development Cognito user pool, AppSync API/DynamoDB tables, and an S3 photo bucket in your AWS account.
   - Amplify writes `amplify_outputs.json` for the frontend. It is generated locally and is not committed.
4. In the generated Cognito user pool, create a group named `CommunityAdmins`. Register your account using the app's sign-up form, then add that user to `CommunityAdmins` in the Cognito console. New community users can sign up and read shared records; only admins can change them.
5. In another terminal, run `npm run dev` and open the local URL shown by Vite.

## Deploy a hosted app on AWS

Use AWS Amplify Hosting to connect this project to a Git repository. The included `amplify.yml` provisions the Gen 2 backend for each branch and publishes the Vite output in `dist`. The Amplify Hosting build role needs permission to deploy the backend resources. Set the app's Node.js runtime to 20 or newer in Amplify Hosting. Keep AWS credentials out of source control. Add the `CommunityAdmins` Cognito group in the production user pool and add the event organizers to it.

## How the adult share works

`(total expenses - total income) / active members aged 18 or older on the event start date`. A positive net amount is divided evenly among eligible adults. If the net is zero or negative, the calculated payment is `$0`. When no event is configured, the app uses December 31 of the selected year for the age check. A member without a date of birth is shown as not included until a birth date is entered.

The app calculates an estimated equal share. It does not record individual payments or enforce collection.

## Host the React app on AWS Amplify Gen 3

This setup hosts the frontend on Gen 3 and uses this project's Gen 2 backend for Cognito, AppSync, DynamoDB, and S3. The Gen 3 app's integrated database and authentication option should stay unchecked.

1. Deploy the backend first to an Amplify Gen 2 app and branch. For an initial setup, connect this repository and branch in Amplify Hosting and deploy with the included `amplify.yml`. Save the Gen 2 app ID and branch once deployment succeeds.
2. Create an AWS Amplify Gen 3 app connected to the same GitHub repository. Use repository root as the app directory if `amplify.jsonc` is at the top level in GitHub. In the Gen 3 environment settings, set `AMPLIFY_APP_ID` to the **Gen 2** app ID and `AMPLIFY_BRANCH` to the **Gen 2** backend branch (for example, `main`). Give the Gen 3 environment IAM role read access to that Gen 2 backend deployment so `ampx generate outputs` can fetch its configuration. Set these values before the first build if the console allows it, or save them and redeploy.
3. Use the build settings in `amplify.jsonc`. They install dependencies and run `npm run build:gen3`, which generates `amplify_outputs.json` and builds the Vite app into `dist`. Use the Gen 3 deployment URL to verify login, record access, and photo uploads.
4. For changes to the backend, wait for its deployment to succeed before deploying the Gen 3 frontend. If you automate both deployments, run them in order in the same CI workflow and disable independent deployment triggers for those deployments. Use a separate Gen 2 backend branch when testing a Gen 3 preview environment.

[AWS guide to hosting on Gen 3 with a Gen 2 backend](https://docs.aws.amazon.com/amplify/latest/userguide/build-with-amplifygen3-amplify-gen2-backend.html)
