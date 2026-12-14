"""Runs an LLM-produced reference solution against its test cases in an isolated
subprocess. A problem is valid only when every test case passes."""
import json
import subprocess
import sys
import tempfile
import os

# Harness: loads code, grabs the target function, runs each test case and reports pass/fail.
_HARNESS = r"""
import json, sys

payload = json.loads(sys.stdin.read())
results = []
ns = {}
try:
    exec(payload["code"], ns)
    fn = ns.get(payload["function_name"])
    if not callable(fn):
        print(json.dumps({"ok": False, "error": "function not found"}))
        sys.exit(0)
except Exception as e:  # noqa
    print(json.dumps({"ok": False, "error": "compile: %s" % e}))
    sys.exit(0)

def normalize(v):
    if isinstance(v, float):
        return round(v, 6)
    if isinstance(v, list):
        return [normalize(x) for x in v]
    if isinstance(v, tuple):
        return [normalize(x) for x in v]
    return v

for t in payload["test_cases"]:
    inp = t.get("input")
    expected = normalize(t.get("output"))
    try:
        if isinstance(inp, dict):
            out = fn(**inp)
        elif isinstance(inp, list):
            out = fn(*inp)
        else:
            out = fn(inp)
        out = normalize(out)
        ok = out == expected
        # allow order-insensitive match for list-of-lists results
        if not ok and isinstance(out, list) and isinstance(expected, list):
            try:
                ok = sorted(map(json.dumps, out)) == sorted(map(json.dumps, expected))
            except Exception:
                ok = False
        results.append(bool(ok))
    except Exception:
        results.append(False)

print(json.dumps({"ok": True, "results": results}))
"""


def validate_problem(problem: dict, timeout: int = 8) -> bool:
    """True when the reference solution passes all test cases."""
    code = problem.get("reference_solution") or ""
    fn = problem.get("function_name") or ""
    tests = problem.get("test_cases") or []
    if not code or not fn or not tests:
        return False

    payload = json.dumps({"code": code, "function_name": fn, "test_cases": tests})
    try:
        with tempfile.NamedTemporaryFile("w", suffix=".py", delete=False) as f:
            f.write(_HARNESS)
            harness_path = f.name
        proc = subprocess.run(
            [sys.executable, harness_path],
            input=payload,
            capture_output=True,
            text=True,
            timeout=timeout,
        )
    except subprocess.TimeoutExpired:
        return False
    finally:
        try:
            os.unlink(harness_path)
        except OSError:
            pass

    if proc.returncode != 0 or not proc.stdout.strip():
        return False
    try:
        data = json.loads(proc.stdout.strip().splitlines()[-1])
    except (json.JSONDecodeError, IndexError):
        return False
    return bool(data.get("ok")) and bool(data.get("results")) and all(data["results"])
