#!/usr/bin/env python3
"""Validate catalogue data: YAML parses, ids are unique, and every cross-reference resolves.
Run: python3 scripts/validate.py   (exit code 1 on any error)
"""
import sys, pathlib, yaml

ROOT = pathlib.Path(__file__).resolve().parent.parent
D = ROOT / "data"
errors, warnings = [], []

def load(p):
    try:
        return yaml.safe_load((ROOT / p).read_text(encoding="utf-8"))
    except Exception as e:
        errors.append(f"{p}: YAML error: {e}"); return {}

fw = load("data/frameworks.yml")
th = load("data/themes.yml")
pt = load("data/project-types.yml")
st = load("data/studies.yml")
es = load("data/esia.yml")
ed = load("data/esdd.yml")
ehs = load("data/ehs.yml")

fw_ids = [f["id"] for f in fw.get("frameworks", [])]
theme_ids = {t["id"] for t in th.get("themes", [])}
cc_ids = {c["id"] for c in th.get("cross_cutting", [])}
study_ids = [s["id"] for s in st.get("studies", [])]
chap_ids = {c["id"] for c in es.get("chapters", [])}
levels = set(pt.get("levels", {}).keys())

def dupes(name, ids):
    seen = set()
    for i in ids:
        if i in seen: errors.append(f"duplicate {name} id: {i}")
        seen.add(i)

dupes("framework", fw_ids); dupes("study", study_ids)

std_ids, req_ids, x04_ids = [], [], set()
for f in fw.get("frameworks", []):
    data = load(f["standards_file"])
    if data.get("framework") != f["id"]:
        errors.append(f"{f['standards_file']}: framework key '{data.get('framework')}' != '{f['id']}'")
    for s in data.get("standards", []):
        std_ids.append(s["id"])
        if s.get("theme") not in theme_ids: errors.append(f"{s['id']}: unknown theme {s.get('theme')}")
        for c in s.get("categories", []) or []:
            for r in c.get("requirements", []) or []:
                req_ids.append(r["id"])
                for k in ("title", "summary", "status"):
                    if not r.get(k): errors.append(f"{r['id']}: missing {k}")
                if r.get("status") not in ("draft", "source-checked", "reviewed"): errors.append(f"{r['id']}: status must be draft|source-checked|reviewed")
                if r.get("status") == "reviewed" and not r.get("reviewed_by"): warnings.append(f"{r['id']}: reviewed without reviewed_by")
                if r.get("theme_override") and r["theme_override"] not in theme_ids: errors.append(f"{r['id']}: unknown theme_override")
                for x in r.get("studies", []) or []:
                    if x not in study_ids: errors.append(f"{r['id']}: unknown study {x}")
                for x in r.get("esia_sections", []) or []:
                    if x not in chap_ids: errors.append(f"{r['id']}: unknown ESIA chapter {x}")
                if "X04" in (r.get("cross_cutting") or []): x04_ids.add(r["id"])
                for x in r.get("cross_cutting", []) or []:
                    if x not in cc_ids: errors.append(f"{r['id']}: unknown cross-cutting {x}")
dupes("standard", std_ids); dupes("requirement", req_ids)
std_set = set(std_ids)

for t in th.get("themes", []):
    for f_id, sids in (t.get("map") or {}).items():
        if f_id not in fw_ids: errors.append(f"theme {t['id']}: unknown framework {f_id}")
        for s in sids:
            if s not in std_set: errors.append(f"theme {t['id']}: unknown standard {s}")
    for f_id in fw_ids:
        if f_id not in (t.get("map") or {}): warnings.append(f"theme {t['id']}: no mapping for {f_id}")

for p in pt.get("project_types", []):
    for k, v in p.get("applicability", {}).items():
        if k not in theme_ids: errors.append(f"{p['id']}: unknown theme {k}")
        if v not in levels: errors.append(f"{p['id']}: level {v} not in {sorted(levels)}")
    for k in theme_ids - set(p.get("applicability", {})): errors.append(f"{p['id']}: missing applicability for {k}")
    for grp in ("core", "conditional"):
        for s in p.get("studies", {}).get(grp, []):
            if s not in study_ids: errors.append(f"{p['id']}: unknown study {s}")
    for f_id in p.get("typical_category", {}):
        if f_id not in fw_ids: errors.append(f"{p['id']}: unknown framework in typical_category {f_id}")

for s in st.get("studies", []):
    for t in s.get("themes", []):
        if t not in theme_ids: errors.append(f"{s['id']}: unknown theme {t}")
    for c in s.get("esia_sections", []) or []:
        if c not in chap_ids: errors.append(f"{s['id']}: unknown ESIA chapter {c}")
    for d in s.get("depends_on", []) or []:
        if d not in study_ids: errors.append(f"{s['id']}: unknown dependency {d}")
    dw = s.get("duration_weeks", [])
    if len(dw) != 2 or dw[0] > dw[1]: errors.append(f"{s['id']}: duration_weeks must be [min, max]")

deps = {s["id"]: s.get("depends_on") or [] for s in st.get("studies", [])}
def cyclic(i, path=()):
    return i in path or any(cyclic(d, path + (i,)) for d in deps.get(i, []))
for i in deps:
    if cyclic(i): errors.append(f"{i}: circular depends_on")

for d in es.get("disclosure", []):
    if d.get("framework") not in fw_ids: errors.append(f"disclosure: unknown framework {d.get('framework')}")
    for k, v in (d.get("days") or {}).items():
        r = v if isinstance(v, list) else [v, v]
        if k not in ("A", "B", "C", "FI", "High", "Substantial", "Moderate", "Low") or len(r) != 2 \
           or not all(type(n) is int and n >= 0 for n in r) or r[0] > r[1]:
            errors.append(f"disclosure {d.get('framework')}: days must map a category to a whole number or [min, max]")

for c in es.get("chapters", []):
    for t in c.get("themes", []):
        if t not in theme_ids: errors.append(f"{c['id']}: unknown theme {t}")
for m in es.get("management_plans", []):
    for t in m.get("themes", []):
        if t not in theme_ids: errors.append(f"{m['id']}: unknown theme {t}")
for k in (ed.get("document_requests") or {}):
    if k not in theme_ids: errors.append(f"esdd.document_requests: unknown theme {k}")

# EHS Guidelines: technical reference layer linked to requirements
req_set, ehs_ids, ehs_linked = set(req_ids), [], set(ehs.get("general_requirements") or [])
ehs_sec = load("data/ehs-sectors.yml")
pt_ids = [p["id"] for p in pt.get("project_types", [])]
notes = ehs_sec.get("project_type_notes") or {}
for d in ehs_sec.get("documents", []):
    for k in ("name", "edition", "url", "group", "project_types", "use", "sections"):
        if not d.get(k): errors.append(f"{d['id']}: missing {k}")
    for x in d.get("project_types", []):
        if x not in pt_ids: errors.append(f"{d['id']}: unknown project type {x}")
    for s in d.get("sections", []):
        if not s["id"].startswith(d["id"] + "-"): errors.append(f"{s['id']}: id must start with {d['id']}-")
dupes("EHS document", [d["id"] for d in ehs.get("documents", []) + ehs_sec.get("documents", [])])
for x in notes:
    if x not in pt_ids: errors.append(f"ehs-sectors: note for unknown project type {x}")
for x in ehs_sec.get("choose_by_product") or []:
    if x not in pt_ids or x not in notes: errors.append(f"ehs-sectors: choose_by_product {x} needs a known project type and a note")
for x in pt_ids:
    if x not in notes and not any(x in d["project_types"] for d in ehs_sec["documents"]):
        errors.append(f"ehs-sectors: {x} has no guideline and no note")
for d in ehs.get("documents", []) + [{"chapters": [{"sections": d["sections"]}]} for d in ehs_sec.get("documents", [])]:
    for s in (s for c in d.get("chapters", []) for s in c.get("sections", [])):
        ehs_ids.append(s["id"]); ehs_linked |= set(s.get("requirements") or [])
        for k in ("title", "summary", "status", "page", "themes"):
            if not s.get(k): errors.append(f"{s['id']}: missing {k}")
        for x in s.get("themes", []):
            if x not in theme_ids: errors.append(f"{s['id']}: unknown theme {x}")
        for x in s.get("studies") or []:
            if x not in study_ids: errors.append(f"{s['id']}: unknown study {x}")
        for p in s.get("points") or []:
            if not p.get("t") or not p.get("p"): errors.append(f"{s['id']}: point needs t and p")
        for t in s.get("tables") or []:
            for r in t["rows"]:
                if len(r) != len(t["columns"]): errors.append(f"{s['id']} {t['id']}: row {r[0]} does not match the columns")
                if not all(isinstance(v, str) for v in r): errors.append(f"{s['id']} {t['id']}: quote the numbers in row {r[0]}")
            if not t.get("page") and t.get("status") != "draft": errors.append(f"{s['id']} {t['id']}: a table without a source page must be draft")
dupes("EHS section", ehs_ids)
for x in ehs_linked - req_set: errors.append(f"ehs: unknown requirement {x}")
for x in sorted(x04_ids - ehs_linked): warnings.append(f"{x}: tagged X04 but not linked in data/ehs.yml")

# Sector standards: linked to requirements, never counted as a framework
ss_ids = []
for d in load("data/sector-standards.yml").get("documents", []):
    for k in ("name", "short", "edition", "status", "url", "publisher", "project_types", "applies_when", "scope", "use", "status_note", "sections"):
        if not d.get(k): errors.append(f"{d['id']}: missing {k}")
    for x in d["project_types"]:
        if x not in pt_ids: errors.append(f"{d['id']}: unknown project type {x}")
    ss_ids.append(d["id"])
    for s in d["sections"]:
        ss_ids.append(s["id"])
        for k in ("code", "title", "group", "summary", "themes", "items"):
            if not s.get(k): errors.append(f"{s['id']}: missing {k}")
        for k, known in (("themes", theme_ids), ("studies", study_ids), ("requirements", req_set), ("esia_sections", [c["id"] for c in es["chapters"]])):
            for x in s.get(k) or []:
                if x not in known: errors.append(f"{s['id']}: unknown {k} {x}")
        for r in s["items"]:
            ss_ids.append(r["id"])
            for k in ("title", "summary", "evidence", "esdd_question", "status", "page"):
                if not r.get(k): errors.append(f"{r['id']}: missing {k}")
        for t in s.get("tables") or []:
            if not t.get("page"): errors.append(f"{s['id']}: table without page")
            for r in t["rows"]:
                if len(r) != len(t["columns"]): errors.append(f"{s['id']}: table row {r[0]} does not match the columns")
for x in sorted({x for x in ss_ids if ss_ids.count(x) > 1}): errors.append(f"duplicate sector standard id {x}")

# Exclusions: every topic has a sourced rule for every framework
exc = load("data/exclusions.yml")
src = {s["id"]: s for s in exc.get("sources", [])}
no_list = exc.get("no_list") or {}
for f in no_list:
    if f not in fw_ids: errors.append(f"no_list: unknown framework {f}")
dupes("exclusion source", [s["id"] for s in exc.get("sources", [])])
dupes("exclusion topic", [t["id"] for t in exc.get("topics", [])])
for s in src.values():
    for f in s["frameworks"]:
        if f not in fw_ids: errors.append(f"{s['id']}: unknown framework {f}")
for t in exc.get("topics", []):
    if t["project_types"] != "all":
        for x in t["project_types"]:
            if x not in pt_ids: errors.append(f"{t['id']}: unknown project type {x}")
    if set(t["rules"]) != set(fw_ids) - set(no_list): errors.append(f"{t['id']}: needs a rule for every framework that is not in no_list")
    for f, rules in t["rules"].items():
        for r in rules:
            if r["s"] not in exc["statuses"]: errors.append(f"{t['id']} {f}: unknown status {r['s']}")
            if not r.get("src"):
                if r["s"] != "not-listed": errors.append(f"{t['id']} {f}: {r['s']} needs a source")
            elif r["src"] not in src or f not in src[r["src"]]["frameworks"]: errors.append(f"{t['id']} {f}: source {r['src']} unknown or not for this framework")
            elif src[r["src"]]["pdf"] != bool(r.get("p")): errors.append(f"{t['id']} {f}: PDF sources need a page, web pages have none")

# A comma in an unquoted flow value silently cuts a name in two: catch the halves.
def cut_names(o, where):
    if isinstance(o, dict):
        for k, v in o.items():
            if k in ("name", "d") and isinstance(v, str) and v.count("(") != v.count(")"): errors.append(f"{where}: name cut at a comma, quote it: {v!r}")
            if v is None and " " in str(k): errors.append(f"{where}: stray key {k!r}, quote the value before it")
            cut_names(v, where)
    elif isinstance(o, list):
        for v in o:
            if isinstance(v, str) and len(v) < 90 and v.count("(") != v.count(")") and ")" not in v[:3]: errors.append(f"{where}: item cut at a comma, quote it: {v!r}")
            cut_names(v, where)

for f in sorted(ROOT.glob("data/**/*.yml")): cut_names(load(f.relative_to(ROOT).as_posix()), f.name)
ref_codes = {f: {s["code"] for s in load(f"data/standards/{f}.yml")["standards"]} | set(b.get("also", [])) for f, b in ed.get("esia_basis", {}).items()}
for key in ("document_requests", "design_inputs", "review_inputs", "monitoring_inputs"):
    for t, items in ed.get(key, {}).items():
        if t not in theme_ids: errors.append(f"esdd.{key}: unknown theme {t}")
        for x in items:
            for pid in (x.get("types", []) if isinstance(x, dict) else []):
                if pid not in {p["id"] for p in pt.get("project_types", [])}: errors.append(f"esdd.{key} {t}: unknown project type {pid}")
            if isinstance(x, dict) and x.get("phase", "operation") not in ("construction", "operation"): errors.append(f"esdd.{key} {t}: unknown phase {x['phase']}")
            for a in (x.get("for", []) if isinstance(x, dict) else []):
                if a not in ("esdd", "gap", "audit", "supp", "focused"): errors.append(f"esdd.{key} {t}: unknown assignment {a}")
            for f, ref in (x.get("refs", {}) if isinstance(x, dict) else {}).items():
                if f not in ed.get("esia_basis", {}): errors.append(f"esdd.{key} {t}: no source for {f}"); continue
                if ref.split()[0] not in ref_codes[f]: errors.append(f"esdd.{key} {t}: {f} has no standard {ref.split()[0]}")

def shape(o):
    if isinstance(o, dict): return {k: shape(v) for k, v in o.items()}
    if isinstance(o, list): return [shape(v) for v in o]
    return "text"

guide = load("data/guide.yml")
if shape(guide["en"]) != shape(guide["id"]): errors.append("guide: en and id differ in sections, blocks or number of items")
for s in guide["en"]["sections"]:
    if any(len(r) != len(s["head"]) for r in s.get("rows", [])): errors.append(f"guide: {s['h']}: a row does not match the table head")
    if "links" in s and len(s["links"]) != len(s["rows"]): errors.append(f"guide: {s['h']}: links and rows differ in number")

# ESDD questions: every IFC requirement once, known keys and project types only
eq = load("data/esdd-questions.yml")
ifc_ids = {r["id"] for s in load("data/standards/ifc-ps-2012.yml")["standards"] for c in s["categories"] for r in c["requirements"]}
pt_ids = {p["id"] for p in load("data/project-types.yml")["project_types"]}
seen = [q.get("req") for q in eq["questions"]]
for i in sorted(ifc_ids - set(seen)): errors.append(f"esdd-questions: {i} is missing")
for i in sorted({x for x in seen if seen.count(x) > 1 or x not in ifc_ids}, key=str): errors.append(f"esdd-questions: {i} is duplicated or unknown")
for q in eq["questions"]:
    if set(q) - {"req", "checks", "evidence", "if_missing", "specialist", "when", "core_for", "only", "not_for", "screen"}: errors.append(f"esdd-questions: {q['req']}: unknown key")
    for p in q.get("core_for", []) + q.get("only", []) + q.get("not_for", []):
        if p not in pt_ids: errors.append(f"esdd-questions: {q['req']}: unknown project type {p}")
    if q.get("core_for") and not q.get("when"): errors.append(f"esdd-questions: {q['req']}: core_for needs when")
    if set(q.get("not_for", [])) & set(q.get("core_for", [])): errors.append(f"esdd-questions: {q['req']}: same project type in core_for and not_for")
    if q.get("only") and set(q.get("core_for", [])) - set(q["only"]): errors.append(f"esdd-questions: {q['req']}: core_for outside only")
for p in eq["notes"]:
    if p not in pt_ids: errors.append(f"esdd-questions: note for unknown project type {p}")

n_rev = 0
for w in warnings: print("WARN ", w)
for e in errors: print("ERROR", e)
print(f"\n{len(fw_ids)} frameworks, {len(std_ids)} standards, {len(req_ids)} requirements, "
      f"{len(study_ids)} studies, {len(ehs_ids)} EHS sections, {len(ss_ids)} sector standard ids, {len(exc.get('topics', []))} exclusion topics, {len(pt.get('project_types', []))} project types — "
      f"{len(errors)} error(s), {len(warnings)} warning(s)")
sys.exit(1 if errors else 0)
