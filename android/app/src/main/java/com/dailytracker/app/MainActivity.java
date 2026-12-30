package com.dailytracker.app;

import android.graphics.Color;
import android.os.Build;
import android.os.Bundle;
import android.view.View;
import android.webkit.WebView;
import androidx.core.graphics.Insets;
import androidx.core.view.ViewCompat;
import androidx.core.view.WindowCompat;
import androidx.core.view.WindowInsetsCompat;
import com.getcapacitor.BridgeActivity;
import java.util.Locale;

public class MainActivity extends BridgeActivity {
    private float safeTopDp = 0f;
    private float safeBottomDp = 0f;
    private float safeLeftDp = 0f;
    private float safeRightDp = 0f;

    @Override
    public void onCreate(Bundle savedInstanceState) {
        registerPlugin(DynamicColorPlugin.class);
        super.onCreate(savedInstanceState);

        // True edge-to-edge: let the WebView draw seamlessly behind the status bar
        // and gesture navigation bar (matching Chrome) and expose exact dp insets as CSS vars.
        WindowCompat.setDecorFitsSystemWindows(getWindow(), false);
        getWindow().setStatusBarColor(Color.TRANSPARENT);
        getWindow().setNavigationBarColor(Color.TRANSPARENT);
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
            getWindow().setNavigationBarContrastEnforced(false);
            getWindow().setStatusBarContrastEnforced(false);
        }

        View decorView = getWindow().getDecorView();
        ViewCompat.setOnApplyWindowInsetsListener(decorView, (view, windowInsets) -> {
            Insets bars = windowInsets.getInsets(
                WindowInsetsCompat.Type.systemBars()
                    | WindowInsetsCompat.Type.displayCutout()
            );
            float density = getResources().getDisplayMetrics().density;
            if (density <= 0f) density = 1f;

            safeTopDp = bars.top / density;
            safeBottomDp = bars.bottom / density;
            safeLeftDp = bars.left / density;
            safeRightDp = bars.right / density;

            injectSafeAreaCssVars();
            return windowInsets;
        });
        ViewCompat.requestApplyInsets(decorView);
    }

    @Override
    public void onResume() {
        super.onResume();
        scheduleSafeAreaInjection();
    }

    private void scheduleSafeAreaInjection() {
        injectSafeAreaCssVars();
        if (getBridge() != null && getBridge().getWebView() != null) {
            WebView webView = getBridge().getWebView();
            webView.postDelayed(this::injectSafeAreaCssVars, 250);
            webView.postDelayed(this::injectSafeAreaCssVars, 900);
        }
    }

    private void injectSafeAreaCssVars() {
        if (getBridge() == null) return;
        WebView webView = getBridge().getWebView();
        if (webView == null) return;

        final String js = String.format(
            Locale.US,
            "(function(){var r=document.documentElement.style;" +
                "r.setProperty('--safe-top','%.2fpx');" +
                "r.setProperty('--safe-bottom','%.2fpx');" +
                "r.setProperty('--safe-left','%.2fpx');" +
                "r.setProperty('--safe-right','%.2fpx');" +
                "})();",
            safeTopDp,
            safeBottomDp,
            safeLeftDp,
            safeRightDp
        );

        webView.post(() -> webView.evaluateJavascript(js, null));
    }
}
