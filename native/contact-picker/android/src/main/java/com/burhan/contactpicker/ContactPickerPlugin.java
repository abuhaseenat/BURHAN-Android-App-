package com.burhan.contactpicker;

import android.app.Activity;
import android.content.Intent;
import android.database.Cursor;
import android.net.Uri;
import android.provider.ContactsContract.CommonDataKinds.Phone;
import androidx.activity.result.ActivityResult;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.ActivityCallback;
import com.getcapacitor.annotation.CapacitorPlugin;

// Opens the phone's own contact list. Only the one number the person taps is read,
// so the app needs no contacts permission.
@CapacitorPlugin(name = "ContactPicker")
public class ContactPickerPlugin extends Plugin {
    @PluginMethod
    public void pick(PluginCall call) {
        try {
            startActivityForResult(call, new Intent(Intent.ACTION_PICK, Phone.CONTENT_URI), "picked");
        } catch (Exception error) {
            call.reject("No contacts app found.", error);
        }
    }

    @ActivityCallback
    private void picked(PluginCall call, ActivityResult result) {
        if (call == null) return;
        JSObject out = new JSObject();
        Intent data = result.getData();
        if (result.getResultCode() != Activity.RESULT_OK || data == null || data.getData() == null) {
            call.resolve(out);
            return;
        }
        Uri uri = data.getData();
        String[] columns = { Phone.DISPLAY_NAME, Phone.NUMBER };
        try (Cursor cursor = getContext().getContentResolver().query(uri, columns, null, null, null)) {
            if (cursor != null && cursor.moveToFirst()) {
                out.put("name", cursor.getString(0));
                out.put("phone", cursor.getString(1));
            }
            call.resolve(out);
        } catch (Exception error) {
            call.reject("Could not read that contact.", error);
        }
    }
}
