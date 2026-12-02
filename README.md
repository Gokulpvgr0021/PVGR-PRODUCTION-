# Production Hub: setup

## 1. Firebase (10 min)
1. console.firebase.google.com → create project.
2. Build → Authentication → Sign-in method → enable **Email/Password**.
3. Build → Firestore Database → Create (production mode).
4. Firestore → Rules → paste `firestore.rules` → Publish.
5. Project settings → Your apps → Web (</>) → copy config into `firebase-config.js`.
6. Authentication → Users → Add user (your admin email + password). Copy its **User UID**.
7. Firestore → Start collection `users` → document ID = that UID → fields: `role` (string) = `admin`, `email` (string).
8. Authentication → Settings → Authorized domains → add your hosting domain (e.g. `yourname.github.io`).

Staff logins: in the Staff tab, add the email + temporary password when creating a staff member. The app creates the login and links it automatically.

## 2. Firestore structure
- `settings/company` {name, address, phone, email, logo(dataURL)}
- `staff/{uuid}` {id, code (STF-0001), name, dept, joined, active, photo, deleted}
- `production/{uuid}` {id, staffId, staffName (snapshot), style, order, fabric, colour, rolls, meters, date, dept, remarks, status (PROCESS|FINISHED), finishedAt, createdAt, updatedAt, deleted, hist[{at,by,ev,from,to}]}
- `users/{authUid}` {role: admin|staff, staffId (staff only), email}

Records are never hard-deleted (rules forbid it): "delete" sets `deleted:true` and logs it in `hist`.

## 3. Hosting (GitHub Pages)
Create a repo, upload all files in this folder to the root, Settings → Pages → Deploy from branch `main` / root. Open the https URL on Android in Chrome → menu → **Install app**. (Firebase Hosting also works: `firebase init hosting`, `firebase deploy`.)

## 4. Android APK
Easiest: https://www.pwabuilder.com → enter your hosted URL → Package for Android → download the signed APK/AAB. Or use Bubblewrap: `npm i -g @bubblewrap/cli && bubblewrap init --manifest=https://YOUR_URL/manifest.json && bubblewrap build`.

## 5. Notes
- Reports load jsPDF, SheetJS and Chart.js from cdnjs; they are cached after first use.
- Offline: entries save on the phone and sync when online. IDs are generated on the phone, so a retry can never create a duplicate.
