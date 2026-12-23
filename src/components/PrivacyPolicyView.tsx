import { useState } from 'react';
import { ArrowLeft, Check, Copy, Mail, ShieldCheck } from 'lucide-react';

interface PrivacyPolicyViewProps {
  onBack: () => void;
}

const CONTACT_EMAIL = 'belajoseph49@gmail.com';

export function PrivacyPolicyView({ onBack }: PrivacyPolicyViewProps) {
  const [copied, setCopied] = useState(false);
  const privacyUrl =
    typeof window !== 'undefined'
      ? `${window.location.origin}/privacy`
      : '/privacy';

  const handleCopyUrl = () => {
    void navigator.clipboard?.writeText(privacyUrl).then(() => {
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2500);
    });
  };

  return (
    <div className="min-h-screen bg-[#f4f8fb] dark:bg-[#0c1d29] text-[#0f2d42] dark:text-[#e6f4fc]">
      <header className="sticky top-0 z-20 border-b border-[#d9e6f0] dark:border-[#1e3c51] bg-white/95 dark:bg-[#0f2433]/95 backdrop-blur-xs">
        <div className="max-w-3xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={onBack}
            className="min-h-[40px] px-3 py-1.5 rounded-xl border border-[#c9dceb] dark:border-[#2e526b] bg-white dark:bg-[#132b3b] text-xs sm:text-sm font-semibold text-[#0f2d42] dark:text-[#e6f4fc] hover:bg-[#eef5fa] dark:hover:bg-[#1c394d] flex items-center gap-1.5 whitespace-nowrap"
          >
            <ArrowLeft className="w-4 h-4 shrink-0" />
            <span>Retour</span>
          </button>

          <div className="flex items-center gap-2 min-w-0">
            <img
              src="/pwa-192x192.png"
              alt="Cahier du tailleur"
              className="w-8 h-8 rounded-lg border border-[#d9e6f0] dark:border-[#24445a] shrink-0"
            />
            <span className="hidden sm:inline text-sm font-bold truncate">Cahier du tailleur</span>
          </div>

          <button
            type="button"
            onClick={handleCopyUrl}
            className="min-h-[38px] px-3 py-1.5 rounded-lg border border-[#0b6fa8]/35 dark:border-[#7cc9f2]/35 bg-[#eef7fd] dark:bg-[#163448] text-xs font-semibold text-[#0b6fa8] dark:text-[#7cc9f2] hover:bg-[#dff0fb] dark:hover:bg-[#1f455e] flex items-center gap-1.5 whitespace-nowrap"
          >
            {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
            <span>{copied ? 'Copié' : 'Copier l’URL'}</span>
          </button>
        </div>
      </header>

      <main className="max-w-3xl mx-auto px-4 sm:px-6 py-8 sm:py-10 space-y-6">
        <div className="rounded-2xl border border-[#d9e6f0] dark:border-[#24445a] bg-white dark:bg-[#132b3b] p-6 sm:p-8 space-y-6 shadow-xs">
          <div className="space-y-2 border-b border-[#e5eff6] dark:border-[#1f3c50] pb-5">
            <div className="inline-flex items-center gap-2 text-xs font-semibold text-[#0b6fa8] dark:text-[#7cc9f2]">
              <ShieldCheck className="w-4 h-4" />
              <span>Document officiel · Google Play Store</span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-bold font-display tracking-tight text-[#0f2d42] dark:text-[#e6f4fc]">
              Politique de confidentialité
            </h1>
            <p className="text-sm text-[#4b677d] dark:text-[#9dbdd2]">
              Application : <strong>Cahier du tailleur</strong> · Dernière mise à jour :{' '}
              <strong>22 décembre 2026</strong>
            </p>
          </div>

          <section className="space-y-2">
            <h2 className="text-lg font-bold text-[#0f2d42] dark:text-[#e6f4fc]">
              1. Présentation
            </h2>
            <p className="text-sm leading-relaxed text-[#355269] dark:text-[#c0d7e6]">
              <strong>Cahier du tailleur</strong> est une application de gestion destinée aux
              tailleurs, couturières et ateliers de couture. Elle permet d’enregistrer les clients,
              les mesures, les commandes individuelles ou en lots, les acomptes, les reçus,
              l’historique mensuel et la gestion d’équipe, même sans connexion Internet.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="text-lg font-bold text-[#0f2d42] dark:text-[#e6f4fc]">
              2. Données collectées
            </h2>
            <ul className="list-disc list-inside space-y-1.5 text-sm leading-relaxed text-[#355269] dark:text-[#c0d7e6]">
              <li>
                <strong>Compte et authentification</strong> : adresse e-mail ou identifiant
                employé, rôle (propriétaire ou employé), et code PIN à 4 chiffres enregistré sous
                forme chiffrée/hachée (jamais en clair).
              </li>
              <li>
                <strong>Informations d’atelier</strong> : nom de l’atelier, numéro WhatsApp,
                adresse structurée (pays, ville, quartier, rue), coordonnées géographiques
                optionnelles (uniquement si vous cliquez sur « Remplir avec ma position »),
                langue choisie et logo optionnel.
              </li>
              <li>
                <strong>Données métier saisies par l’utilisateur</strong> : noms et numéros de
                téléphone des clients, mesures de vêtements, descriptions de commandes, prix,
                acomptes, paiements, dates de livraison et lots de groupe.
              </li>
              <li>
                <strong>Abonnement</strong> : formule demandée, date, référence de dépôt mobile
                money et statut de validation par l’administrateur.
              </li>
            </ul>
          </section>

          <section className="space-y-2">
            <h2 className="text-lg font-bold text-[#0f2d42] dark:text-[#e6f4fc]">
              3. Utilisation des données
            </h2>
            <p className="text-sm leading-relaxed text-[#355269] dark:text-[#c0d7e6]">
              Vos données sont utilisées uniquement pour fournir les fonctionnalités de
              l’application : suivi des commandes, calcul des restes à payer, édition de reçus,
              historique mensuel, accès sécurisé des employés aux seules commandes qu’ils réalisent,
              synchronisation entre vos appareils, assistance utilisateur via WhatsApp et validation
              des demandes d’abonnement.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="text-lg font-bold text-[#0f2d42] dark:text-[#e6f4fc]">
              4. Stockage local et synchronisation
            </h2>
            <p className="text-sm leading-relaxed text-[#355269] dark:text-[#c0d7e6]">
              Vos données sont conservées localement sur votre appareil et synchronisées de manière
              sécurisée avec notre serveur via HTTPS dès que vous êtes connecté à un compte.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="text-lg font-bold text-[#0f2d42] dark:text-[#e6f4fc]">
              5. Partage avec des tiers et services de cartographie
            </h2>
            <p className="text-sm leading-relaxed text-[#355269] dark:text-[#c0d7e6]">
              Nous ne vendons, ne louons et ne partageons jamais vos données personnelles ou celles
              de vos clients avec des régies publicitaires. Les messages WhatsApp (rappels, reçus
              ou relances) ne sont ouverts que lorsque vous appuyez vous-même sur le bouton
              WhatsApp. Les fonctions d’adresse et de cartographie utilisent Google Maps Platform
              conformément aux{' '}
              <a
                href="https://policies.google.com/privacy"
                target="_blank"
                rel="noopener noreferrer"
                className="font-semibold text-[#0b6fa8] dark:text-[#7cc9f2] underline"
              >
                Règles de confidentialité de Google
              </a>
              .
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="text-lg font-bold text-[#0f2d42] dark:text-[#e6f4fc]">
              6. Sécurité
            </h2>
            <p className="text-sm leading-relaxed text-[#355269] dark:text-[#c0d7e6]">
              Toutes les communications utilisent le chiffrement HTTPS. Les codes PIN sont protégés
              par hachage cryptographique et l’accès aux comptes employés est strictement séparé des
              données d’administration et des autres ateliers.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="text-lg font-bold text-[#0f2d42] dark:text-[#e6f4fc]">
              7. Suppression des données et du compte
            </h2>
            <p className="text-sm leading-relaxed text-[#355269] dark:text-[#c0d7e6]">
              Vous pouvez modifier ou supprimer vos commandes, clients et employés à tout moment
              depuis l’application, et effacer les données locales dans <strong>Paramètres</strong>.
              Pour demander la suppression complète de votre compte et de vos données enregistrées
              sur nos serveurs, envoyez un e-mail à{' '}
              <a
                href={`mailto:${CONTACT_EMAIL}?subject=Suppression%20de%20compte%20-%20Cahier%20du%20tailleur`}
                className="font-semibold text-[#0b6fa8] dark:text-[#7cc9f2] underline"
              >
                {CONTACT_EMAIL}
              </a>
              .
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="text-lg font-bold text-[#0f2d42] dark:text-[#e6f4fc]">
              8. Public concerné
            </h2>
            <p className="text-sm leading-relaxed text-[#355269] dark:text-[#c0d7e6]">
              L’application est un outil professionnel destiné aux adultes et professionnels de la
              couture. Elle ne s’adresse pas aux enfants de moins de 13 ans.
            </p>
          </section>

          <section className="rounded-xl border border-[#dce8f1] dark:border-[#24445a] bg-[#f4f8fb] dark:bg-[#0c1d29] p-4 sm:p-5 space-y-2">
            <h2 className="text-base font-bold text-[#0f2d42] dark:text-[#e6f4fc] flex items-center gap-2">
              <Mail className="w-4 h-4 text-[#0b6fa8] dark:text-[#7cc9f2]" />
              <span>9. Contact</span>
            </h2>
            <p className="text-sm text-[#355269] dark:text-[#c0d7e6]">
              Pour toute question concernant cette politique de confidentialité ou vos données :{' '}
              <a
                href={`mailto:${CONTACT_EMAIL}`}
                className="font-semibold text-[#0b6fa8] dark:text-[#7cc9f2] underline break-all"
              >
                {CONTACT_EMAIL}
              </a>
            </p>
            <p className="text-xs text-[#4b677d] dark:text-[#9dbdd2] font-mono-num break-all pt-1">
              URL publique : {privacyUrl}
            </p>
          </section>
        </div>
      </main>
    </div>
  );
}
