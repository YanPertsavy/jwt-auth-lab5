# Rollback Procedure

1. Identify the last stable deployment.
2. Open the deployment history on the hosting platform.
3. Select the previous stable version.
4. Redeploy this version.
5. Check application logs.
6. Verify that the application works correctly.

## Git rollback

To return to the previous commit:

git revert HEAD

Then push the changes:

git push origin main
