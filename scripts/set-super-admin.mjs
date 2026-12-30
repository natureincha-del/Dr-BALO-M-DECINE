#!/usr/bin/env node
/**
 * Script sécurisé d'attribution initiale du rôle SUPER_ADMIN dans Firebase.
 * À exécuter UNIQUEMENT depuis un poste de confiance ou Google Cloud Shell
 * (JAMAIS depuis le frontend, aucune clé secrète stockée dans le dépôt).
 *
 * Prérequis :
 *   1. Le compte coriapayafrica@gmail.com doit déjà exister dans Firebase Authentication
 *      et avoir une adresse e-mail vérifiée.
 *   2. Définir GOOGLE_APPLICATION_CREDENTIALS vers un compte de service autorisé
 *      (ou utiliser `gcloud auth application-default login` dans Cloud Shell).
 *   3. Installer temporairement `firebase-admin` hors du bundle frontend :
 *      npm install --no-save firebase-admin
 *
 * Exécution :
 *   node scripts/set-super-admin.mjs
 */

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const SUPER_ADMIN_EMAIL = 'coriapayafrica@gmail.com';
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

async function main() {
  const configPath = path.resolve(__dirname, '..', 'firebase-applet-config.json');
  const firebaseConfig = JSON.parse(fs.readFileSync(configPath, 'utf8'));
  const { projectId, firestoreDatabaseId } = firebaseConfig;

  let adminModule;
  try {
    adminModule = await import('firebase-admin');
  } catch {
    console.error(
      'Module firebase-admin introuvable. Installez-le hors dépôt avec : npm install --no-save firebase-admin',
    );
    process.exit(1);
  }

  const admin = adminModule.default || adminModule;
  if (!admin.apps.length) {
    admin.initializeApp({ projectId });
  }

  const auth = admin.auth();
  const userRecord = await auth.getUserByEmail(SUPER_ADMIN_EMAIL);
  if (!userRecord.emailVerified) {
    console.error(
      `Refusé : l’adresse ${SUPER_ADMIN_EMAIL} (UID ${userRecord.uid}) n’est pas encore vérifiée dans Firebase Auth.`,
    );
    process.exit(1);
  }

  await auth.setCustomUserClaims(userRecord.uid, {
    ...(userRecord.customClaims || {}),
    role: 'SUPER_ADMIN',
  });

  const { getFirestore } = await import('firebase-admin/firestore');
  const db = getFirestore(admin.app(), firestoreDatabaseId);
  const now = new Date().toISOString();

  await db.collection('admins').doc(userRecord.uid).set(
    {
      uid: userRecord.uid,
      email: SUPER_ADMIN_EMAIL,
      displayName: (userRecord.displayName || 'Fondateur DR BALO MÉDECINE').slice(0, 120),
      role: 'SUPER_ADMIN',
      grantedBy: 'bootstrap-cli',
      updatedAt: now,
    },
    { merge: true },
  );

  await db.collection('users').doc(userRecord.uid).set(
    {
      uid: userRecord.uid,
      email: SUPER_ADMIN_EMAIL,
      displayName: (userRecord.displayName || 'Fondateur DR BALO MÉDECINE').slice(0, 120),
      role: 'SUPER_ADMIN',
      disabled: false,
      createdAt: now,
      updatedAt: now,
    },
    { merge: true },
  );

  console.log(`SUPER_ADMIN attribué avec succès à ${SUPER_ADMIN_EMAIL} (UID: ${userRecord.uid}).`);
  console.log('Déconnectez-vous puis reconnectez-vous sur DR BALO MÉDECINE pour rafraîchir le jeton Firebase.');
}

main().catch((err) => {
  console.error('Échec attribution SUPER_ADMIN :', err.message);
  process.exit(1);
});
