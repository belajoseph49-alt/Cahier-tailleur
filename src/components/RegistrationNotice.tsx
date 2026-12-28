import type { Lang, PaymentSettings } from '../utils/tailor';
import { formatMoney, REGISTRATION_FEE } from '../utils/tailor';

interface RegistrationNoticeProps {
  lang: Lang;
  signedIn: boolean;
  settings: Pick<PaymentSettings, 'mtnNumber' | 'orangeNumber'>;
  onAction: () => void;
}

/** Shown until the account exists and its sign-up fee is paid. */
export function RegistrationNotice({ lang, signedIn, settings, onAction }: RegistrationNoticeProps) {
  const fee = formatMoney(REGISTRATION_FEE);
  const english = lang === 'en';
  const title = english ? `Sign-up ${fee}: 1 month free` : `Inscription ${fee} : 1 mois gratuit`;
  const signedInSteps = english
    ? 'Send the fee to one of these numbers. Your account opens as soon as the payment is confirmed.'
    : 'Envoyez l’inscription sur l’un de ces numéros. Votre compte s’ouvre dès que le paiement est confirmé.';
  const guestSteps = english
    ? 'Create your account first, then pay the sign-up fee.'
    : 'Créez d’abord votre compte, puis payez l’inscription.';
  const signedInAction = english ? 'I have paid' : 'J’ai payé';
  const guestAction = english ? 'Create my account' : 'Créer mon compte';

  return (
    <div className="rounded-2xl border border-[#f2c8c6] dark:border-[#6e3030] bg-[#fef3f2] dark:bg-[#2d1a1a] p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
      <div className="space-y-1">
        <p className="text-sm font-semibold text-[#b92b27] dark:text-[#f27c75]">{title}</p>
        <p className="text-xs sm:text-sm text-[#7a2a24] dark:text-[#f2c6c2]">
          {signedIn ? signedInSteps : guestSteps}
        </p>
        <p className="text-xs sm:text-sm font-mono-num ltr-num text-[#7a2a24] dark:text-[#f2c6c2]">
          MTN {settings.mtnNumber} · Orange {settings.orangeNumber}
        </p>
      </div>
      <button
        type="button"
        onClick={onAction}
        className="min-h-[42px] px-4 py-2 rounded-xl bg-[#b92b27] hover:bg-[#96211e] text-white text-sm font-semibold whitespace-nowrap shrink-0"
      >
        {signedIn ? signedInAction : guestAction}
      </button>
    </div>
  );
}
