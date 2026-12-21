(function () {
    'use strict';
    if (window.__assetTreeFieldBoot) return;
    window.__assetTreeFieldBoot = true;

    // Block Jira global shortcuts (., /, g, c, …) while typing in comment editors.
    if (!window.__assetTreeCommentKeyGuard) {
        window.__assetTreeCommentKeyGuard = true;
        function commentEditorTarget(node) {
            if (!node) return null;
            if (node.nodeType === 3) node = node.parentNode;
            if (!node || !node.closest) return null;
            return node.closest('.asset-tree-portal-note-visual, .asset-tree-comment-write [contenteditable="true"], .asset-tree-jira-editor [contenteditable="true"]');
        }
        function guardCommentKeys(event) {
            var hit = commentEditorTarget(event.target) || commentEditorTarget(document.activeElement);
            if (!hit) return;
            event.stopPropagation();
            if (event.stopImmediatePropagation) event.stopImmediatePropagation();
        }
        ['keydown', 'keypress', 'keyup'].forEach(function (type) {
            window.addEventListener(type, guardCommentKeys, true);
        });
    }

    function cookieAssetId() {
        var parts = (document.cookie || '').split(';');
        var prefix = 'assethub-portal-asset=';
        for (var i = 0; i < parts.length; i++) {
            var piece = parts[i].replace(/^\s+/, '');
            if (piece.indexOf(prefix) !== 0) continue;
            var value = piece.substring(prefix.length);
            try { value = decodeURIComponent(value); } catch (error) { value = ''; }
            if (/^\d+$/.test(value)) return value;
        }
        return '';
    }

    function portalPage() {
        return /\/portal\//.test(location.pathname || '') || !!document.getElementById('asset-tree-portal-boot');
    }

    var signalingField = false;

    function signalField(input) {
        if (!input) return;
        var next = input.value;
        var prototype = Object.getPrototypeOf(input);
        var descriptor = prototype && Object.getOwnPropertyDescriptor(prototype, 'value');
        if (descriptor && descriptor.set) descriptor.set.call(input, next);
        else input.value = next;
        signalingField = true;
        try {
            try {
                input.dispatchEvent(new Event('input', { bubbles: true }));
                input.dispatchEvent(new Event('change', { bubbles: true }));
            } catch (error) {
                try {
                    var typed = document.createEvent('Event');
                    typed.initEvent('input', true, true);
                    input.dispatchEvent(typed);
                    var changed = document.createEvent('Event');
                    changed.initEvent('change', true, true);
                    input.dispatchEvent(changed);
                } catch (older) { /* the form still submits the input value */ }
            }
            if (window.AJS && AJS.$) {
                try { AJS.$(input).trigger('input').trigger('change'); } catch (error) {}
            }
        } finally {
            signalingField = false;
        }
    }

    function selectedAssetId(select) {
        if (!select) return '';
        if (/^\d+$/.test(select.value || '')) return select.value;
        var option = select.options && select.selectedIndex >= 0 ? select.options[select.selectedIndex] : null;
        if (!option) return '';
        var marked = option.getAttribute('data-asset-id') || option.getAttribute('value') || '';
        return /^\d+$/.test(marked) ? marked : '';
    }

    function writeFieldValue(input, value) {
        input.value = value;
        var prototype = Object.getPrototypeOf(input);
        var descriptor = prototype && Object.getOwnPropertyDescriptor(prototype, 'value');
        if (descriptor && descriptor.set) descriptor.set.call(input, value);
    }

    function rememberChoiceQuiet(id) {
        if (!/^\d+$/.test(id)) return;
        document.cookie = 'assethub-portal-asset=' + encodeURIComponent(id) + '; path=/; max-age=7200; SameSite=Lax';
        try {
            sessionStorage.setItem('asset-tree-portal-asset', JSON.stringify({ id: id, projectKey: projectFromPage() }));
        } catch (error) {}
    }

    function flushPickers() {
        if (flushPickers.busy) return;
        flushPickers.busy = true;
        try {
            var pickers = document.querySelectorAll('.asset-tree-picker');
            for (var i = 0; i < pickers.length; i++) {
                var picker = pickers[i];
                var hidden = picker.valueInput || picker.querySelector('.asset-tree-picker-value');
                if (!hidden) continue;
                var select = picker.portalSelect;
                if (!select || !select.parentNode) select = picker.querySelector('select');
                var next = selectedAssetId(select);
                if (!next || next === hidden.value) continue;
                writeFieldValue(hidden, next);
                hidden.setAttribute('data-asset-committed', next);
                rememberChoiceQuiet(next);
            }
        } finally {
            flushPickers.busy = false;
        }
    }

    function bindAssetSelect(select, onPick) {
        if (!select || select.getAttribute('data-asset-bound') === '1') return;
        select.setAttribute('data-asset-bound', '1');
        select.addEventListener('change', onPick);
        if (window.AJS && AJS.$) AJS.$(select).on('change', onPick);
    }

    function holdPortalChoice(id) {
        if (!portalPage()) return;
        var clean = /^\d+$/.test(String(id || '')) ? String(id) : '';
        if (clean) {
            document.cookie = 'assethub-portal-asset=' + encodeURIComponent(clean) + '; path=/; max-age=7200; SameSite=Lax';
            try {
                sessionStorage.setItem('asset-tree-portal-asset', JSON.stringify({ id: clean, projectKey: projectFromPage() }));
            } catch (error) {}
        } else {
            document.cookie = 'assethub-portal-asset=; path=/; max-age=0';
            try { sessionStorage.removeItem('asset-tree-portal-asset'); } catch (error) {}
            holdPortalChoice.sent = '';
        }
        var forms = document.getElementsByTagName('form');
        for (var i = 0; i < forms.length; i++) {
            var field = forms[i].querySelector('input[name="assethubAsset"]');
            if (!clean && !field) continue;
            if (!field) {
                field = document.createElement('input');
                field.type = 'hidden';
                field.name = 'assethubAsset';
                forms[i].appendChild(field);
            }
            field.value = clean;
        }
        if (!clean || holdPortalChoice.sent === clean) return;
        holdPortalChoice.sent = clean;
        sendJson('POST', '/portal/assets/' + clean + '/intent', {}, function (status) {
            if (status === 0 || status >= 500 || status === 403) holdPortalChoice.sent = '';
        });
    }

    function readChosenAsset() {
        var pickers = document.querySelectorAll('.asset-tree-picker');
        var names = [];
        var id = '';
        for (var i = 0; i < pickers.length; i++) {
            var picker = pickers[i];
            var hidden = picker.valueInput || picker.querySelector('.asset-tree-picker-value');
            var select = picker.portalSelect;
            if (!select || !select.parentNode) select = picker.querySelector('select');
            var value = '';
            var picked = selectedAssetId(select);
            if (picked) value = picked;
            else if (hidden && /^\d+$/.test(hidden.value || '')) value = hidden.value;
            if (value) id = value;
            var fieldName = hidden ? (hidden.name || hidden.id || '') : '';
            if (fieldName.indexOf('customfield_') === 0 && names.indexOf(fieldName) < 0) {
                names.push(fieldName);
            }
        }
        if (!id && portalAssetFitsPage()) id = carriedAssetId();
        if (id && !names.length) {
            var marker = document.getElementById('asset-tree-portal-boot');
            var listed = marker ? (marker.getAttribute('data-fields') || '').split(',') : [];
            for (var f = 0; f < listed.length; f++) {
                var fieldId = listed[f].replace(/^\s+|\s+$/g, '');
                if (fieldId.indexOf('customfield_') === 0 && names.indexOf(fieldId) < 0) names.push(fieldId);
            }
        }
        if (!id || !names.length) return null;
        return { id: id, names: names };
    }

    function assignFieldValue(current, id) {
        if (current == null || typeof current === 'string' || typeof current === 'number') return id;
        if (typeof current === 'object') {
            if (Object.prototype.hasOwnProperty.call(current, 'text')) current.text = id;
            else if (Object.prototype.hasOwnProperty.call(current, 'value')) current.value = id;
            else return id;
        }
        return current;
    }

    function stampAssetJson(data, chosen) {
        if (!data || typeof data !== 'object') return false;
        var wrote = false;
        var i;
        function writeMap(map) {
            if (!map || typeof map !== 'object' || Object.prototype.toString.call(map) === '[object Array]') return;
            for (i = 0; i < chosen.names.length; i++) {
                if (!Object.prototype.hasOwnProperty.call(map, chosen.names[i])) continue;
                map[chosen.names[i]] = assignFieldValue(map[chosen.names[i]], chosen.id);
                wrote = true;
            }
        }
        writeMap(data.requestFieldValues);
        writeMap(data.fields);
        if (Object.prototype.toString.call(data.fields) === '[object Array]') {
            for (var row = 0; row < data.fields.length; row++) {
                var field = data.fields[row];
                if (!field) continue;
                var name = field.id || field.fieldId;
                if (chosen.names.indexOf(name) < 0) continue;
                if (Object.prototype.hasOwnProperty.call(field, 'value')) field.value = assignFieldValue(field.value, chosen.id);
                else field.value = chosen.id;
                wrote = true;
            }
        }
        return wrote;
    }

    function stampCreateBody(url, body) {
        var address = url == null ? '' : String(url);
        var lower = address.toLowerCase();
        if (lower.indexOf('servicedesk') < 0 || (lower.indexOf('request') < 0 && lower.indexOf('create') < 0)) return body;
        if (typeof body !== 'string') return body;
        var trimmed = body.replace(/^\s+/, '');
        if (!trimmed) return body;
        if (trimmed.charAt(0) !== '{') return stampFormBody(body);
        var chosen = readChosenAsset();
        if (!chosen) return body;
        try {
            var data = JSON.parse(body);
            if (!stampAssetJson(data, chosen)) return body;
            return JSON.stringify(data);
        } catch (error) {
            return body;
        }
    }

    function stampFormBody(body) {
        var chosen = readChosenAsset();
        if (!chosen || body.indexOf('=') < 0) return body;
        var next = body;
        for (var i = 0; i < chosen.names.length; i++) {
            var name = chosen.names[i];
            var pattern = new RegExp('(^|&)' + name + '=[^&]*');
            if (!pattern.test(next)) continue;
            next = next.replace(pattern, '$1' + name + '=' + encodeURIComponent(chosen.id));
        }
        return next;
    }

    function storedPortalAsset() {
        try {
            var raw = sessionStorage.getItem('asset-tree-portal-asset');
            if (!raw) return null;
            var stored = JSON.parse(raw);
            return stored && typeof stored === 'object' ? stored : null;
        } catch (error) {
            return null;
        }
    }

    function portalAssetFitsPage() {
        var stored = storedPortalAsset();
        var own = stored && stored.projectKey ? String(stored.projectKey) : '';
        var page = projectFromPage();
        if (!own || !page) return true;
        return own.toUpperCase() === page.toUpperCase();
    }

    function carriedAssetId() {
        if (!portalAssetFitsPage()) return '';
        var stored = storedPortalAsset();
        if (stored && stored.id && /^\d+$/.test(String(stored.id))) return String(stored.id);
        return cookieAssetId();
    }

    function carryAssetHeader(url) {
        var text = url == null ? '' : String(url);
        if (!text || text.toLowerCase().indexOf('servicedesk') < 0) return '';
        return carriedAssetId();
    }

    function installPortalCarry() {
        if (installPortalCarry.done || !window.XMLHttpRequest) return;
        installPortalCarry.done = true;
        var nativeOpen = XMLHttpRequest.prototype.open;
        var nativeSend = XMLHttpRequest.prototype.send;
        XMLHttpRequest.prototype.open = function (method, url) {
            this._assetHubUrl = url;
            this._assetHubMethod = method;
            return nativeOpen.apply(this, arguments);
        };
        XMLHttpRequest.prototype.send = function (body) {
            var next = body;
            try {
                flushPickers();
                var id = carryAssetHeader(this._assetHubUrl);
                if (id) this.setRequestHeader('X-AssetHub-Asset', id);
                if (this._assetHubMethod && String(this._assetHubMethod).toUpperCase() === 'POST') {
                    next = stampCreateBody(this._assetHubUrl, body);
                }
            } catch (error) {}
            return nativeSend.call(this, next);
        };
        if (window.fetch && window.Headers) {
            var nativeFetch = window.fetch;
            window.fetch = function (input, init) {
                var url = typeof input === 'string' ? input : (input && input.url ? input.url : '');
                var id = carryAssetHeader(url);
                var method = init && init.method ? String(init.method).toUpperCase() : 'GET';
                if (!id && method !== 'POST') return nativeFetch.apply(this, arguments);
                try {
                    var next = {};
                    if (init) {
                        for (var key in init) {
                            if (Object.prototype.hasOwnProperty.call(init, key)) next[key] = init[key];
                        }
                    }
                    if (id) {
                        var headers = new Headers(next.headers || (typeof input !== 'string' && input && input.headers));
                        headers.set('X-AssetHub-Asset', id);
                        next.headers = headers;
                    }
                    if (method === 'POST' && typeof next.body === 'string') {
                        next.body = stampCreateBody(url, next.body);
                    }
                    return nativeFetch.call(this, input, next);
                } catch (error) {
                    return nativeFetch.apply(this, arguments);
                }
            };
        }
        if (window.history && history.pushState) {
            var nativePush = history.pushState;
            history.pushState = function () {
                var result = nativePush.apply(this, arguments);
                setTimeout(claimPortalRequest, 50);
                return result;
            };
            window.addEventListener('popstate', function () { setTimeout(claimPortalRequest, 50); });
        }
    }
    installPortalCarry();

    function contextPath() {
        if (window.AJS && typeof AJS.contextPath === 'function') return AJS.contextPath();
        var meta = document.querySelector('meta[name="ajs-context-path"]');
        return meta ? (meta.getAttribute('content') || '') : '';
    }

    function ajax(path, callback) {
        var xhr = new XMLHttpRequest();
        xhr.open('GET', contextPath() + '/rest/asset-tree/1.0' + path, true);
        xhr.setRequestHeader('Accept', 'application/json');
        xhr.setRequestHeader('X-Atlassian-Token', 'no-check');
        xhr.onreadystatechange = function () {
            if (xhr.readyState !== 4) return;
            var payload = null;
            if (xhr.responseText) {
                try { payload = JSON.parse(xhr.responseText); } catch (error) { payload = null; }
            }
            callback(xhr.status, payload);
        };
        xhr.send(null);
    }

    function el(tag, className, text) {
        var node = document.createElement(tag);
        if (className) node.className = className;
        if (text) node.textContent = text;
        return node;
    }

    function norm(value) {
        return String(value || '')
            .replace(/[\u2010\u2011\u2012\u2013\u2014\u2212]/g, '-')
            .replace(/^\s+|\s+$/g, '')
            .replace(/\s+/g, ' ')
            .toLowerCase();
    }

    function ownText(node) {
        if (!node) return '';
        var copy = node.cloneNode(true);
        var nested = copy.querySelectorAll('select, input, textarea, button');
        for (var i = nested.length - 1; i >= 0; i--) {
            if (nested[i].parentNode) nested[i].parentNode.removeChild(nested[i]);
        }
        return norm(copy.textContent || copy.innerText || '');
    }

    function isChoice(control) {
        var type = (control.type || '').toLowerCase();
        return type === 'checkbox' || type === 'radio';
    }

    function fieldCaption(control) {
        if (isChoice(control)) {
            var group = groupCaption(control);
            if (group) return group;
        }
        var linked = captionFor(control);
        if (linked) return linked;
        var wrapped = captionWrapped(control);
        if (wrapped) return wrapped;
        var boxed = captionInBox(control);
        if (boxed) return boxed;
        var beside = captionBefore(control);
        if (beside) return beside;
        return tidy(control.getAttribute('aria-label') || control.name || control.id || '');
    }

    /* A portal checkbox's own label is the option ("111"), not the field ("Кабинет"). */
    function groupCaption(control) {
        var box = fieldBox(control);
        var root = box || control.parentNode;
        if (!root || !root.getElementsByTagName) return '';
        var legends = root.getElementsByTagName('legend');
        if (legends.length) {
            var legendText = tidy(ownText(legends[0]));
            if (legendText) return legendText;
        }
        if (box && box.getAttribute) {
            var named = tidy(box.getAttribute('data-field-name') || '');
            if (named) return named;
        }
        var labels = root.getElementsByTagName('label');
        for (var i = 0; i < labels.length; i++) {
            var label = labels[i];
            if (control.id && label.htmlFor === control.id) continue;
            if (label.htmlFor) {
                var owner = document.getElementById(label.htmlFor);
                if (owner && isChoice(owner)) continue;
            }
            var text = tidy(ownText(label));
            if (text) return text;
        }
        return '';
    }

    function captionFor(control) {
        if (!control.id) return '';
        var labels = document.getElementsByTagName('label');
        for (var i = 0; i < labels.length; i++) {
            if (labels[i].htmlFor === control.id) {
                var direct = tidy(ownText(labels[i]));
                if (direct) return direct;
            }
        }
        return '';
    }

    function captionWrapped(control) {
        var node = control.parentNode;
        var guard = 0;
        while (node && guard < 6) {
            if (node.tagName && node.tagName.toLowerCase() === 'label') {
                var wrapped = tidy(ownText(node));
                if (wrapped) return wrapped;
            }
            if (node.tagName && node.tagName.toLowerCase() === 'form') break;
            node = node.parentNode;
            guard++;
        }
        return '';
    }

    function fieldBox(control) {
        var node = control.parentNode;
        var guard = 0;
        while (node && guard < 8) {
            var cls = node.className && typeof node.className === 'string' ? (' ' + node.className + ' ') : '';
            if (cls.indexOf(' field-container ') !== -1 || cls.indexOf(' field-group ') !== -1
                || cls.indexOf(' js-request-field ') !== -1
                || (node.getAttribute && (node.getAttribute('data-field-id') || node.getAttribute('data-field-name')))) {
                return node;
            }
            if (node.tagName && node.tagName.toLowerCase() === 'form') break;
            node = node.parentNode;
            guard++;
        }
        return null;
    }

    function captionInBox(control) {
        var box = fieldBox(control);
        if (!box || !box.getElementsByTagName) return '';
        var labels = box.getElementsByTagName('label');
        for (var i = 0; i < labels.length; i++) {
            var text = tidy(ownText(labels[i]));
            if (text) return text;
        }
        return tidy(box.getAttribute('data-field-name') || '');
    }

    function captionBefore(control) {
        var node = control;
        var guard = 0;
        while (node && guard < 5) {
            var prev = node.previousSibling;
            while (prev && prev.nodeType !== 1) prev = prev.previousSibling;
            if (prev && prev.tagName && prev.tagName.toLowerCase() === 'label') {
                var text = tidy(ownText(prev));
                if (text) return text;
            }
            if (node.tagName && node.tagName.toLowerCase() === 'form') break;
            node = node.parentNode;
            guard++;
        }
        return '';
    }

    function tidy(value) {
        return norm(String(value || '')
            .replace(/\([^)]{0,40}\)/g, ' ')
            .replace(/необязательно/gi, ' ')
            .replace(/\boptional\b/gi, ' ')
            .replace(/[*:]/g, ' '));
    }

    function blankChoice(text, value) {
        var shown = norm(text);
        var stored = norm(value);
        if (!shown && !stored) return true;
        var blanks = {
            '': true, '—': true, '-': true, 'none': true, 'n/a': true,
            'не выбрано': true, 'выберите': true, 'select': true, 'please select': true
        };
        return !!(blanks[shown] && (!stored || stored === '-1' || blanks[stored]));
    }

    function sameName(ruleField, answer) {
        var field = tidy(ruleField);
        var label = tidy(answer.label);
        if (!field) return false;
        if (field === label || field === norm(answer.id) || field === norm(answer.name)) return true;
        return label.indexOf(field + ' ') === 0;
    }

    function sameOption(ruleOption, answer) {
        var option = norm(ruleOption);
        if (!option) return false;
        return option === norm(answer.text) || option === norm(answer.value);
    }

    function formOf(node) {
        while (node) {
            if (node.tagName && node.tagName.toLowerCase() === 'form') return node;
            node = node.parentNode;
        }
        return document;
    }

    function insidePicker(node) {
        while (node) {
            if (node.className && (' ' + node.className + ' ').indexOf(' asset-tree-picker ') !== -1) return true;
            node = node.parentNode;
        }
        return false;
    }

    function shownSelectText(select) {
        var box = null;
        if (select.id) box = document.getElementById('s2id_' + select.id);
        if (!box) {
            var next = select.nextSibling;
            while (next && next.nodeType !== 1) next = next.nextSibling;
            if (next && next.className && (' ' + next.className + ' ').indexOf(' select2-container ') !== -1) box = next;
        }
        if (!box || !box.querySelector) return '';
        var chosen = box.querySelector('.select2-chosen');
        if (!chosen) return '';
        return String(chosen.textContent || '').replace(/^\s+|\s+$/g, '').replace(/\s+/g, ' ');
    }

    function insideSelect2(node) {
        while (node) {
            var cls = node.className && typeof node.className === 'string' ? ' ' + node.className + ' ' : '';
            if (cls.indexOf(' select2-container ') !== -1 || cls.indexOf(' select2-drop ') !== -1 || cls.indexOf(' select2-search ') !== -1) return true;
            node = node.parentNode;
        }
        return false;
    }

    function readAnswers(picker) {
        var form = formOf(picker);
        var answers = [];
        var controls = form.querySelectorAll('select, input, textarea');
        var i;
        for (i = 0; i < controls.length; i++) {
            var control = controls[i];
            var tag = control.tagName ? control.tagName.toLowerCase() : '';
            if (insidePicker(control) || control.getAttribute('data-asset-tree') === '1') continue;
            if (tag !== 'select' && insideSelect2(control)) continue;
            if (tag === 'select') {
                if (!control.options || control.selectedIndex < 0) continue;
                var chosen = control.options[control.selectedIndex];
                var text = chosen ? (chosen.text || '') : '';
                var value = control.value || '';
                if (blankChoice(text, value)) {
                    var visible = shownSelectText(control);
                    if (!visible || blankChoice(visible, visible)) continue;
                    text = visible;
                    value = value && !blankChoice('', value) ? value : visible;
                }
                answers.push(answerOf(control, text, value || text));
                continue;
            }
            var type = (control.type || '').toLowerCase();
            if (type === 'hidden' || type === 'password' || type === 'file' || type === 'submit' || type === 'button' || type === 'image' || type === 'search') continue;
            if (type === 'radio' || type === 'checkbox') {
                if (!control.checked) continue;
                var choice = captionFor(control) || control.value;
                if (blankChoice(choice, control.value)) continue;
                answers.push(answerOf(control, choice, control.value || choice));
                continue;
            }
            if (blankChoice(control.value, control.value)) continue;
            answers.push(answerOf(control, control.value, control.value));
        }
        return answers;
    }

    function answerOf(control, text, value) {
        return {
            label: fieldCaption(control),
            id: norm(control.id),
            name: norm(control.name),
            text: text || '',
            value: value || ''
        };
    }

    /* Same precedence as PortalRules.choose: more conditions win, then the deeper place. */
    function chooseRule(rules, answers, byId) {
        var best = null;
        var bestScore = -1;
        var bestDepth = -1;
        (rules || []).forEach(function (rule) {
            if (!rule || !rule.conditions || !rule.conditions.length) return;
            var ok = rule.conditions.every(function (condition) {
                var field = norm(condition.field);
                var option = norm(condition.option);
                if (!field || !option) return false;
                return answers.some(function (answer) {
                    if (!norm(answer.value) && !norm(answer.text)) return false;
                    return sameName(condition.field, answer) && sameOption(condition.option, answer);
                });
            });
            if (!ok) return;
            var score = rule.conditions.length;
            var depth = depthOf(rule.assetId, byId) + (rule.typeKey ? 1 : 0);
            if (score > bestScore || (score === bestScore && depth > bestDepth)) {
                best = rule;
                bestScore = score;
                bestDepth = depth;
            }
        });
        return best;
    }

    /* Inverse of chooseRule: given a selected asset, pick the portal rule that covers it. */
    function ruleForAsset(rules, assetId, byId) {
        if (!assetId || !rules || !rules.length) return null;
        var node = byId && byId[assetId] ? byId[assetId] : null;
        var best = null;
        var bestScore = -1;
        var bestDepth = -1;
        (rules || []).forEach(function (rule) {
            if (!rule || !rule.assetId || !rule.conditions || !rule.conditions.length) return;
            var root = rule.assetId;
            if (byId && byId[assetId]) {
                if (root !== assetId && !contains(byId, root, assetId)) return;
            } else if (root !== assetId) {
                return;
            }
            if (rule.typeKey && node && node.typeKey && norm(rule.typeKey) !== norm(node.typeKey)) return;
            var score = rule.conditions.length;
            var depth = depthOf(root, byId || {}) + (rule.typeKey ? 1 : 0);
            if (score > bestScore || (score === bestScore && depth > bestDepth)) {
                best = rule;
                bestScore = score;
                bestDepth = depth;
            }
        });
        return best;
    }

    function fireControlChange(control) {
        try {
            if (window.AJS && AJS.$) {
                AJS.$(control).trigger('change');
                return;
            }
        } catch (ignore) {}
        try {
            control.dispatchEvent(new Event('change', { bubbles: true }));
            control.dispatchEvent(new Event('input', { bubbles: true }));
        } catch (error) {
            try {
                var typed = document.createEvent('Event');
                typed.initEvent('change', true, true);
                control.dispatchEvent(typed);
            } catch (ignore) {}
        }
    }

    function controlIsEmpty(control) {
        var tag = control.tagName ? control.tagName.toLowerCase() : '';
        if (tag === 'select') {
            if (!control.options || control.selectedIndex < 0) return true;
            var chosen = control.options[control.selectedIndex];
            return blankChoice(chosen ? chosen.text : '', control.value || '');
        }
        var type = (control.type || '').toLowerCase();
        if (type === 'radio' || type === 'checkbox') return !control.checked;
        return blankChoice(control.value, control.value);
    }

    function fillSelectOption(select, optionText) {
        var want = norm(optionText);
        if (!want || !select.options) return false;
        var i;
        for (i = 0; i < select.options.length; i++) {
            var opt = select.options[i];
            if (norm(opt.text) === want || norm(opt.value) === want) {
                if (select.selectedIndex === i) return false;
                select.selectedIndex = i;
                select.value = opt.value;
                fireControlChange(select);
                return true;
            }
        }
        return false;
    }

    function fillFormCondition(form, condition) {
        if (!form || !condition) return false;
        var field = tidy(condition.field);
        var option = condition.option || '';
        if (!field || !norm(option)) return false;
        var controls = form.querySelectorAll('select, input, textarea');
        var i;
        var changed = false;
        for (i = 0; i < controls.length; i++) {
            var control = controls[i];
            var tag = control.tagName ? control.tagName.toLowerCase() : '';
            if (insidePicker(control) || control.getAttribute('data-asset-tree') === '1') continue;
            if (tag !== 'select' && insideSelect2(control)) continue;
            var answer = answerOf(control, control.value || '', control.value || '');
            answer.label = fieldCaption(control);
            if (!sameName(condition.field, answer)) continue;
            if (tag === 'select') {
                if (!controlIsEmpty(control)) {
                    // Already filled — only skip if it already matches.
                    var cur = control.options && control.selectedIndex >= 0 ? control.options[control.selectedIndex] : null;
                    if (cur && sameOption(option, { text: cur.text || '', value: control.value || '' })) return false;
                    return false;
                }
                if (fillSelectOption(control, option)) changed = true;
                return changed;
            }
            var type = (control.type || '').toLowerCase();
            if (type === 'radio' || type === 'checkbox') {
                var choice = captionFor(control) || control.value || '';
                if (!sameOption(option, { text: choice, value: control.value || '' })) continue;
                if (control.checked) return false;
                control.checked = true;
                fireControlChange(control);
                return true;
            }
            if (type === 'hidden' || type === 'password' || type === 'file' || type === 'submit' || type === 'button') continue;
            if (!controlIsEmpty(control)) return false;
            control.value = option;
            fireControlChange(control);
            return true;
        }
        return changed;
    }

    function applyReverseConditions(picker, rule) {
        if (!picker || !rule || !rule.conditions || !rule.conditions.length) return false;
        var form = formOf(picker);
        var changed = false;
        var i;
        for (i = 0; i < rule.conditions.length; i++) {
            if (fillFormCondition(form, rule.conditions[i])) changed = true;
        }
        return changed;
    }

    function typeGroupId(nodes, placeId, typeKey) {
        if (!placeId || !typeKey) return null;
        var byId = indexOf(nodes);
        var found = null;
        (nodes || []).forEach(function (node) {
            if (found || !node || !node.group || node.typeKey !== typeKey) return;
            if (contains(byId, placeId, node.id)) found = node.id;
        });
        return found;
    }

    function depthOf(id, byId) {
        var depth = 0;
        var cursor = byId[id];
        var guard = 0;
        while (cursor && guard < 40) {
            depth++;
            cursor = cursor.parentId ? byId[cursor.parentId] : null;
            guard++;
        }
        return depth;
    }

    function indexOf(nodes) {
        var byId = {};
        (nodes || []).forEach(function (node) { byId[node.id] = node; });
        return byId;
    }

    function childrenOf(nodes, parentId) {
        return (nodes || []).filter(function (node) {
            return (node.parentId || null) === (parentId || null);
        });
    }

    function pathTo(byId, id) {
        var chain = [];
        var cursor = byId[id];
        var guard = 0;
        while (cursor && guard < 40) {
            chain.unshift(cursor);
            cursor = cursor.parentId ? byId[cursor.parentId] : null;
            guard++;
        }
        return chain;
    }

    function contains(byId, rootId, id) {
        var cursor = byId[id];
        var guard = 0;
        while (cursor && guard < 40) {
            if (cursor.id === rootId) return true;
            cursor = cursor.parentId ? byId[cursor.parentId] : null;
            guard++;
        }
        return false;
    }

    function caption(options, parent) {
        var label = '';
        options.forEach(function (node) {
            if (!label) label = node.typeLabel || '';
            else if (label !== node.typeLabel) label = '';
        });
        if (label) return label;
        return parent ? parent.name : '';
    }

    function mount(picker) {
        if (!picker || picker.getAttribute('data-ready') === '1') return;
        picker.setAttribute('data-ready', '1');
        var projectKey = picker.getAttribute('data-project') || '';
        var hidden = picker.valueInput || picker.querySelector('.asset-tree-picker-value');
        function commitValue(value) {
            var next = value == null ? '' : String(value);
            if (hidden.getAttribute('data-asset-committed') === next) return;
            hidden.value = next;
            hidden.setAttribute('data-asset-committed', next);
            signalField(hidden);
            holdPortalChoice(next);
        }
        var levels = picker.querySelector('.asset-tree-picker-levels');
        var current = picker.querySelector('.asset-tree-picker-current');
        var waitText = picker.getAttribute('data-wait') || phrase('wait');
        var chooseText = picker.getAttribute('data-choose') || phrase('choose');
        var emptyText = picker.getAttribute('data-empty') || phrase('empty');
        var flat = !!picker.valueInput;
        if (flat && (' ' + picker.className + ' ').indexOf(' asset-tree-picker-portal ') === -1) {
            picker.className += ' asset-tree-picker-portal';
        }
        if (!projectKey || !hidden || !levels) return;
        var nodes = null;
        var byId = {};
        var rules = [];
        var rulesReady = false;
        var nodesReady = false;
        var pickLayoutReady = false;
        var pickLayout = 'tile';
        var pickColumns = ['status', 'type', 'location', 'custodian'];
        var pickFoldOpen = false;
        var appliedRoot = undefined;
        var appliedLock = undefined;
        var searchByValue = {};

        ajax('/projects/' + encodeURIComponent(projectKey) + '/picker', function (status, payload) {
            nodesReady = true;
            nodes = status === 200 && payload ? payload : [];
            byId = indexOf(nodes);
            if (rulesReady && pickLayoutReady) applyPortal(true);
        });
        ajax('/projects/' + encodeURIComponent(projectKey) + '/portal-rules', function (status, payload) {
            rulesReady = true;
            rules = status === 200 && payload ? payload : [];
            if (nodesReady && pickLayoutReady) applyPortal(true);
        });
        ajax('/projects/' + encodeURIComponent(projectKey) + '/portal-pick-layout', function (status, payload) {
            pickLayoutReady = true;
            if (status === 200 && payload) {
                pickLayout = knownPickLayout(payload.layout);
                pickColumns = pickColumnList(payload.columns);
            }
            if (nodesReady && rulesReady) applyPortal(true);
        });

        function knownPickLayout(value) {
            var raw = String(value || '').toLowerCase();
            if (raw === 'tiles' || raw === 'tile' || raw === 'd') return 'tile';
            if (raw === 'cards' || raw === 'side' || raw === 'c') return 'side';
            if (raw === 'list' || raw === 'row' || raw === 'b') return 'row';
            if (raw === 'horizontal' || raw === 'a') return 'horizontal';
            if (raw === 'fold' || raw === 'e') return 'fold';
            return 'tile';
        }

        function pickColumnList(raw) {
            var text = String(raw == null ? '*' : raw).replace(/^\s+|\s+$/g, '');
            if (!text || text === '*') return ['key', 'type', 'status', 'location'];
            if (text === '-') return [];
            return text.split(',').map(function (part) {
                return String(part || '').replace(/^\s+|\s+$/g, '').toLowerCase();
            }).filter(function (part) { return !!part; });
        }

        function wantsPick(column) {
            return pickColumns.indexOf(column) >= 0;
        }

        function applyPortal(force) {
            if (!nodesReady || !rulesReady || !pickLayoutReady) return;
            var pinned = presetAssetId();
            // Always apply card/deep-link pin to the field value, even if the node is not
            // yet in the picker list (permissions/rules); form + intake still need the id.
            if (pinned && !hidden.value) commitValue(pinned);
            // From profile/card create: fill request fields from the reverse portal rule once.
            if (pinned && rules.length && picker.getAttribute('data-rule-filled') !== '1') {
                var reverse = ruleForAsset(rules, parseInt(pinned, 10), byId);
                if (reverse && applyReverseConditions(picker, reverse)) {
                    picker.setAttribute('data-rule-filled', '1');
                } else if (reverse) {
                    picker.setAttribute('data-rule-filled', '1');
                }
            }
            var locked = rules.length > 0;
            var rule = locked ? chooseRule(rules, readAnswers(picker), byId) : null;
            var rootId = rule ? rule.assetId : null;
            if (rule && rule.typeKey) {
                var typed = typeGroupId(nodes, rule.assetId, rule.typeKey);
                if (typed) rootId = typed;
            }
            if (!force && rootId === appliedRoot && locked === appliedLock) return;
            appliedRoot = rootId;
            appliedLock = locked;
            var value = hidden.value ? parseInt(hidden.value, 10) : null;
            if (locked || flat) {
                if (locked && !rootId && !pinned) {
                    commitValue('');
                    drawList(null, true);
                    return;
                }
                if (rootId && value && !listedContains(rootId, value) && String(value) !== pinned) {
                    commitValue('');
                }
                drawList(locked ? rootId : null, false);
                return;
            }
            if (rootId && (!value || !contains(byId, rootId, value))) {
                commitValue(String(rootId));
                value = rootId;
            }
            draw(value, rootId);
        }

        function listedContains(rootId, id) {
            var items = listed(rootId);
            for (var i = 0; i < items.length; i++) {
                if (items[i].id === id) return true;
            }
            return false;
        }

        function listed(rootId) {
            var items = [];
            (nodes || []).forEach(function (node) {
                if (rootId && !contains(byId, rootId, node.id)) return;
                items.push(node);
            });
            if (rootId && childrenOf(nodes, rootId).length) {
                items = items.filter(function (node) { return node.id !== rootId; });
            }
            items.sort(function (left, right) {
                return (left.name || '').localeCompare(right.name || '');
            });
            return items.filter(function (node) { return !node.group; });
        }

        function placeNames(node) {
            var chain = pathTo(byId, node.id);
            var names = [];
            chain.forEach(function (item) {
                if (item && item.group && item.name) names.push(item.name);
            });
            return names;
        }

        function shortPlacePath(names) {
            if (!names || !names.length) return '';
            if (names.length <= 3) return names.join(' / ');
            return names[0] + ' / … / ' + names[names.length - 2] + ' / ' + names[names.length - 1];
        }

        function fullPlacePath(names) {
            return (names || []).join(' / ');
        }

        /* Name first so a truncated select still shows the asset, not only the path. */
        function optionText(node) {
            var name = (node && node.name) || '';
            var places = placeNames(node);
            if (!places.length) return name;
            return name + ' · ' + shortPlacePath(places);
        }

        function optionTitle(node) {
            var name = (node && node.name) || '';
            var places = placeNames(node);
            if (!places.length) return name;
            return name + ' · ' + fullPlacePath(places);
        }

        function escapeHtml(value) {
            return String(value == null ? '' : value)
                .replace(/&/g, '&amp;')
                .replace(/</g, '&lt;')
                .replace(/>/g, '&gt;')
                .replace(/"/g, '&quot;');
        }

        function optionMarkup(node, selected) {
            var name = (node && node.name) || '';
            var places = placeNames(node);
            var path = selected ? shortPlacePath(places) : fullPlacePath(places);
            var html = '<span class="asset-tree-portal-opt">';
            html += '<span class="asset-tree-portal-opt-name">' + escapeHtml(name) + '</span>';
            if (path) html += '<span class="asset-tree-portal-opt-path">' + escapeHtml(path) + '</span>';
            html += '</span>';
            return html;
        }

        function searchBlob(node) {
            return [optionTitle(node), node && node.name, node && node.search, node && node.objectKey].join(' ');
        }

        function foldSearch(value) {
            return String(value || '').toUpperCase().replace(/Ё/g, 'Е');
        }

        function matcherTerm(term) {
            if (term == null) return '';
            if (typeof term === 'string') return term;
            if (typeof term === 'object') return term.term || term.text || '';
            return String(term);
        }

        function matcherLabel(text, option) {
            if (typeof text === 'string') return text;
            if (text && typeof text === 'object') return text.text || text.label || '';
            if (option && option.text) return option.text;
            if (option && option.textContent) return option.textContent;
            return '';
        }

        function matcherExtra(option, text) {
            var source = option;
            if (source && source.jquery) source = source[0];
            if (text && typeof text === 'object' && text.element) source = text.element;
            if (source && source.jquery) source = source[0];
            var extra = '';
            if (source && source.getAttribute) extra = source.getAttribute('data-search') || '';
            if (!extra && source && source.value && searchByValue[source.value]) extra = searchByValue[source.value];
            return extra;
        }

        function nodeMatches(node, term) {
            if (!term) return true;
            return foldSearch(optionText(node) + ' ' + searchBlob(node)).indexOf(foldSearch(term)) !== -1;
        }

        function anchorId(id) {
            var cursor = byId[id];
            var guard = 0;
            while (cursor && cursor.group && guard < 40) {
                cursor = cursor.parentId ? byId[cursor.parentId] : null;
                guard++;
            }
            return cursor ? cursor.id : null;
        }

        function eachSelect(accept) {
            var form = formOf(picker);
            var nodes = form.querySelectorAll('select');
            for (var i = 0; i < nodes.length; i++) {
                if (insidePicker(nodes[i]) || nodes[i].getAttribute('data-asset-tree') === '1') continue;
                if (accept(nodes[i])) return nodes[i];
            }
            return null;
        }

        function shown(node) {
            if (!node || !window.getComputedStyle) return false;
            var style = window.getComputedStyle(node);
            if (!style || style.display === 'none' || style.visibility === 'hidden') return false;
            if (node.getAttribute('aria-hidden') === 'true') return false;
            var box = node.getBoundingClientRect();
            return box.width >= 8 && box.height >= 8;
        }

        function visibleSelect() {
            return eachSelect(shown);
        }

        function canSelect2() {
            if (!flat || !window.AJS || !AJS.$ || !AJS.$.fn || typeof AJS.$.fn.auiSelect2 !== 'function') return false;
            return !!neighbourSelect2();
        }

        function neighbourSelect2() {
            var form = formOf(picker);
            var boxes = form.querySelectorAll('.select2-container');
            for (var i = 0; i < boxes.length; i++) {
                var box = boxes[i];
                if (!shown(box) || insidePicker(box)) continue;
                var source = null;
                if (box.id && box.id.indexOf('s2id_') === 0) source = document.getElementById(box.id.substring(5));
                if (!source) {
                    var prev = box.previousSibling;
                    while (prev && prev.nodeType !== 1) prev = prev.previousSibling;
                    if (prev && prev.tagName && prev.tagName.toLowerCase() === 'select') source = prev;
                }
                if (!source || source.getAttribute('data-asset-tree') === '1') continue;
                return { box: box, select: source };
            }
            return null;
        }

        function destroyEnhancement(select) {
            if (!select || !window.AJS || !AJS.$ || !AJS.$.fn || typeof AJS.$.fn.auiSelect2 !== 'function') return;
            var $select = AJS.$(select);
            if (!$select || !$select.data || !$select.data('select2')) return;
            try { $select.auiSelect2('destroy'); } catch (error) { /* already removed */ }
        }

        function enhanceSelect(select) {
            if (!canSelect2()) return false;
            var neighbour = neighbourSelect2();
            var opts = { minimumResultsForSearch: 0 };
            if (neighbour && AJS.$(neighbour.select).data) {
                var api = AJS.$(neighbour.select).data('select2');
                if (api && api.opts) {
                    if (api.opts.containerCssClass) opts.containerCssClass = api.opts.containerCssClass;
                }
                var width = neighbour.box.getBoundingClientRect().width;
                if (width >= 8) opts.width = Math.round(width) + 'px';
            }
            opts.matcher = function (term, text, option) {
                var needle = matcherTerm(term);
                var hay = foldSearch(matcherLabel(text, option) + ' ' + matcherExtra(option, text));
                var hit = !needle || hay.indexOf(foldSearch(needle)) >= 0;
                if (term && typeof term === 'object' && text && typeof text === 'object') {
                    return hit ? text : null;
                }
                return hit;
            };
            opts.escapeMarkup = function (markup) { return markup; };
            function nodeFromSelect2(item) {
                var option = item && (item.element ? (item.element[0] || item.element) : null);
                var raw = (item && item.id) || (option && option.getAttribute
                    ? (option.getAttribute('data-asset-id') || option.value)
                    : '') || '';
                var id = parseInt(raw, 10);
                return id ? byId[id] : null;
            }
            opts.formatResult = function (item) {
                var node = nodeFromSelect2(item);
                if (!node || node.group) return escapeHtml(item && item.text ? item.text : '');
                return optionMarkup(node, false);
            };
            /* Closed field stays one line like other portal selects. */
            opts.formatSelection = function (item) {
                var node = nodeFromSelect2(item);
                if (!node || node.group) return escapeHtml(item && item.text ? item.text : '');
                return escapeHtml(optionText(node));
            };
            var $select = AJS.$(select);
            try {
                $select.auiSelect2(opts);
            } catch (error) {
                return false;
            }
            function nodeOf(value) {
                if (!value) return null;
                if (value.nodeType === 1) return value;
                if (value[0] && value[0].nodeType === 1) return value[0];
                return null;
            }
            function markDrop(dropdown, width) {
                if (!dropdown || dropdown.nodeType !== 1) return;
                var cls = ' ' + dropdown.className + ' ';
                if (cls.indexOf(' asset-tree-portal-drop ') === -1) {
                    dropdown.className += ' asset-tree-portal-drop';
                }
                dropdown.className = dropdown.className.replace(/\bselect2-search-hidden\b/g, '');
                if ((' ' + dropdown.className + ' ').indexOf(' select2-with-searchbox ') === -1) {
                    dropdown.className += ' select2-with-searchbox';
                }
                dropdown.setAttribute('data-asset-tree-drop', '1');
                dropdown.style.setProperty('--asset-tree-drop-width', width + 'px');
                var search = dropdown.querySelector('.select2-search input');
                if (search) {
                    search.removeAttribute('aria-hidden');
                    if (!search.getAttribute('placeholder')) search.setAttribute('placeholder', phrase('find'));
                }
            }
            function alignDropdown() {
                var api = $select.data('select2');
                if (!api) return;
                var container = nodeOf(api.container);
                var choice = container ? container.querySelector('.select2-choice') : null;
                var measure = choice && shown(choice) ? choice : container;
                if (!measure) return;
                var width = Math.round(measure.getBoundingClientRect().width);
                if (width < 8) return;
                var seen = [];
                function add(node) {
                    node = nodeOf(node);
                    if (!node || seen.indexOf(node) !== -1) return;
                    seen.push(node);
                    markDrop(node, width);
                }
                add(api.dropdown);
                add(api.dropdownContainer);
                if (container) {
                    var nested = container.querySelectorAll('.select2-drop');
                    for (var i = 0; i < nested.length; i++) add(nested[i]);
                }
                if (container && (' ' + container.className + ' ').indexOf(' asset-tree-portal-select ') === -1) {
                    container.className += ' asset-tree-portal-select';
                }
                if (container) {
                    var chosen = container.querySelector('.select2-chosen');
                    if (chosen && chosen.style && chosen.style.setProperty) {
                        chosen.style.setProperty('max-width', 'none', 'important');
                        chosen.style.setProperty('width', 'auto', 'important');
                        chosen.style.setProperty('background', 'transparent', 'important');
                    }
                    var cover = container.querySelectorAll('input.select2-focusser, input.select2-offscreen');
                    for (var c = 0; c < cover.length; c++) {
                        var field = cover[c];
                        if (!field.style || !field.style.setProperty) continue;
                        field.style.setProperty('position', 'absolute', 'important');
                        field.style.setProperty('width', '1px', 'important');
                        field.style.setProperty('height', '1px', 'important');
                        field.style.setProperty('max-width', '1px', 'important');
                        field.style.setProperty('margin', '-1px', 'important');
                        field.style.setProperty('padding', '0', 'important');
                        field.style.setProperty('border', '0', 'important');
                        field.style.setProperty('overflow', 'hidden', 'important');
                        field.style.setProperty('clip', 'rect(0 0 0 0)', 'important');
                        field.style.setProperty('background', 'transparent', 'important');
                    }
                }
                var sampleChoice = null;
                var neighbour = neighbourSelect2();
                if (neighbour && neighbour.box) sampleChoice = neighbour.box.querySelector('.select2-choice');
                if (container && sampleChoice && window.getComputedStyle) {
                    var choiceBg = window.getComputedStyle(sampleChoice).backgroundColor;
                    if (choiceBg && choiceBg !== 'transparent' && choiceBg !== 'rgba(0, 0, 0, 0)') {
                        container.style.setProperty('--asset-tree-choice-bg', choiceBg);
                    }
                }
                var oursOpen = container && (' ' + container.className + ' ').indexOf(' select2-dropdown-open ') !== -1;
                if (oursOpen) {
                    var active = document.querySelectorAll('.select2-drop-active');
                    for (var j = 0; j < active.length; j++) add(active[j]);
                }
            }
            function hookPosition(api) {
                if (!api || typeof api.positionDropdown !== 'function' || api.positionDropdown._assetTree) return;
                var original = api.positionDropdown;
                var wrapped = function () {
                    var result = original.apply(this, arguments);
                    alignDropdown();
                    return result;
                };
                wrapped._assetTree = true;
                api.positionDropdown = wrapped;
            }
            if ($select.on) {
                $select.on('select2-open', function () {
                    hookPosition($select.data('select2'));
                    alignDropdown();
                    window.setTimeout(alignDropdown, 0);
                    window.setTimeout(function () {
                        alignDropdown();
                        var api = $select.data('select2');
                        var drop = nodeOf(api && api.dropdown);
                        var search = drop && drop.querySelector('.select2-search input');
                        if (search && typeof search.focus === 'function') search.focus();
                    }, 50);
                });
            }
            hookPosition($select.data('select2'));
            alignDropdown();
            return true;
        }

        function dressSelect(select) {
            var sample = visibleSelect();
            var className = sample && sample.className ? sample.className : '';
            if (className && !/hidden|offscreen|assistive/i.test(className)) select.className = className;
            else select.className = (select.className ? select.className + ' ' : '') + 'select';
            if (canSelect2() || !flat || !sample) return;
            var style = window.getComputedStyle(sample);
            var props = [
                'box-sizing', 'height', 'min-height',
                'padding-top', 'padding-right', 'padding-bottom', 'padding-left',
                'border-top-width', 'border-right-width', 'border-bottom-width', 'border-left-width',
                'border-top-style', 'border-right-style', 'border-bottom-style', 'border-left-style',
                'border-top-color', 'border-right-color', 'border-bottom-color', 'border-left-color',
                'border-top-left-radius', 'border-top-right-radius', 'border-bottom-right-radius', 'border-bottom-left-radius',
                'background-color', 'background-image', 'background-repeat', 'background-position', 'background-size',
                'color', 'font-style', 'font-weight', 'font-size', 'line-height', 'font-family',
                'box-shadow', 'appearance', '-webkit-appearance', '-moz-appearance', 'cursor'
            ];
            for (var p = 0; p < props.length; p++) {
                var value = style.getPropertyValue(props[p]);
                if (!value || value === 'none' || value === 'auto') continue;
                if (props[p] === 'width' || props[p] === 'height' || props[p] === 'min-height' || props[p] === 'max-width') continue;
                select.style.setProperty(props[p], value);
                if ((props[p] === 'appearance' || props[p] === '-webkit-appearance' || props[p] === '-moz-appearance') && value !== 'none') {
                    select.style.setProperty('background-image', 'none');
                }
            }
            var box = sample.getBoundingClientRect();
            select.style.setProperty('box-sizing', 'border-box');
            if (box.width >= 8) select.style.setProperty('width', Math.round(box.width) + 'px');
            if (box.height >= 8) {
                var size = Math.round(box.height) + 'px';
                select.style.setProperty('height', size);
                select.style.setProperty('min-height', size);
                select.style.setProperty('max-height', size);
            }
        }

        function attachSelect(select) {
            select.setAttribute('data-asset-tree', '1');
            if (!flat || !picker.parentNode) {
                levels.appendChild(select);
                return;
            }
            destroyEnhancement(picker.portalSelect);
            if (picker.portalSelect && picker.portalSelect.parentNode) {
                picker.portalSelect.parentNode.removeChild(picker.portalSelect);
            }
            picker.portalSelect = select;
            picker.parentNode.insertBefore(select, picker);
            enhanceSelect(select);
        }

        function blankLabel(fallback) {
            var sample = visibleSelect() || eachSelect(function () { return true; });
            if (sample && sample.options && sample.options.length) {
                var first = sample.options[0];
                var value = first.value || '';
                if (!value || value === '-1') return first.text || fallback;
            }
            return fallback;
        }

        function clearHint() {
            if (picker.portalHint && picker.portalHint.parentNode) {
                picker.portalHint.parentNode.removeChild(picker.portalHint);
            }
            picker.portalHint = null;
        }

        function clearPickPreview() {
            if (picker.portalPreview && picker.portalPreview.parentNode) {
                picker.portalPreview.parentNode.removeChild(picker.portalPreview);
            }
            picker.portalPreview = null;
            picker.portalPreviewId = null;
            picker.portalPreviewCard = null;
        }

        function hintAnchor() {
            var select = picker.portalSelect;
            if (!select || !select.parentNode) return null;
            if (select.id) {
                var box = document.getElementById('s2id_' + select.id);
                if (box && box.parentNode === select.parentNode) return box;
            }
            var next = select.nextSibling;
            while (next && next.nodeType !== 1) next = next.nextSibling;
            if (next && next.className && (' ' + next.className + ' ').indexOf(' select2-container ') !== -1) return next;
            return select;
        }

        function insertAfterAnchor(node) {
            var anchor = hintAnchor();
            if (anchor && anchor.parentNode) {
                if (anchor.nextSibling) anchor.parentNode.insertBefore(node, anchor.nextSibling);
                else anchor.parentNode.appendChild(node);
                return;
            }
            levels.appendChild(node);
        }

        function showHint(text) {
            clearHint();
            if (!text) return;
            var hint = el('p', 'asset-tree-picker-wait asset-tree-picker-portal-hint', text);
            insertAfterAnchor(hint);
            picker.portalHint = hint;
        }

        function previewCardFromNode(node) {
            return {
                id: node.id,
                name: node.name || '',
                objectKey: node.objectKey || '',
                typeName: node.typeLabel || '',
                status: node.status || '',
                statusLabel: '',
                location: fullPlacePath(placeNames(node)),
                place: shortPlacePath(placeNames(node)),
                showKey: !!(node.objectKey),
                showStatus: false,
                lines: [],
                photo: false
            };
        }

        function personName(who) {
            if (!who) return '';
            return who.displayName || who.name || who.userKey || '';
        }

        function addPreviewLine(host, label, value, keepEmpty) {
            if (!value && !keepEmpty) return;
            var field = el('p', 'asset-tree-picker-preview-line');
            if (label) field.appendChild(el('span', 'asset-tree-picker-preview-label', label));
            field.appendChild(el('span', 'asset-tree-picker-preview-value', value || '—'));
            host.appendChild(field);
        }

        function pickMedia(card, shell) {
            if (card.photo) {
                var picture = el('img', 'asset-tree-picker-preview-photo');
                picture.alt = '';
                picture.addEventListener('error', function () {
                    shell.classList.remove('has-photo');
                    if (picture.parentNode) {
                        var icon = portalIcon(card);
                        picture.parentNode.replaceChild(icon, picture);
                    }
                });
                showPortalPhoto(picture, card, function () {
                    shell.classList.remove('has-photo');
                    if (picture.parentNode) {
                        var icon = portalIcon(card);
                        picture.parentNode.replaceChild(icon, picture);
                    }
                });
                return picture;
            }
            return portalIcon(card);
        }

        function pickTitle(card, withStatusInline) {
            var row = el('div', 'asset-tree-picker-preview-title');
            row.appendChild(el('strong', null, card.name || ''));
            if (wantsPick('key') && card.objectKey) {
                row.appendChild(el('span', 'asset-tree-picker-preview-key', card.objectKey));
            }
            if (withStatusInline && wantsPick('status') && card.statusLabel) {
                var tone = card.statusCategory ? ('cat-' + card.statusCategory) : (card.status || '');
                row.appendChild(el('span', 'asset-tree-lozenge ' + tone, card.statusLabel));
            }
            return row;
        }

        function pickStatus(card) {
            if (!wantsPick('status') || !card.statusLabel) return null;
            var tone = card.statusCategory ? ('cat-' + card.statusCategory) : (card.status || '');
            return el('span', 'asset-tree-lozenge ' + tone, card.statusLabel);
        }

        function pickFacts(card, stacked) {
            var facts = el('div', 'asset-tree-picker-preview-lines');
            var place = card.location || card.place || '';
            if (wantsPick('custodian')) addPreviewLine(facts, phrase('previewCustodian'), personName(card.custodian), false);
            if (wantsPick('issued')) addPreviewLine(facts, phrase('previewIssued'), personName(card.issued), false);
            if (wantsPick('type')) addPreviewLine(facts, phrase('previewType'), card.typeName || '', false);
            if (wantsPick('location')) addPreviewLine(facts, phrase('previewPlace'), place, false);
            var skip = {};
            if (place) skip[place] = true;
            if (card.typeName) skip[card.typeName] = true;
            if (card.description) skip[card.description] = true;
            (card.lines || []).forEach(function (line) {
                if (!line || !line.value) return;
                if (skip[line.value]) return;
                addPreviewLine(facts, line.label || '', line.value, false);
            });
            if (wantsPick('description') && card.description && stacked) {
                facts.appendChild(el('p', 'asset-tree-picker-preview-note', card.description));
            }
            return facts;
        }

        function paintPickPreview(card) {
            if (!picker.portalPreview) return;
            var host = picker.portalPreview;
            var layout = knownPickLayout(pickLayout);
            host.className = 'asset-tree-picker-preview is-' + layout + (layout === 'fold' && !pickFoldOpen ? ' is-collapsed' : '');
            host.innerHTML = '';
            host.setAttribute('data-asset-id', String(card.id || ''));
            var shell = el('div', 'asset-tree-picker-preview-card');
            if (card.photo) shell.classList.add('has-photo');
            var media = pickMedia(card, shell);
            var body = el('div', 'asset-tree-picker-preview-copy');
            var status = pickStatus(card);
            var facts = pickFacts(card, layout === 'tile' || layout === 'side' || layout === 'fold' || layout === 'horizontal');

            if (layout === 'row') {
                shell.appendChild(media);
                body.appendChild(pickTitle(card, true));
                var bits = [];
                if (wantsPick('type') && card.typeName) bits.push(card.typeName);
                if (wantsPick('location') && (card.location || card.place)) bits.push(card.location || card.place);
                if (wantsPick('custodian') && personName(card.custodian)) bits.push(phrase('previewCustodian') + ': ' + personName(card.custodian));
                if (bits.length) body.appendChild(el('p', 'asset-tree-picker-preview-sub', bits.join(' · ')));
                shell.appendChild(body);
            } else if (layout === 'horizontal' || layout === 'side') {
                shell.appendChild(media);
                body.appendChild(pickTitle(card, false));
                if (status) body.appendChild(status);
                if (facts.childNodes.length) body.appendChild(facts);
                body.appendChild(el('p', 'asset-tree-picker-preview-hint', phrase('previewOpen')));
                shell.appendChild(body);
            } else if (layout === 'fold') {
                var head = el('div', 'asset-tree-picker-preview-fold-head');
                head.appendChild(media);
                var headCopy = el('div', 'asset-tree-picker-preview-fold-copy');
                headCopy.appendChild(pickTitle(card, false));
                var headMeta = el('div', 'asset-tree-picker-preview-sub');
                if (wantsPick('location') && (card.location || card.place)) {
                    headMeta.appendChild(document.createTextNode(card.location || card.place));
                }
                if (status) {
                    if (headMeta.childNodes.length) headMeta.appendChild(document.createTextNode(' · '));
                    headMeta.appendChild(status);
                }
                if (headMeta.childNodes.length) headCopy.appendChild(headMeta);
                head.appendChild(headCopy);
                var toggle = el('span', 'asset-tree-picker-preview-fold-toggle', pickFoldOpen ? phrase('previewHide') : phrase('previewShow'));
                head.appendChild(toggle);
                shell.appendChild(head);
                var panel = el('div', 'asset-tree-picker-preview-fold-body');
                if (facts.childNodes.length) panel.appendChild(facts);
                panel.appendChild(el('p', 'asset-tree-picker-preview-hint', phrase('previewOpenFull')));
                shell.appendChild(panel);
            } else {
                /* tile */
                shell.appendChild(media);
                body.appendChild(pickTitle(card, false));
                if (status) body.appendChild(status);
                if (facts.childNodes.length) body.appendChild(facts);
                body.appendChild(el('p', 'asset-tree-picker-preview-hint', phrase('previewOpen')));
                shell.appendChild(body);
            }
            host.appendChild(shell);
        }

        function showPickPreview(value) {
            var id = value ? parseInt(value, 10) : 0;
            var node = id ? byId[id] : null;
            if (!node || node.group) {
                clearPickPreview();
                return;
            }
            if (picker.portalPreviewId === id && picker.portalPreview) {
                paintPickPreview(picker.portalPreviewCard || previewCardFromNode(node));
                return;
            }
            clearPickPreview();
            pickFoldOpen = false;
            var button = el('button', 'asset-tree-picker-preview is-' + knownPickLayout(pickLayout));
            button.type = 'button';
            button.setAttribute('aria-label', phrase('previewOpen'));
            button.addEventListener('click', function (event) {
                event.preventDefault();
                var layout = knownPickLayout(pickLayout);
                if (layout === 'fold' && event.target && event.target.className
                    && (' ' + event.target.className + ' ').indexOf(' asset-tree-picker-preview-fold-toggle ') >= 0) {
                    pickFoldOpen = !pickFoldOpen;
                    paintPickPreview(picker.portalPreviewCard || previewCardFromNode(node));
                    return;
                }
                openPortalCard(id);
            });
            insertAfterAnchor(button);
            if (picker.portalHint && picker.portalHint.parentNode === button.parentNode) {
                button.parentNode.insertBefore(button, picker.portalHint);
            }
            picker.portalPreview = button;
            picker.portalPreviewId = id;
            picker.portalPreviewCard = previewCardFromNode(node);
            paintPickPreview(picker.portalPreviewCard);
            ajax('/portal/assets/' + id + '?view=pick', function (status, payload) {
                if (picker.portalPreviewId !== id || !picker.portalPreview) return;
                if (status !== 200 || !payload) return;
                picker.portalPreviewCard = payload;
                paintPickPreview(payload);
            });
        }

        function drawList(rootId, waiting) {
            levels.innerHTML = '';
            clearHint();
            clearPickPreview();
            if (picker.portalFind && picker.portalFind.parentNode) {
                picker.portalFind.parentNode.removeChild(picker.portalFind);
            }
            picker.portalFind = null;
            if (waiting) {
                var waitingSelect = el('select');
                dressSelect(waitingSelect);
                var placeholder = el('option', null, blankLabel('—'));
                placeholder.value = '';
                waitingSelect.appendChild(placeholder);
                attachSelect(waitingSelect);
                showHint(waitText);
                if (current) current.textContent = '';
                return;
            }
            var options = listed(rootId);
            var select = el('select');
            dressSelect(select);
            var empty = el('option', null, blankLabel(chooseText));
            empty.value = '';
            select.appendChild(empty);
            var query = '';
            function paintOptions() {
                while (select.options.length > 1) select.remove(1);
                options.forEach(function (node) {
                    var blob = searchBlob(node).replace(/^\s+|\s+$/g, '');
                    searchByValue[String(node.id)] = blob;
                    var chosen = hidden.value === String(node.id);
                    if (query && !chosen && !nodeMatches(node, query)) return;
                    var option = el('option', null, optionText(node));
                    option.value = String(node.id);
                    option.setAttribute('data-asset-id', String(node.id));
                    option.setAttribute('data-search', blob);
                    option.title = optionTitle(node);
                    if (chosen) option.selected = true;
                    select.appendChild(option);
                });
                if (hidden.value && !select.querySelector('option[value="' + hidden.value + '"]')) {
                    var extra = byId[parseInt(hidden.value, 10)];
                    if (extra && !extra.group) {
                        var kept = el('option', null, optionText(extra));
                        kept.value = String(extra.id);
                        kept.setAttribute('data-asset-id', String(extra.id));
                        kept.title = optionTitle(extra);
                        kept.selected = true;
                        select.appendChild(kept);
                    }
                }
            }
            paintOptions();
            attachSelect(select);
            bindAssetSelect(select, function () {
                commitValue(selectedAssetId(select));
                var picked = hidden.value ? parseInt(hidden.value, 10) : null;
                show(picked);
                showPickPreview(picked);
            });
            if (!select2Ready(select)) mountFind(select, paintOptions, function (value) { query = value; });
            if (!options.length) showHint(emptyText);
            show(hidden.value ? parseInt(hidden.value, 10) : null);
            showPickPreview(hidden.value ? parseInt(hidden.value, 10) : null);
        }

        function select2Ready(select) {
            return !!(window.AJS && AJS.$ && AJS.$(select).data && AJS.$(select).data('select2'));
        }

        function mountFind(select, paintOptions, remember) {
            if (!select.parentNode) return;
            var find = el('input', 'asset-tree-picker-find');
            find.type = 'search';
            find.setAttribute('autocomplete', 'off');
            find.placeholder = phrase('find');
            var width = select.style.getPropertyValue('width');
            if (width) find.style.setProperty('width', width);
            find.addEventListener('input', function () {
                var chosen = select.value;
                remember(find.value.replace(/^\s+|\s+$/g, '').toLowerCase());
                paintOptions();
                if (chosen) select.value = chosen;
            });
            select.parentNode.insertBefore(find, select);
            picker.portalFind = find;
        }

        function draw(value, rootId) {
            levels.innerHTML = '';
            if (rules.length && !rootId) {
                levels.appendChild(el('p', 'asset-tree-picker-wait', waitText));
                if (current) current.textContent = '';
                return;
            }
            var chain = value ? pathTo(byId, value) : [];
            var parent = null;
            var depth = 0;
            if (rootId && byId[rootId]) {
                var rootPath = pathTo(byId, rootId);
                levels.appendChild(el('p', 'asset-tree-picker-root', rootPath.map(function (node) { return node.name; }).join('  /  ')));
                parent = byId[rootId];
                depth = rootPath.length;
            }
            while (depth < 40) {
                var options = childrenOf(nodes, parent ? parent.id : null);
                if (!options.length) break;
                var chosen = chain[depth] || null;
                levels.appendChild(level(options, parent, chosen));
                if (!chosen) break;
                parent = chosen;
                depth++;
            }
            show(value);
        }

        function level(options, parent, chosen) {
            var wrap = el('label', 'asset-tree-picker-level');
            wrap.appendChild(el('span', null, caption(options, parent)));
            var select = el('select');
            dressSelect(select);
            var empty = el('option', null, '—');
            empty.value = '';
            select.appendChild(empty);
            options.forEach(function (node) {
                var option = el('option', null, node.name);
                option.value = String(node.id);
                option.setAttribute('data-asset-id', String(node.id));
                if (chosen && chosen.id === node.id) option.selected = true;
                select.appendChild(option);
            });
            bindAssetSelect(select, function () {
                var picked = selectedAssetId(select);
                var chosen = picked ? byId[parseInt(picked, 10)] : null;
                var cursor = chosen || parent;
                var stored = cursor ? anchorId(cursor.id) : null;
                commitValue(stored ? String(stored) : '');
                var rootId = appliedLock ? appliedRoot : null;
                draw(cursor ? cursor.id : null, rootId);
            });
            wrap.appendChild(select);
            return wrap;
        }

        function show(value) {
            if (!current) return;
            if (flat) {
                current.textContent = '';
                return;
            }
            var node = value ? byId[value] : null;
            if (!node || node.group) {
                current.textContent = '';
                return;
            }
            current.textContent = optionTitle(node);
            current.title = optionTitle(node);
        }

        picker.applyPortal = function () { applyPortal(false); };
    }

    function phrase(kind) {
        var lang = (document.documentElement.getAttribute('lang') || '').toLowerCase();
        var ru = lang.indexOf('ru') === 0;
        if (kind === 'choose') return ru ? 'Выберите актив' : 'Choose an asset';
        if (kind === 'empty') return ru ? 'В этом месте нет активов' : 'No assets in this place';
        if (kind === 'find') return ru ? 'Имя, ключ или поле' : 'Name, key, or field';
        if (kind === 'previewOpen') return ru ? 'Нажмите, чтобы открыть карточку' : 'Click to open the card';
        if (kind === 'previewOpenFull') return ru ? 'Открыть полную карточку' : 'Open full card';
        if (kind === 'previewHide') return ru ? 'Скрыть' : 'Hide';
        if (kind === 'previewShow') return ru ? 'Подробнее' : 'Details';
        if (kind === 'previewPlace') return ru ? 'Расположение' : 'Location';
        if (kind === 'previewType') return ru ? 'Тип' : 'Type';
        if (kind === 'previewCustodian') return ru ? 'МОЛ' : 'Custodian';
        if (kind === 'previewIssued') return ru ? 'Кому выдано' : 'Issued to';
        return ru
            ? 'Заполните поля выше. Список активов откроется на подходящей площадке.'
            : 'Fill in the fields above. The asset list will open at the matching place.';
    }

    function bootMarker() {
        return document.getElementById('asset-tree-portal-boot');
    }

    function projectFromPage() {
        var marker = bootMarker();
        if (marker && marker.getAttribute('data-project')) return marker.getAttribute('data-project');
        var meta = document.querySelector('meta[name="ajs-project-key"]');
        if (meta && meta.getAttribute('content')) return meta.getAttribute('content');
        var marked = document.querySelector('[data-project-key]');
        if (marked && marked.getAttribute('data-project-key')) return marked.getAttribute('data-project-key');
        var match = /(?:\?|&)project=([A-Za-z][A-Za-z0-9_]*)/.exec(window.location.search || '');
        if (match) return match[1];
        var embedded = /"projectKey"\s*:\s*"([A-Z][A-Z0-9_]*)"/.exec(document.body ? document.body.innerHTML : '');
        return embedded ? embedded[1] : '';
    }

    function fieldsFromPage() {
        var marker = bootMarker();
        if (!marker) return [];
        var parts = (marker.getAttribute('data-fields') || '').split(',');
        var ids = [];
        for (var i = 0; i < parts.length; i++) {
            var id = parts[i].replace(/^\s+|\s+$/g, '');
            if (id.indexOf('customfield_') === 0) ids.push(id);
        }
        return ids;
    }

    function portalIdFromLocation() {
        var match = /\/portal\/(\d+)/.exec(window.location.pathname || '');
        if (match) return match[1];
        var marker = bootMarker();
        if (marker && marker.getAttribute('data-portal')) return marker.getAttribute('data-portal');
        var meta = document.querySelector('meta[name="ajs-portal-id"], meta[name="ajs-portalid"]');
        return meta ? (meta.getAttribute('content') || '') : '';
    }

    var fieldContext = null;
    var fieldWaiters = null;

    function contextComplete(ctx) {
        return !!(ctx && ctx.projectKey && ctx.fieldsSettled);
    }

    function loadFieldContext(done) {
        if (contextComplete(fieldContext)) {
            done(fieldContext);
            return;
        }
        if (fieldWaiters) {
            fieldWaiters.push(done);
            return;
        }
        fieldWaiters = [done];
        var knownFields = fieldsFromPage();
        var ctx = {
            fields: knownFields,
            fieldsSettled: knownFields.length > 0,
            projectKey: projectFromPage()
        };
        var pending = 1;
        function finish() {
            if (--pending > 0) return;
            if (contextComplete(ctx)) fieldContext = ctx;
            var waiters = fieldWaiters;
            fieldWaiters = null;
            for (var i = 0; i < waiters.length; i++) waiters[i](ctx);
        }
        if (!ctx.fieldsSettled) {
            pending++;
            ajax('/asset-fields', function (status, payload) {
                if (status === 200 && payload && payload.fields) {
                    ctx.fields = payload.fields;
                    ctx.fieldsSettled = true;
                }
                finish();
            });
        }
        var portalId = portalIdFromLocation();
        if (!ctx.projectKey && portalId) {
            pending++;
            ajax('/portals/' + encodeURIComponent(portalId), function (status, payload) {
                if (status === 200 && payload && payload.projectKey) {
                    ctx.projectKey = payload.projectKey;
                    finish();
                    return;
                }
                serviceDeskProject(portalId, function (key) {
                    if (key) ctx.projectKey = key;
                    finish();
                });
            });
        }
        finish();
    }

    function serviceDeskProject(portalId, done) {
        var paths = ['/rest/servicedeskapi/portals/', '/rest/servicedeskapi/servicedesk/'];
        var index = 0;
        function next() {
            if (index >= paths.length) {
                done('');
                return;
            }
            var xhr = new XMLHttpRequest();
            xhr.open('GET', contextPath() + paths[index] + encodeURIComponent(portalId), true);
            index++;
            xhr.setRequestHeader('Accept', 'application/json');
            xhr.setRequestHeader('X-Atlassian-Token', 'no-check');
            xhr.onreadystatechange = function () {
                if (xhr.readyState !== 4) return;
                var key = '';
                if (xhr.status === 200 && xhr.responseText) {
                    try {
                        var payload = JSON.parse(xhr.responseText);
                        key = payload && payload.projectKey ? payload.projectKey : '';
                    } catch (error) {
                        key = '';
                    }
                }
                if (key) done(key);
                else next();
            };
            xhr.send(null);
        }
        next();
    }

    function hideNative(input) {
        input.setAttribute('data-asset-tree', '1');
        input.className = (input.className ? input.className + ' ' : '') + 'asset-tree-picker-native';
        if (!input.style || !input.style.setProperty) {
            input.style.display = 'none';
            return;
        }
        input.style.setProperty('display', 'none', 'important');
        input.style.setProperty('position', 'absolute', 'important');
        input.style.setProperty('width', '1px', 'important');
        input.style.setProperty('max-width', '1px', 'important');
        input.style.setProperty('height', '1px', 'important');
        input.style.setProperty('margin', '-1px', 'important');
        input.style.setProperty('padding', '0', 'important');
        input.style.setProperty('border', '0', 'important');
        input.style.setProperty('overflow', 'hidden', 'important');
        input.style.setProperty('clip', 'rect(0 0 0 0)', 'important');
        input.style.setProperty('background', 'transparent', 'important');
    }

    function adoptTextFields(ctx) {
        if (!ctx || !ctx.projectKey || !ctx.fields || !ctx.fields.length) return;
        for (var f = 0; f < ctx.fields.length; f++) {
            var id = ctx.fields[f];
            var inputs = document.querySelectorAll(
                'input[name="' + id + '"], textarea[name="' + id + '"], input[id="' + id + '"], textarea[id="' + id + '"]'
            );
            for (var i = 0; i < inputs.length; i++) {
                var input = inputs[i];
                if (input.type === 'hidden' || insidePicker(input)) continue;
                if (input.getAttribute('data-asset-tree') === '1') {
                    hideNative(input);
                    continue;
                }
                hideNative(input);
                var pinned = portalAssetFitsPage() ? presetAssetId() : '';
                if (pinned && !input.value) input.value = pinned;
                var picker = el('div', 'asset-tree-picker');
                picker.setAttribute('data-project', ctx.projectKey);
                picker.setAttribute('data-wait', phrase('wait'));
                picker.setAttribute('data-choose', phrase('choose'));
                picker.setAttribute('data-empty', phrase('empty'));
                picker.valueInput = input;
                picker.appendChild(el('div', 'asset-tree-picker-levels'));
                picker.appendChild(el('p', 'asset-tree-picker-current'));
                if (input.nextSibling) input.parentNode.insertBefore(picker, input.nextSibling);
                else if (input.parentNode) input.parentNode.appendChild(picker);
            }
        }
    }

    var PORTAL_ICONS = {
        laptop: 'M4 5h16a1 1 0 0 1 1 1v10H3V6a1 1 0 0 1 1-1zm1 2v7h14V7H5zM2 18h20v1.5a1 1 0 0 1-1 1H3a1 1 0 0 1-1-1V18z',
        medical: 'M12 21s-8-5.3-8-11a4.5 4.5 0 0 1 8-2.8A4.5 4.5 0 0 1 20 10c0 5.7-8 11-8 11zm-1.25-13v2.25H8.5v2.5h2.25V15h2.5v-2.25h2.25v-2.5h-2.25V8h-2.5z',
        device: 'M7 7h10v10H7V7zm2 2v6h6V9H9zm2-7h2v3h-2V2zm0 17h2v3h-2v-3zM2 11h3v2H2v-2zm17 0h3v2h-3v-2zM6 2h2v3H6V2zm10 0h2v3h-2V2zM6 19h2v3H6v-3zm10 0h2v3h-2v-3zM2 6h3v2H2V6zm17 0h3v2h-3V6zM2 16h3v2H2v-2zm17 0h3v2h-3v-2z',
        desktop: 'M3 4h18a1 1 0 0 1 1 1v11a1 1 0 0 1-1 1h-7v2h4v2H6v-2h4v-2H3a1 1 0 0 1-1-1V5a1 1 0 0 1 1-1zm1 2v9h16V6H4z',
        box: 'M12 3l9 4v10l-9 4-9-4V7l9-4zm0 2.2L6.5 7.6 12 10l5.5-2.4L12 5.2zM5 9.1v6.9l6 2.7v-6.9L5 9.1zm14 0l-6 2.7v6.9l6-2.7V9.1z'
    };
    var mineState = { payload: null, loading: false, query: '', searching: false, caret: 0, pane: 'own' };
    var MINE_LAYOUTS = [
        ['tiles', 'Плитка'],
        ['cards', 'Карточки'],
        ['list', 'Список']
    ];

    function knownMineLayout(value) {
        for (var i = 0; i < MINE_LAYOUTS.length; i++) {
            if (MINE_LAYOUTS[i][0] === value) return value;
        }
        return '';
    }

    function mineLayout() {
        var stored = '';
        try { stored = localStorage.getItem('asset-tree.portalMineLayout') || ''; } catch (error) { stored = ''; }
        return knownMineLayout(stored);
    }

    function groupMineLayout(group, data) {
        var chosen = mineLayout();
        if (chosen) return chosen;
        return knownMineLayout(group && group.layout) || knownMineLayout(data && data.layout) || 'tiles';
    }

    function shownMineLayout(data) {
        var chosen = mineLayout();
        if (chosen) return chosen;
        var seen = [];
        (data && data.projects || []).forEach(function (group) {
            var layout = groupMineLayout(group, data);
            if (seen.indexOf(layout) < 0) seen.push(layout);
        });
        return seen.length === 1 ? seen[0] : (knownMineLayout(data && data.layout) || seen[0] || 'tiles');
    }

    function chooseMineLayout(layout) {
        try { localStorage.setItem('asset-tree.portalMineLayout', layout); } catch (error) {}
        var existing = document.getElementById('asset-tree-portal-mine');
        if (existing) existing.removeAttribute('data-sig');
        paintPortalMine();
    }

    function mineStored(key, allowed, fallback) {
        var stored = '';
        try { stored = localStorage.getItem(key) || ''; } catch (error) { stored = ''; }
        return allowed.indexOf(stored) >= 0 ? stored : fallback;
    }

    function mineGroupMode() {
        return mineStored('asset-tree.portalMineGroup', ['place', 'type', 'none'], 'place');
    }

    function mineSortMode() {
        return mineStored('asset-tree.portalMineSort', ['name', 'place', 'type', 'status'], 'name');
    }

    function chooseMineOption(key, value) {
        try { localStorage.setItem(key, value); } catch (error) {}
        var existing = document.getElementById('asset-tree-portal-mine');
        if (existing) existing.removeAttribute('data-sig');
        paintPortalMine();
    }

    function mineText(card, kind) {
        if (kind === 'place') return card.place || 'Без площадки';
        if (kind === 'type') return card.typeName || 'Без типа';
        if (kind === 'status') return card.statusLabel || 'Без статуса';
        return card.name || '';
    }

    function mineFoldMap() {
        try {
            var parsed = JSON.parse(localStorage.getItem('asset-tree.portalMineFold') || '{}');
            return parsed && typeof parsed === 'object' ? parsed : {};
        } catch (error) {
            return {};
        }
    }

    function mineFoldKey(project, mode, name) {
        return mode + '\u0001' + (project || '') + '\u0001' + name;
    }

    function mineFolded(project, mode, name) {
        return !!mineFoldMap()[mineFoldKey(project, mode, name)];
    }

    function rememberMineFold(project, mode, name, folded) {
        var map = mineFoldMap();
        var key = mineFoldKey(project, mode, name);
        if (folded) map[key] = 1;
        else delete map[key];
        try { localStorage.setItem('asset-tree.portalMineFold', JSON.stringify(map)); } catch (error) {}
    }

    function mineQuietSelect(label, value, options, onChange) {
        var select = document.createElement('select');
        select.className = 'asset-tree-portal-mine-quiet';
        select.setAttribute('aria-label', label);
        options.forEach(function (item) {
            var option = document.createElement('option');
            option.value = item[0];
            option.textContent = item[1];
            if (item[0] === value) option.selected = true;
            select.appendChild(option);
        });
        select.addEventListener('change', function () { onChange(select.value); });
        return select;
    }

    function profilePage() {
        return /\/user\/profile(?:\/|$|\?)/.test(location.pathname || '');
    }

    function profileHost() {
        var selectors = ['.cv-profile', '.cv-user-profile', '.cp-profile', '.user-profile', '.asset-tree-profile-card', 'main', '#content'];
        for (var i = 0; i < selectors.length; i++) {
            var node = document.querySelector(selectors[i]);
            if (node) return node;
        }
        return document.body;
    }

    function safeColor(value) {
        return /^#[0-9a-fA-F]{3,8}$/.test(String(value || '')) ? String(value) : '#5D6B82';
    }

    function portalIcon(card) {
        var wrap = el('span', 'asset-tree-portal-mine-icon');
        var tone = safeColor(card.color);
        wrap.style.setProperty('background', tone, 'important');
        wrap.style.setProperty('background-color', tone, 'important');
        var path = PORTAL_ICONS[card.icon];
        if (path) {
            var svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
            svg.setAttribute('viewBox', '0 0 24 24');
            svg.setAttribute('aria-hidden', 'true');
            var shape = document.createElementNS('http://www.w3.org/2000/svg', 'path');
            shape.setAttribute('d', path);
            shape.setAttribute('fill', '#fff');
            svg.appendChild(shape);
            wrap.appendChild(svg);
        } else {
            wrap.textContent = String(card.name || '?').charAt(0).toUpperCase();
        }
        return wrap;
    }

    function mineSignature(data) {
        var parts = [data.title || '', String(data.total || 0), mineGroupMode(), mineSortMode(), mineState.pane || 'own'];
        (data.projects || []).forEach(function (group) {
            parts.push(group.key, String(group.count || 0));
            (group.charts || []).forEach(function (chart) {
                parts.push(chart.title, chart.kind, String(chart.total || 0), chart.totalText || '');
                (chart.rows || []).forEach(function (row) {
                    parts.push(row.label, String(row.count || 0), row.text || '', row.color || '');
                });
            });
            (group.assets || []).forEach(function (card) {
                parts.push(card.name, card.objectKey, card.role, card.statusLabel, card.typeName, card.place, card.showKey ? '1' : '0', card.showStatus ? '1' : '0', card.photo ? '1' : '0', card.sharedOnly ? '1' : '0');
                (card.lines || []).forEach(function (line) {
                    parts.push(line.label, line.value);
                });
            });
        });
        return parts.join('\u0001');
    }

    function portalSafeColor(value) {
        return /^#[0-9A-Fa-f]{6}$/.test(value || '') ? value : '#4C9AFF';
    }

    function renderMineCharts(data) {
        var charts = [];
        (data.projects || []).forEach(function (group) {
            (group.charts || []).forEach(function (chart) { charts.push(chart); });
        });
        if (!charts.length) return null;
        var block = el('section', 'asset-tree-portal-mine-charts');
        block.appendChild(el('h3', null, 'Отчёты'));
        charts.forEach(function (chart) {
            var card = el('article', 'asset-tree-portal-mine-chart');
            var head = el('div', 'asset-tree-portal-mine-chart-head');
            head.appendChild(el('strong', null, chart.title || ''));
            head.appendChild(el('span', null, chart.totalText || String(chart.total || 0)));
            card.appendChild(head);
            var rows = chart.rows || [];
            if (chart.kind === 'donut' && rows.length) card.appendChild(portalDonut(rows));
            card.appendChild(portalBars(rows));
            block.appendChild(card);
        });
        return block;
    }

    function portalBars(rows) {
        var list = el('div', 'asset-tree-portal-bars');
        var max = 1;
        rows.forEach(function (row) { if ((row.count || 0) > max) max = row.count; });
        rows.forEach(function (row) {
            var line = el('div', 'asset-tree-portal-bar');
            var name = el('span', null, row.label || '');
            name.title = row.label || '';
            line.appendChild(name);
            var track = el('span', 'asset-tree-portal-bar-track');
            var fill = el('span');
            fill.style.width = Math.max(2, Math.round(100 * (row.count || 0) / max)) + '%';
            fill.style.background = portalSafeColor(row.color);
            track.appendChild(fill);
            line.appendChild(track);
            line.appendChild(el('strong', null, row.text || String(row.count || 0)));
            list.appendChild(line);
        });
        return list;
    }

    function portalDonut(rows) {
        var total = 0;
        rows.forEach(function (row) { total += row.count || 0; });
        if (!total) return el('div');
        var svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
        svg.setAttribute('class', 'asset-tree-portal-donut');
        svg.setAttribute('viewBox', '0 0 42 42');
        svg.setAttribute('aria-hidden', 'true');
        var radius = 15.9;
        var length = 2 * Math.PI * radius;
        var offset = 0;
        rows.forEach(function (row) {
            var slice = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
            var part = (row.count || 0) / total;
            slice.setAttribute('cx', '21');
            slice.setAttribute('cy', '21');
            slice.setAttribute('r', String(radius));
            slice.setAttribute('fill', 'none');
            slice.setAttribute('stroke', portalSafeColor(row.color));
            slice.setAttribute('stroke-width', '6');
            slice.setAttribute('stroke-dasharray', (part * length) + ' ' + length);
            slice.setAttribute('stroke-dashoffset', String(-offset));
            slice.setAttribute('transform', 'rotate(-90 21 21)');
            svg.appendChild(slice);
            offset += part * length;
        });
        return svg;
    }

    function cardHaystack(group, card) {
        var parts = [group.key, card.name, card.objectKey, card.role, card.status, card.statusLabel];
        (card.lines || []).forEach(function (line) {
            parts.push(line.label, line.value);
        });
        return norm(parts.join(' '));
    }

    function applyMineFilter(root) {
        if (!root) return;
        var needle = norm(mineState.query);
        if (needle) root.classList.add('is-searching');
        else root.classList.remove('is-searching');
        var cards = root.querySelectorAll('.asset-tree-portal-mine-card');
        var shown = 0;
        for (var i = 0; i < cards.length; i++) {
            var hit = !needle || (cards[i].getAttribute('data-hay') || '').indexOf(needle) !== -1;
            if (hit) cards[i].classList.remove('is-hidden');
            else cards[i].classList.add('is-hidden');
            cards[i].style.display = hit ? '' : 'none';
            if (hit) shown++;
        }
        var buckets = root.querySelectorAll('.asset-tree-portal-mine-bucket');
        for (var b = 0; b < buckets.length; b++) {
            var bucketHit = buckets[b].querySelector('.asset-tree-portal-mine-card:not(.is-hidden)');
            buckets[b].style.display = bucketHit ? '' : 'none';
        }
        var groups = root.querySelectorAll('.asset-tree-portal-mine-group');
        for (var g = 0; g < groups.length; g++) {
            var visible = groups[g].querySelector('.asset-tree-portal-mine-card:not(.is-hidden)');
            var charts = groups[g].querySelector('.asset-tree-portal-mine-chart');
            if (visible || charts) groups[g].classList.remove('is-hidden');
            else groups[g].classList.add('is-hidden');
            groups[g].style.display = (visible || charts) ? '' : 'none';
        }
        var empty = root.querySelector('.asset-tree-portal-mine-empty');
        if (empty) empty.hidden = shown > 0 || cards.length === 0;
        var count = root.querySelector('.asset-tree-portal-mine-count');
        if (count) count.textContent = needle ? (shown + ' / ' + (count.getAttribute('data-total') || '0')) : (count.getAttribute('data-label') || '');
    }

    function mineCounts(data) {
        var own = 0;
        var clinic = 0;
        (data.projects || []).forEach(function (group) {
            (group.assets || []).forEach(function (card) {
                if (card.sharedOnly) clinic++;
                else own++;
            });
        });
        return { own: own, clinic: clinic };
    }

    function renderMine(data) {
        var counts = mineCounts(data);
        if (mineState.pane === 'clinic' && !counts.clinic && counts.own) mineState.pane = 'own';
        if (mineState.pane !== 'clinic' && !counts.own && counts.clinic) mineState.pane = 'clinic';
        var pane = mineState.pane === 'clinic' ? 'clinic' : 'own';
        var visibleTotal = pane === 'clinic' ? counts.clinic : counts.own;
        var split = counts.own > 0 && counts.clinic > 0;
        var root = el('div', 'asset-tree-portal-mine-body');
        var head = el('div', 'asset-tree-portal-mine-head');
        var titles = el('div', 'asset-tree-portal-mine-titles');
        titles.appendChild(el('h2', null, data.title || 'My assets'));
        var countLabel = split ? String(visibleTotal) : (data.totalLabel || '');
        var count = el('span', 'asset-tree-portal-mine-count', countLabel);
        count.setAttribute('data-label', countLabel);
        count.setAttribute('data-total', String(split ? visibleTotal : (data.total || 0)));
        if (!split) titles.appendChild(count);
        if (pane === 'clinic' && !split) titles.appendChild(el('span', 'asset-tree-portal-mine-note', 'Оборудование площадки'));
        head.appendChild(titles);
        var search = null;
        root.appendChild(head);
        var charts = renderMineCharts(data);
        if (charts) root.appendChild(charts);
        if (split) {
            var panes = el('div', 'asset-tree-portal-mine-panes');
            panes.setAttribute('role', 'tablist');
            [['own', 'Моё', counts.own], ['clinic', 'Площадка', counts.clinic]].forEach(function (item) {
                var active = item[0] === pane;
                var pick = el('button', 'asset-tree-portal-mine-pane' + (active ? ' is-active' : ''));
                pick.type = 'button';
                pick.setAttribute('role', 'tab');
                pick.setAttribute('aria-selected', active ? 'true' : 'false');
                pick.appendChild(document.createTextNode(item[1]));
                var num = el('span', active ? 'asset-tree-portal-mine-count' : 'asset-tree-portal-mine-pane-count', String(item[2]));
                if (active) {
                    num.setAttribute('data-label', String(item[2]));
                    num.setAttribute('data-total', String(item[2]));
                }
                pick.appendChild(num);
                pick.addEventListener('click', function () {
                    if (mineState.pane === item[0]) return;
                    mineState.pane = item[0];
                    mineState.query = '';
                    paintPortalMine();
                });
                panes.appendChild(pick);
            });
            root.appendChild(panes);
        }
        if (!data.total) return root;
        var bar = el('div', 'asset-tree-portal-mine-bar');
        search = el('input', 'asset-tree-portal-mine-search');
        search.type = 'search';
        search.placeholder = 'Поиск по имени, ключу или полю';
        search.setAttribute('aria-label', 'Поиск по своим активам');
        search.value = mineState.query || '';
        search.addEventListener('keydown', function (event) {
            if (event.key === 'Enter' || event.keyCode === 13) {
                event.preventDefault();
                event.stopPropagation();
            }
        });
        search.addEventListener('input', function () {
            mineState.query = search.value;
            mineState.searching = true;
            mineState.caret = search.selectionStart || search.value.length;
            applyMineFilter(root);
        });
        search.addEventListener('blur', function () { mineState.searching = false; });
        var quiet = el('div', 'asset-tree-portal-mine-quiet-row');
        quiet.appendChild(mineQuietSelect('Вид', shownMineLayout(data), MINE_LAYOUTS, chooseMineLayout));
        quiet.appendChild(mineQuietSelect('Группировка', mineGroupMode(), [
            ['place', 'Площадка'],
            ['type', 'Тип'],
            ['none', 'Списком']
        ], function (value) { chooseMineOption('asset-tree.portalMineGroup', value); }));
        quiet.appendChild(mineQuietSelect('Сортировка', mineSortMode(), [
            ['name', 'Имя'],
            ['place', 'Площадка'],
            ['type', 'Тип'],
            ['status', 'Статус']
        ], function (value) { chooseMineOption('asset-tree.portalMineSort', value); }));
        bar.appendChild(search);
        bar.appendChild(quiet);
        root.appendChild(bar);
        var empty = el('p', 'asset-tree-portal-mine-empty', 'Ничего не найдено');
        empty.hidden = true;
        root.appendChild(empty);
        (data.projects || []).forEach(function (group) {
            var cards = (group.assets || []).filter(function (card) {
                return pane === 'clinic' ? !!card.sharedOnly : !card.sharedOnly;
            });
            if (!cards.length) return;
            var sort = mineSortMode();
            cards.sort(function (left, right) {
                var compared = mineText(left, sort).localeCompare(mineText(right, sort), 'ru');
                if (compared) return compared;
                return (left.name || '').localeCompare(right.name || '', 'ru');
            });
            var mode = mineGroupMode();
            var buckets = [];
            var bucketIndex = {};
            cards.forEach(function (card) {
                var name = mode === 'none' ? '' : mineText(card, mode);
                if (!bucketIndex[name]) {
                    bucketIndex[name] = { name: name, cards: [] };
                    buckets.push(bucketIndex[name]);
                }
                bucketIndex[name].cards.push(card);
            });
            if (mode !== 'none') {
                buckets.sort(function (left, right) { return left.name.localeCompare(right.name, 'ru'); });
            }
            var block = el('section', 'asset-tree-portal-mine-group');
            if (!mineLayout()) block.classList.add('is-' + groupMineLayout(group, data));
            if (group.key) {
                var title = el('h3', null);
                title.appendChild(el('strong', null, group.key || ''));
                title.appendChild(document.createTextNode(' ' + (group.countLabel || '')));
                block.appendChild(title);
            }
            buckets.forEach(function (bucket) {
                var section = el('div', 'asset-tree-portal-mine-bucket');
                var grid = el('div', 'asset-tree-portal-mine-grid');
                if (bucket.name) {
                    var folded = mineFolded(group.key, mode, bucket.name);
                    if (folded) section.classList.add('is-collapsed');
                    var heading = el('h4');
                    var toggle = el('button', 'asset-tree-portal-mine-fold');
                    toggle.type = 'button';
                    toggle.setAttribute('aria-expanded', folded ? 'false' : 'true');
                    toggle.appendChild(el('i', 'asset-tree-portal-mine-chevron'));
                    toggle.appendChild(el('span', 'asset-tree-portal-mine-fold-name', bucket.name));
                    toggle.appendChild(el('span', 'asset-tree-portal-mine-fold-count', String(bucket.cards.length)));
                    toggle.addEventListener('click', function () {
                        var next = !section.classList.contains('is-collapsed');
                        section.classList.toggle('is-collapsed', next);
                        toggle.setAttribute('aria-expanded', next ? 'false' : 'true');
                        rememberMineFold(group.key, mode, bucket.name, next);
                    });
                    heading.appendChild(toggle);
                    section.appendChild(heading);
                }
                bucket.cards.forEach(function (card) {
                var item = el('article', 'asset-tree-portal-mine-card');
                item.setAttribute('data-hay', cardHaystack(group, card));
                item.appendChild(portalIcon(card));
                var body = el('div', 'asset-tree-portal-mine-copy');
                var row = el('div', 'asset-tree-portal-mine-title');
                row.appendChild(el('strong', null, card.name || ''));
                if (card.showKey && card.objectKey) row.appendChild(el('span', 'asset-tree-portal-mine-key', card.objectKey));
                if (card.showStatus && card.statusLabel) {
                    var tone = card.statusCategory ? ('cat-' + card.statusCategory) : (card.status || '');
                    row.appendChild(el('span', 'asset-tree-lozenge ' + tone, card.statusLabel));
                }
                body.appendChild(row);
                if (card.role) body.appendChild(el('p', 'asset-tree-portal-mine-role', card.role));
                var lines = el('div', 'asset-tree-portal-mine-lines');
                (card.lines || []).forEach(function (line) {
                    var field = el('p', 'asset-tree-portal-mine-line');
                    field.appendChild(el('span', null, line.label || ''));
                    field.appendChild(document.createTextNode(line.value || ''));
                    lines.appendChild(field);
                });
                if (lines.childNodes.length) body.appendChild(lines);
                item.appendChild(body);
                if (card.photo) {
                    item.classList.add('has-photo');
                    var picture = el('img', 'asset-tree-portal-mine-photo');
                    picture.alt = '';
                    picture.addEventListener('error', function () {
                        item.classList.remove('has-photo');
                        if (picture.parentNode) picture.parentNode.removeChild(picture);
                    });
                    showPortalPhoto(picture, card, function () {
                        item.classList.remove('has-photo');
                        if (picture.parentNode) picture.parentNode.removeChild(picture);
                    });
                    item.appendChild(picture);
                }
                item.tabIndex = 0;
                item.setAttribute('role', 'button');
                item.addEventListener('click', function () { openPortalCard(card.id); });
                item.addEventListener('keydown', function (event) {
                    if (event.key === 'Enter' || event.keyCode === 13) openPortalCard(card.id);
                });
                grid.appendChild(item);
                });
                section.appendChild(grid);
                block.appendChild(section);
            });
            if (cards.length) root.appendChild(block);
        });
        applyMineFilter(root);
        if (mineState.searching) {
            setTimeout(function () {
                if (!search.parentNode) return;
                search.focus();
                if (search.setSelectionRange) search.setSelectionRange(mineState.caret, mineState.caret);
            }, 0);
        }
        return root;
    }

    function sendJson(method, path, body, callback) {
        var xhr = new XMLHttpRequest();
        xhr.open(method, contextPath() + '/rest/asset-tree/1.0' + path, true);
        xhr.setRequestHeader('Accept', 'application/json');
        xhr.setRequestHeader('Content-Type', 'application/json');
        xhr.setRequestHeader('X-Atlassian-Token', 'no-check');
        xhr.onreadystatechange = function () {
            if (xhr.readyState !== 4) return;
            var payload = null;
            if (xhr.responseText) {
                try { payload = JSON.parse(xhr.responseText); } catch (error) { payload = null; }
            }
            callback(xhr.status, payload);
        };
        xhr.send(body ? JSON.stringify(body) : null);
    }

    function portalInitials(name) {
        var parts = String(name || '').trim().split(/\s+/);
        if (!parts[0]) return '';
        return ((parts[0].charAt(0) || '') + (parts.length > 1 ? parts[1].charAt(0) : '')).toUpperCase();
    }

    function portalFileUrl(id, extra) {
        return contextPath() + '/plugins/servlet/asset-tree-file?id=' + encodeURIComponent(id) + (extra || '');
    }

    function closePortalCard() {
        var open = document.getElementById('asset-tree-portal-dialog');
        if (!open) return;
        if (open._onKey) document.removeEventListener('keydown', open._onKey);
        if (open.parentNode) open.parentNode.removeChild(open);
        document.documentElement.classList.remove('asset-tree-portal-open');
        if (document.body) document.body.classList.remove('asset-tree-portal-open');
    }

    function openPortalCard(id) {
        if (!id) return;
        closePortalCard();
        var overlay = el('div', 'asset-tree-portal-dialog');
        overlay.id = 'asset-tree-portal-dialog';
        overlay.addEventListener('click', function (event) {
            if (event.target === overlay) closePortalCard();
        });
        var dialog = el('div', 'asset-tree-portal-sheet');
        dialog.appendChild(el('p', 'asset-tree-portal-loading', '...'));
        overlay.appendChild(dialog);
        function onKey(event) {
            if ((event.key === 'Escape' || event.keyCode === 27) && !document.querySelector('.asset-tree-preview-overlay')) closePortalCard();
        }
        overlay._onKey = onKey;
        document.addEventListener('keydown', onKey);
        document.documentElement.classList.add('asset-tree-portal-open');
        document.body.classList.add('asset-tree-portal-open');
        document.body.appendChild(overlay);
        function paint(card) {
            dialog.innerHTML = '';
            dialog.className = 'asset-tree-portal-sheet';
            var head = el('div', 'asset-tree-portal-sheet-head');
            head.appendChild(portalIcon(card));
            var titles = el('div', 'asset-tree-portal-sheet-titles');
            titles.appendChild(el('h2', null, card.name || ''));
            var meta = el('div', 'asset-tree-portal-sheet-meta');
            if (card.objectKey) meta.appendChild(el('span', null, card.objectKey));
            if (card.role) meta.appendChild(el('span', null, card.role));
            if (card.statusLabel) {
                var tone = card.statusCategory ? ('cat-' + card.statusCategory) : (card.status || '');
                meta.appendChild(el('span', 'asset-tree-lozenge ' + tone, card.statusLabel));
            }
            titles.appendChild(meta);
            head.appendChild(titles);
            var actions = el('div', 'asset-tree-portal-head-actions');
            var ask = el('button', 'asset-tree-portal-send', portalText('create'));
            ask.type = 'button';
            var miss = el('p', 'asset-tree-portal-request-help', '');
            miss.hidden = true;
            ask.addEventListener('click', function () { openStandardPortal(card, actions); });
            actions.appendChild(ask);
            actions.appendChild(miss);
            head.appendChild(actions);
            var closer = el('button', 'asset-tree-portal-close', '');
            closer.type = 'button';
            closer.setAttribute('aria-label', 'Закрыть');
            closer.appendChild(portalGlyph('M6 6l12 12M18 6L6 18'));
            closer.addEventListener('click', closePortalCard);
            head.appendChild(closer);
            dialog.appendChild(head);
            var body = el('div', 'asset-tree-portal-sheet-body');
            var details = portalSection('Детали');
            var grid = el('div', 'asset-tree-portal-fields');
            var described = false;
            (card.lines || []).forEach(function (line) {
                grid.appendChild(portalFact(line.label || '', line.value || ''));
                if (card.description && line.value === card.description) described = true;
            });
            if (!grid.childNodes.length && card.location) grid.appendChild(portalFact('Расположение', card.location));
            if (grid.childNodes.length) details.appendChild(grid);
            if (card.description && !described) details.appendChild(el('p', 'asset-tree-portal-prose', card.description));
            var showDetails = details.childNodes.length > 1;
            if (card.photo) {
                var row = el('div', 'asset-tree-portal-detail-row');
                var main = el('div', 'asset-tree-portal-detail-main');
                while (details.childNodes.length > 1) {
                    main.appendChild(details.childNodes[1]);
                }
                if (main.childNodes.length) row.appendChild(main);
                var frame = el('div', 'asset-tree-portal-photo-frame');
                var picture = el('img', 'asset-tree-portal-photo');
                picture.alt = '';
                picture.addEventListener('click', function (event) { event.stopPropagation(); });
                showPortalPhoto(picture, card, function () {
                    if (frame.parentNode) frame.parentNode.removeChild(frame);
                });
                frame.appendChild(picture);
                row.appendChild(frame);
                details.appendChild(row);
                body.appendChild(details);
            } else if (showDetails) {
                body.appendChild(details);
            }
            var people = portalSection('Люди');
            var peopleGrid = el('div', 'asset-tree-portal-people-grid');
            peopleGrid.appendChild(portalPerson('МОЛ', card.custodian));
            peopleGrid.appendChild(portalPerson('Кому выдано', card.issued));
            people.appendChild(peopleGrid);
            people.appendChild(portalShareBlock(card));
            body.appendChild(people);
            body.appendChild(portalFiles(card));
            body.appendChild(portalComments(card));
            dialog.appendChild(body);
        }
        ajax('/portal/assets/' + id, function (status, payload) {
            if (status !== 200 || !payload) {
                dialog.innerHTML = '';
                dialog.appendChild(el('p', null, 'Карточка недоступна'));
                return;
            }
            paint(payload);
        });
    }

    function portalPhotoUrl(card) {
        var stamp = card && card.updated ? encodeURIComponent(card.updated) : '';
        return contextPath() + '/rest/asset-tree/1.0/portal/assets/' + encodeURIComponent(card.id) + '/photo' + (stamp ? '?v=' + stamp : '');
    }

    var photoJobs = [];
    var photoBusy = 0;
    var PHOTO_LIMIT = 6;

    function showPortalPhoto(picture, card, onFail) {
        photoJobs.push({ picture: picture, card: card, onFail: onFail });
        pumpPortalPhotos();
    }

    function pumpPortalPhotos() {
        while (photoBusy < PHOTO_LIMIT && photoJobs.length) {
            (function (job) {
                photoBusy += 1;
                loadPortalPhoto(job.picture, job.card, function (ok) {
                    photoBusy -= 1;
                    if (!ok && job.onFail) job.onFail();
                    pumpPortalPhotos();
                });
            })(photoJobs.shift());
        }
    }

    function loadPortalPhoto(picture, card, done) {
        var xhr = new XMLHttpRequest();
        xhr.open('GET', portalPhotoUrl(card), true);
        xhr.responseType = 'blob';
        xhr.setRequestHeader('Accept', 'image/png,image/jpeg,image/gif,*/*');
        xhr.setRequestHeader('X-Atlassian-Token', 'no-check');
        xhr.onreadystatechange = function () {
            if (xhr.readyState !== 4) return;
            var blob = xhr.response;
            if (xhr.status !== 200 || !blob || !blob.size) {
                done(false);
                return;
            }
            var header = String(xhr.getResponseHeader('Content-Type') || '').split(';')[0].replace(/\s/g, '').toLowerCase();
            if (header.indexOf('image/') === 0) {
                picture.src = (window.URL || window.webkitURL).createObjectURL(blob);
                done(true);
                return;
            }
            var reader = new FileReader();
            reader.onload = function () {
                var bytes = new Uint8Array(reader.result || new ArrayBuffer(0));
                var png = bytes.length >= 4 && bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47;
                var jpeg = bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff;
                if (!png && !jpeg) {
                    done(false);
                    return;
                }
                var typed = blob.slice(0, blob.size, png ? 'image/png' : 'image/jpeg');
                picture.src = (window.URL || window.webkitURL).createObjectURL(typed);
                done(true);
            };
            reader.onerror = function () { done(false); };
            reader.readAsArrayBuffer(blob.slice(0, 12));
        };
        xhr.send(null);
    }

    function portalSection(title) {
        var section = el('section', 'asset-tree-portal-section');
        section.appendChild(el('h3', null, title));
        return section;
    }

    function portalFact(label, value) {
        var fact = el('div', 'asset-tree-portal-fact');
        fact.appendChild(el('span', null, label));
        fact.appendChild(el('strong', null, value));
        return fact;
    }

    function portalGlyph(d) {
        var svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
        svg.setAttribute('viewBox', '0 0 24 24');
        svg.setAttribute('aria-hidden', 'true');
        var path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
        path.setAttribute('d', d);
        path.setAttribute('fill', 'none');
        path.setAttribute('stroke', 'currentColor');
        path.setAttribute('stroke-width', '1.8');
        path.setAttribute('stroke-linecap', 'round');
        svg.appendChild(path);
        return svg;
    }

    function portalAvatar(profile) {
        var who = profile && profile.displayName ? profile.displayName : '';
        var url = profile && profile.avatarUrl ? profile.avatarUrl : '';
        if (url) {
            var img = el('img', 'asset-tree-portal-avatar');
            img.src = url;
            img.alt = '';
            img.addEventListener('error', function () {
                var fallback = el('span', 'asset-tree-portal-avatar' + (who ? '' : ' is-blank'), who ? portalInitials(who) : '');
                if (img.parentNode) img.parentNode.replaceChild(fallback, img);
            });
            return img;
        }
        return el('span', 'asset-tree-portal-avatar' + (who ? '' : ' is-blank'), who ? portalInitials(who) : '');
    }

    function portalPerson(label, profile, extra) {
        var field = el('div', 'asset-tree-portal-person');
        if (label) field.appendChild(el('div', 'asset-tree-portal-person-label', label));
        var who = profile && profile.displayName ? profile.displayName : '';
        if (!who) {
            var empty = el('div', 'asset-tree-portal-person-empty', 'Не назначен');
            if (extra) empty.appendChild(extra);
            field.appendChild(empty);
            return field;
        }
        var row = el('div', 'asset-tree-portal-face');
        row.appendChild(portalAvatar(who ? profile : null));
        var text = el('div', 'asset-tree-portal-person-text');
        text.appendChild(el('strong', null, who || 'Не назначен'));
        if (profile && profile.email) text.appendChild(el('span', null, profile.email));
        if (extra) text.appendChild(extra);
        row.appendChild(text);
        field.appendChild(row);
        return field;
    }

    function portalShareBlock(card) {
        var field = el('div', 'asset-tree-portal-person');
        field.appendChild(el('div', 'asset-tree-portal-person-label', 'Общий доступ'));
        var shares = card.shares || [];
        var mine = !shares.some(function (person) { return person && person.userKey === card.viewerKey; });
        if (!shares.length && card.viewerKey && mine) {
            var self = el('button', 'asset-tree-portal-textbtn', 'Добавить меня');
            self.type = 'button';
            self.addEventListener('click', function () {
                sendJson('POST', '/portal/assets/' + card.id + '/shares', { userKey: card.viewerKey }, function (status) {
                    if (status >= 200 && status < 300) openPortalCard(card.id);
                });
            });
            field.appendChild(self);
        }
        shares.forEach(function (person) {
            var remove = el('button', 'asset-tree-portal-textbtn', 'Убрать');
            remove.type = 'button';
            remove.addEventListener('click', function () {
                sendJson('DELETE', '/portal/assets/' + card.id + '/shares/' + encodeURIComponent(person.userKey), null, function (status) {
                    if (status >= 200 && status < 300) openPortalCard(card.id);
                });
            });
            field.appendChild(portalPerson('', person, remove).querySelector('.asset-tree-portal-face'));
        });
        var tools = el('div', 'asset-tree-portal-share-tools');
        if (shares.length && card.viewerKey && mine) {
            var addMe = el('button', 'asset-tree-portal-textbtn', 'Добавить меня');
            addMe.type = 'button';
            addMe.addEventListener('click', function () {
                sendJson('POST', '/portal/assets/' + card.id + '/shares', { userKey: card.viewerKey }, function (status) {
                    if (status >= 200 && status < 300) openPortalCard(card.id);
                });
            });
            tools.appendChild(addMe);
        }
        var search = el('input');
        search.type = 'search';
        search.placeholder = 'Добавить человека';
        var hits = el('div', 'asset-tree-portal-hits');
        var timer = null;
        search.addEventListener('input', function () {
            clearTimeout(timer);
            timer = setTimeout(function () {
                var query = search.value.replace(/^\s+|\s+$/g, '');
                hits.innerHTML = '';
                if (query.length < 2) return;
                ajax('/users?q=' + encodeURIComponent(query), function (status, payload) {
                    hits.innerHTML = '';
                    if (status !== 200) return;
                    (payload || []).forEach(function (user) {
                        var taken = (card.shares || []).some(function (person) { return person && person.userKey === user.userKey; });
                        if (taken) return;
                        var hit = el('button', 'asset-tree-portal-hit', user.displayName || '');
                        hit.type = 'button';
                        hit.addEventListener('click', function () {
                            sendJson('POST', '/portal/assets/' + card.id + '/shares', { userKey: user.userKey }, function (code) {
                                if (code >= 200 && code < 300) openPortalCard(card.id);
                            });
                        });
                        hits.appendChild(hit);
                    });
                });
            }, 220);
        });
        tools.appendChild(search);
        tools.appendChild(hits);
        field.appendChild(tools);
        return field;
    }

    function portalHtmlEscape(value) {
        return String(value || '')
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;');
    }

    function portalPlain(node) {
        var text = '';
        function walk(current) {
            var child = current.firstChild;
            while (child) {
                if (child.nodeType === 3) text += child.nodeValue;
                else if (child.nodeType === 1) {
                    var name = child.tagName.toLowerCase();
                    if ((name === 'br' || name === 'p' || name === 'div' || name === 'li' || name === 'h2' || name === 'h3' || name === 'tr') && text && text.charAt(text.length - 1) !== '\n') text += '\n';
                    walk(child);
                }
                child = child.nextSibling;
            }
        }
        walk(node);
        return text.replace(/^\s+|\s+$/g, '');
    }

    function portalEditorEmpty(node) {
        if (!node) return true;
        if (portalPlain(node)) return false;
        // Lists / tables / images count as content even before typing text.
        if (node.querySelector && node.querySelector('ul, ol, table, img, pre, blockquote, hr')) return false;
        var html = String(node.innerHTML || '')
            .replace(/<!--[\s\S]*?-->/g, '')
            .replace(/<br\s*\/?>/gi, '')
            .replace(/&nbsp;|&#160;/gi, ' ')
            .replace(/<[^>]+>/g, '')
            .replace(/[\u200B\uFEFF]/g, '')
            .replace(/\s+/g, '');
        return !html;
    }

    function portalSerialize(node) {
        var html = '';
        var child = node.firstChild;
        while (child) {
            if (child.nodeType === 3) html += portalHtmlEscape(child.nodeValue);
            else if (child.nodeType === 1) {
                var name = child.tagName.toLowerCase();
                var inner = portalSerialize(child);
                if (name === 'br') html += '<br>';
                else if (name === 'b' || name === 'strong') html += '<strong>' + inner + '</strong>';
                else if (name === 'i' || name === 'em') html += '<em>' + inner + '</em>';
                else if (name === 'u') html += '<u>' + inner + '</u>';
                else if (name === 'ul' || name === 'ol' || name === 'li' || name === 'h2' || name === 'h3' || name === 'p'
                    || name === 'table' || name === 'thead' || name === 'tbody' || name === 'tr' || name === 'th' || name === 'td') {
                    html += '<' + name + '>' + inner + '</' + name + '>';
                } else if (name === 'div') html += '<p>' + inner + '</p>';
                else if (name === 'a') {
                    var href = child.getAttribute('href') || '';
                    if (/^(https?:|mailto:)/i.test(href)) html += '<a href="' + portalHtmlEscape(href) + '">' + inner + '</a>';
                    else html += inner;
                } else if (name === 'img') {
                    var src = child.getAttribute('src') || '';
                    if (/^(https?:\/\/|\/rest\/asset-tree\/|\/plugins\/servlet\/asset-tree-file)/i.test(src)) {
                        html += '<img src="' + portalHtmlEscape(src) + '">';
                    }
                } else if (name === 'font' || name === 'span') {
                    var style = '';
                    var color = name === 'font' ? (child.getAttribute('color') || '') : '';
                    if (!color) {
                        var found = /color\s*:\s*(#[0-9a-f]{3,8}|rgb\(\s*\d{1,3}\s*,\s*\d{1,3}\s*,\s*\d{1,3}\s*\))/i.exec(child.getAttribute('style') || '');
                        if (found) color = found[1].replace(/\s+/g, '');
                    }
                    if (/^#[0-9a-f]{3,8}$/i.test(color) || /^rgb\(\d{1,3},\d{1,3},\d{1,3}\)$/i.test(color)) style += 'color:' + color + ';';
                    var font = /font-family\s*:\s*([^;]+)/i.exec(child.getAttribute('style') || '');
                    if (font) {
                        var family = font[1].replace(/['"]/g, '').trim().toLowerCase();
                        if (/^(arial|helvetica|georgia|times new roman|courier new|verdana|tahoma|segoe ui|sans-serif|serif|monospace)$/.test(family)) {
                            style += 'font-family:' + family + ';';
                        }
                    }
                    html += style ? ('<span style="' + style + '">' + inner + '</span>') : inner;
                } else html += inner;
            }
            child = child.nextSibling;
        }
        return html;
    }

    function portalAppendHtml(parent, html) {
        var raw = String(html || '');
        if (raw.indexOf('<') < 0) {
            raw.split('\n').forEach(function (line, index) {
                if (index) parent.appendChild(document.createElement('br'));
                parent.appendChild(document.createTextNode(line));
            });
            return;
        }
        var parsed = new DOMParser().parseFromString('<div>' + raw + '</div>', 'text/html');
        var source = parsed.body && parsed.body.firstChild;
        function copy(from, to) {
            var node = from.firstChild;
            while (node) {
                if (node.nodeType === 3) to.appendChild(document.createTextNode(node.nodeValue || ''));
                else if (node.nodeType === 1) {
                    var name = node.tagName.toLowerCase();
                    var next = null;
                    if (name === 'br') next = document.createElement('br');
                    else if (name === 'strong' || name === 'b' || name === 'em' || name === 'i' || name === 'u'
                        || name === 'ul' || name === 'ol' || name === 'li' || name === 'p' || name === 'h2' || name === 'h3'
                        || name === 'table' || name === 'thead' || name === 'tbody' || name === 'tr' || name === 'th' || name === 'td') {
                        next = document.createElement(name === 'b' ? 'strong' : (name === 'i' ? 'em' : name));
                    } else if (name === 'a') {
                        var href = node.getAttribute('href') || '';
                        if (/^(https?:|mailto:)/i.test(href)) {
                            next = document.createElement('a');
                            next.setAttribute('href', href);
                            next.setAttribute('rel', 'nofollow');
                            next.setAttribute('target', '_blank');
                        }
                    } else if (name === 'img') {
                        var src = node.getAttribute('src') || '';
                        if (/^(https?:\/\/|\/rest\/asset-tree\/|\/plugins\/servlet\/asset-tree-file)/i.test(src)) {
                            next = document.createElement('img');
                            next.setAttribute('src', src);
                            next.alt = '';
                            next.className = 'asset-tree-portal-comment-img';
                        }
                    } else if (name === 'span') {
                        var style = node.getAttribute('style') || '';
                        var color = /color\s*:\s*(#[0-9a-f]{3,8}|rgb\(\s*\d{1,3}\s*,\s*\d{1,3}\s*,\s*\d{1,3}\s*\))/i.exec(style);
                        var font = /font-family\s*:\s*([^;]+)/i.exec(style);
                        if (color || font) {
                            next = document.createElement('span');
                            if (color) next.style.color = color[1].replace(/\s+/g, '');
                            if (font) next.style.fontFamily = font[1].replace(/['"]/g, '').trim();
                        }
                    }
                    if (next) {
                        if (name !== 'br' && name !== 'img') copy(node, next);
                        to.appendChild(next);
                    } else copy(node, to);
                }
                node = node.nextSibling;
            }
        }
        if (source) copy(source, parent);
    }

    function portalComposer(placeholder, options) {
        options = options || {};
        var box = el('div', 'asset-tree-portal-note is-rich');
        var bar = el('div', 'asset-tree-portal-note-bar');
        var visual = el('div', 'asset-tree-portal-note-visual is-empty');
        visual.contentEditable = 'true';
        visual.setAttribute('role', 'textbox');
        visual.setAttribute('aria-multiline', 'true');
        var hint = el('div', 'asset-tree-portal-note-hint', placeholder || 'Напишите комментарий…');
        function markEmpty() {
            var empty = portalEditorEmpty(visual);
            if (empty) visual.classList.add('is-empty');
            else visual.classList.remove('is-empty');
            hint.hidden = !empty;
        }
        function command(name, value) {
            visual.focus();
            try { document.execCommand(name, false, value || null); } catch (ignore) {}
            markEmpty();
        }
        function tool(label, title, action) {
            var node = el('button', 'asset-tree-portal-note-tool', label);
            node.type = 'button';
            node.title = title;
            node.setAttribute('aria-label', title);
            node.addEventListener('mousedown', function (event) { event.preventDefault(); });
            node.addEventListener('click', function (event) {
                event.preventDefault();
                action();
            });
            bar.appendChild(node);
            return node;
        }
        function iconTool(path, title, action) {
            var node = el('button', 'asset-tree-portal-note-tool is-icon');
            node.type = 'button';
            node.title = title;
            node.setAttribute('aria-label', title);
            node.appendChild(portalGlyph(path));
            node.addEventListener('mousedown', function (event) { event.preventDefault(); });
            node.addEventListener('click', function (event) {
                event.preventDefault();
                action();
            });
            bar.appendChild(node);
            return node;
        }
        var style = document.createElement('select');
        style.className = 'asset-tree-portal-note-select is-style';
        style.title = 'Стиль абзаца';
        style.setAttribute('aria-label', 'Стиль абзаца');
        [['p', 'Обычный текст'], ['h2', 'Крупный заголовок'], ['h3', 'Подзаголовок']].forEach(function (pair) {
            var option = document.createElement('option');
            option.value = pair[0];
            option.textContent = pair[1];
            style.appendChild(option);
        });
        style.addEventListener('mousedown', function (event) { event.stopPropagation(); });
        style.addEventListener('change', function () {
            command('formatBlock', style.value === 'p' ? 'p' : style.value);
            style.value = 'p';
        });
        bar.appendChild(style);
        var font = document.createElement('select');
        font.className = 'asset-tree-portal-note-select is-font';
        font.title = 'Шрифт текста';
        font.setAttribute('aria-label', 'Шрифт текста');
        [
            ['', 'Шрифт текста'],
            ['Arial', 'Arial — без засечек'],
            ['Verdana', 'Verdana — экранный'],
            ['Georgia', 'Georgia — с засечками'],
            ['Times New Roman', 'Times — книжный'],
            ['Courier New', 'Courier — моноширинный']
        ].forEach(function (pair) {
            var option = document.createElement('option');
            option.value = pair[0];
            option.textContent = pair[1];
            font.appendChild(option);
        });
        font.addEventListener('mousedown', function (event) { event.stopPropagation(); });
        font.addEventListener('change', function () {
            if (font.value) command('fontName', font.value);
            font.selectedIndex = 0;
        });
        bar.appendChild(font);
        tool('B', 'Жирный', function () { command('bold'); });
        tool('I', 'Курсив', function () { command('italic'); });
        tool('U', 'Подчёркнутый', function () { command('underline'); });
        var color = document.createElement('input');
        color.type = 'color';
        color.className = 'asset-tree-portal-note-color';
        color.value = '#172b4d';
        color.title = 'Цвет текста';
        color.setAttribute('aria-label', 'Цвет текста');
        color.addEventListener('mousedown', function (event) { event.stopPropagation(); });
        color.addEventListener('change', function () { command('foreColor', color.value); });
        bar.appendChild(color);
        iconTool('M8 6h8M8 12h8M8 18h5', 'Маркированный список', function () { command('insertUnorderedList'); });
        iconTool('M10 6h10M10 12h10M10 18h10M4 6h1M4 12h1M4 18h1', 'Нумерованный список', function () { command('insertOrderedList'); });
        iconTool('M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71', 'Вставить ссылку', function () {
            var href = window.prompt('Адрес ссылки', 'https://');
            if (!href || !/^(https?:|mailto:)/i.test(href)) return;
            command('createLink', href);
        });
        iconTool('M4 6h16v12H4zM4 10h16M10 6v12', 'Вставить таблицу', function () {
            command('insertHTML', '<table><tbody><tr><td> </td><td> </td></tr><tr><td> </td><td> </td></tr></tbody></table><p></p>');
        });
        if (options.assetId) {
            var pick = el('input');
            pick.type = 'file';
            pick.accept = 'image/*';
            pick.hidden = true;
            function uploadImage(file) {
                if (!file) return;
                var data = new FormData();
                data.append('file', file, file.name || 'image.png');
                var xhr = new XMLHttpRequest();
                xhr.open('POST', contextPath() + '/plugins/servlet/asset-tree-file?assetId=' + options.assetId + '&portal=1', true);
                xhr.setRequestHeader('Accept', 'application/json');
                xhr.setRequestHeader('X-Atlassian-Token', 'no-check');
                xhr.onreadystatechange = function () {
                    if (xhr.readyState !== 4) return;
                    if (xhr.status < 200 || xhr.status >= 300) return;
                    var payload = null;
                    try { payload = JSON.parse(xhr.responseText); } catch (ignore) {}
                    var id = payload && (payload.id || (payload.file && payload.file.id));
                    if (!id) return;
                    command('insertHTML', '<p><img src="' + portalHtmlEscape(portalFileUrl(id, '&inline=1')) + '"></p><p></p>');
                };
                xhr.send(data);
            }
            pick.addEventListener('change', function () {
                var file = pick.files && pick.files[0];
                pick.value = '';
                uploadImage(file);
            });
            box.appendChild(pick);
            iconTool('M5 7h14a1 1 0 0 1 1 1v10a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V8a1 1 0 0 1 1-1zM8 14l2.2-2.8L13 14l2-2.5L18 15M9 10.5a1 1 0 1 0 0.01 0', 'Вставить картинку', function () { pick.click(); });
            options._uploadImage = uploadImage;
        }
        var editor = el('div', 'asset-tree-portal-note-editor');
        visual.addEventListener('input', markEmpty);
        visual.addEventListener('keyup', markEmpty);
        visual.addEventListener('focus', markEmpty);
        visual.addEventListener('blur', markEmpty);
        visual.addEventListener('paste', function (event) {
            var items = event.clipboardData && event.clipboardData.items;
            if (!items || !options._uploadImage) return;
            var index;
            for (index = 0; index < items.length; index++) {
                if (items[index].kind !== 'file' || (items[index].type || '').indexOf('image/') !== 0) continue;
                var file = items[index].getAsFile();
                if (!file) continue;
                event.preventDefault();
                options._uploadImage(file);
                return;
            }
        });
        markEmpty();
        editor.appendChild(hint);
        editor.appendChild(visual);
        var field = el('div', 'asset-tree-portal-note-field');
        field.appendChild(bar);
        field.appendChild(editor);
        var actions = el('div', 'asset-tree-portal-note-actions');
        box.appendChild(field);
        box.appendChild(actions);
        return {
            root: box,
            foot: actions,
            actions: actions,
            read: function () {
                if (portalEditorEmpty(visual)) return '';
                return portalSerialize(visual).replace(/^\s+|\s+$/g, '');
            },
            clear: function () {
                visual.innerHTML = '';
                markEmpty();
            },
            focus: function () { visual.focus(); }
        };
    }

    function portalFiles(card) {
        var section = portalSection('Вложения');
        section.classList.add('is-files');
        var shown = (card.files || []).filter(function (file) { return file && !file.slot; });
        if (shown.length) {
            var list = el('div', 'asset-tree-portal-file-list');
            shown.forEach(function (file) {
                var row = el('div', 'asset-tree-portal-file');
                var kind = String(file.fileName || '').split('.').pop().toLowerCase();
                var icon = el('button', 'asset-tree-portal-file-icon is-' + kind, (kind || 'file').slice(0, 4).toUpperCase());
                icon.type = 'button';
                icon.addEventListener('click', function () { openPortalPreview(file, shown); });
                row.appendChild(icon);
                var name = el('button', 'asset-tree-portal-file-name', file.fileName || '');
                name.type = 'button';
                name.addEventListener('click', function () { openPortalPreview(file, shown); });
                row.appendChild(name);
                if (file.size) row.appendChild(el('span', 'asset-tree-portal-file-meta', portalSize(file.size)));
                var remove = el('button', 'asset-tree-portal-file-remove', '\u00d7');
                remove.type = 'button';
                remove.title = 'Удалить';
                remove.setAttribute('aria-label', 'Удалить');
                remove.addEventListener('click', function (event) {
                    event.preventDefault();
                    event.stopPropagation();
                    if (!window.confirm('Удалить вложение «' + (file.fileName || '') + '»?')) return;
                    sendJson('DELETE', '/portal/assets/' + card.id + '/files/' + file.id, null, function (status, payload) {
                        if (status >= 200 && status < 300) openPortalCard(card.id);
                        else window.alert((payload && payload.message) || 'Не удалось удалить файл');
                    });
                });
                row.appendChild(remove);
                list.appendChild(row);
            });
            section.appendChild(list);
        }
        var drop = el('button', 'asset-tree-portal-drop-zone');
        drop.type = 'button';
        drop.appendChild(portalGlyph('M12 16V8M8 11l4-4 4 4M6 20h12'));
        drop.appendChild(el('span', null, 'Добавить вложения'));
        drop.addEventListener('click', function () { openPortalAttach(card); });
        section.appendChild(drop);
        return section;
    }

    function openPortalAttach(card) {
        var queued = [];
        var overlay = el('div', 'asset-tree-attach-overlay');
        var dialog = el('div', 'asset-tree-attach-dialog');
        dialog.appendChild(el('h2', null, 'Добавить вложения'));
        var list = el('div', 'asset-tree-attach-list');
        function paint() {
            list.innerHTML = '';
            queued.forEach(function (file, index) {
                var cardNode = el('div', 'asset-tree-attach-card');
                if (file.type && file.type.indexOf('image/') === 0) {
                    var img = el('img', 'asset-tree-attach-thumb');
                    img.alt = file.name || '';
                    img.src = URL.createObjectURL(file);
                    cardNode.appendChild(img);
                } else {
                    cardNode.appendChild(el('span', 'asset-tree-attach-glyph', (file.name || 'file').slice(0, 4).toUpperCase()));
                }
                var remove = el('button', 'asset-tree-attach-remove', '\u00d7');
                remove.type = 'button';
                remove.addEventListener('click', function (event) {
                    event.preventDefault();
                    event.stopPropagation();
                    queued.splice(index, 1);
                    paint();
                });
                cardNode.appendChild(remove);
                cardNode.appendChild(el('div', 'asset-tree-attach-name', file.name || ''));
                list.appendChild(cardNode);
            });
            if (!queued.length) {
                list.appendChild(el('p', 'asset-tree-attach-hint', 'Перетащите файлы сюда или нажмите, чтобы выбрать. Можно вставить снимок экрана (Ctrl+V).'));
            }
        }
        var zone = el('label', 'asset-tree-attach-drop');
        var input = el('input');
        input.type = 'file';
        input.multiple = true;
        input.addEventListener('change', function () {
            var index;
            for (index = 0; index < input.files.length; index++) queued.push(input.files[index]);
            input.value = '';
            paint();
        });
        zone.appendChild(input);
        zone.appendChild(list);
        zone.addEventListener('dragover', function (event) {
            event.preventDefault();
            zone.classList.add('is-over');
        });
        zone.addEventListener('dragleave', function () { zone.classList.remove('is-over'); });
        zone.addEventListener('drop', function (event) {
            event.preventDefault();
            zone.classList.remove('is-over');
            var files = event.dataTransfer && event.dataTransfer.files;
            var index;
            if (!files) return;
            for (index = 0; index < files.length; index++) queued.push(files[index]);
            paint();
        });
        var composer = portalComposer('Комментарий к вложениям (необязательно)', { assetId: card.id });
        function close() {
            if (overlay.parentNode) overlay.parentNode.removeChild(overlay);
        }
        function uploadAt(index, done) {
            if (index >= queued.length) {
                done(true);
                return;
            }
            var data = new FormData();
            data.append('file', queued[index], queued[index].name || 'file');
            var xhr = new XMLHttpRequest();
            xhr.open('POST', contextPath() + '/plugins/servlet/asset-tree-file?assetId=' + card.id + '&portal=1', true);
            xhr.setRequestHeader('Accept', 'application/json');
            xhr.setRequestHeader('X-Atlassian-Token', 'no-check');
            xhr.onreadystatechange = function () {
                if (xhr.readyState !== 4) return;
                if (xhr.status >= 200 && xhr.status < 300) uploadAt(index + 1, done);
                else done(false);
            };
            xhr.send(data);
        }
        var send = el('button', 'asset-tree-btn primary', 'Добавить');
        send.type = 'button';
        send.addEventListener('click', function () {
            var text = composer.read();
            if (!queued.length && !text) return;
            send.disabled = true;
            uploadAt(0, function (ok) {
                if (!ok) {
                    send.disabled = false;
                    return;
                }
                if (!text) {
                    close();
                    openPortalCard(card.id);
                    return;
                }
                sendJson('POST', '/portal/assets/' + card.id + '/comments', { body: text }, function (status) {
                    send.disabled = false;
                    if (status >= 200 && status < 300) {
                        close();
                        openPortalCard(card.id);
                    }
                });
            });
        });
        var cancel = el('button', 'asset-tree-jira-quiet', 'Отмена');
        cancel.type = 'button';
        cancel.addEventListener('click', close);
        composer.actions.appendChild(send);
        composer.actions.appendChild(cancel);
        dialog.appendChild(zone);
        dialog.appendChild(composer.root);
        dialog.addEventListener('paste', function (event) {
            var items = event.clipboardData && event.clipboardData.items;
            if (!items) return;
            var added = false;
            var index;
            for (index = 0; index < items.length; index++) {
                if (items[index].kind !== 'file') continue;
                var file = items[index].getAsFile();
                if (!file) continue;
                queued.push(file);
                added = true;
            }
            if (added) {
                event.preventDefault();
                paint();
            }
        });
        paint();
        overlay.appendChild(dialog);
        overlay.addEventListener('click', function (event) { if (event.target === overlay) close(); });
        document.body.appendChild(overlay);
        composer.focus();
    }

    function portalSize(bytes) {
        var size = Number(bytes) || 0;
        if (size < 1024) return size + ' B';
        if (size < 1048576) return Math.round(size / 1024) + ' KB';
        return (size / 1048576).toFixed(1) + ' MB';
    }

    function portalWhen(raw) {
        var text = String(raw || '').trim();
        if (!text) return '';
        var stamp = Date.parse(text);
        if (!isFinite(stamp)) return text;
        var then = new Date(stamp);
        var now = new Date();
        var sec = Math.max(0, Math.floor((now.getTime() - then.getTime()) / 1000));
        if (sec < 60) return 'только что';
        if (sec < 3600) return Math.floor(sec / 60) + ' мин назад';
        if (sec < 86400) return Math.floor(sec / 3600) + ' ч назад';
        if (sec < 604800) return Math.floor(sec / 86400) + ' дн назад';
        var day = then.getDate();
        var month = then.getMonth() + 1;
        var year = then.getFullYear();
        return (day < 10 ? '0' : '') + day + '.' + (month < 10 ? '0' : '') + month + '.' + year;
    }

    function portalComments(card) {
        var section = portalSection('Комментарии');
        section.classList.add('is-comments');
        var feed = el('div', 'asset-tree-portal-comment-feed');
        var list = card.comments || [];
        if (!list.length) {
            feed.appendChild(el('p', 'asset-tree-portal-comment-empty', 'Пока нет комментариев'));
        }
        list.forEach(function (comment) {
            var note = el('article', 'asset-tree-portal-comment');
            note.appendChild(portalAvatar(comment.author));
            var main = el('div', 'asset-tree-portal-comment-main');
            var head = el('header', 'asset-tree-portal-comment-head');
            var author = comment.author && comment.author.displayName ? comment.author.displayName : 'Участник';
            head.appendChild(el('span', 'asset-tree-portal-comment-author', author));
            var when = portalWhen(comment.created);
            if (when) head.appendChild(el('time', 'asset-tree-portal-comment-time', when));
            main.appendChild(head);
            var body = el('div', 'asset-tree-portal-comment-body');
            if ((comment.body || '').trim()) portalAppendHtml(body, comment.body);
            else body.appendChild(document.createTextNode('—'));
            main.appendChild(body);
            note.appendChild(main);
            feed.appendChild(note);
        });
        section.appendChild(feed);
        var write = el('div', 'asset-tree-portal-comment-write is-stack');
        var composer = portalComposer('Напишите комментарий…', { assetId: card.id });
        var submit = el('button', 'asset-tree-portal-send is-wide', 'Отправить');
        submit.type = 'button';
        submit.addEventListener('click', function () {
            var text = composer.read();
            if (!text) {
                composer.focus();
                return;
            }
            submit.disabled = true;
            sendJson('POST', '/portal/assets/' + card.id + '/comments', { body: text }, function (status) {
                submit.disabled = false;
                if (status >= 200 && status < 300) openPortalCard(card.id);
            });
        });
        composer.actions.appendChild(submit);
        write.appendChild(composer.root);
        section.appendChild(write);
        return section;
    }

    function openPortalPreview(file, files) {
        var list = files && files.length ? files : [file];
        var index = 0;
        var i;
        for (i = 0; i < list.length; i++) if (list[i].id === file.id) index = i;
        var overlay = el('div', 'asset-tree-preview-overlay');
        var bar = el('div', 'asset-tree-preview-bar');
        var heading = el('div', 'asset-tree-preview-heading');
        var title = el('div', 'asset-tree-preview-title', '');
        heading.appendChild(title);
        var actions = el('div', 'asset-tree-preview-actions');
        var stage = el('div', 'asset-tree-preview-stage');
        bar.appendChild(heading);
        bar.appendChild(actions);
        overlay.appendChild(bar);
        overlay.appendChild(stage);
        function close() {
            document.removeEventListener('keydown', onKey);
            if (overlay.parentNode) overlay.parentNode.removeChild(overlay);
        }
        function paint(at) {
            index = at;
            if (index < 0) index = list.length - 1;
            if (index >= list.length) index = 0;
            var current = list[index];
            title.textContent = current.fileName || '';
            actions.innerHTML = '';
            var download = el('a', 'asset-tree-preview-icon');
            download.href = portalFileUrl(current.id);
            download.title = 'Скачать';
            download.setAttribute('aria-label', 'Скачать');
            download.appendChild(portalGlyph('M12 4v10M8 10l4 4 4-4M6 20h12'));
            actions.appendChild(download);
            var print = el('button', 'asset-tree-preview-icon');
            print.type = 'button';
            print.title = 'Печать';
            print.setAttribute('aria-label', 'Печать');
            print.appendChild(portalGlyph('M7 8V4h10v4M6 10h12a1 1 0 0 1 1 1v4h-3M6 15H5v-4a1 1 0 0 1 1-1M8 13h8v7H8z'));
            print.addEventListener('click', function () { window.open(portalFileUrl(current.id, '&inline=1'), '_blank'); });
            actions.appendChild(print);
            var closeBtn = el('button', 'asset-tree-preview-icon');
            closeBtn.type = 'button';
            closeBtn.title = 'Закрыть';
            closeBtn.setAttribute('aria-label', 'Закрыть');
            closeBtn.appendChild(portalGlyph('M6 6l12 12M18 6L6 18'));
            closeBtn.addEventListener('click', close);
            actions.appendChild(closeBtn);
            stage.innerHTML = '';
            var name = String(current.fileName || '').toLowerCase();
            if (/\.(png|jpe?g|gif|webp)$/.test(name)) {
                var picture = el('img', 'asset-tree-preview-full');
                picture.src = portalFileUrl(current.id, '&inline=1');
                picture.alt = current.fileName || '';
                stage.appendChild(picture);
            } else if (/\.pdf$/.test(name)) {
                var sheet = el('iframe', 'asset-tree-preview-pdf');
                sheet.src = portalFileUrl(current.id, '&inline=1');
                stage.appendChild(sheet);
            } else if (/\.(txt|csv|docx|md|json|xml|rtf|html?)$/.test(name)) {
                var pre = el('pre', 'asset-tree-preview-text', '...');
                stage.appendChild(pre);
                var xhr = new XMLHttpRequest();
                xhr.open('GET', portalFileUrl(current.id, '&preview=text'), true);
                xhr.onreadystatechange = function () {
                    if (xhr.readyState === 4) pre.textContent = xhr.responseText || '';
                };
                xhr.send(null);
            } else {
                stage.appendChild(el('p', 'asset-tree-preview-missing', 'Предпросмотр этого файла недоступен. Его можно скачать.'));
            }
        }
        function onKey(event) {
            if (event.key === 'Escape' || event.keyCode === 27) close();
            else if (event.key === 'ArrowLeft' || event.keyCode === 37) paint(index - 1);
            else if (event.key === 'ArrowRight' || event.keyCode === 39) paint(index + 1);
        }
        document.addEventListener('keydown', onKey);
        paint(index);
        document.body.appendChild(overlay);
    }

    function portalText(kind) {
        var lang = (document.documentElement.getAttribute('lang') || '').toLowerCase();
        var ru = lang.indexOf('ru') === 0;
        if (kind === 'create') return ru ? 'Создать заявку' : 'Create request';
        if (kind === 'noPortal') return ru ? 'Портал этого проекта не найден.' : 'This project has no portal.';
        return ru
            ? 'Заявка откроется на портале. Это оборудование уже выбрано и привяжется к заявке.'
            : 'The request opens on the portal. This asset is already selected and will be linked.';
    }

    function openStandardPortal(card, actions) {
        var id = card && card.id ? String(card.id) : '';
        var url = card && card.portalUrl ? String(card.portalUrl) : '';
        if (!id || !url) {
            var note = actions ? actions.querySelector('.asset-tree-portal-request-help') : null;
            if (note) {
                note.hidden = false;
                note.textContent = portalText('noPortal');
            }
            return;
        }
        try {
            sessionStorage.setItem('asset-tree-portal-asset', JSON.stringify({
                id: id,
                projectKey: card.projectKey || '',
                name: card.name || '',
                objectKey: card.objectKey || '',
                intent: true,
                at: Date.now()
            }));
        } catch (error) {}
        document.cookie = 'assethub-portal-asset=' + encodeURIComponent(id) + '; path=/; max-age=7200; SameSite=Lax';
        try {
            var hold = new XMLHttpRequest();
            hold.open('POST', contextPath() + '/rest/asset-tree/1.0/portal/assets/' + encodeURIComponent(id) + '/intent', false);
            hold.setRequestHeader('Accept', 'application/json');
            hold.setRequestHeader('Content-Type', 'application/json');
            hold.setRequestHeader('X-Atlassian-Token', 'no-check');
            hold.send('{}');
        } catch (error) {}
        var glue = url.indexOf('?') >= 0 ? '&' : '?';
        var next = url + glue + 'asset=' + encodeURIComponent(id);
        if (card.projectKey) next += '&project=' + encodeURIComponent(card.projectKey);
        window.location.assign(next);
    }

    function portalIssueKey() {
        var path = location.pathname || '';
        var match = /\/portal\/\d+\/(?:[A-Za-z0-9_.-]+\/)*([A-Z][A-Z0-9_]*-\d+)(?:\/|$)/.exec(path);
        if (match) return match[1];
        match = /(?:\?|&)(?:requestKey|issueKey|key)=([A-Z][A-Z0-9_]*-\d+)/.exec(location.search || '');
        return match ? match[1] : '';
    }

    function claimPortalRequest() {
        var key = portalIssueKey();
        if (!key || claimPortalRequest.done || claimPortalRequest.busy) return;
        var stored = null;
        try {
            var raw = sessionStorage.getItem('asset-tree-portal-asset');
            if (raw) stored = JSON.parse(raw);
        } catch (error) {
            stored = null;
        }
        var id = stored && stored.id ? String(stored.id) : cookieAssetId();
        if (!/^\d+$/.test(id)) return;
        var own = stored && stored.projectKey ? String(stored.projectKey) : '';
        var dash = key.indexOf('-');
        var issueProject = dash > 0 ? key.substring(0, dash) : '';
        if (own && issueProject && own.toUpperCase() !== issueProject.toUpperCase()) return;
        claimPortalRequest.busy = true;
        sendJson('POST', '/portal/assets/' + id + '/requests/' + encodeURIComponent(key), {}, function (status) {
            claimPortalRequest.busy = false;
            if (status >= 200 && status < 300) {
                claimPortalRequest.done = true;
                try { sessionStorage.removeItem('asset-tree-portal-asset'); } catch (error) {}
                document.cookie = 'assethub-portal-asset=; path=/; max-age=0';
                return;
            }
            if (status === 0) return;
            claimPortalRequest.tries = (claimPortalRequest.tries || 0) + 1;
            if (claimPortalRequest.tries > 40) claimPortalRequest.done = true;
        });
    }

    function rememberPortalAsset() {
        var id = presetAssetId();
        if (!id || rememberPortalAsset.sent === id) return;
        rememberPortalAsset.sent = id;
        document.cookie = 'assethub-portal-asset=' + encodeURIComponent(id) + '; path=/; max-age=7200; SameSite=Lax';
        sendJson('POST', '/portal/assets/' + id + '/intent', {}, function (status) {
            if (status === 0 || status >= 500) rememberPortalAsset.sent = '';
        });
    }

    function intentAssetId() {
        try {
            var raw = sessionStorage.getItem('asset-tree-portal-asset');
            if (!raw) return '';
            var stored = JSON.parse(raw);
            if (!stored || !stored.intent || !stored.id || !/^\d+$/.test(String(stored.id))) return '';
            var age = Date.now() - (stored.at || 0);
            // Keep card→request intent for two hours (same as cookie max-age).
            if (stored.at && age > 7200000) return '';
            return String(stored.id);
        } catch (error) {
            return '';
        }
    }

    function presetAssetId() {
        // Prefer ?asset= deep link. Also keep an explicit intent from "Create request"
        // on a portal card — JSM often drops the query string when picking a request type.
        if (/\/portal\/\d+\/[A-Z][A-Z0-9_]*-\d+/.test(location.pathname || '')) return '';
        var urlMatch = /(?:\?|&)asset=(\d+)/.exec(location.search || '');
        var urlId = urlMatch ? urlMatch[1] : '';
        if (urlId && /^\d+$/.test(urlId)) return portalAssetFitsPage() ? urlId : '';
        return portalAssetFitsPage() ? intentAssetId() : '';
    }

    function forgetStickyAsset() {
        if (/(?:\?|&)asset=\d+/.test(location.search || '')) return;
        if (intentAssetId()) {
            // Keep cookie in sync with the card intent while the create form is open.
            var keep = intentAssetId();
            document.cookie = 'assethub-portal-asset=' + encodeURIComponent(keep) + '; path=/; max-age=7200; SameSite=Lax';
            return;
        }
        document.cookie = 'assethub-portal-asset=; path=/; max-age=0';
        try { sessionStorage.removeItem('asset-tree-portal-asset'); } catch (error) {}
        if (holdPortalChoice.sent) holdPortalChoice.sent = '';
        if (rememberPortalAsset.sent) rememberPortalAsset.sent = '';
    }

    function portalRequestBack(restore, label) {
        var back = el('button', 'asset-tree-portal-textbtn', label || 'К карточке');
        back.type = 'button';
        back.addEventListener('click', function () { if (restore) restore(); });
        return back;
    }

    function showPortalRequest(card, dialog, restore) {
        var body = dialog.querySelector('.asset-tree-portal-sheet-body');
        if (!body) return;
        body.innerHTML = '';
        body.appendChild(el('p', 'asset-tree-portal-loading', '...'));
        ajax('/portal/assets/' + card.id + '/requests', function (status, payload) {
            if (!dialog.parentNode) return;
            body.innerHTML = '';
            if (status !== 200 || !payload) {
                body.appendChild(el('p', 'asset-tree-portal-request-error', (payload && payload.message) || 'Не удалось открыть форму заявки'));
                body.appendChild(portalRequestBack(restore));
                return;
            }
            paintPortalRequest(card, dialog, payload, restore);
        });
    }

    function paintPortalRequest(card, dialog, form, restore) {
        var body = dialog.querySelector('.asset-tree-portal-sheet-body');
        if (!body) return;
        body.innerHTML = '';
        var section = portalSection('Новая заявка');
        var note = el('p', 'asset-tree-portal-request-note');
        var assetLabel = ((card.objectKey ? card.objectKey + ' ' : '') + (card.name || '')).replace(/^\s+|\s+$/g, '');
        note.textContent = 'Оборудование ' + assetLabel + ' будет добавлено в заявку.';
        section.appendChild(note);
        var types = form.types || [];
        if (!types.length) {
            section.appendChild(el('p', null, 'В этом проекте нет типов запросов.'));
            body.appendChild(section);
            body.appendChild(portalRequestBack(restore));
            return;
        }
        var typeLabel = el('label', null, 'Тип запроса');
        typeLabel.setAttribute('for', 'asset-request-type');
        var typeSelect = el('select', 'asset-tree-portal-request-input');
        typeSelect.id = 'asset-request-type';
        types.forEach(function (type) {
            var option = el('option', null, type.name || type.id);
            option.value = String(type.id || '');
            typeSelect.appendChild(option);
        });
        section.appendChild(typeLabel);
        section.appendChild(typeSelect);
        var help = el('p', 'asset-tree-portal-request-help');
        section.appendChild(help);
        var fieldsHost = el('div', 'asset-tree-portal-request-fields');
        section.appendChild(fieldsHost);
        var error = el('p', 'asset-tree-portal-request-error');
        section.appendChild(error);
        function currentType() {
            for (var i = 0; i < types.length; i++) {
                if (String(types[i].id) === String(typeSelect.value)) return types[i];
            }
            return types[0];
        }
        function paintFields() {
            var type = currentType();
            help.textContent = type && type.description ? type.description : '';
            fieldsHost.innerHTML = '';
            (type && type.fields || []).forEach(function (field) {
                var inputId = 'asset-request-' + field.id;
                var label = el('label', null, (field.name || field.id) + (field.required ? ' *' : ''));
                label.setAttribute('for', inputId);
                var input;
                if (field.kind === 'textarea') {
                    input = el('textarea', 'asset-tree-portal-request-input');
                } else if (field.kind === 'select') {
                    input = el('select', 'asset-tree-portal-request-input');
                    if (!field.required) {
                        var blank = el('option', null, '');
                        blank.value = '';
                        input.appendChild(blank);
                    }
                    (field.options || []).forEach(function (option) {
                        var node = el('option', null, option.label || option.value || '');
                        node.value = option.value || '';
                        input.appendChild(node);
                    });
                } else {
                    input = el('input', 'asset-tree-portal-request-input');
                    input.type = 'text';
                }
                input.id = inputId;
                input.setAttribute('data-field', field.id || '');
                fieldsHost.appendChild(label);
                fieldsHost.appendChild(input);
            });
        }
        typeSelect.addEventListener('change', paintFields);
        paintFields();
        var row = el('div', 'asset-tree-portal-actions');
        var back = portalRequestBack(restore);
        var send = el('button', 'asset-tree-portal-send', 'Создать');
        send.type = 'button';
        send.addEventListener('click', function () {
            var type = currentType();
            if (!type) return;
            var values = [];
            var nodes = fieldsHost.querySelectorAll('[data-field]');
            for (var i = 0; i < nodes.length; i++) {
                values.push({ id: nodes[i].getAttribute('data-field'), value: nodes[i].value || '' });
            }
            error.textContent = '';
            send.disabled = true;
            sendJson('POST', '/portal/assets/' + card.id + '/requests', { requestTypeId: type.id, values: values }, function (status, payload) {
                if (!dialog.parentNode) return;
                send.disabled = false;
                if (status !== 200 && status !== 201) {
                    error.textContent = (payload && payload.message) || 'Не удалось создать заявку';
                    return;
                }
                body.innerHTML = '';
                var done = portalSection('Заявка создана');
                var line = el('p', 'asset-tree-portal-request-note');
                var key = payload && payload.key ? payload.key : '';
                line.appendChild(document.createTextNode('Заявка '));
                if (payload && payload.url && key) {
                    var link = el('a', null, key);
                    link.href = payload.url;
                    link.target = '_blank';
                    link.rel = 'noopener';
                    line.appendChild(link);
                } else {
                    line.appendChild(document.createTextNode(key));
                }
                line.appendChild(document.createTextNode(' создана. Оборудование ' + (card.name || '') + ' добавлено в заявку.'));
                done.appendChild(line);
                body.appendChild(done);
                body.appendChild(portalRequestBack(restore));
            });
        });
        row.appendChild(back);
        row.appendChild(send);
        section.appendChild(row);
        body.appendChild(section);
    }

    function paintPortalMine() {
        var existing = document.getElementById('asset-tree-portal-mine');
        if (!profilePage()) {
            if (existing && existing.parentNode) existing.parentNode.removeChild(existing);
            return;
        }
        if (!mineState.payload) {
            if (mineState.loading) return;
            mineState.loading = true;
            ajax('/portal/mine', function (status, payload) {
                mineState.loading = false;
                mineState.payload = status === 200 && payload ? payload : { total: 0, projects: [] };
                paintPortalMine();
            });
            return;
        }
        var data = mineState.payload;
        var hasCharts = (data.projects || []).some(function (group) { return group.charts && group.charts.length; });
        if (!data.total && !hasCharts) {
            if (existing && existing.parentNode) existing.parentNode.removeChild(existing);
            return;
        }
        var host = profileHost();
        if (!existing) {
            existing = el('section', 'asset-tree-portal-mine');
            existing.id = 'asset-tree-portal-mine';
        }
        if (existing.parentNode !== host) host.appendChild(existing);
        var layouts = (data.projects || []).map(function (group) { return groupMineLayout(group, data); }).join(',');
        var signature = mineSignature(data) + '\u0001' + mineLayout() + '\u0001' + layouts + '\u0001' + mineGroupMode() + '\u0001' + mineSortMode();
        if (existing.getAttribute('data-sig') === signature) return;
        existing.className = 'asset-tree-portal-mine' + (mineLayout() ? ' is-' + mineLayout() : '');
        existing.setAttribute('data-sig', signature);
        while (existing.firstChild) existing.removeChild(existing.firstChild);
        existing.appendChild(renderMine(data));
    }

    function stampPortalForms() {
        var id = portalAssetFitsPage() ? presetAssetId() : '';
        if (!id) return;
        var forms = document.getElementsByTagName('form');
        for (var i = 0; i < forms.length; i++) {
            var form = forms[i];
            var field = form.querySelector('input[name="assethubAsset"]');
            if (!field) {
                field = document.createElement('input');
                field.type = 'hidden';
                field.name = 'assethubAsset';
                form.appendChild(field);
            }
            field.value = id;
        }
    }

    function boot() {
        forgetStickyAsset();
        rememberPortalAsset();
        stampPortalForms();
        claimPortalRequest();
        var pickers = document.querySelectorAll('.asset-tree-picker');
        for (var i = 0; i < pickers.length; i++) mount(pickers[i]);
        var inputs = document.querySelectorAll('input[name^="customfield_"], textarea[name^="customfield_"], input[id^="customfield_"], textarea[id^="customfield_"]');
        if (!inputs.length) return;
        loadFieldContext(function (ctx) {
            adoptTextFields(ctx);
            var created = document.querySelectorAll('.asset-tree-picker');
            for (var n = 0; n < created.length; n++) mount(created[n]);
        });
    }

    function watch() {
        if (!document.body) {
            setTimeout(watch, 50);
            return;
        }
        if (!watch.started && window.MutationObserver) {
            watch.started = true;
            var timer = null;
            var applying = false;
            var again = false;
            function run() {
                if (applying) {
                    again = true;
                    return;
                }
                applying = true;
                try {
                    boot();
                    refresh();
                    paintPortalMine();
                } finally {
                    applying = false;
                }
                if (again) {
                    again = false;
                    timer = setTimeout(run, 80);
                }
            }
            var observer = new MutationObserver(function () {
                if (applying) {
                    again = true;
                    return;
                }
                if (timer) return;
                timer = setTimeout(function () {
                    timer = null;
                    run();
                }, 80);
            });
            observer.observe(document.body, { childList: true, subtree: true });
        }
        boot();
        refresh();
        paintPortalMine();
    }

    function refresh() {
        var pickers = document.querySelectorAll('.asset-tree-picker');
        for (var i = 0; i < pickers.length; i++) {
            if (pickers[i].applyPortal) pickers[i].applyPortal();
        }
    }

    document.addEventListener('submit', flushPickers, true);
    document.addEventListener('submit', flushPickers, false);
    document.addEventListener('click', function (event) {
        var node = event.target;
        while (node && node !== document) {
            var tag = node.tagName ? node.tagName.toLowerCase() : '';
            var type = (node.type || '').toLowerCase();
            if (tag === 'button' || (tag === 'input' && type === 'submit')) {
                flushPickers();
                return;
            }
            node = node.parentNode;
        }
    }, true);

    document.addEventListener('change', function (event) {
        if (signalingField) return;
        var target = event.target;
        if (!target || insidePicker(target)) return;
        var tag = target.tagName ? target.tagName.toLowerCase() : '';
        var type = (target.type || '').toLowerCase();
        if (tag !== 'select' && tag !== 'textarea' && type !== 'radio' && type !== 'checkbox' && type !== 'text') return;
        refresh();
    });

    setInterval(claimPortalRequest, 500);
    if (window.AJS && AJS.toInit) AJS.toInit(watch);
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', watch);
    else watch();
    var polls = 0;
    var timer = setInterval(function () {
        watch();
        if (++polls >= 40) clearInterval(timer);
    }, 500);
})();
