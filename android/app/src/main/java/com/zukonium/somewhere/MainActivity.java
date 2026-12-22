package com.zukonium.somewhere;

import android.os.Bundle;
import androidx.activity.EdgeToEdge;
import androidx.activity.OnBackPressedCallback;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        registerPlugin(SomewherePlugin.class);
        super.onCreate(savedInstanceState);
        EdgeToEdge.enable(this);
        // The back gesture goes to the app first (close a sheet, go up a folder). With nothing left to close, leave.
        getOnBackPressedDispatcher().addCallback(
            this,
            new OnBackPressedCallback(true) {
                @Override
                public void handleOnBackPressed() {
                    if (getBridge() == null || getBridge().getWebView() == null) {
                        moveTaskToBack(true);
                        return;
                    }
                    getBridge().getWebView().evaluateJavascript(
                        "!!(window.App && App.back && App.back())",
                        used -> {
                            if (!"true".equals(used)) moveTaskToBack(true);
                        }
                    );
                }
            }
        );
    }
}
