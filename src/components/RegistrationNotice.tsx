import type { Lang, PaymentSettings } from '../utils/tailor';
import { formatMoney, REGISTRATION_FEE } from '../utils/tailor';

interface RegistrationNoticeProps {
  lang: Lang;
  signedIn: boolean;
  email?: string | null;
  settings: Pick<PaymentSettings, 'mtnNumber' | 'orangeNumber'>;
  onAction: () => void;
}

/** Shown until the account exists and its sign-up fee is paid. */
export function RegistrationNotice({ lang, signedIn, email, settings, onAction }: RegistrationNoticeProps) {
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

  const numbers = [
    { name: 'MTN', number: settings.mtnNumber, tone: 'bg-[#ffcc00] text-black' },
    { name: 'OM', number: settings.orangeNumber, tone: 'bg-[#ff7700] text-black' },
  ];

  return (
    <div className="max-w-xl mx-auto w-full rounded-3xl bg-white dark:bg-[#131916] border border-[#e9e3d7] dark:border-[#232d28] p-4 space-y-3">
      {signedIn && (
        <div role="status" className="rounded-2xl bg-[#e7f6ee] dark:bg-[#16261f] text-[#0f5c3f] dark:text-[#36c18b] p-3 text-center">
          <p className="text-base font-bold">{english ? '✅ Your account is created' : '✅ Votre compte est créé'}</p>
          {email && <p className="text-sm break-all">{email}</p>}
        </div>
      )}
      <div className="rounded-3xl bg-[#14382c] text-white p-4 text-center">
        <p className="text-base font-bold">{title}</p>
      </div>
      <p className="text-sm">{signedIn ? signedInSteps : guestSteps}</p>
      {numbers.map((row) => (
        <button
          key={row.name}
          type="button"
          onClick={() => void navigator.clipboard?.writeText(row.number).catch(() => {})}
          className="w-full min-h-[56px] rounded-2xl border border-[#e9e3d7] dark:border-[#2a3630] px-3 flex items-center gap-3 text-start cursor-pointer"
        >
          <span className={`w-10 h-10 rounded-full flex items-center justify-center text-xs font-bold shrink-0 ${row.tone}`}>
            {row.name}
          </span>
          <span className="flex-1 font-mono-num ltr-num text-lg font-bold">{row.number}</span>
          <span className="text-xs font-semibold text-[#6c7770] dark:text-[#89988f]">
            {english ? 'Copy' : 'Copier'}
          </span>
        </button>
      ))}
      <button
        type="button"
        onClick={onAction}
        className="w-full min-h-[52px] rounded-full bg-[#d8b268] text-[#17221e] text-base font-bold cursor-pointer"
      >
        {signedIn ? signedInAction : guestAction}
      </button>
    </div>
  );
}
