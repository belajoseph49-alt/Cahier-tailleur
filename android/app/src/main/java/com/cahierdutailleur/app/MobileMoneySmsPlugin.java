package com.cahierdutailleur.app;

import android.Manifest;
import android.content.ContentResolver;
import android.database.Cursor;
import android.net.Uri;
import android.provider.Telephony;

import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.PermissionState;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.getcapacitor.annotation.Permission;
import com.getcapacitor.annotation.PermissionCallback;

import java.lang.ref.WeakReference;
import java.util.Locale;

/**
 * Native Capacitor plugin for reading and listening to MTN MoMo & Orange Money SMS.
 * No authentication tokens or personal non-payment SMS are stored or emitted.
 */
@CapacitorPlugin(
    name = "MobileMoneySms",
    permissions = {
        @Permission(
            alias = "sms",
            strings = {
                Manifest.permission.RECEIVE_SMS,
                Manifest.permission.READ_SMS
            }
        )
    }
)
public class MobileMoneySmsPlugin extends Plugin {
    private static volatile WeakReference<MobileMoneySmsPlugin> activeInstance = new WeakReference<>(null);
    private static volatile boolean listening = false;

    @Override
    public void load() {
        super.load();
        activeInstance = new WeakReference<>(this);
    }

    @Override
    protected void handleOnDestroy() {
        listening = false;
        MobileMoneySmsPlugin current = activeInstance.get();
        if (current == this) {
            activeInstance.clear();
        }
        super.handleOnDestroy();
    }

    static boolean isCandidateMobileMoneySms(String sender, String body) {
        String s = sender == null ? "" : sender.toLowerCase(Locale.ROOT);
        String b = body == null ? "" : body.toLowerCase(Locale.ROOT);
        String combined = s + " " + b;

        boolean hasProvider =
            combined.contains("mtn") ||
            combined.contains("momo") ||
            combined.contains("mobile money") ||
            combined.contains("orange") ||
            combined.contains("omoney") ||
            combined.contains("financial transaction id") ||
            b.matches("(?s).*\\b(?:mp|ci|cm|sn|ml|bf|gn)\\d{6}\\.\\d{3,6}\\.[a-z0-9]+\\b.*");

        if (!hasProvider) {
            return false;
        }

        return combined.contains("fcfa") ||
            combined.contains("xaf") ||
            combined.contains("xof") ||
            combined.contains("cfa") ||
            combined.contains("transaction") ||
            combined.contains("reçu") ||
            combined.contains("recu") ||
            combined.contains("received") ||
            combined.contains("depot") ||
            combined.contains("dépôt") ||
            combined.contains("transfert") ||
            combined.contains("transfer") ||
            combined.contains("paiement") ||
            combined.contains("payment") ||
            combined.contains("payé") ||
            combined.contains("envoyé");
    }

    static void dispatchIncomingSms(String sender, String body, long timestampMs) {
        MobileMoneySmsPlugin instance = activeInstance.get();
        if (instance == null || !listening) {
            return;
        }

        String safeBody = body.length() > 1200 ? body.substring(0, 1200) : body;
        String safeSender = sender.length() > 64 ? sender.substring(0, 64) : sender;

        JSObject payload = new JSObject();
        payload.put("sender", safeSender);
        payload.put("body", safeBody);
        payload.put("timestamp", timestampMs);
        instance.notifyListeners("smsReceived", payload, true);
    }

    @Override
    @PluginMethod
    public void checkPermissions(PluginCall call) {
        JSObject ret = new JSObject();
        PermissionState state = getPermissionState("sms");
        ret.put("sms", state == null ? "prompt" : state.toString().toLowerCase(Locale.ROOT));
        call.resolve(ret);
    }

    @Override
    @PluginMethod
    public void requestPermissions(PluginCall call) {
        if (getPermissionState("sms") == PermissionState.GRANTED) {
            JSObject ret = new JSObject();
            ret.put("sms", "granted");
            call.resolve(ret);
            return;
        }
        requestPermissionForAlias("sms", call, "smsPermissionCallback");
    }

    @PermissionCallback
    private void smsPermissionCallback(PluginCall call) {
        JSObject ret = new JSObject();
        PermissionState state = getPermissionState("sms");
        ret.put("sms", state == null ? "denied" : state.toString().toLowerCase(Locale.ROOT));
        call.resolve(ret);
    }

    @PluginMethod
    public void startListening(PluginCall call) {
        if (getPermissionState("sms") != PermissionState.GRANTED) {
            call.reject("Autorisation SMS requise.");
            return;
        }
        activeInstance = new WeakReference<>(this);
        listening = true;
        JSObject ret = new JSObject();
        ret.put("listening", true);
        call.resolve(ret);
    }

    @PluginMethod
    public void stopListening(PluginCall call) {
        listening = false;
        JSObject ret = new JSObject();
        ret.put("listening", false);
        call.resolve(ret);
    }

    @PluginMethod
    public void readRecentPaymentSms(PluginCall call) {
        if (getPermissionState("sms") != PermissionState.GRANTED) {
            call.reject("Autorisation SMS requise.");
            return;
        }

        Integer limitObj = call.getInt("limit", 15);
        int limit = limitObj == null ? 15 : limitObj;
        if (limit < 1) limit = 1;
        if (limit > 50) limit = 50;

        Long sinceMsObj = call.getLong("sinceMs", 0L);
        long sinceMs = sinceMsObj == null ? 0L : sinceMsObj;

        JSArray results = new JSArray();
        ContentResolver resolver = getContext().getContentResolver();
        Uri inboxUri = Telephony.Sms.Inbox.CONTENT_URI;
        String[] projection = new String[] {
            Telephony.Sms.ADDRESS,
            Telephony.Sms.BODY,
            Telephony.Sms.DATE
        };

        String selection = sinceMs > 0 ? Telephony.Sms.DATE + " >= ?" : null;
        String[] selectionArgs = sinceMs > 0 ? new String[] { String.valueOf(sinceMs) } : null;

        try (Cursor cursor = resolver.query(
            inboxUri,
            projection,
            selection,
            selectionArgs,
            Telephony.Sms.DATE + " DESC"
        )) {
            if (cursor != null) {
                int addrIdx = cursor.getColumnIndex(Telephony.Sms.ADDRESS);
                int bodyIdx = cursor.getColumnIndex(Telephony.Sms.BODY);
                int dateIdx = cursor.getColumnIndex(Telephony.Sms.DATE);

                int scanned = 0;
                int matched = 0;
                while (cursor.moveToNext() && scanned < 200 && matched < limit) {
                    scanned++;
                    String sender = addrIdx >= 0 ? cursor.getString(addrIdx) : "";
                    String body = bodyIdx >= 0 ? cursor.getString(bodyIdx) : "";
                    long ts = dateIdx >= 0 ? cursor.getLong(dateIdx) : 0L;

                    if (sender == null) sender = "";
                    if (body == null) body = "";

                    if (!isCandidateMobileMoneySms(sender, body)) {
                        continue;
                    }

                    JSObject item = new JSObject();
                    item.put("sender", sender.length() > 64 ? sender.substring(0, 64) : sender);
                    item.put("body", body.length() > 1200 ? body.substring(0, 1200) : body);
                    item.put("timestamp", ts);
                    results.put(item);
                    matched++;
                }
            }
        } catch (Exception err) {
            call.reject("Impossible de lire les SMS récents.", err);
            return;
        }

        JSObject ret = new JSObject();
        ret.put("messages", results);
        call.resolve(ret);
    }
}
