"""Собирает js/tasks.js из банков задач в markdown.

Исходники с ответами лежат в tasks-src/ (папка в .gitignore — ответы не публикуем):
  tasks-src/matematika.md, tasks-src/informatika.md, tasks-src/logika.md
Формат: разделы «## Лёгкие / ## Средние / ## Сложные», в каждом таблица
  | № | Задача | Ответ | Подсказка |

Запуск из корня репозитория:  python3 tools/build_tasks.py
"""
import json, re, sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
SRC = ROOT / "tasks-src"
BLOCKS = [("m", "matematika.md", "Математика"), ("i", "informatika.md", "Информатика"), ("l", "logika.md", "Логика")]
LEVELS = {"Лёгкие": "easy", "Средние": "mid", "Сложные": "hard"}
SALT = "imi2026"  # должна совпадать с js/app.js

def norm(s):
    """Та же нормализация ответа, что в js/app.js."""
    s = s.strip().lower().replace("ё", "е").replace(",", ".")
    s = re.sub(r"[\s ]", "", s).rstrip("°").rstrip(".")
    if re.fullmatch(r"-?\d+(\.\d+)?", s):
        f = float(s)
        return str(int(f)) if f == int(f) else repr(f)
    return s

def fnv(s):
    x = 0x811C9DC5
    for ch in SALT + s:
        x ^= ord(ch)
        x = (x * 0x01000193) & 0xFFFFFFFF
    return format(x, "08x")

def parse(path, block):
    out, level = [], None
    for line in path.read_text(encoding="utf-8").splitlines():
        if line.startswith("## "):
            level = LEVELS.get(line[3:].split()[0])
            continue
        if level and line.startswith("|") and not line.startswith(("|---", "| №")):
            cells = [c.strip() for c in line.strip().strip("|").split("|")]
            if len(cells) < 4:
                continue
            num, q, a, h = cells[:4]
            q = re.sub(r"\*\*(.+?)\*\*", r"<b>\1</b>", q)
            na = norm(a)
            t = {"id": f"{block}-{num}", "level": level, "q": q, "h": h, "k": fnv(na)}
            if re.fullmatch(r"-?\d+(\.\d+)?", na):
                t["n"] = 1  # ответ — число: на телефоне откроется цифровая клавиатура
            out.append(t)
    return out

def main():
    lines = ["/* Банк задач. СГЕНЕРИРОВАН tools/build_tasks.py — не править вручную.",
             "   Ответы хранятся только в виде хеша (поле k). */", "const TASKS = ["]
    total = 0
    for key, fname, title in BLOCKS:
        path = SRC / fname
        if not path.exists():
            sys.exit(f"Нет файла {path}")
        tasks = parse(path, key)
        counts = {lv: sum(t["level"] == lv for t in tasks) for lv in ("easy", "mid", "hard")}
        print(f"{title}: {counts}")
        if counts["easy"] < 3 or counts["mid"] < 2 or counts["hard"] < 1:
            sys.exit(f"{title}: слишком мало задач для одного из путей")
        lines.append(f"  /* ---------- {title} ---------- */")
        lines += ["  " + json.dumps(t, ensure_ascii=False) + "," for t in tasks]
        total += len(tasks)
    lines.append("];")
    (ROOT / "js" / "tasks.js").write_text("\n".join(lines) + "\n", encoding="utf-8")
    print(f"Готово: {total} задач → js/tasks.js")

if __name__ == "__main__":
    main()
