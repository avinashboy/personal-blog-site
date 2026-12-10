# T01: Create the MongoDB Atlas database

Milestone: M0 · Type: you

## What you need to do
1. Go to https://www.mongodb.com/cloud/atlas/register and create a free account.
2. Create a free cluster (the M0 "Free" tier; no card is needed). Pick a region near you.
3. Under **Database Access**, add a database user, for example `plainpost-app`, with a long generated password. Under "Database User Privileges" choose **Specific privileges** and give `readWrite` on the database `plainpost` only.
4. Under **Network Access**, add your current IP address.
5. Under **Database > Connect > Drivers**, copy the connection string. Put the password in place of `<password>` and add the database name `plainpost` after `.net/`.

## What to give back
Put the connection string into the `.env` file in the project folder (create it from `.env.example` once T00 has made it), on the line:
```
MONGODB_URI=
```
Reply "done". Never paste the string into a chat message or a task file.
