# Build Android (APK automatique sur GitHub avec signature fixe)

Le projet **Cahier du tailleur** (`com.cahierdutailleur.app`) utilise **Capacitor Android** et le workflow **GitHub Actions** `.github/workflows/android-apk.yml`.

## 1. Garder la même signature pour que les mises à jour s'installent sans désinstaller

Par défaut, chaque exécution GitHub Actions génère une clé debug différente, ce qui empêche Android de mettre à jour une ancienne APK par-dessus.

Pour que **toutes** les mises à jour gardent la même signature :

1. Utilisez votre fichier de clé existant (`.jks` / `.keystore`) — ou créez-en un une seule fois :
   ```bash
   keytool -genkey -v -keystore cahier-release.keystore -alias cahier -keyalg RSA -keysize 2048 -validity 10000
   ```
   *(Si votre toute première APK vient d'Android Studio en mode debug, récupérez simplement votre fichier `~/.android/debug.keystore`, mot de passe `android`, alias `androiddebugkey`.)*
2. Convertissez le fichier en base64 :
   ```bash
   base64 -w 0 cahier-release.keystore
   ```
3. Dans **GitHub → Settings → Secrets and variables → Actions**, ajoutez ces 4 secrets :
   - `ANDROID_KEYSTORE_BASE64` : la chaîne base64 du fichier keystore
   - `ANDROID_KEYSTORE_PASSWORD` : mot de passe du keystore
   - `ANDROID_KEY_ALIAS` : alias de la clé (ex. `cahier` ou `androiddebugkey`)
   - `ANDROID_KEY_PASSWORD` : mot de passe de la clé
4. Poussez sur GitHub : le workflow incrémente automatiquement `versionCode`, compile l'APK **release signée** avec votre clé fixe, affiche son empreinte **SHA-256** et la publie dans **GitHub Releases** (`latest`).

## 2. Lien direct permanent de l'APK

```text
https://github.com/VOTRE-COMPTE/VOTRE-DEPOT/releases/latest/download/cahier-du-tailleur.apk
```

Ajoutez ce lien dans `ANDROID_APK_URL` (ou dans **Paramètres → Administration → Distribution APK**).

## 3. Mise à jour automatique pour les utilisateurs déjà connectés

- **Web / PWA** : le service worker (`autoUpdate` + `skipWaiting` + `clientsClaim`) et `src/utils/appUpdater.ts` interrogent `/api/app-version` à l'ouverture, au retour au premier plan et toutes les 5 minutes, puis rechargent automatiquement vers la nouvelle version.
- **APK Android** : `versionCode` augmente automatiquement à chaque build GitHub Actions. Une fois signée avec la même clé keystore, la nouvelle APK s'installe directement par-dessus l'ancienne en conservant toutes les données locales et la session.
