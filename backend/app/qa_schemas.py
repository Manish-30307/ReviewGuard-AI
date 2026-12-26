from pydantic import BaseModel, Field


class ProductQuestionRequest(BaseModel):
    question: str = Field(min_length=5, max_length=500)
    limit: int = Field(default=5, ge=1, le=10)


class ProductQuestionEvidence(BaseModel):
    review_id: int
    title: str | None = None
    excerpt: str
    rating: int
    review_date: str | None = None


class ProductQuestionResponse(BaseModel):
    product_id: int
    question: str
    answer: str
    evidence_count: int
    answer_method: str
    model_version: str | None = None
    evidence: list[ProductQuestionEvidence]
    limitations: list[str]
