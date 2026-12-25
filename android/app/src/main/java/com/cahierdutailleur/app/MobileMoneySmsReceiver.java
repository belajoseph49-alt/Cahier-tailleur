package com.cahierdutailleur.app;

import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.provider.Telephony;
import android.telephony.SmsMessage;

/**
 * Receives incoming SMS broadcasts on Android and forwards only Mobile Money
 * (MTN MoMo / Orange Money) payment messages to the active Capacitor plugin.
 */
public class MobileMoneySmsReceiver extends BroadcastReceiver {
    @Override
    public void onReceive(Context context, Intent intent) {
        if (intent == null || !Telephony.Sms.Intents.SMS_RECEIVED_ACTION.equals(intent.getAction())) {
            return;
        }

        SmsMessage[] messages;
        try {
            messages = Telephony.Sms.Intents.getMessagesFromIntent(intent);
        } catch (Throwable ignored) {
            return;
        }

        if (messages == null || messages.length == 0) {
            return;
        }

        StringBuilder bodyBuilder = new StringBuilder();
        String sender = "";
        long timestamp = System.currentTimeMillis();

        for (SmsMessage msg : messages) {
            if (msg == null) continue;
            if (sender.isEmpty()) {
                String originating = msg.getDisplayOriginatingAddress();
                if (originating != null) {
                    sender = originating.trim();
                }
            }
            String part = msg.getDisplayMessageBody();
            if (part != null) {
                bodyBuilder.append(part);
            }
            long msgTime = msg.getTimestampMillis();
            if (msgTime > 0) {
                timestamp = msgTime;
            }
        }

        String body = bodyBuilder.toString().trim();
        if (body.isEmpty() || !MobileMoneySmsPlugin.isCandidateMobileMoneySms(sender, body)) {
            return;
        }

        MobileMoneySmsPlugin.dispatchIncomingSms(sender, body, timestamp);
    }
}
