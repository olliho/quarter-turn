"""The numbers on the website and in the texts are the measured ones."""
import json
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
RESULT = json.loads((ROOT / "experiments/results/comparison.json").read_text("utf-8"))
PLAYERS = [RESULT["players"][name] for name in ("rules", "network", "dqn")]
PAGE = (ROOT / "web/rules-against-ai.html").read_text("utf-8")
WRITE_UP = (ROOT / "docs/experiments.md").read_text("utf-8")
README = (ROOT / "README.md").read_text("utf-8")


def test_chart_shows_the_measurement():
    solved = [p["solved_old"] for p in PLAYERS] + [p["solved_fair"] for p in PLAYERS]
    rows = re.findall(r'<b>([\d,]+)</b></dd><div class="bar n(\d+)">', PAGE)
    assert [int(text.replace(",", "")) for text, _ in rows] == solved
    assert [int(bar) for _, bar in rows] == solved
    css = (ROOT / "web/css/story.css").read_text("utf-8")
    for n in set(solved):
        width = re.search(rf"\.n{n} {{ width: ([\d.]+)%?; }}", css).group(1)
        assert float(width) == n / 10


def test_numbers_in_the_texts():
    rules, network, dqn = PLAYERS
    accuracy = f"{100 * RESULT['network_accuracy_on_new_cubes']['all']:.1f} %"
    five = f"{100 * RESULT['dqn_solved_by_scramble_length']['5']:.0f} %"
    loops = f"The {network['endless_loops']} cubes it missed ended in endless loops"
    assert network["endless_loops"] == network["cubes"] - network["solved_fair"]
    assert dqn["solved_fair"] == 0
    for text in (accuracy, five, loops,
                 f"{rules['position_came_back']} of the 1,000 cubes",
                 f"{rules['over_150_turns']} needed more than 150"):
        assert text in PAGE, text
    for text in (accuracy, five, f"{network['solved_fair']} of 1,000"):
        assert text in WRITE_UP, text
        assert text in README or text == five, text


def test_length_of_the_solutions():
    cubes = json.loads((ROOT / "tests/fixtures/cubes.json").read_text("utf-8"))["cubes"]
    full = [len(re.findall("[a-zA-Z]", row[2])) for i, row in enumerate(cubes) if i % 10]
    average = round(sum(full) / len(full))
    assert f"about {average} turns" in README
