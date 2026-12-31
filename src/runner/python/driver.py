import io
import linecache
import sys
import traceback
import types

FILE = "main.py"


def _fresh_streams():
    # closefd=False: a program may close its input, and the next run still needs it.
    sys.stdin = io.TextIOWrapper(io.BufferedReader(io.FileIO(0, "r", closefd=False)), encoding="utf-8")
    sys.stdout = io.TextIOWrapper(io.BufferedWriter(io.FileIO(1, "w", closefd=False)), encoding="utf-8")
    sys.stderr = io.TextIOWrapper(io.BufferedWriter(io.FileIO(2, "w", closefd=False)), encoding="utf-8", errors="backslashreplace")


def check(code):
    try:
        compile(code, FILE, "exec")
    except Exception as error:
        return "".join(traceback.format_exception_only(error)).strip()
    return ""


def _explain_exit(code):
    if code is None or code == 0:
        return ""
    return f"The program ended with exit code {code}." if isinstance(code, int) else str(code)


def _explain_error(error):
    # The first frame is this file, not the user's program.
    trace = error.__traceback__.tb_next if error.__traceback__ else None
    return "".join(traceback.format_exception(type(error), error, trace, limit=-6)).strip()


def run(code):
    linecache.cache[FILE] = (len(code), None, code.splitlines(True), FILE)
    sys.setrecursionlimit(1000)
    main = types.ModuleType("__main__")
    sys.modules["__main__"] = main
    _fresh_streams()
    message = ""
    try:
        exec(compile(code, FILE, "exec"), main.__dict__)
    except SystemExit as error:
        message = _explain_exit(error.code)
    except BaseException as error:
        message = _explain_error(error)
    for stream in (sys.stdout, sys.stderr):
        try:
            stream.flush()
        except (OSError, ValueError):
            pass
    return message
