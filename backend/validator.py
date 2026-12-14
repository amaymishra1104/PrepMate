"""Validates an LLM-produced reference solution: valid only when every test case passes."""
from runner import run_tests


def validate_problem(problem: dict, timeout: int = 8) -> bool:
    code = problem.get("reference_solution") or ""
    fn = problem.get("function_name") or ""
    tests = problem.get("test_cases") or []
    if not code or not fn or not tests:
        return False
    result = run_tests("python", code, fn, problem.get("params") or [], tests, timeout)
    return result["total"] > 0 and result["passed"] == result["total"]
