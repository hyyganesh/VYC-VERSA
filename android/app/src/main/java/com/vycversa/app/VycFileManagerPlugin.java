package com.vycversa.app;

import android.app.Activity;
import android.content.Intent;
import android.database.Cursor;
import android.net.Uri;
import android.os.Build;
import android.os.Environment;
import android.os.StatFs;
import android.provider.DocumentsContract;
import android.provider.MediaStore;
import android.util.Base64;
import android.webkit.MimeTypeMap;
import androidx.activity.result.ActivityResult;
import androidx.core.content.FileProvider;
import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.ActivityCallback;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.InputStream;
import java.io.OutputStream;

@CapacitorPlugin(name = "VycFileManager")
public class VycFileManagerPlugin extends Plugin {

    private static final String APP_ROOT_NAME = "VycVersaFiles";
    private static final String[] DEFAULT_APP_SUBFOLDERS = {
        "Imported", "Exports", "PDFs", "Images", "AI_Docs", "Backups"
    };

    private File getAppRootDir() {
        File root = new File(getContext().getFilesDir(), APP_ROOT_NAME);
        if (!root.exists()) {
            root.mkdirs();
        }
        for (String sub : DEFAULT_APP_SUBFOLDERS) {
            File f = new File(root, sub);
            if (!f.exists()) f.mkdirs();
        }
        return root;
    }

    private File resolveSafeAppTarget(String relativePath) throws SecurityException {
        File root = getAppRootDir();
        String clean = (relativePath == null) ? "" : relativePath.replace("\\", "/").replaceAll("^/+", "");
        File target = clean.isEmpty() ? root : new File(root, clean);
        try {
            String rootCanon = root.getCanonicalPath();
            String targetCanon = target.getCanonicalPath();
            if (!targetCanon.equals(rootCanon) && !targetCanon.startsWith(rootCanon + File.separator)) {
                throw new SecurityException("Path escapes Vyc Versa app storage.");
            }
        } catch (Exception e) {
            throw new SecurityException("Invalid path.");
        }
        return target;
    }

    private String guessMime(String name) {
        String ext = MimeTypeMap.getFileExtensionFromUrl(name);
        if (ext != null && !ext.isEmpty()) {
            String mime = MimeTypeMap.getSingleton().getMimeTypeFromExtension(ext.toLowerCase());
            if (mime != null) return mime;
        }
        return "application/octet-stream";
    }

    @PluginMethod
    public void listAppFiles(PluginCall call) {
        String folder = call.getString("folder", "");
        try {
            File dir = resolveSafeAppTarget(folder);
            JSArray entries = new JSArray();
            File[] children = dir.listFiles();
            if (children != null) {
                for (File f : children) {
                    JSObject item = new JSObject();
                    item.put("name", f.getName());
                    item.put("path", (folder == null || folder.isEmpty()) ? f.getName() : folder + "/" + f.getName());
                    item.put("isDirectory", f.isDirectory());
                    item.put("size", f.isDirectory() ? 0 : f.length());
                    item.put("modifiedAt", f.lastModified());
                    item.put("mimeType", f.isDirectory() ? "inode/directory" : guessMime(f.getName()));
                    entries.put(item);
                }
            }
            JSObject ret = new JSObject();
            ret.put("entries", entries);
            ret.put("rootPath", dir.getAbsolutePath());
            call.resolve(ret);
        } catch (Exception ex) {
            call.reject("Unable to list Vyc Versa files: " + ex.getMessage(), ex);
        }
    }

    @PluginMethod
    public void createAppFolder(PluginCall call) {
        String folder = call.getString("folder", "");
        String name = call.getString("name", "").trim();
        if (name.isEmpty()) {
            call.reject("Folder name is required.");
            return;
        }
        try {
            String rel = (folder == null || folder.isEmpty()) ? name : folder + "/" + name;
            File target = resolveSafeAppTarget(rel);
            boolean created = target.exists() || target.mkdirs();
            JSObject ret = new JSObject();
            ret.put("ok", created);
            call.resolve(ret);
        } catch (Exception ex) {
            call.reject("Create folder failed: " + ex.getMessage(), ex);
        }
    }

    @PluginMethod
    public void renameAppEntry(PluginCall call) {
        String relPath = call.getString("path", "");
        String newName = call.getString("newName", "").trim();
        if (relPath.isEmpty() || newName.isEmpty()) {
            call.reject("Path and new name are required.");
            return;
        }
        try {
            File src = resolveSafeAppTarget(relPath);
            File dst = new File(src.getParentFile(), newName.replaceAll("[\\\\/:*?\"<>|]", "_"));
            boolean ok = src.renameTo(dst);
            JSObject ret = new JSObject();
            ret.put("ok", ok);
            call.resolve(ret);
        } catch (Exception ex) {
            call.reject("Rename failed: " + ex.getMessage(), ex);
        }
    }

    @PluginMethod
    public void deleteAppEntry(PluginCall call) {
        String relPath = call.getString("path", "");
        if (relPath.isEmpty()) {
            call.reject("Path is required.");
            return;
        }
        try {
            File target = resolveSafeAppTarget(relPath);
            boolean ok = deleteRecursive(target);
            JSObject ret = new JSObject();
            ret.put("ok", ok);
            call.resolve(ret);
        } catch (Exception ex) {
            call.reject("Delete failed: " + ex.getMessage(), ex);
        }
    }

    @PluginMethod
    public void saveAppFile(PluginCall call) {
        String folder = call.getString("folder", "Imported");
        String name = call.getString("name", "file.bin");
        String b64 = call.getString("base64", "");
        try {
            byte[] bytes = Base64.decode(b64, Base64.DEFAULT);
            String safeName = name.replaceAll("[\\\\/:*?\"<>|]", "_");
            String rel = (folder == null || folder.isEmpty()) ? safeName : folder + "/" + safeName;
            File outFile = resolveSafeAppTarget(rel);
            if (outFile.getParentFile() != null && !outFile.getParentFile().exists()) {
                outFile.getParentFile().mkdirs();
            }
            try (FileOutputStream fos = new FileOutputStream(outFile)) {
                fos.write(bytes);
            }
            JSObject ret = new JSObject();
            ret.put("ok", true);
            ret.put("path", rel);
            ret.put("size", outFile.length());
            call.resolve(ret);
        } catch (Exception ex) {
            call.reject("Save app file failed: " + ex.getMessage(), ex);
        }
    }

    @PluginMethod
    public void openAppFile(PluginCall call) {
        String relPath = call.getString("path", "");
        String mimeType = call.getString("mimeType", "*/*");
        try {
            File target = resolveSafeAppTarget(relPath);
            if (!target.exists()) {
                call.reject("File not found.");
                return;
            }
            Uri uri = FileProvider.getUriForFile(getContext(), getContext().getPackageName() + ".fileprovider", target);
            Intent intent = new Intent(Intent.ACTION_VIEW);
            intent.setDataAndType(uri, mimeType);
            intent.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION | Intent.FLAG_ACTIVITY_NEW_TASK);
            getContext().startActivity(intent);
            call.resolve(new JSObject().put("ok", true));
        } catch (Exception ex) {
            call.reject("No installed app can open this file: " + ex.getMessage(), ex);
        }
    }

    @PluginMethod
    public void pickDeviceFolder(PluginCall call) {
        Intent intent = new Intent(Intent.ACTION_OPEN_DOCUMENT_TREE);
        intent.addFlags(
            Intent.FLAG_GRANT_READ_URI_PERMISSION |
            Intent.FLAG_GRANT_WRITE_URI_PERMISSION |
            Intent.FLAG_GRANT_PERSISTABLE_URI_PERMISSION
        );
        startActivityForResult(call, intent, "handlePickFolderResult");
    }

    @ActivityCallback
    private void handlePickFolderResult(PluginCall call, ActivityResult result) {
        if (call == null) return;
        if (result.getResultCode() != Activity.RESULT_OK || result.getData() == null || result.getData().getData() == null) {
            call.resolve(new JSObject().put("cancelled", true));
            return;
        }
        Uri treeUri = result.getData().getData();
        try {
            int flags = result.getData().getFlags()
                & (Intent.FLAG_GRANT_READ_URI_PERMISSION | Intent.FLAG_GRANT_WRITE_URI_PERMISSION);
            getContext().getContentResolver().takePersistableUriPermission(treeUri, flags);
        } catch (Throwable ignored) {
            // Some providers do not persist grants; transient grant still works
        }
        JSObject ret = new JSObject();
        ret.put("cancelled", false);
        ret.put("treeUri", treeUri.toString());
        call.resolve(ret);
    }

    @PluginMethod
    public void listDeviceTree(PluginCall call) {
        String treeUriStr = call.getString("treeUri", "");
        String parentDocId = call.getString("docId", "");
        if (treeUriStr.isEmpty()) {
            call.reject("treeUri is required.");
            return;
        }
        try {
            Uri treeUri = Uri.parse(treeUriStr);
            String docId = parentDocId.isEmpty() ? DocumentsContract.getTreeDocumentId(treeUri) : parentDocId;
            Uri childrenUri = DocumentsContract.buildChildDocumentsUriUsingTree(treeUri, docId);
            JSArray entries = new JSArray();
            String[] cols = new String[] {
                DocumentsContract.Document.COLUMN_DOCUMENT_ID,
                DocumentsContract.Document.COLUMN_DISPLAY_NAME,
                DocumentsContract.Document.COLUMN_MIME_TYPE,
                DocumentsContract.Document.COLUMN_SIZE,
                DocumentsContract.Document.COLUMN_LAST_MODIFIED,
            };
            try (Cursor c = getContext().getContentResolver().query(childrenUri, cols, null, null, null)) {
                if (c != null) {
                    while (c.moveToNext()) {
                        String childId = c.getString(0);
                        String name = c.getString(1);
                        String mime = c.getString(2);
                        long size = c.getLong(3);
                        long modified = c.getLong(4);
                        Uri childUri = DocumentsContract.buildDocumentUriUsingTree(treeUri, childId);

                        JSObject obj = new JSObject();
                        obj.put("docId", childId);
                        obj.put("uri", childUri.toString());
                        obj.put("name", name != null ? name : "Unnamed");
                        obj.put("mimeType", mime != null ? mime : "application/octet-stream");
                        obj.put("isDirectory", DocumentsContract.Document.MIME_TYPE_DIR.equals(mime));
                        obj.put("size", size);
                        obj.put("modifiedAt", modified);
                        entries.put(obj);
                    }
                }
            }
            JSObject ret = new JSObject();
            ret.put("entries", entries);
            ret.put("docId", docId);
            call.resolve(ret);
        } catch (Exception ex) {
            call.reject("Unable to browse phone folder: " + ex.getMessage(), ex);
        }
    }

    @PluginMethod
    public void importDeviceUriToApp(PluginCall call) {
        String uriStr = call.getString("uri", "");
        String name = call.getString("name", "imported-file");
        String targetFolder = call.getString("targetFolder", "Imported");
        if (uriStr.isEmpty()) {
            call.reject("Source URI is required.");
            return;
        }
        try {
            Uri uri = Uri.parse(uriStr);
            String safeName = name.replaceAll("[\\\\/:*?\"<>|]", "_");
            File outFile = resolveSafeAppTarget(targetFolder + "/" + safeName);
            try (InputStream in = getContext().getContentResolver().openInputStream(uri);
                 FileOutputStream out = new FileOutputStream(outFile)) {
                if (in == null) {
                    call.reject("Unable to read source file.");
                    return;
                }
                byte[] buf = new byte[32768];
                int read;
                while ((read = in.read(buf)) != -1) {
                    out.write(buf, 0, read);
                }
            }
            call.resolve(new JSObject().put("ok", true).put("path", targetFolder + "/" + safeName));
        } catch (Exception ex) {
            call.reject("Import failed: " + ex.getMessage(), ex);
        }
    }

    @PluginMethod
    public void deleteDeviceUri(PluginCall call) {
        String uriStr = call.getString("uri", "");
        if (uriStr.isEmpty()) {
            call.reject("URI is required.");
            return;
        }
        try {
            boolean ok = DocumentsContract.deleteDocument(getContext().getContentResolver(), Uri.parse(uriStr));
            call.resolve(new JSObject().put("ok", ok));
        } catch (Exception ex) {
            call.reject("Delete failed: " + ex.getMessage(), ex);
        }
    }

    @PluginMethod
    public void listMediaDownloads(PluginCall call) {
        JSArray entries = new JSArray();
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
            Uri uri = MediaStore.Downloads.EXTERNAL_CONTENT_URI;
            String[] cols = new String[] {
                MediaStore.Downloads._ID,
                MediaStore.Downloads.DISPLAY_NAME,
                MediaStore.Downloads.MIME_TYPE,
                MediaStore.Downloads.SIZE,
                MediaStore.Downloads.DATE_MODIFIED,
            };
            try (Cursor c = getContext().getContentResolver().query(uri, cols, null, null, MediaStore.Downloads.DATE_MODIFIED + " DESC")) {
                if (c != null) {
                    int count = 0;
                    while (c.moveToNext() && count < 60) {
                        count++;
                        long id = c.getLong(0);
                        JSObject obj = new JSObject();
                        obj.put("uri", Uri.withAppendedPath(uri, String.valueOf(id)).toString());
                        obj.put("name", c.getString(1));
                        obj.put("mimeType", c.getString(2));
                        obj.put("size", c.getLong(3));
                        obj.put("modifiedAt", c.getLong(4) * 1000L);
                        obj.put("isDirectory", false);
                        entries.put(obj);
                    }
                }
            } catch (Throwable ignored) {
                // Scoped storage returns app-created downloads safely
            }
        }
        call.resolve(new JSObject().put("entries", entries).put("publicDir", Environment.DIRECTORY_DOWNLOADS));
    }

    @PluginMethod
    public void getStorageStats(PluginCall call) {
        try {
            File dataDir = Environment.getDataDirectory();
            StatFs stat = new StatFs(dataDir.getPath());
            long totalBytes = stat.getTotalBytes();
            long freeBytes = stat.getAvailableBytes();
            long usedBytes = Math.max(0L, totalBytes - freeBytes);
            JSObject ret = new JSObject();
            ret.put("totalBytes", totalBytes);
            ret.put("freeBytes", freeBytes);
            ret.put("usedBytes", usedBytes);
            ret.put("appRootPath", getAppRootDir().getAbsolutePath());
            call.resolve(ret);
        } catch (Exception ex) {
            call.reject("Unable to read device storage metrics: " + ex.getMessage(), ex);
        }
    }

    @PluginMethod
    public void listMediaCategory(PluginCall call) {
        String category = call.getString("category", "recent");
        JSArray entries = new JSArray();
        Uri collection;
        String selection = null;
        String[] selectionArgs = null;

        if ("images".equals(category)) {
            collection = MediaStore.Images.Media.EXTERNAL_CONTENT_URI;
        } else if ("videos".equals(category)) {
            collection = MediaStore.Video.Media.EXTERNAL_CONTENT_URI;
        } else if ("audio".equals(category)) {
            collection = MediaStore.Audio.Media.EXTERNAL_CONTENT_URI;
        } else if ("downloads".equals(category) && Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
            collection = MediaStore.Downloads.EXTERNAL_CONTENT_URI;
        } else {
            collection = MediaStore.Files.getContentUri("external");
            if ("documents".equals(category)) {
                selection = MediaStore.Files.FileColumns.MIME_TYPE + " IN (?,?,?,?,?)";
                selectionArgs = new String[] {
                    "application/pdf",
                    "text/plain",
                    "application/json",
                    "text/csv",
                    "application/vnd.openxmlformats-officedocument.wordprocessingml.document"
                };
            } else if ("archives".equals(category)) {
                selection = MediaStore.Files.FileColumns.MIME_TYPE + " IN (?,?)";
                selectionArgs = new String[] { "application/zip", "application/x-zip-compressed" };
            }
        }

        String[] cols = new String[] {
            MediaStore.MediaColumns._ID,
            MediaStore.MediaColumns.DISPLAY_NAME,
            MediaStore.MediaColumns.MIME_TYPE,
            MediaStore.MediaColumns.SIZE,
            MediaStore.MediaColumns.DATE_MODIFIED,
        };
        try (Cursor c = getContext().getContentResolver().query(
            collection,
            cols,
            selection,
            selectionArgs,
            MediaStore.MediaColumns.DATE_MODIFIED + " DESC"
        )) {
            if (c != null) {
                int count = 0;
                while (c.moveToNext() && count < 80) {
                    count++;
                    long id = c.getLong(0);
                    String name = c.getString(1);
                    if (name == null) continue;
                    JSObject obj = new JSObject();
                    obj.put("uri", Uri.withAppendedPath(collection, String.valueOf(id)).toString());
                    obj.put("name", name);
                    obj.put("mimeType", c.getString(2));
                    obj.put("size", c.getLong(3));
                    obj.put("modifiedAt", c.getLong(4) * 1000L);
                    obj.put("isDirectory", false);
                    entries.put(obj);
                }
            }
        } catch (Throwable ignored) {
            // Respect scoped storage boundaries cleanly
        }
        call.resolve(new JSObject().put("entries", entries).put("category", category));
    }

    @PluginMethod
    public void copyAppEntry(PluginCall call) {
        String sourcePath = call.getString("sourcePath", "");
        String targetFolder = call.getString("targetFolder", "");
        if (sourcePath.isEmpty()) {
            call.reject("Source path required.");
            return;
        }
        try {
            File src = resolveSafeAppTarget(sourcePath);
            if (!src.exists() || src.isDirectory()) {
                call.reject("Source file not found.");
                return;
            }
            String rel = targetFolder.isEmpty() ? ("copy-" + src.getName()) : (targetFolder + "/" + src.getName());
            File dst = resolveSafeAppTarget(rel);
            try (FileInputStream in = new FileInputStream(src); FileOutputStream out = new FileOutputStream(dst)) {
                byte[] buf = new byte[32768];
                int r;
                while ((r = in.read(buf)) != -1) out.write(buf, 0, r);
            }
            call.resolve(new JSObject().put("ok", true).put("path", rel));
        } catch (Exception ex) {
            call.reject("Copy failed: " + ex.getMessage(), ex);
        }
    }

    @PluginMethod
    public void moveAppEntry(PluginCall call) {
        String sourcePath = call.getString("sourcePath", "");
        String targetFolder = call.getString("targetFolder", "");
        if (sourcePath.isEmpty()) {
            call.reject("Source path required.");
            return;
        }
        try {
            File src = resolveSafeAppTarget(sourcePath);
            if (!src.exists()) {
                call.reject("Source not found.");
                return;
            }
            String rel = targetFolder.isEmpty() ? src.getName() : (targetFolder + "/" + src.getName());
            File dst = resolveSafeAppTarget(rel);
            boolean ok = src.renameTo(dst);
            call.resolve(new JSObject().put("ok", ok).put("path", rel));
        } catch (Exception ex) {
            call.reject("Move failed: " + ex.getMessage(), ex);
        }
    }

    @PluginMethod
    public void shareAppFile(PluginCall call) {
        String relPath = call.getString("path", "");
        String mimeType = call.getString("mimeType", "*/*");
        try {
            File target = resolveSafeAppTarget(relPath);
            if (!target.exists() || target.isDirectory()) {
                call.reject("File not found.");
                return;
            }
            Uri contentUri = FileProvider.getUriForFile(
                getContext(),
                getContext().getPackageName() + ".fileprovider",
                target
            );
            Intent share = new Intent(Intent.ACTION_SEND);
            share.setType(mimeType);
            share.putExtra(Intent.EXTRA_STREAM, contentUri);
            share.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION | Intent.FLAG_ACTIVITY_NEW_TASK);
            Intent chooser = Intent.createChooser(share, "Share " + target.getName());
            chooser.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            getContext().startActivity(chooser);
            call.resolve(new JSObject().put("ok", true));
        } catch (Exception ex) {
            call.reject("Share failed: " + ex.getMessage(), ex);
        }
    }

    @PluginMethod
    public void readAppFileBase64(PluginCall call) {
        String relPath = call.getString("path", "");
        try {
            File target = resolveSafeAppTarget(relPath);
            if (!target.exists() || target.isDirectory()) {
                call.reject("File not found.");
                return;
            }
            if (target.length() > 12 * 1024 * 1024) {
                call.reject("File exceeds 12 MB preview limit.");
                return;
            }
            byte[] data = new byte[(int) target.length()];
            try (FileInputStream in = new FileInputStream(target)) {
                int offset = 0;
                while (offset < data.length) {
                    int n = in.read(data, offset, data.length - offset);
                    if (n < 0) break;
                    offset += n;
                }
            }
            String b64 = Base64.encodeToString(data, Base64.NO_WRAP);
            call.resolve(new JSObject().put("base64", b64).put("size", target.length()));
        } catch (Exception ex) {
            call.reject("Unable to read file: " + ex.getMessage(), ex);
        }
    }

    private static boolean deleteRecursive(File target) {
        if (target.isDirectory()) {
            File[] children = target.listFiles();
            if (children != null) {
                for (File child : children) {
                    deleteRecursive(child);
                }
            }
        }
        return target.delete();
    }
}
