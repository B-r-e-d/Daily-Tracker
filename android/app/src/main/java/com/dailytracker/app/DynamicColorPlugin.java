package com.dailytracker.app;

import android.os.Build;
import androidx.core.content.ContextCompat;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

@CapacitorPlugin(name = "DynamicColor")
public class DynamicColorPlugin extends Plugin {

    @PluginMethod
    public void getSeedColor(PluginCall call) {
        JSObject result = new JSObject();
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
            try {
                int colorInt = ContextCompat.getColor(
                    getContext(),
                    android.R.color.system_accent1_500
                );
                String hex = String.format("#%06X", (0xFFFFFF & colorInt));
                result.put("supported", true);
                result.put("hex", hex);
            } catch (Exception e) {
                result.put("supported", false);
                result.put("hex", JSObject.NULL);
            }
        } else {
            result.put("supported", false);
            result.put("hex", JSObject.NULL);
        }
        call.resolve(result);
    }
}
