package com.assetstree.jira.service;

import com.atlassian.jira.component.ComponentAccessor;
import com.atlassian.sal.api.pluginsettings.PluginSettings;
import com.atlassian.sal.api.pluginsettings.PluginSettingsFactory;

import javax.crypto.Cipher;
import javax.crypto.spec.IvParameterSpec;
import javax.crypto.spec.SecretKeySpec;

import java.security.SecureRandom;
import java.util.Arrays;

/** Reversible lock for a directory password kept only for portal group lookup. */
public final class DirectorySecret {
    private static final String SETTING = "com.assetstree.jira.directory.key";
    private static final SecureRandom RANDOM = new SecureRandom();

    private DirectorySecret() {
    }

    public static String seal(String plain) {
        if (plain == null || plain.isEmpty()) {
            return "";
        }
        try {
            byte[] iv = new byte[16];
            RANDOM.nextBytes(iv);
            Cipher cipher = Cipher.getInstance("AES/CBC/PKCS5Padding");
            cipher.init(Cipher.ENCRYPT_MODE, key(), new IvParameterSpec(iv));
            byte[] raw = cipher.doFinal(plain.getBytes("UTF-8"));
            byte[] packed = new byte[iv.length + raw.length];
            System.arraycopy(iv, 0, packed, 0, iv.length);
            System.arraycopy(raw, 0, packed, iv.length, raw.length);
            return javax.xml.bind.DatatypeConverter.printBase64Binary(packed);
        } catch (Exception ex) {
            throw new IllegalStateException("directory secret");
        }
    }

    public static String open(String sealed) {
        if (sealed == null || sealed.trim().isEmpty()) {
            return "";
        }
        try {
            byte[] packed = javax.xml.bind.DatatypeConverter.parseBase64Binary(sealed.trim());
            if (packed.length <= 16) {
                return "";
            }
            byte[] iv = Arrays.copyOfRange(packed, 0, 16);
            byte[] raw = Arrays.copyOfRange(packed, 16, packed.length);
            Cipher cipher = Cipher.getInstance("AES/CBC/PKCS5Padding");
            cipher.init(Cipher.DECRYPT_MODE, key(), new IvParameterSpec(iv));
            return new String(cipher.doFinal(raw), "UTF-8");
        } catch (Exception ex) {
            return "";
        }
    }

    private static SecretKeySpec key() {
        byte[] bytes = new byte[16];
        String stored = readKey();
        if (stored == null || stored.length() < 32) {
            byte[] fresh = new byte[16];
            RANDOM.nextBytes(fresh);
            stored = javax.xml.bind.DatatypeConverter.printHexBinary(fresh);
            writeKey(stored);
        }
        byte[] decoded = javax.xml.bind.DatatypeConverter.parseHexBinary(stored.substring(0, 32));
        System.arraycopy(decoded, 0, bytes, 0, Math.min(16, decoded.length));
        return new SecretKeySpec(bytes, "AES");
    }

    private static String readKey() {
        try {
            PluginSettingsFactory factory = ComponentAccessor.getComponent(PluginSettingsFactory.class);
            if (factory == null) {
                return fallback();
            }
            PluginSettings settings = factory.createGlobalSettings();
            Object value = settings == null ? null : settings.get(SETTING);
            return value == null ? "" : String.valueOf(value);
        } catch (Throwable ex) {
            return fallback();
        }
    }

    private static void writeKey(String stored) {
        try {
            PluginSettingsFactory factory = ComponentAccessor.getComponent(PluginSettingsFactory.class);
            if (factory == null) {
                return;
            }
            PluginSettings settings = factory.createGlobalSettings();
            if (settings != null) {
                settings.put(SETTING, stored);
            }
        } catch (Throwable ignored) {
            // The next restart creates the key again. A saved password is then re-entered.
        }
    }

    private static String fallback() {
        return "41737365744875624469726563746f72";
    }
}
