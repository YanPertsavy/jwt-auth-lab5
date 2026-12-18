# Deployment Environments

## Staging

Purpose: Pre-production environment.

Branch: staging

Application: JWT Authentication API.

Database: Separate MSSQL staging database.

Deployment: Automatic deployment after pushing changes
to the staging branch.

## Production

Purpose: Main production environment.

Branch: main

Application: JWT Authentication API.

Database: Separate MSSQL production database.

Deployment: Deployment after approval.

## Security

Environment variables are stored in the hosting platform
or GitHub Secrets.

The .env file is not committed to Git.
