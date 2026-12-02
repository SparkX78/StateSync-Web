package com.chatakedar.khazana.service;

import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.springframework.stereotype.Component;

import java.util.*;

/**
 * Computes structural JSON diffs between working-state maps and reconstructs
 * full states by applying delta change lists on top of checkpoint snapshots.
 */
@Component
public class StateDiffEngine {

    private static final Set<String> FORBIDDEN_KEYS = Set.of(
            "password", "token", "jwt", "secret", "cardnumber", "card_number",
            "cvv", "cvc", "pin", "authorization", "credentials", "otp", "otpcode"
    );

    private final ObjectMapper objectMapper;

    public StateDiffEngine(ObjectMapper objectMapper) {
        this.objectMapper = objectMapper;
    }

    /**
     * Deep-copies and recursively strips any forbidden/sensitive keys.
     */
    @SuppressWarnings("unchecked")
    public Map<String, Object> sanitizeAndCopy(Map<String, Object> source) {
        if (source == null) {
            return new LinkedHashMap<>();
        }
        Map<String, Object> copied = objectMapper.convertValue(
                source,
                new TypeReference<LinkedHashMap<String, Object>>() {}
        );
        stripForbiddenKeys(copied);
        return copied;
    }

    @SuppressWarnings("unchecked")
    private void stripForbiddenKeys(Object node) {
        if (node instanceof Map<?, ?> rawMap) {
            Map<String, Object> map = (Map<String, Object>) rawMap;
            Iterator<Map.Entry<String, Object>> it = map.entrySet().iterator();
            while (it.hasNext()) {
                Map.Entry<String, Object> entry = it.next();
                String keyLower = entry.getKey() == null ? "" : entry.getKey().toLowerCase(Locale.ROOT);
                if (FORBIDDEN_KEYS.contains(keyLower)) {
                    it.remove();
                } else {
                    stripForbiddenKeys(entry.getValue());
                }
            }
        } else if (node instanceof List<?> list) {
            for (Object item : list) {
                stripForbiddenKeys(item);
            }
        }
    }

    /**
     * Checks whether two working states represent the same meaningful context
     * (ignoring volatile metadata timestamps/reasons).
     */
    public boolean areMeaningfullyEqual(Map<String, Object> previous, Map<String, Object> current) {
        Map<String, Object> prevCore = extractCoreSections(previous);
        Map<String, Object> currCore = extractCoreSections(current);
        return Objects.equals(prevCore, currCore);
    }

    private Map<String, Object> extractCoreSections(Map<String, Object> state) {
        if (state == null) return Collections.emptyMap();
        Map<String, Object> core = new LinkedHashMap<>();
        for (String key : List.of("schemaVersion", "navigation", "ordering", "checkout", "ui")) {
            if (state.containsKey(key)) {
                core.put(key, normalizeNumbers(state.get(key)));
            }
        }
        return core;
    }

    private Object normalizeNumbers(Object value) {
        if (value instanceof Integer i) {
            return i.longValue();
        }
        if (value instanceof Map<?, ?> rawMap) {
            Map<String, Object> normalized = new LinkedHashMap<>();
            for (Map.Entry<?, ?> entry : rawMap.entrySet()) {
                normalized.put(String.valueOf(entry.getKey()), normalizeNumbers(entry.getValue()));
            }
            return normalized;
        }
        if (value instanceof List<?> list) {
            List<Object> normalized = new ArrayList<>(list.size());
            for (Object item : list) {
                normalized.add(normalizeNumbers(item));
            }
            return normalized;
        }
        return value;
    }

    /**
     * Computes a flat list of field-level changes (ADD, MODIFY, REMOVE) between two state trees.
     */
    public List<Map<String, Object>> computeDiff(Map<String, Object> previous, Map<String, Object> current) {
        List<Map<String, Object>> changes = new ArrayList<>();
        diffRecursive("", normalizeMap(previous), normalizeMap(current), changes);
        return changes;
    }

    @SuppressWarnings("unchecked")
    private Map<String, Object> normalizeMap(Map<String, Object> map) {
        if (map == null) return Collections.emptyMap();
        return (Map<String, Object>) normalizeNumbers(map);
    }

    @SuppressWarnings("unchecked")
    private void diffRecursive(String prefix, Map<String, Object> prev, Map<String, Object> curr, List<Map<String, Object>> changes) {
        Set<String> allKeys = new LinkedHashSet<>();
        allKeys.addAll(prev.keySet());
        allKeys.addAll(curr.keySet());

        for (String key : allKeys) {
            String path = prefix.isEmpty() ? key : prefix + "." + key;
            boolean inPrev = prev.containsKey(key);
            boolean inCurr = curr.containsKey(key);

            if (!inPrev && inCurr) {
                changes.add(changeEntry(path, "ADD", null, curr.get(key)));
            } else if (inPrev && !inCurr) {
                changes.add(changeEntry(path, "REMOVE", prev.get(key), null));
            } else {
                Object oldVal = prev.get(key);
                Object newVal = curr.get(key);
                if (oldVal instanceof Map<?, ?> oldMap && newVal instanceof Map<?, ?> newMap) {
                    diffRecursive(path, (Map<String, Object>) oldMap, (Map<String, Object>) newMap, changes);
                } else if (!Objects.equals(oldVal, newVal)) {
                    changes.add(changeEntry(path, "MODIFY", oldVal, newVal));
                }
            }
        }
    }

    private Map<String, Object> changeEntry(String path, String op, Object oldVal, Object newVal) {
        Map<String, Object> entry = new LinkedHashMap<>();
        entry.put("path", path);
        entry.put("op", op);
        entry.put("oldValue", oldVal);
        entry.put("newValue", newVal);
        return entry;
    }

    /**
     * Applies a list of delta changes onto a base state map and returns the reconstructed copy.
     */
    @SuppressWarnings("unchecked")
    public Map<String, Object> applyDiff(Map<String, Object> baseState, List<Map<String, Object>> changes) {
        Map<String, Object> target = sanitizeAndCopy(baseState);
        if (changes == null || changes.isEmpty()) {
            return target;
        }
        for (Map<String, Object> change : changes) {
            String path = (String) change.get("path");
            String op = (String) change.get("op");
            if (path == null || path.isBlank()) continue;

            if ("REMOVE".equals(op)) {
                removeAtPath(target, path);
            } else {
                setAtPath(target, path, cloneValue(change.get("newValue")));
            }
        }
        return target;
    }

    private Object cloneValue(Object val) {
        if (val == null) return null;
        return objectMapper.convertValue(val, Object.class);
    }

    @SuppressWarnings("unchecked")
    private void setAtPath(Map<String, Object> root, String path, Object value) {
        String[] parts = path.split("\\.");
        Map<String, Object> curr = root;
        for (int i = 0; i < parts.length - 1; i++) {
            Object next = curr.get(parts[i]);
            if (!(next instanceof Map<?, ?>)) {
                Map<String, Object> created = new LinkedHashMap<>();
                curr.put(parts[i], created);
                curr = created;
            } else {
                curr = (Map<String, Object>) next;
            }
        }
        curr.put(parts[parts.length - 1], value);
    }

    @SuppressWarnings("unchecked")
    private void removeAtPath(Map<String, Object> root, String path) {
        String[] parts = path.split("\\.");
        Map<String, Object> curr = root;
        for (int i = 0; i < parts.length - 1; i++) {
            Object next = curr.get(parts[i]);
            if (!(next instanceof Map<?, ?>)) {
                return;
            }
            curr = (Map<String, Object>) next;
        }
        curr.remove(parts[parts.length - 1]);
    }
}
