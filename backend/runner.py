"""Runs solution code (Python or JavaScript) against test cases in a sandboxed, time-limited subprocess."""
import json
import os
import resource
import subprocess
import sys
import tempfile

MARK = "__PM_RESULT__"

_PY_HARNESS = r'''
import contextlib, io, json, os, sys
payload = json.loads(sys.stdin.read())
def emit(o):
    sys.__stdout__.write("__PM_RESULT__" + json.dumps(o, default=str) + "\n")
    sys.__stdout__.flush()
    os._exit(0)

_LIB = tuple(os.path.realpath(p) + os.sep for p in sys.path if p)
_BLOCKED_EVENTS = ("socket.", "subprocess.", "os.system", "os.exec", "os.posix_spawn", "os.fork",
    "os.forkpty", "os.spawn", "os.kill", "os.remove", "os.rename", "os.rmdir", "os.mkdir", "os.chmod",
    "os.chown", "os.symlink", "os.link", "os.truncate", "os.listdir", "os.scandir", "os.chdir",
    "os.putenv", "os.unsetenv", "shutil.", "ctypes.", "pty.", "mmap.", "sys.setprofile", "sys.settrace",
    "sys.addaudithook")
_BLOCKED_MODULES = {"ctypes", "_ctypes", "_posixsubprocess", "subprocess", "socket", "_socket",
    "multiprocessing", "mmap", "pty", "signal", "_signal", "resource", "fcntl"}
def _guard(event, args):
    if event == "open":
        path, mode, flags = (list(args) + [None, None, None])[:3]
        if isinstance(path, int):
            return
        writes = (mode and any(c in str(mode) for c in "wax+")) or (isinstance(flags, int) and flags & (os.O_WRONLY | os.O_RDWR | os.O_CREAT))
        real = os.path.realpath(os.fsdecode(path))
        if writes or not real.startswith(_LIB):
            raise PermissionError("File access is not allowed")
    elif event == "import" and args and str(args[0]).split(".")[0] in _BLOCKED_MODULES:
        raise ImportError("Module '%s' is not allowed" % args[0])
    elif event in ("os.listdir", "os.scandir") and args and isinstance(args[0], (str, bytes)) \
            and (os.path.realpath(os.fsdecode(args[0])) + os.sep).startswith(_LIB):
        return
    elif event.startswith(_BLOCKED_EVENTS):
        raise PermissionError("'%s' is not allowed" % event)
sys.addaudithook(_guard)

ns = {}
try:
    with contextlib.redirect_stdout(io.StringIO()):
        exec(payload["code"], ns)
except Exception as e:
    emit({"error": "%s: %s" % (type(e).__name__, e)})
fn = ns.get(payload["function_name"])
if not callable(fn):
    emit({"error": "Function '%s' was not found in your code" % payload["function_name"]})
out = []
for args in payload["args"]:
    try:
        with contextlib.redirect_stdout(io.StringIO()):
            out.append({"actual": fn(*args)})
    except Exception as e:
        out.append({"error": "%s: %s" % (type(e).__name__, e)})
emit({"results": out})
'''

_JS_HARNESS = r'''
import json, os, sys
from py_mini_racer import MiniRacer
payload = json.loads(sys.stdin.read())
def emit(o):
    sys.stdout.write("__PM_RESULT__" + json.dumps(o) + "\n")
    sys.stdout.flush()
    os._exit(0)
def msg(e):
    return (str(e).strip().splitlines() or [type(e).__name__])[0][:300]
fn = payload["function_name"]
ctx = MiniRacer()
ctx.eval("var console = {log(){}, error(){}, warn(){}, info(){}, debug(){}};")
try:
    ctx.eval(payload["code"], timeout=4000)
    found = ctx.eval("typeof %s === 'function'" % fn)
except Exception as e:
    emit({"error": msg(e)})
if not found:
    emit({"error": "Function '%s' was not found in your code" % fn})
out = []
for args in payload["args"]:
    try:
        r = ctx.eval("JSON.stringify(%s(...%s))" % (fn, json.dumps(args)), timeout=3000)
        out.append({"actual": json.loads(r) if isinstance(r, str) else None})
    except Exception as e:
        out.append({"error": msg(e)})
emit({"results": out})
'''

HARNESS = {"python": _PY_HARNESS, "javascript": _JS_HARNESS}


def _call_args(inp, params):
    if isinstance(inp, dict):
        if params and all(p in inp for p in params):
            return [inp[p] for p in params]
        return list(inp.values())
    if isinstance(inp, list):
        return inp
    return [inp]


def _norm(v):
    if isinstance(v, float):
        return round(v, 6)
    if isinstance(v, (list, tuple)):
        return [_norm(x) for x in v]
    if isinstance(v, dict):
        return {k: _norm(x) for k, x in v.items()}
    return v


def _matches(actual, expected) -> bool:
    a, e = _norm(actual), _norm(expected)
    if a == e:
        return True
    if isinstance(a, list) and isinstance(e, list) and len(a) == len(e):
        return sorted(map(json.dumps, a)) == sorted(map(json.dumps, e))
    return False


NOBODY = 65534
PY_SANDBOX = os.path.realpath(sys.executable)


def _limits(language: str, cpu_seconds: int):
    def apply():
        resource.setrlimit(resource.RLIMIT_CPU, (cpu_seconds, cpu_seconds))
        resource.setrlimit(resource.RLIMIT_FSIZE, (0, 0))
        if language == "python":
            resource.setrlimit(resource.RLIMIT_AS, (512 << 20, 512 << 20))
            if os.geteuid() == 0:
                os.setgroups([])
                os.setgid(NOBODY)
                os.setuid(NOBODY)
    return apply


def _command(language: str) -> list:
    if language == "python":
        return [PY_SANDBOX, "-I", "-S", "-c", HARNESS[language]]
    return [sys.executable, "-I", "-c", HARNESS[language]]


def _execute(language: str, code: str, function_name: str, args: list, timeout: int) -> dict:
    payload = json.dumps({"code": code, "function_name": function_name, "args": args})
    with tempfile.TemporaryDirectory() as tmp:
        os.chmod(tmp, 0o711)
        try:
            proc = subprocess.run(
                _command(language),
                input=payload, capture_output=True, text=True, timeout=timeout,
                cwd=tmp, env={"PATH": "/usr/bin:/bin", "HOME": tmp},
                preexec_fn=_limits(language, timeout + 1),
            )
        except subprocess.TimeoutExpired:
            return {"error": f"Time limit exceeded ({timeout}s). Check for infinite loops."}
    for line in reversed(proc.stdout.splitlines()):
        if line.startswith(MARK):
            return json.loads(line[len(MARK):])
    return {"error": "Your code crashed or used too much memory."}


def run_tests(language: str, code: str, function_name: str, params: list, tests: list, timeout: int = 10) -> dict:
    """Runs code against every test case and returns per-case results."""
    args = [_call_args(t.get("input"), params) for t in tests]
    raw = _execute(language, code, function_name, args, timeout)
    outs = raw.get("results") or [{"error": raw.get("error")}] * len(tests)
    results = []
    for t, o in zip(tests, outs):
        passed = "error" not in o and _matches(o.get("actual"), t.get("output"))
        results.append({
            "passed": passed,
            "input": t.get("input"),
            "expected": t.get("output"),
            "actual": o.get("actual"),
            "error": o.get("error"),
        })
    return {
        "error": raw.get("error"),
        "results": results,
        "passed": sum(r["passed"] for r in results),
        "total": len(results),
    }
