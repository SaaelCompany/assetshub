package com.assetstree.jira.service;

import com.assetstree.jira.model.AssetValidator;

import java.util.Locale;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/** Keeps the small set of tags the comment editor writes. Everything else is dropped. */
public final class CommentHtml {
    private static final Pattern BLOCK = Pattern.compile("(?is)<\\s*(script|style)[^>]*>.*?<\\s*/\\s*\\1\\s*>");
    private static final Pattern COMMENT = Pattern.compile("(?is)<!--.*?-->");
    private static final Pattern TAG = Pattern.compile("(?is)<\\s*(/?)\\s*([a-z0-9]+)([^>]*)>");
    private static final Pattern HREF = Pattern.compile("(?i)href\\s*=\\s*(?:\"([^\"]*)\"|'([^']*)'|([^\\s>]+))");
    private static final Pattern SRC = Pattern.compile("(?i)src\\s*=\\s*(?:\"([^\"]*)\"|'([^']*)'|([^\\s>]+))");
    private static final Pattern STYLE_COLOR = Pattern.compile(
            "(?i)color\\s*:\\s*(#[0-9a-f]{3,8}|rgb\\(\\s*\\d{1,3}\\s*,\\s*\\d{1,3}\\s*,\\s*\\d{1,3}\\s*\\))");
    private static final Pattern STYLE_FONT = Pattern.compile(
            "(?i)font-family\\s*:\\s*([\"']?)([a-z0-9\\-\\s,]+)(\\1)");

    private CommentHtml() {
    }

    public static String clean(String raw) {
        if (raw == null) {
            return "";
        }
        String text = raw.replace("\u0000", "").trim();
        if (text.isEmpty() || text.indexOf('<') < 0) {
            return clip(text);
        }
        text = BLOCK.matcher(text).replaceAll("");
        text = COMMENT.matcher(text).replaceAll("");
        Matcher matcher = TAG.matcher(text);
        StringBuffer out = new StringBuffer();
        while (matcher.find()) {
            String slash = matcher.group(1);
            String name = matcher.group(2).toLowerCase(Locale.ROOT);
            String attrs = matcher.group(3) == null ? "" : matcher.group(3);
            String replacement = "";
            if ("br".equals(name)) {
                replacement = "<br>";
            } else if (allowed(name)) {
                if (slash != null && slash.length() > 0) {
                    replacement = "</" + name + ">";
                } else if ("a".equals(name)) {
                    String href = href(attrs);
                    replacement = href.isEmpty() ? "" : "<a href=\"" + href + "\">";
                } else if ("img".equals(name)) {
                    String src = src(attrs);
                    replacement = src.isEmpty() ? "" : "<img src=\"" + src + "\">";
                } else if ("span".equals(name)) {
                    String style = spanStyle(attrs);
                    replacement = style.isEmpty() ? "" : "<span style=\"" + style + "\">";
                } else {
                    replacement = "<" + name + ">";
                }
            }
            matcher.appendReplacement(out, Matcher.quoteReplacement(replacement));
        }
        matcher.appendTail(out);
        return clip(out.toString().trim());
    }

    private static boolean allowed(String name) {
        return "p".equals(name) || "h2".equals(name) || "h3".equals(name) || "strong".equals(name)
                || "b".equals(name) || "em".equals(name) || "i".equals(name) || "u".equals(name)
                || "ul".equals(name) || "ol".equals(name) || "li".equals(name) || "a".equals(name)
                || "span".equals(name) || "table".equals(name) || "thead".equals(name)
                || "tbody".equals(name) || "tr".equals(name) || "th".equals(name) || "td".equals(name)
                || "img".equals(name);
    }

    private static String spanStyle(String attrs) {
        StringBuilder style = new StringBuilder();
        Matcher color = STYLE_COLOR.matcher(attrs);
        if (color.find()) {
            style.append("color:").append(color.group(1).replace(" ", "")).append(';');
        }
        Matcher font = STYLE_FONT.matcher(attrs);
        if (font.find()) {
            String family = font.group(2).trim().toLowerCase(Locale.ROOT);
            if (safeFont(family)) {
                style.append("font-family:").append(family).append(';');
            }
        }
        return style.toString();
    }

    private static boolean safeFont(String family) {
        return "arial".equals(family) || "helvetica".equals(family) || "georgia".equals(family)
                || "times new roman".equals(family) || "courier new".equals(family)
                || "verdana".equals(family) || "tahoma".equals(family)
                || "segoe ui".equals(family) || "sans-serif".equals(family)
                || "serif".equals(family) || "monospace".equals(family);
    }

    private static String href(String attrs) {
        return safeUrl(attr(HREF, attrs), false);
    }

    private static String src(String attrs) {
        return safeUrl(attr(SRC, attrs), true);
    }

    private static String attr(Pattern pattern, String attrs) {
        Matcher matcher = pattern.matcher(attrs);
        if (!matcher.find()) {
            return "";
        }
        String value = matcher.group(1) != null ? matcher.group(1) : (matcher.group(2) != null ? matcher.group(2) : matcher.group(3));
        return value == null ? "" : value.trim();
    }

    private static String safeUrl(String value, boolean allowAppPaths) {
        if (value == null || value.isEmpty()) {
            return "";
        }
        String decoded = value.replace("&amp;", "&").replace("&quot;", "\"").trim();
        String lower = decoded.toLowerCase(Locale.ROOT);
        boolean ok = lower.startsWith("https://") || lower.startsWith("http://") || lower.startsWith("mailto:");
        if (!ok && allowAppPaths) {
            ok = lower.startsWith("/rest/asset-tree/")
                    || lower.startsWith("/plugins/servlet/asset-tree-file");
        }
        if (!ok || lower.indexOf("javascript:") >= 0 || lower.indexOf("data:") >= 0) {
            return "";
        }
        return decoded.replace("&", "&amp;").replace("\"", "").replace("<", "").replace(">", "");
    }

    private static String clip(String text) {
        if (text.length() <= AssetValidator.MAX_DESCRIPTION) {
            return text;
        }
        return text.substring(0, AssetValidator.MAX_DESCRIPTION);
    }
}
