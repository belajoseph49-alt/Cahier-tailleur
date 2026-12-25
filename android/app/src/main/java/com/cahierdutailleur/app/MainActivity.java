package com.cahierdutailleur.app;

import android.os.Bundle;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    @Override
    public void onCreate(Bundle savedInstanceState) {
        registerPlugin(MobileMoneySmsPlugin.class);
        super.onCreate(savedInstanceState);
    }
}
