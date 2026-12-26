"""Evaluate the sentiment classifier on a labelled CSV.

CSV columns required: text, expected_sentiment (positive|neutral|negative).
This intentionally reports measured metrics; it does not claim a quality score
without a representative labelled dataset.
"""
import argparse
import csv
import json
from collections import defaultdict
from pathlib import Path
from app.services.sentiment_service import predict_sentiments

LABELS = ("positive", "neutral", "negative")


def metrics(expected, predicted):
    matrix = {label: {other: 0 for other in LABELS} for label in LABELS}
    for truth, guess in zip(expected, predicted):
        matrix[truth][guess] += 1
    per_class = {}
    for label in LABELS:
        tp = matrix[label][label]
        fp = sum(matrix[other][label] for other in LABELS if other != label)
        fn = sum(matrix[label][other] for other in LABELS if other != label)
        precision = tp / (tp + fp) if tp + fp else 0.0
        recall = tp / (tp + fn) if tp + fn else 0.0
        f1 = 2 * precision * recall / (precision + recall) if precision + recall else 0.0
        per_class[label] = {"precision": round(precision, 4), "recall": round(recall, 4), "f1": round(f1, 4), "support": sum(matrix[label].values())}
    total = len(expected)
    accuracy = sum(expected[i] == predicted[i] for i in range(total)) / total if total else 0.0
    return {"sample_count": total, "accuracy": round(accuracy, 4), "macro_f1": round(sum(v["f1"] for v in per_class.values()) / len(LABELS), 4), "per_class": per_class, "confusion_matrix": matrix}


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("csv_path", type=Path)
    parser.add_argument("--output", type=Path, default=Path("sentiment-evaluation.json"))
    parser.add_argument("--batch-size", type=int, default=32)
    args = parser.parse_args()
    with args.csv_path.open("r", encoding="utf-8-sig", newline="") as file:
        rows = list(csv.DictReader(file))
    if not rows or not {"text", "expected_sentiment"}.issubset(rows[0]):
        raise SystemExit("CSV must contain text and expected_sentiment columns and at least one row.")
    texts, expected = [], []
    for index, row in enumerate(rows, start=2):
        label = (row.get("expected_sentiment") or "").strip().lower()
        text = (row.get("text") or "").strip()
        if label not in LABELS or not text:
            raise SystemExit(f"Invalid text/label at CSV row {index}.")
        texts.append(text); expected.append(label)
    predictions = []
    for start in range(0, len(texts), max(1, args.batch_size)):
        predictions.extend(predict_sentiments(texts[start:start + max(1, args.batch_size)]))
    report = {"model": "nlptown/bert-base-multilingual-uncased-sentiment", **metrics(expected, [p["sentiment"] for p in predictions])}
    args.output.write_text(json.dumps(report, indent=2), encoding="utf-8")
    print(json.dumps(report, indent=2))
    print(f"Saved evaluation report: {args.output}")


if __name__ == "__main__":
    main()
