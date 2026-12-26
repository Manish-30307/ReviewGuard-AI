from functools import lru_cache
from transformers import pipeline

QA_MODEL_NAME = "deepset/roberta-base-squad2"


@lru_cache(maxsize=1)
def get_question_answerer():
    return pipeline(
        task="question-answering",
        model=QA_MODEL_NAME,
        tokenizer=QA_MODEL_NAME,
        device=-1,
    )


def answer_from_review(question: str, context: str) -> dict | None:
    if not context.strip():
        return None
    result = get_question_answerer()(
        question=question,
        context=context[:5000],
        handle_impossible_answer=True,
    )
    answer = (result.get("answer") or "").strip()
    score = float(result.get("score") or 0.0)
    if not answer or score < 0.08:
        return None
    return {"answer": answer, "confidence": round(score, 4), "model_version": QA_MODEL_NAME}
