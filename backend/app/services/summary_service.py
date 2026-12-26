
import os
import re
from functools import lru_cache

from openai import OpenAI


MODEL_NAME = "gpt-6-luna"


@lru_cache(maxsize=1)
def get_client():
    api_key = os.getenv("OPENAI_API_KEY")

    if not api_key:
        raise RuntimeError(
            "OPENAI_API_KEY environment variable is missing."
        )

    return OpenAI(
        api_key=api_key,
        timeout=45.0,
        max_retries=2,
    )


def summarize_text(text: str) -> str:
    cleaned_text = re.sub(r"\s+", " ", text or "").strip()

    if not cleaned_text:
        return "No review content is available to summarize."

    if len(cleaned_text.split()) < 30:
        return (
            "There are not enough words in the available reviews "
            "to generate a meaningful summary."
        )

    # Limit input size to keep requests manageable.
    cleaned_text = cleaned_text[:20000]

    response = get_client().responses.create(
        model=MODEL_NAME,
        instructions=(
            "You are a product review analyst. "
            "Summarize customer feedback clearly and concisely. "
            "Identify recurring opinions and important observations. "
            "Do not invent information or make claims unsupported "
            "by the supplied reviews."
        ),
        input=(
            "Summarize the following product reviews:\n\n"
            f"{cleaned_text}"
        ),
        max_output_tokens=180,
    )

    summary = response.output_text.strip()

    if not summary:
        raise RuntimeError("The AI service returned an empty summary.")

    return summary
