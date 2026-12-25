import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  matchPlanByAmount,
  parseMobileMoneySms,
  phonesMatchSuffix,
  sanitizeTransactionCode,
  smsMatchesConfiguredDepositNumber,
} from './mobileMoneySms';

const DEPOSIT_SETTINGS = {
  mtnNumber: '651510060',
  orangeNumber: '640650009',
};

describe('mobileMoneySms parser & plan matcher', () => {
  it('parses MTN MoMo Cameroon received SMS (English & French)', () => {
    const enSms =
      'You have received 4900 FCFA from JEAN PAUL (237677112233) on 2026-12-25. Your new balance: 15000 FCFA. Transaction Id: 9876543210.';
    const parsedEn = parseMobileMoneySms(enSms, 'MobileMoney');
    assert.equal(parsedEn.provider, 'mtn_momo');
    assert.equal(parsedEn.direction, 'received');
    assert.equal(parsedEn.amount, 4900);
    assert.equal(parsedEn.transactionId, '9876543210');
    assert.equal(parsedEn.counterpartyPhone, '237677112233');
    assert.equal(parsedEn.isPaymentSms, true);
    assert.equal(matchPlanByAmount(parsedEn.amount!), '1m');

    const frSms =
      'Vous avez recu 50 000 FCFA de AMINA BELLO (677998877). ID Transaction: 1122334455. Merci d utiliser MTN MoMo.';
    const parsedFr = parseMobileMoneySms(frSms, 'MTN MoMo');
    assert.equal(parsedFr.provider, 'mtn_momo');
    assert.equal(parsedFr.direction, 'received');
    assert.equal(parsedFr.amount, 50000);
    assert.equal(parsedFr.transactionId, '1122334455');
    assert.equal(matchPlanByAmount(parsedFr.amount!), '1y');
  });

  it('parses Orange Money received SMS with MP/CI/CM reference code', () => {
    const sms =
      'Orange Money: Vous avez recu un transfert de 27 000 FCFA du 699445566. Ref: MP261224.1425.A98765. Nouveau solde: 82000 FCFA.';
    const parsed = parseMobileMoneySms(sms, 'OrangeMoney');
    assert.equal(parsed.provider, 'orange_money');
    assert.equal(parsed.direction, 'received');
    assert.equal(parsed.amount, 27000);
    assert.equal(parsed.transactionId, 'MP261224.1425.A98765');
    assert.equal(parsed.counterpartyPhone, '699445566');
    assert.equal(parsed.isPaymentSms, true);
    assert.equal(matchPlanByAmount(parsed.amount!), '6m');
  });

  it('parses client outgoing SMS and verifies recipient matches configured deposit number', () => {
    const clientOrange =
      'Orange Money: Vous avez transfere 4 900 FCFA vers 640650009 (Fallonne Kelvine). ID: CI261224.0912.B55443.';
    const parsed = parseMobileMoneySms(clientOrange, 'OM');
    assert.equal(parsed.provider, 'orange_money');
    assert.equal(parsed.direction, 'sent');
    assert.equal(parsed.amount, 4900);
    assert.equal(parsed.transactionId, 'CI261224.0912.B55443');
    assert.equal(smsMatchesConfiguredDepositNumber(parsed, DEPOSIT_SETTINGS), true);

    const wrongDest = parseMobileMoneySms(
      'Orange Money: Vous avez transfere 4 900 FCFA vers 699000111. ID: CI261224.0912.B99999.',
      'OM',
    );
    assert.equal(smsMatchesConfiguredDepositNumber(wrongDest, DEPOSIT_SETTINGS), false);
  });

  it('rejects non-matching amounts and random non-payment SMS safely', () => {
    assert.equal(matchPlanByAmount(1000), null);
    assert.equal(matchPlanByAmount(4899), null);
    assert.equal(matchPlanByAmount(0), null);

    const promo = parseMobileMoneySms('Promo MTN: gagnez 10000 FCFA de bonus internet!', 'MTN');
    assert.equal(promo.isPaymentSms, false);
  });

  it('matches phone suffixes across country codes and sanitizes tx codes', () => {
    assert.equal(phonesMatchSuffix('+237 651 51 00 60', '651510060'), true);
    assert.equal(phonesMatchSuffix('237640650009', '640650009'), true);
    assert.equal(phonesMatchSuffix('699112233', '651510060'), false);
    assert.equal(sanitizeTransactionCode(' mp261224.1234.a56789! '), 'MP261224.1234.A56789');
  });
});
