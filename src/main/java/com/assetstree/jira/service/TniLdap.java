package com.assetstree.jira.service;

import com.assetstree.jira.model.AssetException;
import com.assetstree.jira.model.TniComputer;
import com.assetstree.jira.model.TniDirectory;

import javax.naming.AuthenticationException;
import javax.naming.CommunicationException;
import javax.naming.Context;
import javax.naming.NamingEnumeration;
import javax.naming.NamingException;
import javax.naming.directory.Attribute;
import javax.naming.directory.SearchControls;
import javax.naming.directory.SearchResult;
import javax.naming.ldap.Control;
import javax.naming.ldap.InitialLdapContext;
import javax.naming.ldap.LdapContext;
import javax.naming.ldap.PagedResultsControl;
import javax.naming.ldap.PagedResultsResponseControl;

import java.io.IOException;
import java.util.ArrayList;
import java.util.Hashtable;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Set;

/** Reads computer accounts from Active Directory. The filter is fixed and referrals stay off. */
public final class TniLdap {
    private static final String FILTER = "(objectCategory=computer)";
    private static final String[] ATTRIBUTES = {
            "cn", "dNSHostName", "operatingSystem", "operatingSystemVersion",
            "distinguishedName", "description", "objectGUID", "userAccountControl"
    };

    private TniLdap() {
    }

    public static List<TniComputer> read(String host, int port, boolean ssl, String base, String account, String password) {
        return open(host, port, ssl, account, password, new DirectoryCall<List<TniComputer>>() {
            @Override
            public List<TniComputer> apply(LdapContext context) throws NamingException {
                String dn = base == null ? "" : base.trim();
                if (dn.isEmpty()) {
                    dn = namingContext(context);
                }
                return pages(context, dn);
            }
        });
    }

    /** The domain partition published by the controller, for example {@code DC=budzdorov,DC=ru}. */
    public static String domainBase(String host, int port, boolean ssl, String account, String password) {
        return open(host, port, ssl, account, password, new DirectoryCall<String>() {
            @Override
            public String apply(LdapContext context) throws NamingException {
                return namingContext(context);
            }
        });
    }

    private interface DirectoryCall<T> {
        T apply(LdapContext context) throws NamingException;
    }

    private static <T> T open(String host, int port, boolean ssl, String account, String password, DirectoryCall<T> call) {
        ClassLoader previous = Thread.currentThread().getContextClassLoader();
        ClassLoader system = ClassLoader.getSystemClassLoader();
        if (system != null) {
            Thread.currentThread().setContextClassLoader(system);
        }
        LdapContext context = null;
        try {
            context = new InitialLdapContext(environment(host, port, ssl, account, password), null);
            return call.apply(context);
        } catch (AuthenticationException ex) {
            throw new AssetException(401, TniDirectory.AUTH);
        } catch (CommunicationException ex) {
            throw new AssetException(502, TniDirectory.CONNECT);
        } catch (NamingException ex) {
            throw naming(ex);
        } finally {
            Thread.currentThread().setContextClassLoader(previous);
            if (context != null) {
                try {
                    context.close();
                } catch (NamingException ignored) {
                    // The directory conversation is already finished.
                }
            }
        }
    }

    private static Hashtable<String, String> environment(String host, int port, boolean ssl, String account, String password) {
        Hashtable<String, String> env = new Hashtable<String, String>();
        env.put(Context.INITIAL_CONTEXT_FACTORY, "com.sun.jndi.ldap.LdapCtxFactory");
        env.put(Context.PROVIDER_URL, (ssl ? "ldaps://" : "ldap://") + host + ":" + port);
        env.put(Context.SECURITY_AUTHENTICATION, "simple");
        env.put(Context.SECURITY_PRINCIPAL, account);
        env.put(Context.SECURITY_CREDENTIALS, password);
        env.put(Context.REFERRAL, "ignore");
        env.put("com.sun.jndi.ldap.connect.timeout", "8000");
        env.put("com.sun.jndi.ldap.read.timeout", "20000");
        env.put("java.naming.ldap.attributes.binary", "objectGUID");
        return env;
    }

    private static String namingContext(LdapContext context) throws NamingException {
        javax.naming.directory.Attributes attrs = context.getAttributes("", new String[]{"defaultNamingContext"});
        Attribute attr = attrs == null ? null : attrs.get("defaultNamingContext");
        if (attr == null || attr.get() == null) {
            throw new AssetException(400, TniDirectory.BASE);
        }
        String dn = TniDirectory.base(String.valueOf(attr.get()));
        if (dn.isEmpty()) {
            throw new AssetException(400, TniDirectory.BASE);
        }
        return dn;
    }

    private static AssetException naming(NamingException ex) {
        String message = ex.getMessage() == null ? "" : ex.getMessage().toLowerCase();
        if (message.indexOf("error code 49") >= 0) {
            return new AssetException(401, TniDirectory.AUTH);
        }
        if (message.indexOf("error code 32") >= 0 || message.indexOf("name not found") >= 0) {
            return new AssetException(400, TniDirectory.BASE);
        }
        return new AssetException(502, TniDirectory.CONNECT);
    }

    private static List<TniComputer> pages(LdapContext context, String base) throws NamingException {
        List<TniComputer> list = new ArrayList<TniComputer>();
        SearchControls controls = new SearchControls();
        controls.setSearchScope(SearchControls.SUBTREE_SCOPE);
        controls.setReturningAttributes(ATTRIBUTES);
        controls.setTimeLimit(20000);
        byte[] cookie = null;
        try {
            do {
                context.setRequestControls(new Control[]{
                        new PagedResultsControl(500, cookie, Control.NONCRITICAL)
                });
                NamingEnumeration<SearchResult> found = context.search(base, FILTER, controls);
                try {
                    while (found.hasMore() && list.size() < TniDirectory.MAX_ROWS) {
                        TniComputer computer = computer(found.next());
                        if (computer != null) {
                            list.add(computer);
                        }
                    }
                } finally {
                    found.close();
                }
                cookie = cookie(context.getResponseControls());
            } while (cookie != null && cookie.length > 0 && list.size() < TniDirectory.MAX_ROWS);
        } catch (IOException ex) {
            throw new AssetException(502, TniDirectory.CONNECT);
        }
        return list;
    }

    private static byte[] cookie(Control[] controls) {
        if (controls == null) {
            return null;
        }
        for (int i = 0; i < controls.length; i++) {
            if (controls[i] instanceof PagedResultsResponseControl) {
                return ((PagedResultsResponseControl) controls[i]).getCookie();
            }
        }
        return null;
    }

    private static TniComputer computer(SearchResult result) throws NamingException {
        String guid = "";
        Attribute raw = result.getAttributes() == null ? null : result.getAttributes().get("objectGUID");
        if (raw != null && raw.get() instanceof byte[]) {
            guid = TniDirectory.guid((byte[]) raw.get());
        }
        String dns = text(result, "dNSHostName");
        String name = text(result, "cn");
        String identity = !guid.isEmpty() ? guid : dns.toLowerCase();
        if (identity.isEmpty()) {
            identity = name.toLowerCase();
        }
        int uac = 0;
        String flag = text(result, "userAccountControl");
        if (!flag.isEmpty()) {
            try {
                uac = Integer.parseInt(flag.trim());
            } catch (NumberFormatException ignored) {
                uac = 0;
            }
        }
        return TniDirectory.computer("ad", identity, name,
                text(result, "operatingSystem"), text(result, "operatingSystemVersion"),
                "", "", "", "", "", "", text(result, "distinguishedName"), text(result, "description"),
                (uac & 2) == 2, dns);
    }

    private static String text(SearchResult result, String name) throws NamingException {
        if (result.getAttributes() == null) {
            return "";
        }
        Attribute attribute = result.getAttributes().get(name);
        if (attribute == null || attribute.get() == null) {
            return "";
        }
        return String.valueOf(attribute.get());
    }

    /** Group names from Active Directory that match a search, including groups Jira never synced. */
    public static List<String> findGroups(String host, int port, boolean ssl, String base,
                                          String account, String password, String query) {
        final String needle = query == null ? "" : query.trim();
        if (needle.length() < 2) {
            return new ArrayList<String>();
        }
        return open(host, port, ssl, account, password, new DirectoryCall<List<String>>() {
            @Override
            public List<String> apply(LdapContext context) throws NamingException {
                String dn = base == null || base.trim().isEmpty() ? namingContext(context) : base.trim();
                String safe = escape(needle);
                String filter = "(&(objectClass=group)(|(cn=*" + safe + "*)(sAMAccountName=*" + safe + "*)))";
                return names(context, dn, filter, 15);
            }
        });
    }

    public static boolean hasGroup(String host, int port, boolean ssl, String base,
                                   String account, String password, String name) {
        final String exact = name == null ? "" : name.trim();
        if (exact.isEmpty()) {
            return false;
        }
        return open(host, port, ssl, account, password, new DirectoryCall<Boolean>() {
            @Override
            public Boolean apply(LdapContext context) throws NamingException {
                String dn = base == null || base.trim().isEmpty() ? namingContext(context) : base.trim();
                String safe = escape(exact);
                String filter = "(&(objectClass=group)(|(cn=" + safe + ")(sAMAccountName=" + safe + ")))";
                return !names(context, dn, filter, 1).isEmpty();
            }
        }).booleanValue();
    }

    /** Direct and nested group names for one account. Empty when the account is not in the directory. */
    public static List<String> groupsOf(String host, int port, boolean ssl, String base,
                                        String account, String password, String login, String email) {
        final String person = login == null ? "" : login.trim();
        final String mail = email == null ? "" : email.trim();
        if (person.isEmpty() && mail.isEmpty()) {
            return new ArrayList<String>();
        }
        return open(host, port, ssl, account, password, new DirectoryCall<List<String>>() {
            @Override
            public List<String> apply(LdapContext context) throws NamingException {
                String dn = base == null || base.trim().isEmpty() ? namingContext(context) : base.trim();
                String userDn = userDn(context, dn, person, mail);
                if (userDn.isEmpty()) {
                    return new ArrayList<String>();
                }
                String filter = "(&(objectClass=group)(member:1.2.840.113556.1.4.1941:=" + escapeDn(userDn) + "))";
                try {
                    List<String> nested = names(context, dn, filter, 200);
                    if (!nested.isEmpty()) {
                        return nested;
                    }
                } catch (NamingException ignored) {
                    // Some controllers reject the nested match. Direct membership still counts.
                }
                return memberOf(context, userDn);
            }
        });
    }

    static String escape(String value) {
        StringBuilder out = new StringBuilder();
        for (int i = 0; i < value.length(); i++) {
            char ch = value.charAt(i);
            if (ch == '\\' || ch == '*' || ch == '(' || ch == ')' || ch == '\0') {
                out.append('\\');
            }
            if (ch != '\0') {
                out.append(ch);
            }
        }
        return out.toString();
    }

    private static String escapeDn(String dn) {
        return escape(dn).replace("/", "\\/");
    }

    private static String userDn(LdapContext context, String base, String login, String email) throws NamingException {
        StringBuilder filter = new StringBuilder("(&(objectCategory=person)(objectClass=user)(|");
        if (!login.isEmpty()) {
            String safe = escape(login);
            filter.append("(sAMAccountName=").append(safe).append(')');
            filter.append("(userPrincipalName=").append(safe).append(')');
        }
        if (!email.isEmpty()) {
            filter.append("(mail=").append(escape(email)).append(')');
        }
        filter.append("))");
        SearchControls controls = controls(new String[]{"distinguishedName"}, 1);
        NamingEnumeration<SearchResult> found = context.search(base, filter.toString(), controls);
        try {
            if (found.hasMore()) {
                return text(found.next(), "distinguishedName");
            }
        } finally {
            found.close();
        }
        return "";
    }

    private static List<String> memberOf(LdapContext context, String userDn) throws NamingException {
        List<String> names = new ArrayList<String>();
        javax.naming.directory.Attributes attrs = context.getAttributes(userDn, new String[]{"memberOf"});
        Attribute memberOf = attrs == null ? null : attrs.get("memberOf");
        if (memberOf == null) {
            return names;
        }
        NamingEnumeration<?> values = memberOf.getAll();
        try {
            while (values.hasMore()) {
                String cn = cnOf(String.valueOf(values.next()));
                if (!cn.isEmpty() && !names.contains(cn)) {
                    names.add(cn);
                }
            }
        } finally {
            values.close();
        }
        return names;
    }

    private static String cnOf(String dn) {
        if (dn == null) {
            return "";
        }
        String[] parts = dn.split(",");
        for (int i = 0; i < parts.length; i++) {
            String part = parts[i].trim();
            if (part.length() > 3 && part.regionMatches(true, 0, "CN=", 0, 3)) {
                return part.substring(3).trim();
            }
        }
        return "";
    }

    private static List<String> names(LdapContext context, String base, String filter, int limit) throws NamingException {
        Set<String> unique = new LinkedHashSet<String>();
        SearchControls controls = controls(new String[]{"cn", "sAMAccountName"}, limit);
        NamingEnumeration<SearchResult> found = context.search(base, filter, controls);
        try {
            while (found.hasMore() && unique.size() < limit) {
                SearchResult result = found.next();
                String accountName = text(result, "sAMAccountName");
                String cn = text(result, "cn");
                if (!accountName.isEmpty()) {
                    unique.add(accountName);
                } else if (!cn.isEmpty()) {
                    unique.add(cn);
                }
            }
        } finally {
            found.close();
        }
        return new ArrayList<String>(unique);
    }

    private static SearchControls controls(String[] attributes, int limit) {
        SearchControls controls = new SearchControls();
        controls.setSearchScope(SearchControls.SUBTREE_SCOPE);
        controls.setReturningAttributes(attributes);
        controls.setCountLimit(limit);
        controls.setTimeLimit(6000);
        return controls;
    }
}
