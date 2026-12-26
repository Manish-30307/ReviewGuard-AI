Now we define the communication between React and FastAPI.

Base URL:
http://localhost:8000/api/v1


5.1 Authentication APIs
Method	Endpoint	Description
POST	/auth/register	Register account
POST	/auth/login	Authenticate user
GET	/auth/me	Get current user
Registration request:
{
  "full_name": "John Smith",
  "email": "john@example.com",
  "password": "SecurePassword123",
  "role": "customer"
}


Login request:
{
  "email": "john@example.com",
  "password": "SecurePassword123"
}


Login response:
{
  "access_token": "example_access_token",
  "token_type": "bearer",
  "user": {
    "id": 1,
    "full_name": "John Smith",
    "email": "john@example.com",
    "role": "customer"
  }
}


5.2 Product APIs
Method	Endpoint	Access
POST	/products	Business
GET	/products	Customer / Business
GET	/products/{product_id}	Customer / Business
PUT	/products/{product_id}	Business owner organization
DELETE	/products/{product_id}	Business owner organization
We will use soft deletion or an inactive status rather than immediately deleting products that already have reviews.
5.3 Review APIs
Method	Endpoint	Access
POST	/reviews	Customer
GET	/reviews	Authorized user
GET	/reviews/{review_id}	Authorized user
POST	/reviews/import	Business
GET	/reviews/imports/{import_id}	Business
Review listing supports query parameters:
GET /reviews?product_id=1&sentiment=negative&page=1&page_size=20


Other filters:
- risk_level
- rating
- source
- search
- date_from
- date_to
5.4 Analytics APIs
Method	Endpoint	Description
GET	/analytics/overview	Overall dashboard
GET	/analytics/sentiment	Sentiment distribution
GET	/analytics/suspicious	Suspicious review statistics
GET	/analytics/issues	Common product issues
GET	/analytics/trends	Review trends
GET	/analytics/products/{product_id}	Product-specific analytics
GET	/analytics/compare	Product comparison
5.5 AI APIs
We will expose AI analysis through backend services and controlled endpoints.
Method	Endpoint	Purpose
POST	/ai/analyze/reviews	Request review analysis
GET	/ai/analyses/{review_id}	Retrieve analysis
GET	/ai/summaries/{product_id}	Retrieve product summary
POST	/ai/summaries/{product_id}/generate	Generate summary
GET	/ai/issues/{product_id}	Retrieve product problems
AI analysis endpoints will be protected and restricted to authorized users. The backend will enforce ownership and review-processing limits.
5.6 Standard API error response
We will maintain a consistent error structure.
{
  "detail": {
    "code": "VALIDATION_ERROR",
    "message": "Rating must be between 1 and 5."
  }
}


Common HTTP statuses:
Status	Meaning
200	Success
201	Resource created
400	Bad request
401	Unauthorized
403	Forbidden
404	Resource not found
409	Conflict
422	Validation error
500	Internal server error