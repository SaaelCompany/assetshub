package com.assetstree.jira.model;

import com.assetstree.jira.dto.ModuleSetupDto;

import java.util.ArrayList;
import java.util.Arrays;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;

/** Compact storage for {@link ModuleSetupDto}. Unknown keys are ignored. Missing keys keep the defaults. */
public final class ModuleSetup {
    private static final String DEFAULT_KINDS = "to,kts,verify,staff,event,update";
    private static final String DEFAULT_MARKS = "work||172b4d|8|1,night||4338ca|8|2,trip||0f766e|8|1,leave||d97706|0|0,sick||e11d48|0|0";
    private static final int KIND_LIMIT = 24;
    private static final int LABEL_LIMIT = 40;
    private static final List<String> UNITS = Arrays.asList("once", "day", "week", "month", "year");
    private static final List<String> GRIDS = Arrays.asList("8", "12", "16", "24", "32");

    private ModuleSetup() {
    }

    public static ModuleSetupDto read(String stored) {
        Map<String, String> values = split(stored);
        ModuleSetupDto setup = new ModuleSetupDto();
        String kindList = kinds(values.get("kinds"), !"2".equals(values.get("kver")));
        setup.setScheduleKinds(kindList);
        setup.setScheduleUnit(unit(values.get("unit")));
        setup.setScheduleLayer(layer(values.get("layer"), kindList));
        setup.setScheduleNotify(Boolean.valueOf("1".equals(values.get("notify"))));
        setup.setScheduleDueIssue(Boolean.valueOf("1".equals(values.get("dueiss"))));
        setup.setScheduleDueIssueType(DueIssuePolicy.storeType(values.get("dueit")));
        setup.setScheduleDueStatus(DueIssuePolicy.storeStatus(values.get("duest")));
        setup.setScheduleDueKinds(DueIssuePolicy.storeKinds(values.get("duekinds")));
        setup.setMapWidth(Integer.valueOf(FloorBounds.width(number(values.get("mw")))));
        setup.setMapHeight(Integer.valueOf(FloorBounds.height(number(values.get("mh")))));
        setup.setMapGrid(Integer.valueOf(grid(values.get("grid"))));
        setup.setMapSnap(Boolean.valueOf(!"0".equals(values.get("snap"))));
        setup.setReportHidden(hidden(values.get("hidden")));
        setup.setReportCharts(charts(values.get("charts")));
        setup.setReportMail(Boolean.valueOf("1".equals(values.get("rmail"))));
        setup.setReportMailEvery(mailEvery(values.get("revery")));
        setup.setReportMailDay(Integer.valueOf(mailDay(values.get("rday"), setup.getReportMailEvery())));
        setup.setReportMailTo(mailTo(values.get("rto")));
        setup.setReportMailSent(mailSent(values.get("rsent")));
        setup.setReportMailPart(mailPart(values.get("rpart")));
        setup.setReportMailBranch(Boolean.valueOf("1".equals(values.get("rbranch"))));
        setup.setReportIdleStatuses(Downtime.store(values.get("ridle")));
        setup.setReportRequestStatuses(RequestStatuses.store(values.get("rreq")));
        setup.setReportSummary(summaryBoard(values.get("rsum")));
        setup.setLifeApproval(Boolean.valueOf(!"0".equals(values.get("approve"))));
        setup.setLifeApprover(who(values.get("who")));
        setup.setLifePlaces(LifeApprovers.normalize(values.get("lwho")));
        setup.setLifeCurrency(currency(values.get("cur")));
        setup.setLifeMonths(Integer.valueOf(months(values.get("months"))));
        setup.setLifeFold(Boolean.valueOf("1".equals(values.get("fold"))));
        setup.setStaffMarks(staffMarks(values.get("marks")));
        setup.setStaffOrder(staffOrder(values.get("order")));
        setup.setStaffPlaceOrder(staffPlaces(values.get("places")));
        setup.setScheduleBoards(boards(values.get("boards")));
        setup.setScheduleOpen(openBoard(values.get("open"), values.get("layer")));
        setup.setFurniture(furniture(values.get("furn")));
        setup.setGlyphs(glyphs(values.get("syms")));
        setup.setPortalMine(Boolean.valueOf("1".equals(values.get("pmine"))));
        setup.setPortalColumns(normalizePortalColumns(values.get("pcols")));
        if (values.containsKey("playout")) {
            setup.setPortalLayout(PortalLayouts.canonical(values.get("playout")));
        }
        if (values.containsKey("ppick")) {
            setup.setPortalPickLayout(PortalPickLayouts.canonical(values.get("ppick")));
        }
        if (values.containsKey("ppcols")) {
            setup.setPortalPickColumns(normalizePickColumns(values.get("ppcols")));
        }
        setup.setPortalReports(PortalShowcase.reports(values.get("preps")));
        setup.setPortalBoards(PortalShowcase.boards(values.get("pbrd")));
        setup.setPortalAudience(PortalShowcase.people(values.get("pwho")));
        setup.setPhoto(Boolean.valueOf("1".equals(values.get("photo"))));
        if (values.containsKey("copen")) {
            setup.setCardOpen(cardOpen(values.get("copen")));
        }
        setup.setIssueNotes(Boolean.valueOf(!"0".equals(values.get("inote"))));
        setup.setTniKeep(Integer.valueOf(TniPolicy.keepDays(number(values.get("tkeep")))));
        setup.setTniProbeDays(Integer.valueOf(TniPolicy.probeDays(number(values.get("tdays")))));
        setup.setTniProbeTries(Integer.valueOf(TniPolicy.probeTries(number(values.get("ttry")))));
        setup.setTniAction(TniPolicy.action(values.get("tact")));
        setup.setTniComputer(TniPolicy.typeKey(values.get("tpc")));
        setup.setTniLaptop(TniPolicy.typeKey(values.get("tnb")));
        setup.setTniPhone(TniPolicy.typeKey(values.get("tph")));
        setup.setTniTablet(TniPolicy.typeKey(values.get("ttb")));
        setup.setTniBrowser(Boolean.valueOf(flag(values.get("tbrow"))));
        setup.setTniScan(Boolean.valueOf(flag(values.get("tscan"))));
        setup.setTniAd(Boolean.valueOf(flag(values.get("tad"))));
        setup.setTniSccm(Boolean.valueOf(flag(values.get("tscc"))));
        setup.setTniPing(Boolean.valueOf(flag(values.get("tping"))));
        setup.setTniSites(TniSites.text(values.get("tsite")));
        return setup;
    }

    public static String write(ModuleSetupDto draft) {
        ModuleSetupDto value = draft == null ? new ModuleSetupDto() : draft;
        StringBuilder stored = new StringBuilder();
        String kindList = kinds(value.getScheduleKinds(), false);
        append(stored, "kinds", kindList);
        append(stored, "kver", "2");
        append(stored, "unit", unit(value.getScheduleUnit()));
        append(stored, "layer", layer(value.getScheduleLayer(), kindList));
        append(stored, "notify", Boolean.TRUE.equals(value.getScheduleNotify()) ? "1" : "0");
        append(stored, "dueiss", Boolean.TRUE.equals(value.getScheduleDueIssue()) ? "1" : "0");
        append(stored, "dueit", DueIssuePolicy.storeType(value.getScheduleDueIssueType()));
        append(stored, "duest", DueIssuePolicy.storeStatus(value.getScheduleDueStatus()));
        append(stored, "duekinds", DueIssuePolicy.storeKinds(value.getScheduleDueKinds()));
        append(stored, "mw", String.valueOf(FloorBounds.width(value.getMapWidth() == null ? 0 : value.getMapWidth().intValue())));
        append(stored, "mh", String.valueOf(FloorBounds.height(value.getMapHeight() == null ? 0 : value.getMapHeight().intValue())));
        append(stored, "grid", String.valueOf(grid(value.getMapGrid() == null ? "" : String.valueOf(value.getMapGrid()))));
        append(stored, "snap", Boolean.FALSE.equals(value.getMapSnap()) ? "0" : "1");
        append(stored, "hidden", hidden(value.getReportHidden()));
        append(stored, "charts", charts(value.getReportCharts()));
        String every = mailEvery(value.getReportMailEvery());
        append(stored, "rmail", Boolean.TRUE.equals(value.getReportMail()) ? "1" : "0");
        append(stored, "revery", every);
        append(stored, "rday", String.valueOf(value.getReportMailDay() == null ? mailDay("", every) : mailDay(String.valueOf(value.getReportMailDay()), every)));
        append(stored, "rto", mailTo(value.getReportMailTo()));
        append(stored, "rsent", mailSent(value.getReportMailSent()));
        append(stored, "rpart", mailPart(value.getReportMailPart()));
        append(stored, "rbranch", Boolean.TRUE.equals(value.getReportMailBranch()) ? "1" : "0");
        append(stored, "ridle", Downtime.store(value.getReportIdleStatuses()));
        append(stored, "rreq", RequestStatuses.store(value.getReportRequestStatuses()));
        append(stored, "rsum", summaryBoard(value.getReportSummary()));
        append(stored, "approve", Boolean.FALSE.equals(value.getLifeApproval()) ? "0" : "1");
        append(stored, "who", who(value.getLifeApprover()));
        append(stored, "lwho", LifeApprovers.normalize(value.getLifePlaces()));
        append(stored, "cur", currency(value.getLifeCurrency()));
        append(stored, "months", String.valueOf(months(value.getLifeMonths() == null ? "" : String.valueOf(value.getLifeMonths()))));
        append(stored, "fold", Boolean.TRUE.equals(value.getLifeFold()) ? "1" : "0");
        append(stored, "marks", staffMarks(value.getStaffMarks()));
        append(stored, "order", staffOrder(value.getStaffOrder()));
        append(stored, "places", staffPlaces(value.getStaffPlaceOrder()));
        append(stored, "boards", boards(value.getScheduleBoards()));
        append(stored, "open", openBoard(value.getScheduleOpen(), value.getScheduleLayer()));
        append(stored, "furn", furniture(value.getFurniture()));
        append(stored, "syms", glyphs(value.getGlyphs()));
        append(stored, "pmine", Boolean.TRUE.equals(value.getPortalMine()) ? "1" : "0");
        append(stored, "pcols", normalizePortalColumns(value.getPortalColumns()));
        if (hasText(value.getPortalLayout())) {
            append(stored, "playout", PortalLayouts.canonical(value.getPortalLayout()));
        }
        if (hasText(value.getPortalPickLayout())) {
            append(stored, "ppick", PortalPickLayouts.canonical(value.getPortalPickLayout()));
        }
        if (value.getPortalPickColumns() != null && !value.getPortalPickColumns().trim().isEmpty()) {
            append(stored, "ppcols", normalizePickColumns(value.getPortalPickColumns()));
        }
        append(stored, "preps", PortalShowcase.reports(value.getPortalReports()));
        append(stored, "pbrd", PortalShowcase.boards(value.getPortalBoards()));
        append(stored, "pwho", PortalShowcase.people(value.getPortalAudience()));
        append(stored, "photo", Boolean.TRUE.equals(value.getPhoto()) ? "1" : "0");
        String blocks = cardOpen(value.getCardOpen());
        if (blocks != null) {
            append(stored, "copen", blocks);
        }
        append(stored, "inote", Boolean.FALSE.equals(value.getIssueNotes()) ? "0" : "1");
        append(stored, "tkeep", String.valueOf(TniPolicy.keepDays(value.getTniKeep() == null ? 0 : value.getTniKeep().intValue())));
        append(stored, "tdays", String.valueOf(TniPolicy.probeDays(value.getTniProbeDays() == null ? 0 : value.getTniProbeDays().intValue())));
        append(stored, "ttry", String.valueOf(TniPolicy.probeTries(value.getTniProbeTries() == null ? 0 : value.getTniProbeTries().intValue())));
        append(stored, "tact", TniPolicy.action(value.getTniAction()));
        append(stored, "tpc", TniPolicy.typeKey(value.getTniComputer()));
        append(stored, "tnb", TniPolicy.typeKey(value.getTniLaptop()));
        append(stored, "tph", TniPolicy.typeKey(value.getTniPhone()));
        append(stored, "ttb", TniPolicy.typeKey(value.getTniTablet()));
        append(stored, "tbrow", on(value.getTniBrowser()));
        append(stored, "tscan", on(value.getTniScan()));
        append(stored, "tad", on(value.getTniAd()));
        append(stored, "tscc", on(value.getTniSccm()));
        append(stored, "tping", on(value.getTniPing()));
        append(stored, "tsite", TniSites.store(value.getTniSites()));
        return stored.toString();
    }

    private static final List<String> CARD_BLOCKS = Arrays.asList(
            "details", "description", "service", "life", "issues", "files", "activity",
            "people", "links", "dates", "schemes", "inside", "types");

    /** Empty keeps the usual card. "-" collapses every block. Other values are a comma list. */
    static String cardOpen(String raw) {
        if (raw == null) {
            return null;
        }
        String text = raw.trim().toLowerCase(Locale.ROOT);
        if (text.isEmpty() || "*".equals(text)) {
            return null;
        }
        if ("-".equals(text)) {
            return "-";
        }
        StringBuilder kept = new StringBuilder();
        for (String part : text.split(",")) {
            String token = part == null ? "" : part.trim();
            if (!CARD_BLOCKS.contains(token) || containsToken(kept, token)) {
                continue;
            }
            if (kept.length() > 0) {
                kept.append(',');
            }
            kept.append(token);
        }
        return kept.length() == 0 ? "-" : kept.toString();
    }

    private static final List<String> PORTAL_FIELDS = Arrays.asList(
            "key", "type", "status", "location", "description", "created", "updated", "custodian", "issued");
    private static final List<String> PORTAL_DEFAULT = Arrays.asList("key", "type", "status", "location");
    private static final List<String> PICK_FIELDS = Arrays.asList(
            "key", "type", "status", "location", "description", "created", "updated", "custodian", "issued");
    private static final List<String> PICK_DEFAULT = Arrays.asList("status", "type", "location", "custodian");

    /** Stored form: {@code *} keeps the default columns, {@code -} keeps none. */
    public static String normalizePortalColumns(String raw) {
        if (raw == null) {
            return "*";
        }
        String text = raw.trim();
        if (text.isEmpty() || "*".equals(text)) {
            return "*";
        }
        if ("-".equals(text)) {
            return "-";
        }
        StringBuilder kept = new StringBuilder();
        int count = 0;
        for (String part : text.split(",")) {
            String token = part == null ? "" : part.trim().toLowerCase(Locale.ROOT);
            if (!portalToken(token) || containsToken(kept, token)) {
                continue;
            }
            if (kept.length() > 0) {
                kept.append(',');
            }
            kept.append(token);
            count++;
            if (count >= 40) {
                break;
            }
        }
        return kept.length() == 0 ? "-" : kept.toString();
    }

    public static List<String> portalColumnList(String raw) {
        String stored = normalizePortalColumns(raw);
        if ("*".equals(stored)) {
            return new ArrayList<String>(PORTAL_DEFAULT);
        }
        if ("-".equals(stored)) {
            return new ArrayList<String>();
        }
        return new ArrayList<String>(Arrays.asList(stored.split(",")));
    }

    /** Stored form for the request-form pick card: {@code *} default, {@code -} none. */
    public static String normalizePickColumns(String raw) {
        if (raw == null) {
            return "*";
        }
        String text = raw.trim();
        if (text.isEmpty() || "*".equals(text)) {
            return "*";
        }
        if ("-".equals(text)) {
            return "-";
        }
        StringBuilder kept = new StringBuilder();
        int count = 0;
        for (String part : text.split(",")) {
            String token = part == null ? "" : part.trim().toLowerCase(Locale.ROOT);
            if (!pickToken(token) || containsToken(kept, token)) {
                continue;
            }
            if (kept.length() > 0) {
                kept.append(',');
            }
            kept.append(token);
            count++;
            if (count >= 40) {
                break;
            }
        }
        return kept.length() == 0 ? "-" : kept.toString();
    }

    public static List<String> pickColumnList(String raw) {
        String stored = normalizePickColumns(raw);
        if ("*".equals(stored)) {
            return new ArrayList<String>(PICK_DEFAULT);
        }
        if ("-".equals(stored)) {
            return new ArrayList<String>();
        }
        return new ArrayList<String>(Arrays.asList(stored.split(",")));
    }

    private static boolean portalToken(String token) {
        if (PORTAL_FIELDS.contains(token)) {
            return true;
        }
        return token.length() > 2 && token.startsWith("f:") && token.substring(2).matches("[a-z][a-z0-9-]{0,39}");
    }

    private static boolean pickToken(String token) {
        if (PICK_FIELDS.contains(token)) {
            return true;
        }
        return token.length() > 2 && token.startsWith("f:") && token.substring(2).matches("[a-z][a-z0-9-]{0,39}");
    }

    private static boolean containsToken(StringBuilder kept, String token) {
        String text = kept.toString();
        if (text.isEmpty()) {
            return false;
        }
        for (String part : text.split(",")) {
            if (part.equals(token)) {
                return true;
            }
        }
        return false;
    }

    /** A stored board id, or empty when the summary keeps its own cards. */
    static String summaryBoard(String raw) {
        if (raw == null) {
            return "";
        }
        String text = raw.trim();
        if (text.isEmpty() || text.length() > 9) {
            return "";
        }
        for (int i = 0; i < text.length(); i++) {
            char ch = text.charAt(i);
            if (ch < '0' || ch > '9') {
                return "";
            }
        }
        return text.charAt(0) == '0' ? "" : text;
    }

    private static boolean hasText(String value) {
        return value != null && !value.trim().isEmpty();
    }

    private static void append(StringBuilder stored, String key, String value) {
        if (stored.length() > 0) {
            stored.append(';');
        }
        stored.append(key).append('=').append(value == null ? "" : value);
    }

    private static Map<String, String> split(String stored) {
        Map<String, String> values = new LinkedHashMap<String, String>();
        if (stored == null || stored.trim().isEmpty()) {
            return values;
        }
        String[] parts = stored.split(";");
        for (String part : parts) {
            int mark = part.indexOf('=');
            if (mark <= 0) {
                continue;
            }
            values.put(part.substring(0, mark).trim().toLowerCase(Locale.ROOT), part.substring(mark + 1).trim());
        }
        return values;
    }

    /** Id to the project's own name. An empty name means the built-in label. */
    public static Map<String, String> kindLabels(String storedOptions) {
        Map<String, String> values = split(storedOptions);
        return parseKinds(values.get("kinds"), !"2".equals(values.get("kver")));
    }

    private static Map<String, String> parseKinds(String raw, boolean migrate) {
        String text = raw == null ? "" : raw.trim();
        if (migrate && (text.isEmpty() || "to,kts,verify".equals(text))) {
            text = DEFAULT_KINDS;
        }
        Map<String, String> labels = new LinkedHashMap<String, String>();
        String[] parts = text.split(",");
        for (String part : parts) {
            String piece = part == null ? "" : part.trim();
            if (piece.isEmpty()) {
                continue;
            }
            int bar = piece.indexOf('|');
            String id = WorkKind.id(bar < 0 ? piece : piece.substring(0, bar));
            if (id.isEmpty() || labels.containsKey(id)) {
                continue;
            }
            labels.put(id, bar < 0 ? "" : clipLabel(piece.substring(bar + 1)));
            if (labels.size() >= KIND_LIMIT) {
                break;
            }
        }
        if (labels.isEmpty()) {
            String[] defaults = DEFAULT_KINDS.split(",");
            for (String id : defaults) {
                labels.put(id, "");
            }
        }
        return labels;
    }

    private static String staffMarks(String raw) {
        Map<String, String[]> rows = new LinkedHashMap<String, String[]>();
        String source = raw == null || raw.trim().isEmpty() ? DEFAULT_MARKS : raw;
        String[] parts = source.split(",");
        for (String part : parts) {
            if (rows.size() >= 12) {
                break;
            }
            String[] piece = part.split("\\|", -1);
            if (piece.length < 1) {
                continue;
            }
            String id = WorkKind.id(piece[0]);
            if (id.isEmpty() || "off".equals(id) || "hours".equals(id) || rows.containsKey(id)) {
                continue;
            }
            String label = markLabel(piece.length > 1 ? piece[1] : "");
            String color = markColor(piece.length > 2 ? piece[2] : "");
            int hours = markHours(piece.length > 3 ? piece[3] : "8");
            int factor = TimesheetMath.factor(id, hours, explicitFactor(piece));
            rows.put(id, new String[] { label, color, String.valueOf(hours), String.valueOf(factor) });
        }
        if (!rows.containsKey("work")) {
            Map<String, String[]> withWork = new LinkedHashMap<String, String[]>();
            withWork.put("work", new String[] { "", "172b4d", "8", "1" });
            for (Map.Entry<String, String[]> entry : rows.entrySet()) {
                if (withWork.size() >= 12) {
                    break;
                }
                withWork.put(entry.getKey(), entry.getValue());
            }
            rows = withWork;
        }
        if (rows.isEmpty()) {
            return DEFAULT_MARKS;
        }
        StringBuilder stored = new StringBuilder();
        for (Map.Entry<String, String[]> entry : rows.entrySet()) {
            if (stored.length() > 0) {
                stored.append(',');
            }
            String[] value = entry.getValue();
            stored.append(entry.getKey()).append('|').append(value[0]).append('|').append(value[1]).append('|').append(value[2]).append('|').append(value[3]);
        }
        return stored.toString();
    }

    /** 0 leaves the day out of the totals, 1 uses the person's hours, 2 doubles them. A missing field keeps the old meaning. */
    private static Integer explicitFactor(String[] piece) {
        if (piece.length > 4 && piece[4] != null && !piece[4].trim().isEmpty()) {
            int value = number(piece[4]);
            if (value == 0 || value == 1 || value == 2) {
                return Integer.valueOf(value);
            }
        }
        return null;
    }

    /**
     * Starts from the stored setup and copies only the fields the caller sent.
     * A null field is omitted, so one key does not wipe kinds, the timesheet, furniture, or the sheet size.
     */
    public static ModuleSetupDto merge(ModuleSetupDto stored, ModuleSetupDto patch) {
        ModuleSetupDto base = stored == null ? new ModuleSetupDto() : stored;
        ModuleSetupDto incoming = patch == null ? new ModuleSetupDto() : patch;
        ModuleSetupDto merged = new ModuleSetupDto();
        merged.setScheduleKinds(incoming.getScheduleKinds() != null ? incoming.getScheduleKinds() : base.getScheduleKinds());
        merged.setScheduleUnit(incoming.getScheduleUnit() != null ? incoming.getScheduleUnit() : base.getScheduleUnit());
        merged.setScheduleLayer(incoming.getScheduleLayer() != null ? incoming.getScheduleLayer() : base.getScheduleLayer());
        merged.setScheduleNotify(incoming.getScheduleNotify() != null ? incoming.getScheduleNotify() : base.getScheduleNotify());
        merged.setScheduleDueIssue(incoming.getScheduleDueIssue() != null ? incoming.getScheduleDueIssue() : base.getScheduleDueIssue());
        merged.setScheduleDueIssueType(incoming.getScheduleDueIssueType() != null ? DueIssuePolicy.storeType(incoming.getScheduleDueIssueType()) : base.getScheduleDueIssueType());
        merged.setScheduleDueStatus(incoming.getScheduleDueStatus() != null ? DueIssuePolicy.storeStatus(incoming.getScheduleDueStatus()) : base.getScheduleDueStatus());
        merged.setScheduleDueKinds(incoming.getScheduleDueKinds() != null ? DueIssuePolicy.storeKinds(incoming.getScheduleDueKinds()) : base.getScheduleDueKinds());
        merged.setMapWidth(incoming.getMapWidth() != null ? incoming.getMapWidth() : base.getMapWidth());
        merged.setMapHeight(incoming.getMapHeight() != null ? incoming.getMapHeight() : base.getMapHeight());
        merged.setMapGrid(incoming.getMapGrid() != null ? incoming.getMapGrid() : base.getMapGrid());
        merged.setMapSnap(incoming.getMapSnap() != null ? incoming.getMapSnap() : base.getMapSnap());
        merged.setReportHidden(incoming.getReportHidden() != null ? incoming.getReportHidden() : base.getReportHidden());
        merged.setReportCharts(incoming.getReportCharts() != null ? incoming.getReportCharts() : base.getReportCharts());
        merged.setReportMail(incoming.getReportMail() != null ? incoming.getReportMail() : base.getReportMail());
        merged.setReportMailEvery(incoming.getReportMailEvery() != null ? incoming.getReportMailEvery() : base.getReportMailEvery());
        merged.setReportMailDay(incoming.getReportMailDay() != null ? incoming.getReportMailDay() : base.getReportMailDay());
        merged.setReportMailTo(incoming.getReportMailTo() != null ? incoming.getReportMailTo() : base.getReportMailTo());
        merged.setReportMailSent(incoming.getReportMailSent() != null ? incoming.getReportMailSent() : base.getReportMailSent());
        merged.setReportMailPart(incoming.getReportMailPart() != null ? incoming.getReportMailPart() : base.getReportMailPart());
        merged.setReportMailBranch(incoming.getReportMailBranch() != null ? incoming.getReportMailBranch() : base.getReportMailBranch());
        merged.setReportIdleStatuses(incoming.getReportIdleStatuses() != null ? Downtime.store(incoming.getReportIdleStatuses()) : base.getReportIdleStatuses());
        merged.setReportRequestStatuses(incoming.getReportRequestStatuses() != null ? RequestStatuses.store(incoming.getReportRequestStatuses()) : base.getReportRequestStatuses());
        merged.setReportSummary(incoming.getReportSummary() != null ? summaryBoard(incoming.getReportSummary()) : base.getReportSummary());
        merged.setLifeApproval(incoming.getLifeApproval() != null ? incoming.getLifeApproval() : base.getLifeApproval());
        merged.setLifeApprover(incoming.getLifeApprover() != null ? incoming.getLifeApprover() : base.getLifeApprover());
        merged.setLifePlaces(incoming.getLifePlaces() != null ? incoming.getLifePlaces() : base.getLifePlaces());
        merged.setLifeCurrency(incoming.getLifeCurrency() != null ? incoming.getLifeCurrency() : base.getLifeCurrency());
        merged.setLifeMonths(incoming.getLifeMonths() != null ? incoming.getLifeMonths() : base.getLifeMonths());
        merged.setLifeFold(incoming.getLifeFold() != null ? incoming.getLifeFold() : base.getLifeFold());
        merged.setStaffMarks(incoming.getStaffMarks() != null ? incoming.getStaffMarks() : base.getStaffMarks());
        merged.setStaffOrder(incoming.getStaffOrder() != null ? incoming.getStaffOrder() : base.getStaffOrder());
        merged.setStaffPlaceOrder(incoming.getStaffPlaceOrder() != null ? incoming.getStaffPlaceOrder() : base.getStaffPlaceOrder());
        merged.setScheduleBoards(incoming.getScheduleBoards() != null ? incoming.getScheduleBoards() : base.getScheduleBoards());
        merged.setScheduleOpen(incoming.getScheduleOpen() != null ? incoming.getScheduleOpen() : base.getScheduleOpen());
        merged.setFurniture(incoming.getFurniture() != null ? incoming.getFurniture() : base.getFurniture());
        merged.setGlyphs(incoming.getGlyphs() != null ? incoming.getGlyphs() : base.getGlyphs());
        merged.setPortalMine(incoming.getPortalMine() != null ? incoming.getPortalMine() : base.getPortalMine());
        merged.setPortalColumns(incoming.getPortalColumns() != null ? incoming.getPortalColumns() : base.getPortalColumns());
        merged.setPortalLayout(hasText(incoming.getPortalLayout())
                ? PortalLayouts.canonical(incoming.getPortalLayout()) : base.getPortalLayout());
        // Empty string must not reset the pick layout to the default tile.
        merged.setPortalPickLayout(hasText(incoming.getPortalPickLayout())
                ? PortalPickLayouts.canonical(incoming.getPortalPickLayout()) : base.getPortalPickLayout());
        merged.setPortalPickColumns(incoming.getPortalPickColumns() != null && !incoming.getPortalPickColumns().trim().isEmpty()
                ? normalizePickColumns(incoming.getPortalPickColumns()) : base.getPortalPickColumns());
        merged.setPortalReports(incoming.getPortalReports() != null ? PortalShowcase.reports(incoming.getPortalReports()) : base.getPortalReports());
        merged.setPortalBoards(incoming.getPortalBoards() != null ? PortalShowcase.boards(incoming.getPortalBoards()) : base.getPortalBoards());
        merged.setPortalAudience(incoming.getPortalAudience() != null ? PortalShowcase.people(incoming.getPortalAudience()) : base.getPortalAudience());
        merged.setPhoto(incoming.getPhoto() != null ? incoming.getPhoto() : base.getPhoto());
        merged.setCardOpen(incoming.getCardOpen() != null ? cardOpen(incoming.getCardOpen()) : base.getCardOpen());
        merged.setIssueNotes(incoming.getIssueNotes() != null ? incoming.getIssueNotes() : base.getIssueNotes());
        merged.setTniKeep(incoming.getTniKeep() != null ? incoming.getTniKeep() : base.getTniKeep());
        merged.setTniProbeDays(incoming.getTniProbeDays() != null ? incoming.getTniProbeDays() : base.getTniProbeDays());
        merged.setTniProbeTries(incoming.getTniProbeTries() != null ? incoming.getTniProbeTries() : base.getTniProbeTries());
        merged.setTniAction(incoming.getTniAction() != null ? incoming.getTniAction() : base.getTniAction());
        merged.setTniComputer(incoming.getTniComputer() != null ? incoming.getTniComputer() : base.getTniComputer());
        merged.setTniLaptop(incoming.getTniLaptop() != null ? incoming.getTniLaptop() : base.getTniLaptop());
        merged.setTniPhone(incoming.getTniPhone() != null ? incoming.getTniPhone() : base.getTniPhone());
        merged.setTniTablet(incoming.getTniTablet() != null ? incoming.getTniTablet() : base.getTniTablet());
        merged.setTniBrowser(incoming.getTniBrowser() != null ? incoming.getTniBrowser() : base.getTniBrowser());
        merged.setTniScan(incoming.getTniScan() != null ? incoming.getTniScan() : base.getTniScan());
        merged.setTniAd(incoming.getTniAd() != null ? incoming.getTniAd() : base.getTniAd());
        merged.setTniSccm(incoming.getTniSccm() != null ? incoming.getTniSccm() : base.getTniSccm());
        merged.setTniPing(incoming.getTniPing() != null ? incoming.getTniPing() : base.getTniPing());
        merged.setTniSites(incoming.getTniSites() != null ? incoming.getTniSites() : base.getTniSites());
        return merged;
    }

    private static String boards(String raw) {
        return "calendar";
    }

    /** The work calendar stays on. A stored timesheet board list no longer turns it off. */
    public static boolean calendarOn(String boards) {
        return true;
    }

    private static String openBoard(String raw, String layer) {
        return "calendar";
    }

    private static String staffOrder(String raw) {
        List<String> keys = new ArrayList<String>();
        if (raw != null) {
            String[] parts = raw.split(",");
            for (String part : parts) {
                String key = part == null ? "" : part.trim();
                if (key.length() > 80 || !key.matches("[A-Za-z0-9._@-]+") || keys.contains(key)) {
                    continue;
                }
                keys.add(key);
                if (keys.size() >= 60) {
                    break;
                }
            }
        }
        StringBuilder stored = new StringBuilder();
        for (String key : keys) {
            if (stored.length() > 0) {
                stored.append(',');
            }
            stored.append(key);
        }
        return stored.toString();
    }

    private static String staffPlaces(String raw) {
        List<String> ids = new ArrayList<String>();
        if (raw != null) {
            String[] parts = raw.split(",");
            for (String part : parts) {
                String key = part == null ? "" : part.trim();
                if (!key.matches("\\d{1,9}")) {
                    continue;
                }
                try {
                    long value = Long.parseLong(key);
                    if (value < 0) {
                        continue;
                    }
                    key = String.valueOf(value);
                } catch (NumberFormatException ex) {
                    continue;
                }
                if (ids.contains(key)) {
                    continue;
                }
                ids.add(key);
                if (ids.size() >= 80) {
                    break;
                }
            }
        }
        StringBuilder stored = new StringBuilder();
        for (String key : ids) {
            if (stored.length() > 0) {
                stored.append(',');
            }
            stored.append(key);
        }
        return stored.toString();
    }

    private static String markLabel(String raw) {
        return clipLabel(raw == null ? "" : raw.replace('#', ' '));
    }

    private static String markColor(String raw) {
        String value = raw == null ? "" : raw.trim().toLowerCase(Locale.ROOT);
        if (value.startsWith("#")) {
            value = value.substring(1);
        }
        return value.matches("[0-9a-f]{6}") ? value : "64748b";
    }

    private static int markHours(String raw) {
        int value = number(raw);
        if (value < 0) {
            return 0;
        }
        return value > 24 ? 24 : value;
    }

    private static String layer(String raw, String kinds) {
        String id = WorkKind.id(raw);
        if (id.isEmpty() || "roster".equals(id)) {
            return "";
        }
        return parseKinds(kinds, false).containsKey(id) ? id : "";
    }

    private static String kinds(String raw, boolean migrate) {
        StringBuilder stored = new StringBuilder();
        for (Map.Entry<String, String> entry : parseKinds(raw, migrate).entrySet()) {
            if (stored.length() > 0) {
                stored.append(',');
            }
            stored.append(entry.getKey());
            if (!entry.getValue().isEmpty()) {
                stored.append('|').append(entry.getValue());
            }
        }
        return stored.toString();
    }

    private static String clipLabel(String raw) {
        String value = raw == null ? "" : raw.replace(',', ' ').replace(';', ' ').replace('|', ' ').replace('=', ' ');
        value = value.trim().replaceAll("\\s+", " ");
        if (value.length() > LABEL_LIMIT) {
            value = value.substring(0, LABEL_LIMIT).trim();
        }
        return value;
    }

    private static String unit(String raw) {
        String value = raw == null ? "" : raw.trim().toLowerCase(Locale.ROOT);
        return UNITS.contains(value) ? value : "month";
    }

    private static int grid(String raw) {
        String value = raw == null ? "" : raw.trim();
        return GRIDS.contains(value) ? Integer.parseInt(value) : 24;
    }

    private static String hidden(String raw) {
        List<String> kept = new ArrayList<String>();
        if (raw != null) {
            String[] parts = raw.split(",");
            for (String part : parts) {
                String key = part.trim().toLowerCase(Locale.ROOT);
                if (ReportCatalog.isStandard(key) && !kept.contains(key)) {
                    kept.add(key);
                }
            }
        }
        StringBuilder stored = new StringBuilder();
        for (String key : kept) {
            if (stored.length() > 0) {
                stored.append(',');
            }
            stored.append(key);
        }
        return stored.toString();
    }

    private static String charts(String raw) {
        StringBuilder stored = new StringBuilder();
        if (raw == null) {
            return "";
        }
        String[] parts = raw.split(",");
        List<String> seen = new ArrayList<String>();
        for (String part : parts) {
            int mark = part.indexOf(':');
            if (mark <= 0) {
                continue;
            }
            String key = part.substring(0, mark).trim().toLowerCase(Locale.ROOT);
            String chart = ReportCatalog.chart(part.substring(mark + 1));
            if (!ReportCatalog.isStandard(key) || chart.isEmpty() || seen.contains(key)) {
                continue;
            }
            seen.add(key);
            if (stored.length() > 0) {
                stored.append(',');
            }
            stored.append(key).append(':').append(chart);
        }
        return stored.toString();
    }

    private static String mailEvery(String raw) {
        return raw != null && "month".equals(raw.trim().toLowerCase(Locale.ROOT)) ? "month" : "week";
    }

    private static int mailDay(String raw, String every) {
        int value = number(raw);
        if ("month".equals(every)) {
            if (value < 1) {
                return 1;
            }
            return value > 31 ? 31 : value;
        }
        if (value < 1 || value > 7) {
            return 1;
        }
        return value;
    }

    /** Tokens already queued, including a branch book such as {@code b.12.JIRAUSER10000}. */
    private static String mailTrack(String raw) {
        return mailList(raw, 80, 120);
    }

    private static String mailTo(String raw) {
        return mailList(raw, 20, 80);
    }

    private static String mailList(String raw, int limit, int keyLimit) {
        StringBuilder stored = new StringBuilder();
        if (raw == null) {
            return "";
        }
        List<String> seen = new ArrayList<String>();
        String[] parts = raw.split(",");
        for (String part : parts) {
            String key = part == null ? "" : part.trim();
            if (key.isEmpty() || key.length() > keyLimit || !key.matches("[A-Za-z0-9._@-]+") || seen.contains(key)) {
                continue;
            }
            if (seen.size() >= limit) {
                break;
            }
            seen.add(key);
            if (stored.length() > 0) {
                stored.append(',');
            }
            stored.append(key);
        }
        return stored.toString();
    }

    private static String mailSent(String raw) {
        String value = raw == null ? "" : raw.trim();
        return value.matches("\\d{4}-\\d{2}-\\d{2}") ? value : "";
    }

    /** {@code yyyy-mm-dd:user,user} — recipients already queued for that occurrence. */
    private static String mailPart(String raw) {
        String value = raw == null ? "" : raw.trim();
        int colon = value.indexOf(':');
        if (colon != 10) {
            return "";
        }
        String day = mailSent(value.substring(0, 10));
        if (day.isEmpty()) {
            return "";
        }
        String keys = mailTrack(value.substring(11));
        if (keys.isEmpty()) {
            return "";
        }
        return day + ":" + keys;
    }

    private static boolean flag(String raw) {
        return raw == null || !"0".equals(raw.trim());
    }

    private static String on(Boolean value) {
        return Boolean.FALSE.equals(value) ? "0" : "1";
    }

    private static String who(String raw) {
        String value = raw == null ? "" : raw.trim();
        if (value.length() > 80 || !value.matches("[A-Za-z0-9._@-]*")) {
            return "";
        }
        return value;
    }

    private static String currency(String raw) {
        String value = raw == null ? "" : raw.trim().toUpperCase(Locale.ROOT);
        return value.matches("[A-Z]{3}") ? value : "RUB";
    }

    private static int months(String raw) {
        if (raw == null || raw.trim().isEmpty()) {
            return 60;
        }
        int value = number(raw);
        if (value < 0) {
            return 0;
        }
        return value > 600 ? 600 : value;
    }

    /** Symbol library. Delimiters that would break the option row are removed. */
    private static String glyphs(String raw) {
        if (raw == null || raw.trim().isEmpty()) {
            return "";
        }
        String value = raw.replace(";", "").replace("=", "").replace("\n", "").replace("\r", "").trim();
        if (value.length() > 24000) {
            value = value.substring(0, 24000);
        }
        return value;
    }

    /** id^name^kind,x,y,w,h,color,label,angle!shape|next . Colors are stored without a hash. Angle is optional. */
    private static String furniture(String raw) {
        if (raw == null || raw.trim().isEmpty()) {
            return "";
        }
        StringBuilder stored = new StringBuilder();
        String[] templates = raw.split("\\|");
        int count = 0;
        int pictures = 0;
        for (String template : templates) {
            if (count >= 24) {
                break;
            }
            String[] head = template.split("\\^", 3);
            if (head.length < 3) {
                continue;
            }
            boolean picture = head[2].startsWith("png:");
            if (picture && pictures >= 8) {
                continue;
            }
            String id = furnId(head[0]);
            String name = furnLabel(head[1]);
            String shapes = picture ? furnPng(head[2]) : furnShapes(head[2]);
            if (id.isEmpty() || name.isEmpty() || shapes.isEmpty()) {
                continue;
            }
            if (picture) {
                pictures++;
            }
            if (stored.length() > 0) {
                stored.append('|');
            }
            stored.append(id).append('^').append(name).append('^').append(shapes);
            count++;
        }
        return stored.toString();
    }

    private static String furnId(String raw) {
        String value = raw == null ? "" : raw.trim().toLowerCase(Locale.ROOT);
        return value.matches("[a-z][a-z0-9]{0,7}") ? value : "";
    }

    private static String furnLabel(String raw) {
        return clipLabel(raw).replace('^', ' ').replace('!', ' ').trim();
    }

    /** png:width:height:base64 . The picture has no semicolon, so it survives the setup row. */
    private static String furnPng(String raw) {
        String[] bits = raw.split(":", 4);
        if (bits.length < 4) {
            return "";
        }
        int width = furnCoord(bits[1], 400);
        int height = furnCoord(bits[2], 400);
        if (width < 8) {
            width = 8;
        }
        if (height < 8) {
            height = 8;
        }
        String data = bits[3] == null ? "" : bits[3].trim();
        if (data.length() < 20 || data.length() > 60000 || !data.matches("[A-Za-z0-9+/=]+")) {
            return "";
        }
        if (!data.startsWith("iVBORw0KGgo") && !data.startsWith("/9j/")) {
            return "";
        }
        return "png:" + width + ":" + height + ":" + data;
    }

    private static String furnShapes(String raw) {
        StringBuilder stored = new StringBuilder();
        String[] parts = raw.split("!");
        int count = 0;
        for (String part : parts) {
            if (count >= 16) {
                break;
            }
            String[] bits = part.split(",", -1);
            if (bits.length < 5) {
                continue;
            }
            String kind = FloorBounds.kind(bits[0]);
            int x = furnCoord(bits[1], 2000);
            int y = furnCoord(bits[2], 2000);
            int w = Math.max(FloorBounds.minSize(kind), furnCoord(bits[3], 800));
            int h = Math.max(FloorBounds.minSize(kind), furnCoord(bits[4], 800));
            String color = "";
            if (bits.length > 5 && bits[5] != null && !bits[5].trim().isEmpty()) {
                String rawColor = bits[5].trim();
                if (!rawColor.startsWith("#")) {
                    rawColor = "#" + rawColor;
                }
                color = FloorBounds.color(rawColor).replace("#", "");
            }
            String label = bits.length > 6 ? furnLabel(bits[6]) : "";
            int angle = bits.length > 7 ? FloorBounds.angle(number(bits[7])) : 0;
            if (stored.length() > 0) {
                stored.append('!');
            }
            stored.append(kind).append(',').append(x).append(',').append(y).append(',').append(w).append(',').append(h)
                    .append(',').append(color).append(',').append(label).append(',').append(angle);
            count++;
        }
        return stored.toString();
    }

    private static int furnCoord(String raw, int max) {
        int value = number(raw);
        if (value < 0) {
            return 0;
        }
        return value > max ? max : value;
    }

    private static int number(String raw) {
        if (raw == null || raw.trim().isEmpty()) {
            return 0;
        }
        try {
            return Integer.parseInt(raw.trim());
        } catch (NumberFormatException ex) {
            return 0;
        }
    }
}
