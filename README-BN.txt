Certificate Pad — Sync repair starter package
=============================================

IMPORTANT
---------
This is a carefully scoped repair package, NOT a complete replacement of the
entire app.js. The live app.js is large; replacing it with a shortened copy
would destroy existing certificate/PDF features. Apply the app.js patch below
to the existing file instead.

Files
-----
1) Code.gs
   Backend replacement. Before deploying, set Script Property:
   CERTPAD_SYNC_PASSWORD = a long unique password of your choice.
   Never put that password in GitHub.

2) config.js
   Preserves the current Apps Script endpoint.

3) app.js-sync-patch.js
   Replace only the existing passKey(), cloud(), and sync() functions with
   this patch. Do not overwrite the whole app.js.

Deployment steps
----------------
A. Make a backup of the GitHub repository first.
B. In Apps Script, open Project Settings > Script Properties and add
   CERTPAD_SYNC_PASSWORD.
C. Replace Code.gs with the supplied Code.gs.
D. Deploy > Manage deployments > Edit > New version > Deploy.
   Web app settings: Execute as Me; access Anyone.
E. In GitHub, edit app.js and replace only the three named functions.
F. Keep config.js URL unchanged.
G. After GitHub Pages rebuilds, clear the site's cached data only if you have
   first downloaded the in-app JSON backup. Prefer opening the site in a
   private/incognito tab for the first test.

TEST
----
1. Open https://ahnafsimam-ship-it.github.io/certificate-pad/#files
2. Press "ব্যাকআপ নামান" first and keep the JSON backup safely.
3. Press "এখনই সিঙ্ক করুন"; it should ask for the password.
4. Enter the exact same password saved in Script Properties.
5. Confirm "সিঙ্ক সম্পন্ন হয়েছে".

Caution
-------
- Existing records are stored in localStorage on each device. This patch does
  not erase them.
- The backend merges records by draftId and newest savedAt.
- This patch deliberately does not make PDF files public to anyone with a link.
- Do not share the password or Apps Script deployment editing access.
- If records are sensitive, review Google Drive sharing and Apps Script access
  settings before production use.
