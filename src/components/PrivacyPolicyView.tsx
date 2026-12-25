import { useState } from 'react';
import { ArrowLeft, Check, Copy, Mail, ShieldCheck } from 'lucide-react';
import type { Lang } from '../utils/tailor';
import { ts } from '../utils/i18nScreens';

interface PrivacyPolicyViewProps {
  lang?: Lang;
  onBack: () => void;
}

const CONTACT_EMAIL = 'belajoseph49@gmail.com';

export function PrivacyPolicyView({ lang = 'fr', onBack }: PrivacyPolicyViewProps) {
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
    <div className="min-h-screen bg-[#f4f6f4] dark:bg-[#0b0f0d] text-[#101613] dark:text-[#f1f4f2]">
      <header className="sticky top-0 z-20 border-b border-[#dfe5e0] dark:border-[#232d28] bg-[#f4f6f4]/95 dark:bg-[#0d1310]/95 backdrop-blur-xs">
        <div className="max-w-3xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={onBack}
            className="min-h-[40px] px-3 py-1.5 rounded-xl border border-[#dfe5e0] dark:border-[#2a3630] bg-white dark:bg-[#131916] text-xs sm:text-sm font-semibold text-[#101613] dark:text-[#f1f4f2] hover:bg-[#ebefec] dark:hover:bg-[#1e2722] flex items-center gap-1.5 whitespace-nowrap transition-colors"
          >
            <ArrowLeft className="w-4 h-4 shrink-0" />
            <span>{ts(lang, 'back')}</span>
          </button>

          <div className="flex items-center gap-2 min-w-0">
            <img
              src="/pwa-192x192.png"
              alt="Cahier du tailleur"
              className="w-8 h-8 rounded-lg border border-[#dfe5e0] dark:border-[#232d28] shrink-0"
            />
            <span className="hidden sm:inline text-sm font-display font-bold truncate">
              Cahier du tailleur
            </span>
          </div>

          <button
            type="button"
            onClick={handleCopyUrl}
            className="min-h-[38px] px-3 py-1.5 rounded-lg border border-[#e3d4b5] dark:border-[#4b3e24] bg-[#f7f1e3] dark:bg-[#262116] text-xs font-semibold text-[#8c641c] dark:text-[#d8b268] hover:bg-[#f3ebda] dark:hover:bg-[#2d2618] flex items-center gap-1.5 whitespace-nowrap transition-colors"
          >
            {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
            <span>{copied ? ts(lang, 'copied') : ts(lang, 'copyUrlBtn')}</span>
          </button>
        </div>
      </header>

      <main className="max-w-3xl mx-auto px-4 sm:px-6 py-8 sm:py-10 space-y-6">
        <div className="rounded-2xl border border-[#dfe5e0] dark:border-[#232d28] bg-white dark:bg-[#131916] p-6 sm:p-8 space-y-6">
          <div className="space-y-2 border-b border-[#e8ede9] dark:border-[#1e2722] pb-5">
            <div className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[#8c641c] dark:text-[#d8b268]">
              <ShieldCheck className="w-4 h-4" />
              <span>Google Play Store</span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-bold font-display tracking-tight text-[#101613] dark:text-[#f1f4f2]">
              {ts(lang, 'privacyTitle')}
            </h1>
            <p className="text-sm text-[#4e5953] dark:text-[#a9b5ae]">
              Application : <strong>Cahier du tailleur</strong> · Dernière mise à jour :{' '}
              <strong>22 décembre 2026</strong>
            </p>
          </div>

          <section className="space-y-2">
            <h2 className="text-lg font-display font-bold text-[#101613] dark:text-[#f1f4f2]">
              1. Présentation
            </h2>
            <p className="text-sm leading-relaxed text-[#4e5953] dark:text-[#a9b5ae]">
              <strong>Cahier du tailleur</strong> est une application de gestion destinée aux
              tailleurs, couturières et ateliers de couture. Elle permet d’enregistrer les clients,
              les mesures, les commandes individuelles ou en lots, les acomptes, les reçus,
              l’historique mensuel et la gestion d’équipe, même sans connexion Internet.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="text-lg font-display font-bold text-[#101613] dark:text-[#f1f4f2]">
              2. Données collectées
            </h2>
            <ul className="list-disc list-inside space-y-1.5 text-sm leading-relaxed text-[#4e5953] dark:text-[#a9b5ae]">
              <li>
                <strong className="text-[#101613] dark:text-[#f1f4f2]">Compte et authentification</strong> : adresse e-mail ou identifiant
                employé, rôle (propriétaire ou employé), et code PIN à 4 chiffres enregistré sous
                forme chiffrée/hachée (jamais en clair).
              </li>
              <li>
                <strong className="text-[#101613] dark:text-[#f1f4f2]">Informations d’atelier</strong> : nom de l’atelier, numéro WhatsApp,
                adresse structurée (pays, ville, quartier, rue), coordonnées géographiques
                optionnelles (uniquement si vous cliquez sur « Remplir avec ma position »),
                langue choisie et logo optionnel.
              </li>
              <li>
                <strong className="text-[#101613] dark:text-[#f1f4f2]">Données métier saisies par l’utilisateur</strong> : noms et numéros de
                téléphone des clients, mesures de vêtements, descriptions de commandes, prix,
                acomptes, paiements, dates de livraison et lots de groupe.
              </li>
              <li>
                <strong className="text-[#101613] dark:text-[#f1f4f2]">Abonnement</strong> : formule demandée, date, référence de dépôt mobile
                money et statut de validation par l’administrateur.
              </li>
            </ul>
          </section>

          <section className="space-y-2">
            <h2 className="text-lg font-display font-bold text-[#101613] dark:text-[#f1f4f2]">
              3. Utilisation des données
            </h2>
            <p className="text-sm leading-relaxed text-[#4e5953] dark:text-[#a9b5ae]">
              Vos données sont utilisées uniquement pour fournir les fonctionnalités de
              l’application : suivi des commandes, calcul des restes à payer, édition de reçus,
              historique mensuel, accès sécurisé des employés aux seules commandes qu’ils réalisent,
              synchronisation entre vos appareils, assistance utilisateur via WhatsApp et validation
              des demandes d’abonnement.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="text-lg font-display font-bold text-[#101613] dark:text-[#f1f4f2]">
              4. Stockage local et synchronisation
            </h2>
            <p className="text-sm leading-relaxed text-[#4e5953] dark:text-[#a9b5ae]">
              Vos données sont conservées localement sur votre appareil et synchronisées de manière
              sécurisée avec notre serveur via HTTPS dès que vous êtes connecté à un compte.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="text-lg font-display font-bold text-[#101613] dark:text-[#f1f4f2]">
              5. Partage avec des tiers et services de cartographie
            </h2>
            <p className="text-sm leading-relaxed text-[#4e5953] dark:text-[#a9b5ae]">
              Nous ne vendons, ne louons et ne partageons jamais vos données personnelles ou celles
              de vos clients avec des régies publicitaires. Les messages WhatsApp (rappels, reçus
              ou relances) ne sont ouverts que lorsque vous appuyez vous-même sur le bouton
              WhatsApp. Les fonctions d’adresse et de cartographie utilisent Google Maps Platform
              conformément aux{' '}
              <a
                href="https://policies.google.com/privacy"
                target="_blank"
                rel="noopener noreferrer"
                className="font-semibold text-[#8c641c] dark:text-[#d8b268] underline"
              >
                Règles de confidentialité de Google
              </a>
              .
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="text-lg font-display font-bold text-[#101613] dark:text-[#f1f4f2]">
              6. Sécurité
            </h2>
            <p className="text-sm leading-relaxed text-[#4e5953] dark:text-[#a9b5ae]">
              Toutes les communications utilisent le chiffrement HTTPS. Les codes PIN sont protégés
              par hachage cryptographique et l’accès aux comptes employés est strictement séparé des
              données d’administration et des autres ateliers.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="text-lg font-display font-bold text-[#101613] dark:text-[#f1f4f2]">
              7. Suppression des données et du compte
            </h2>
            <p className="text-sm leading-relaxed text-[#4e5953] dark:text-[#a9b5ae]">
              Vous pouvez modifier ou supprimer vos commandes, clients et employés à tout moment
              depuis l’application, et effacer les données locales dans <strong>Paramètres</strong>.
              Pour demander la suppression complète de votre compte et de vos données enregistrées
              sur nos serveurs, envoyez un e-mail à{' '}
              <a
                href={`mailto:${CONTACT_EMAIL}?subject=Suppression%20de%20compte%20-%20Cahier%20du%20tailleur`}
                className="font-semibold text-[#8c641c] dark:text-[#d8b268] underline"
              >
                {CONTACT_EMAIL}
              </a>
              .
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="text-lg font-display font-bold text-[#101613] dark:text-[#f1f4f2]">
              8. Public concerné
            </h2>
            <p className="text-sm leading-relaxed text-[#4e5953] dark:text-[#a9b5ae]">
              L’application est un outil professionnel destiné aux adultes et professionnels de la
              couture. Elle ne s’adresse pas aux enfants de moins de 13 ans.
            </p>
          </section>

          <section className="rounded-xl border border-[#dfe5e0] dark:border-[#232d28] bg-[#f4f6f4] dark:bg-[#0d1310] p-4 sm:p-5 space-y-2">
            <h2 className="text-base font-display font-bold text-[#101613] dark:text-[#f1f4f2] flex items-center gap-2">
              <Mail className="w-4 h-4 text-[#8c641c] dark:text-[#d8b268]" />
              <span>9. Contact</span>
            </h2>
            <p className="text-sm text-[#4e5953] dark:text-[#a9b5ae]">
              Pour toute question concernant cette politique de confidentialité ou vos données :{' '}
              <a
                href={`mailto:${CONTACT_EMAIL}`}
                className="font-semibold text-[#8c641c] dark:text-[#d8b268] underline break-all"
              >
                {CONTACT_EMAIL}
              </a>
            </p>
            <p className="text-xs text-[#5b665f] dark:text-[#a9b5ae] font-mono-num break-all pt-1">
              URL publique : {privacyUrl}
            </p>
          </section>
        </div>
      </main>
    </div>
  );
}
