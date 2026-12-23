# Build Android (APK / AAB Play Store) avec Capacitor

Le projet **Cahier du tailleur** est déjà configuré pour **Capacitor Android** (`com.cahierdutailleur.app`).

## 1. Sur votre ordinateur (après clonage GitHub)

```bash
npm install
```

## 2. Configurer l’URL publique du serveur (important)

Comme l’application utilise un backend (`/api/...`) pour la connexion, les employés et les abonnements, **publiez d’abord l’application** puis ajoutez son URL publique HTTPS dans `capacitor.config.json` :

```json
"server": {
  "url": "https://VOTRE-URL-PUBLIQUE",
  "androidScheme": "https",
  "cleartext": false
}
```

Puis synchronisez Android :

```bash
npx cap sync android
```

*(Sans `url`, l’application se lance avec les fichiers locaux `dist/` — pratique pour le mode hors ligne uniquement.)*

## 3. Compiler le frontend et ouvrir dans Android Studio

```bash
npm run build
npx cap sync android
npx cap open android
```

## 4. Générer le fichier `.aab` (Play Store) ou `.apk`

Dans **Android Studio** :
1. Attendez la fin de la synchronisation Gradle.
2. Menu **Build → Generate Signed Bundle / APK…**
3. Choisissez **Android App Bundle (.aab)** pour **Google Play Console** (ou **APK** pour installer directement sur un téléphone).
4. Créez (ou sélectionnez) votre clé de signature et conservez-la en sécurité.

## 5. Fiche Play Store

- **Politique de confidentialité** : `https://VOTRE-URL-PUBLIQUE/privacy`
- **E-mail de contact** : `belajoseph49@gmail.com`
