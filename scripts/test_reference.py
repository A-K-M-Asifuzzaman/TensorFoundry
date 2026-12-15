"""Regression tests for the reference code published in the planning documents.

The functions are read out of the documents, so the tests run the code that readers see.

    python3 scripts/test_reference.py           # standard library; Node.js used if present
    python3 scripts/test_reference.py --full    # also reruns the reference script (NumPy, SciPy, scikit-learn)
"""
import ast, hashlib, heapq, math, random, re, shutil, struct, subprocess, sys
from fractions import Fraction
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
DOC09 = next((ROOT / "docs/planning").glob("09-*.md")).read_text(encoding="utf-8")
SOURCE = re.search(r"^```python title=reference\n(.*?)^```", DOC09, re.S | re.M).group(1)
WANTED = {"splitmix32", "rotl", "Rng", "astar", "M32"}
nodes = [n for n in ast.parse(SOURCE).body if getattr(n, "name", None) in WANTED
         or isinstance(n, ast.Assign) and getattr(n.targets[0], "id", None) in WANTED]
ref = {"heapq": heapq, "math": math}
exec(compile(ast.Module(nodes, []), "doc09", "exec"), ref)
astar, Rng = ref["astar"], ref["Rng"]


def astar_before(E, h):
    """The algorithm published before P00-C01, kept to show that these tests detect the defect."""
    pq, best, done, c = [(h["S"], 0, 0, "S")], {"S": 0}, set(), 0
    while pq:
        _, _, g, u = heapq.heappop(pq)
        if u in done: continue
        done.add(u)
        if u == "G": return g
        for v, w in E[u].items():
            if g + w < best.get(v, math.inf): best[v] = g + w; c += 1; heapq.heappush(pq, (g + w + h[v], c, g + w, v))


def dijkstra(E, start):
    """Independent distances: repeated linear scan, no priority queue, no code shared with astar."""
    dist = {u: math.inf for u in E}; dist[start] = 0; left = set(E)
    while left:
        u = min(left, key=dist.get); left.remove(u)
        for v, w in E[u].items(): dist[v] = min(dist[v], dist[u] + w)
    return dist


def run(E, h, s="S", g="G"): return astar(lambda u: E[u].items(), s, g, h.get)


def path_cost(E, path): return sum(E[a][b] for a, b in zip(path, path[1:]))


def test_astar_audit_counterexample():
    E, h = {"S": {"A": 3, "B": 1}, "B": {"A": 1}, "A": {"G": 10}, "G": {}}, dict(S=0, A=0, B=5, G=0)
    assert astar_before(E, h) == 13
    assert run(E, h) == (12, ["S", "B", "A", "G"], 5)        # A is expanded twice
    return "old result 13, new result 12"


def test_astar_edge_cases():
    E, zero = {"S": {"A": 1}, "A": {"S": 1}, "G": {}}, dict(S=0, A=0, G=0)
    assert run(E, zero) == (None, None, 2)                    # unreachable goal terminates
    assert run(E, zero, g="S") == (0, ["S"], 1)               # start is the goal
    assert run({"S": {"G": 0}, "G": {"S": 0}}, zero)[:2] == (0, ["S", "G"])      # zero-cost cycle
    try: run({"S": {"G": -1}, "G": {}}, zero)
    except ValueError: pass
    else: raise AssertionError("negative edge accepted")
    tie = {"S": {"A": 1, "B": 1}, "A": {"G": 1}, "B": {"G": 1}, "G": {}}
    assert all(run(tie, dict(zero, B=0))[1] == ["S", "A", "G"] for _ in range(5))  # first inserted wins
    goal_late = {"S": {"G": 5, "A": 1}, "A": {"G": 1}, "G": {}}
    assert run(goal_late, zero)[0] == 2                       # goal is tested on removal, not insertion
    return "6 cases"


def test_astar_against_dijkstra(graphs=20000, seed=20261215):
    rnd, caught, reopened, unreachable, kinds = random.Random(seed), 0, 0, 0, 0
    for _ in range(graphs):
        names = ["S", "G"] + [f"n{i}" for i in range(rnd.randint(0, 8))]
        E = {u: {v: rnd.randint(0, 12) for v in names if v != u and rnd.random() < .35} for u in names}
        back = {u: {} for u in names}
        for u in E:
            for v, w in E[u].items(): back[v][u] = w
        true, want = dijkstra(back, "G"), dijkstra(E, "S")["G"]
        k = Fraction(rnd.randint(0, 4), 4)
        consistent = {u: k * d if d < math.inf else math.inf if k else 0 for u, d in true.items()}
        loose = {u: rnd.randint(0, int(min(d, 40))) for u, d in true.items()}
        loose["G"] = 0
        for h, is_consistent in ((consistent, True), (loose, False)):
            assert all(h[u] <= true[u] for u in E)
            if is_consistent: assert all(h[u] <= w + h[v] for u in E for v, w in E[u].items())
            else: kinds += any(h[u] > w + h[v] for u in E for v, w in E[u].items())
            cost, path, n = run(E, h)
            if want == math.inf:
                unreachable += 1; assert cost is None and path is None; continue
            assert cost == want and path[0] == "S" and path[-1] == "G" and path_cost(E, path) == want
            assert len(set(path)) == len(path)
            if is_consistent: assert n <= len(E)              # a consistent heuristic never reopens
            else: reopened += n > len(E)
            caught += astar_before(E, h) != want
    assert caught and kinds                                   # the old code must fail this test
    return (f"{2 * graphs} searches on {graphs} graphs, seed {seed}; {kinds} heuristics inconsistent, "
            f"{unreachable} unreachable; the old code was wrong in {caught}")


SEEDS = (0, 1, 42, 123456789, 4294967295)
JS = r"""
const c=require('crypto');const seeds=JSON.parse(process.argv[1]);
function sm(s){return()=>{s=(s+0x9E3779B9)>>>0;let z=s;z=Math.imul(z^(z>>>16),0x21F0AAAD);z=Math.imul(z^(z>>>15),0x735A2D97);return(z^(z>>>15))>>>0}}
const rotl=(x,k)=>(x<<k)|(x>>>(32-k));
for(const seed of seeds){const n=sm(seed>>>0),s=[n(),n(),n(),n()],b=Buffer.alloc(40000);
for(let i=0;i<10000;i++){const r=Math.imul(rotl(Math.imul(s[1],5),7),9)>>>0,t=s[1]<<9;
s[2]^=s[0];s[3]^=s[1];s[1]^=s[2];s[0]^=s[3];s[2]^=t;s[3]=rotl(s[3],11);b.writeUInt32BE(r,4*i)}
console.log(c.createHash('sha256').update(b).digest('hex'))}
"""


def digest(seed):
    r = Rng(seed); return hashlib.sha256(struct.pack(">10000I", *(r.u32() for _ in range(10000)))).hexdigest()


def test_generator_digests():
    got = [digest(s) for s in SEEDS]
    for s, d in zip(SEEDS, got): assert f"| {s} | `{d}` |" in DOC09, f"seed {s}: {d} is not in document 09"
    node = shutil.which("node")
    if not node: return "Python matches document 09; JavaScript SKIPPED, Node.js not found"
    js = subprocess.run([node, "-e", JS, str(list(SEEDS))], capture_output=True, text=True, check=True).stdout.split()
    assert js == got
    return "5 seeds x 10000 values, Python and Node.js identical"


def test_replay_needs_generator_state():
    """Shows why document 07 requires generator state in every snapshot. Not a worker runtime."""
    def step(x, rng): return x + rng.uniform() - .5
    def walk(x, rng, n):
        for _ in range(n): x = step(x, rng)
        return x
    rng, x = Rng(42), 0.0
    x20 = walk(x, rng, 20); snap = (x20, list(rng.s)); x100 = walk(x20, rng, 80)
    back = Rng(0); back.s = list(snap[1])
    assert walk(snap[0], back, 80) == x100                    # state and generator restored: exact
    assert walk(snap[0], rng, 80) != x100                     # state alone: a different run
    return "restored run is bit-identical; without generator state it differs"


def test_document_09_matches_script():
    if "--full" not in sys.argv: return "SKIPPED, use --full"
    out = subprocess.run([sys.executable, "-"], input=SOURCE, capture_output=True, text=True, check=True).stdout
    prose = DOC09.split("```python title=reference")[0]
    spec = re.split(r"^### (PL-\d\d): .*$", prose, flags=re.M); spec = dict(zip(spec[1::2], spec[2::2]))
    lines = [l.split(" | ", 1) for l in out.splitlines()]
    missing = [f"{lab}: {t}" for lab, t in lines if t not in (prose if lab == "RNG" else spec[lab])]
    assert not missing, "\n".join(missing)
    assert {lab for lab, _ in lines} == {"RNG"} | {f"PL-{i:02d}" for i in range(1, 31)}
    return f"{len(lines)} published lines for 30 laboratories and the generator"


if __name__ == "__main__":
    failed = 0
    for name, test in [(n, f) for n, f in list(globals().items()) if n.startswith("test_")]:
        try: print(f"PASS  {name}: {test()}")
        except Exception as e: failed += 1; print(f"FAIL  {name}: {type(e).__name__}: {e}")
    print(f"\n{failed} failed"); sys.exit(bool(failed))
